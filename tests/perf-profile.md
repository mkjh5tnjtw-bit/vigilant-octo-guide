# 渲染性能剖析报告 · T-61（Phase 6）

| 项 | 值 |
|----|----|
| 性质 | **只读剖析 + 报告**；未改任何源码、未加 CI、未改 `tools/verify.py`、未实施修复、未执行 git add/commit |
| 评审强度 | lean |
| 引擎 | Three.js r149 / GLSL ES 1.0 |
| 承接 | `docs/architecture/architecture.md`、`adr/ADR-004`、`architecture-review.md`（CONCERNS，TD-07/TD-09，B-01/B-02/B-03） |
| 输出 | 仅本文件 `tests/perf-profile.md` |

**质量判定：CONCERNS**（详见 §4）。核心渲染分层成立、无 JS 错误，但缺真实 GPU 基线、存在钩子累积、DPR 自适应在 DPR=1 设备上退化为两档、且开关/时钟语义与文档不符。

---

## 1. 可复现基线

### 1.1 本次实测所得（可复现，非真实 GPU）

本轮**实际执行了**以下取数，结果全部为 **无头 Chrome + SwiftShader 软件渲染** 环境下的值，**不代表真实 GPU 帧率**：

取数命令（静态服务器 serve 项目根目录）：

```bash
python -m http.server 8931 --bind 127.0.0.1
"/c/Program Files/Google/Chrome/Application/chrome.exe" --headless=new --no-sandbox \
  --use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader \
  --virtual-time-budget=20000 --dump-dom \
  "http://127.0.0.1:8931/tests/smoke-harness.html" | grep -o 'SMOKE_RESULT=.*'
python tools/verify.py
```

`tests/smoke-harness.html` 是 T-60 已落盘的**只读探针**（无头 Chrome 把 `index.html` 写入同源 iframe 后采集运行时状态），本轮直接复用，未改动。

| 实测项 | 值 | 解读 |
|--------|----|------|
| `errors` / `harnessErrors` | `[]` / `[]` | 冒烟零 JS 错误、探针自身无异常，与 `docs/OPTIMIZATIONS.md:35–44` 基线一致 |
| `webglInfo` | `ok:true, version:2, maxTex:8192`，renderer = `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)` | 软件渲染，WebGL2；`fallbackShown:false` |
| `__PERF__.stats()` | `{ fps:60, dpr:1, target:1, hidden:false }` | 采样循环在 SwiftShader/虚拟时间下读到 60，**不可用作 GPU 帧率结论** |
| `__PERF__.state` 边界 | `minDPR:0.75, maxDPR:1, enabled:true, listeners:0` | **设备 DPR=1 → 上界被 `min(2, devicePixelRatio)` 压到 1**；`listeners:0` 实证 `onDPRChange` 为死接口 |
| `dprNow` / `canvas` | `1` / `{w:800,h:200,cw:800,ch:200}` | `w/cw = 1` 与 `__PERF__.dpr()` 一致，`fitToCanvas` 生效 |
| `REAL` | `v1.0-realistic`, `enabled:true`, 5 modules, `t:0.69`, `sceneHooks:3, fishHooks:1, frameHooks:3, tankHooks:1` | **静态注册只有 2 个 `onFrame`，实测 3 个 → 钩子累积**（§2.3） |
| `F` | `ready:true`, `waterU/skyU/waterRealU/skyRealU/sun/hemi: true` | 主场景与写实 uniform 均挂载成功 |
| `shader` | `waterFound/skyFound/waterGerstner/waterFresnel/waterTransparent/skyScatter: true`；`uTimeAdvanced:0.69`, `skyUTime:0.69` | 水面/天空 shader 注入成功；**两套时间源在钓鱼页数值同步**（`F.waterU.uTime` 与 `REAL.t`） |
| `fish`（`buildFishModel` 结果） | `physical:15, phong:0, iridescenceNonZero:0, bodyMatPhysical:true, mapIsCanvas:true` | Physical 材质数随鱼种随机结构在 11~15 间浮动；Phong 全部替换、虹彩归零、贴图为 canvas |
| `tankBefore` → `tank` | `ready:false` → `ready:true, realLightAdded:true, physical:2, sand:1, surface:1, idx:0` | 惰性创建 + 写实鱼缸增强（玻璃/水面/底砂/2 盏补光）生效 |
| `save` | `slot2/bak:true, fallback:true, coinsAfterFallback:12345, activeKey:"1", indexKey:"[true,false,false]"` | 双 key、损坏回退、槽位索引正常 |
| `toggle` | `disabled/tFrozen/tResumed/enabledBack: true` | `setEnabled(false)` 确实冻结 `REAL.t`、可恢复；但**不回滚材质/shader**（B-03） |
| **`hookGrowth`** | `before:3, afterBuildScene:4, sceneHooks:3, grew:true` | **直接实证钩子累积**：多调一次 `buildScene`（等价于 `refreshAll()` 切档路径）即 +1 个 `onFrame` |
| **`dprAdaptive`** | `startTarget:1, afterLowFpsTarget:0.75, lowered:true, minBound:0.75, dprFn:0.75` | 自适应降档链路可工作；但 DPR=1 设备**只能两档**（1 → 0.75 即触底） |
| `visibility` | `perfHiddenFlag:true, perfHiddenAfterRestore:false, menuOpen:false` | 后台冻结/恢复采样窗口生效 |
| `artfx` / `slotCount` | `not-loaded` / `3` | 确认 ADR-003 入口换装配；3 存档槽 |
| `tools/verify.py` | `校验通过: 33 个引用全部有效, 65 个顶层声明无冲突` | 完整性基线未受本轮影响 |

**探针版本说明**：本轮首次运行时 `harnessErrors` 曾报 `save: Cannot set properties of undefined (setting 'coins')` 等，`C.F`/`C.shader`/`C.tank` 为 null —— 根因是 `F`/`S`/`TV`/`BJ` 为**全局词法绑定（`const`/`let`），不是 `window` 属性**（`architecture.md:2.2`），用 `w.F`/`w.S` 必然取不到。T-60 在本轮进行中已把探针改为 `iframe.contentWindow.eval()` 裸标识符访问并补充 `hookGrowth`/`dprAdaptive` 检查，**上表为更新后探针的复跑结果**。这一插曲反过来**实证了 ADR-001/002 的语言前提**：可被包装的只有 `window` 上的 `function` 声明（探针 `w.buildFishModel(...)` 成功），词法绑定只能用 `eval` 取。该结论已纳入 §5 断言的取数注意项。

**时钟健壮性观察（不判定为产品缺陷）**：首次运行曾观测 `REAL.t = -0.96`（负值），复跑为 `+0.69`。候选成因是 `core/storage.js:475` 的 `dt = Math.min(0.1, (ts-lastTick)/1000) || 0` **只有上界没有下界**，而探针以虚拟时间预算运行并手动多次调用 `loop`/`renderScene`，非单调时间戳会让负 `dt` 灌进 `REAL.applyFrame`。真实浏览器 rAF 时间戳单调递增，通常不触发；列为低优先观察项，非阻塞项。

### 1.2 需真机 / 真实 GPU 才能测得（本轮**未**测，不得伪称实测）

| 指标 | 为什么 SwiftShader 测不出 |
|------|--------------------------|
| 真实 FPS / 帧时间（p50/p95/p99）、GPU frame time | 软件渲染 + `--virtual-time-budget` 虚拟时间，`fps:60` 是采样循环自报，非真实呈现节奏 |
| `renderer.info.render.calls` / triangles / points / lines | 全项目**无任何 draw call 埋点**（`grep renderer.info` 仅命中 `webgl-check.js` 的 `WEBGL_debug_renderer_info`，那是扩展名不是统计 API）；且 `F` 等不在 `window` 上，需 iframe 内取 |
| GPU 显存占用、纹理/程序数量 | 需 `WEBGL_debug_renderer_info` 之外的 GPU 计数器或 `renderer.info.memory`，当前未暴露 |
| 4 上下文并发时的上下文丢失率 / 移动端上限 | `webgl-check.js` 注释的 8~16 是经验值；真机实测才有结论 |
| 45/57 阈值在真实掉帧场景下的响应延迟与抖动 | 需要能制造真实 GPU 压力的设备与场景 |
| 6s 存档 `JSON.stringify` + 4 次 `localStorage.setItem` 的主线程耗时 | 需 Performance 面板 / `performance.now()` 打点，存档规模随图鉴/展缸增长 |

### 1.3 现有取数手段清单（供 T-60 复用）

1. `python tools/verify.py` —— 引用完整性 + 顶层声明冲突（唯一可脚本化检查）。
2. `tests/smoke-harness.html` + 无头 Chrome SwiftShader —— 已能采 `errors`、`__WEBGL_INFO__`、`__PERF__.stats()`、`__PERF__.state`(含 `listeners`)、`REAL` 四类钩子数与 `REAL.t`、`F`/`shader`/`fish`/`tank`/`save`/`visibility`、`canvas.w/cw`、`toggle`、`hookGrowth`、`dprAdaptive`。**探针须用 `iframe.contentWindow.eval()` 取全局词法绑定**。
3. `window.__PERF__.stats()`（控制台 / `real-orchestrator.js` 同款运行时 API） —— `fps / dpr / target / hidden / renderer`。
4. F3 调试面板（`engine/debug-hud.js`，400ms 刷新） —— 人工验收 FPS / 当前 DPR / 目标 DPR / WebGL 版本与渲染器；**注意面板读的是 `p.target`，代码里 `'DPR : ' + p.dpr + ' → ' + p.target`，语义正确**。
5. `__WEBGL_INFO__` —— `ok/version/renderer/maxTex`，设备分层输入。
6. 建议补充（**仅建议，本轮不实施**）：在 iframe 上下文用裸标识符取 `F.renderer.info.render.calls`，并在 `__PERF__.stats()` 里增加 `p95` 帧时间，才能形成真实 GPU 基线。

---

## 2. 剖析分项

### 2.1 4 个 WebGLRenderer 常驻开销与上下文数量

| 视图 | 创建点 | 触发方式 | 关键参数 |
|------|--------|----------|----------|
| `F` 主钓鱼场景 | `scene/scene.js:34` | `bootGame()` → `buildScene()`（启动即创建） | `antialias:true, powerPreference:'high-performance'`，`setPixelRatio(DPR())` |
| `BV` BOSS 小窗 | `scene/boss3d.js:7` | `ensureBossView()`，`if(BV.ready) return` 惰性 | `alpha:true`，4 盏灯（Ambient + 2 Directional + Point） |
| `CV` 上鱼弹窗 | `scene/scene.js:1440` | `ensureCatchViewer()` 惰性 | `alpha:true`，4 盏灯 |
| `TV` 展缸 3D | `scene/tank3d.js:9` | `ensureTankView()` 惰性 | `alpha:true`，4 盏灯 |

**静态事实**：4 处 `new THREE.WebGLRenderer`，即**最多 4 个常驻 WebGL 上下文**；三个惰性视图一旦 `ready` 置 true 便**不再释放**（无 `dispose()` / 无 `forceContextLoss()`）。`webgl-check.js:851` 探测后主动 `loseContext()` 释放自己的临时上下文，理由写明「移动端通常上限 8~16」——即已意识到名额约束，但业务层没有对应治理。

开销特征：每个上下文各自持有编译后的 shader program、纹理与 buffer；即使 `loop` 只在对应弹窗可见时调 `renderBoss`/`renderCatchViewer`/`renderTank`，**上下文与 GPU 资源仍常驻**。`context-guard.js` 只监听 `webglcontextlost/restored` 并提示刷新，**不重建资源**（TD-07）。

`__WEBGL_INFO__` 的 `version` / `maxTex` / `renderer` **未被任何业务模块读取用于能力分级**：`grep __WEBGL_INFO__` 只命中 `webgl-check.js`（写）与 `debug-hud.js`(显示)、`perf.js:62`(透传到 stats)。因此写实层 5 个模块是**无差别全量挂载**的（回应 art-director 风险）。WebGL 不可用时 `showFallback()` 只给中文提示页，**无 2D 可玩降级**。

### 2.2 写实层 shader 复杂度（静态源码分析）

| 模块 | 复杂度事实 | 性能特征 |
|------|-----------|----------|
| `water-realistic.js` | 顶点：`PlaneGeometry(330,330,76,76)` = 77×77 = **5929 顶点 / 11552 三角形**，每顶点 4 次 `gerstner()`（各含 `sqrt` + `normalize` + `cos` + `sin`）。片元：`waveNormal()` 4 波解析法线（各 `dot`/`normalize`/`cos`）+ 2 次毛细波 `cos`，再 `pow(1-ndv,5)`、`pow(nh,90)`、`pow(nh,1400)`、`pow(vH,1.6)`、`smoothstep`、`exp(-pow(d*uFogD,2))` | **填充率/ALU 密集**：水面占大面积屏幕像素；`pow(nh,1400)` 等高次幂与 4 波法线是主要片元成本；顶点侧 5929 × 4 波三角函数每帧重算（无 LUT、无预计算法线贴图） |
| `sky-realistic.js` | `SphereGeometry(320,24,16)` = 425 顶点；片元 `pow(sd,2200)`、`pow(sd,26)`、`pow(sd,5)`、`pow(h,0.62)`；上半天空分支 `dir.y>0.06` 内 2 次 `noise()`，每次 4 个 `hash()`（各 `sin`+`fract`）≈ **8 次 `sin`/像素**；2 个 `smoothstep` | **全屏背景每帧必付**；高次幂 + 8 次 `sin` 是纯 ALU，`uTime` 由 `REAL.onFrame` 每帧写入 |
| `fish-realistic.js` | `repaintSkin()` 在 **160×88 canvas**（14,080 px）上重绘：`step` 7~9，约 17 行 × 23 列 ≈ **400 片鳞 × 2 段圆弧 stroke ≈ 800 次 canvas path 操作**，另有条纹/斑点/侧线/腹部渐变；`toPhysical()` 把 Phong 换成 `MeshPhysicalMaterial`（`clearcoat 0.85`、`clearcoatRoughness 0.16`、`sheen`、`iridescence=0`） | **一次性主线程尖峰**（每条鱼生成时），`tex.needsUpdate = true` 触发 160×88 RGBA ≈ **56KB 纹理上传/鱼**；运行期 clearcoat BRDF 比 Phong 更重，且 `g.traverse` 为**每个 mesh 新建独立材质**（静态 20 个 mesh 构造点 / 16 个材质构造点；实测单鱼 **11~15 个 Physical 材质**，随随机鱼种结构浮动），无材质复用 → 更多 uniform 状态切换 |
| `tank-realistic.js` | `ensureTextures()` 首次进展缸时生成 2 张 `REAL.noiseTexture(256,...)`；该函数每像素 4 个 octave、每 octave 一次双线性 `sample()` → **2 × 256² × 4 ≈ 524,288 次采样**（约 2M 次数组读）+ `putImageData`，2 张 CanvasTexture ≈ **512KB GPU 上传**；随后玻璃/水面/底砂/布景遍历替换为 Physical/Standard 材质（底砂 `bumpMap` + `emissiveMap` 焦散、水面 `bumpMap`），并新增 2 盏 `DirectionalLight` | **一次性主线程尖峰**在"首次打开展缸"；运行期焦散靠 `onFrame` 改 `causticTex.offset`（`t*0.012` 与 `sin(t*0.09)*0.02`），成本极小但依赖帧钩子 |
| `lighting-realistic.js` | 改 `F.hemi`/`F.sun` 颜色强度与 `scene.fog.density=0.0075` | 无新增光源/无逐帧成本，仅改变既有光照 uniform |

`onScene` 钩子（3 个：water/sky/lighting）用 `scene.traverse` 找目标 mesh 后**直接替换 `vertexShader`/`fragmentShader` 并 `needsUpdate=true`** → 触发 shader 重编译，属启动期一次性开销。`water-realistic.js` 保留原 `waterU.uTime`（`scene/scene.js:532` 每帧 `+= dt`），天空 `uTime` 则由 `REAL.onFrame` 写 `REAL.t`，**两套时间源**。

### 2.3 帧钩子寄生开销（REAL.applyFrame 挂在 renderScene 包装）

- `real-core.js:125–131`：`window.renderScene = function(dt){ REAL.applyFrame(dt); return _renderScene.apply(...); }`，即帧钩子在**原渲染之前**执行。
- `REAL.applyFrame`：`REAL.t += dt` → `frameHooks.forEach(fn => try{ fn(dt, REAL.t) }catch...)`。静态注册 2 个 `onFrame`（`sky-realistic.js:69` 写 `uTime`、`tank-realistic.js:119` 滚焦散）。
- **纯开销可忽略**：每帧 1 次 `forEach` + 2 个函数 + 2 个 `try/catch`。真正成本是**语义耦合**：`loop()`（`core/storage.js:480`）只在 `!menuOpen && currentTab === 'fish'` 调 `renderScene`，因此 `REAL.t` 与两个 onFrame 在开始界面、水族馆页、图鉴/成就/升级/日历页、展缸详情、BOSS 战**全部冻结**（B-03 / TD-05）。实测 `tFrozen:true` 是 `setEnabled(false)` 的效果，与之同源。

**新增实测发现 —— 钩子累积（T-60 探针已可直接复查）**：`sky-realistic.js` 的 `REAL.onFrame(...)` 注册**写在 `onScene` 回调内部**。而 `real-core.js:110–115` 的 `buildScene` 包装**每次调用都会 `applyScene`**，即使原 `buildScene()` 因 `F.ready` 提前 return。`core/storage.js:576` 的 `refreshAll()` 会再次调用 `buildScene()`（切换存档位 → `startGame()` → `refreshAll()`），于是每切一次档就**多注册一个 `onFrame`**。实测三重印证：静态注册 2 个但 `frameHooks:3`；`hookGrowth` 项 `before:3 → afterBuildScene:4, grew:true`；`sceneHooks` 恒为 3（说明只有帧钩子在增长）。钩子只增不减（无 `off*` / 无去重 / 无优先级），随切档次数线性增长，每帧多做若干次 uniform 写入与 `sin` 计算；同时印证 audio-director 提出的"包装须保证只装载一次、无重复绑定"风险——**音频包装层若照此模式在 `onScene` 内注册，会有同样的累积问题**。

### 2.4 DPR 拉取式轮询

- `scene/scene.js:4`：`DPR()` 读 `window.__PERF__.dpr()`，缺席回退 `min(2, devicePixelRatio)`。
- `fitToCanvas()`（`scene/scene.js:635`）**每帧**比对 `renderer.domElement.width === Math.floor(w*DPR())`，不一致才 `setPixelRatio` + `setSize(w,h,false)` + `camera.aspect`。4 个 renderer 的渲染路径（`renderScene` / `renderBoss` / `renderTank` / `renderCatchViewer`）各自走一遍。
- 因此是**拉取式轮询，不是事件推送**：`perf.js:797` 的 `applyDPR()` 遍历 `listeners` 是空转（实测 `listeners:0`），`onDPRChange` 无调用者（回应 art-director 风险与 ADR-004 待澄清项）。
- 轮询本身成本极低（每 renderer 每帧 2 次乘法/比对 + `DPR()` 一次属性访问），代价是 **DPR 变化只在"该 renderer 下一次被渲染时"生效**——隐藏的视图不会立即 resize，重新显示时才由 `fitToCanvas` 校正。设计上可接受，但需在 ADR 中写明是轮询。
- 面板/指标：`debug-hud.js` 每 400ms 读 `__PERF__.stats()`；`perf.js` 另起一条独立 rAF 采样循环（`tick`），与主循环并行但只做 `frames++` 和每秒 `evaluate`，`visibilitychange` 冻结计数。
- **像素量静态推算（非实测）**：画布 backing store 面积 ∝ DPR²。以 `d=2` 为基准，`d=0.75` 时像素量降至 `(0.75/2)² ≈ 14%`（约 **7.1×** 削减）；步长 0.25 从 `2→1.75` 只减 `1-(1.75/2)² ≈ 23%`，而从 `0.75→1.0` 却增 `(1/0.75)² ≈ 78%`。**线性步长在不同档位的相对幅度高度不对称**（§3）。

### 2.5 存档 6s 自动写入与双写

- `core/storage.js:490–491`：`saveAcc += dt`；`SETTINGS.autoSave && saveAcc > 6` → `save()`。另 `core/autosave.js:3–4` 在 `beforeunload` 与 `visibilitychange(hidden)` 立即 `save()`。
- `save()`（`core/state.js:356–370`）：先 `S.slotTs = Date.now()`，再 `JSON.stringify(S)`，然后写 **4 个 key**：当前槽主/备（`slotKeys(activeSlot)` 2 个）+ 兼容旧版 `SAVE_KEY`/`SAVE_BAK` 2 个。即每 6 秒一次**主线程同步** stringify + 4 次 localStorage 写入，字符串规模随 `codex`/`aqua`/`bossTank`/`decor` 增长。
- 纯本地，**网络带宽预算为 0**；无 `requestIdleCallback`/分片/增量写，无写耗时埋点。
- `updateTop()` 每 0.25s 一次 DOM 更新（`core/storage.js:494–495`），与存档无关但同属主循环周期性开销。

### 2.6 额外发现：CPU 侧主循环工作（影响 DPR 策略有效性）

`renderScene`（`scene/scene.js:510–633`）除 `F.renderer.render` 外还做：熔岩余烬顶点属性逐点循环并 `needsUpdate`、云 `forEach`、水下鱼影 `forEach`、鱼竿姿态计算、**鱼线 18 点插值**并 `position.needsUpdate`、涟漪与水花数组遍历/销毁、`F.waterU.uTime.value += dt`。这些是**CPU/JS 侧与几何更新**，完全不受 DPR 影响。

结论：ADR-004 的降 DPR **只对填充率/片元瓶颈有效**；若真机瓶颈在 JS 更新、draw call 数或 shader 编译，降 DPR 收益有限甚至无效。这需要在真实 GPU 基线上区分 CPU/GPU 瓶颈后再定优化优先级（当前 `__PERF__.stats()` 只有合成 `fps`，无法区分）。

---

## 3. ADR-004 校准建议（仅建议，不改源码）

### 3.1 阈值换算与预算依据

| 参数 | 当前值 | 换算 | 校准建议 |
|------|--------|------|----------|
| 降档阈值 | `fps < 45` | 22.2ms/帧 | 相对 60fps 目标（16.67ms）已**超出 33% 才降级**，响应偏迟。建议改为按**帧时间 p95** 触发（如 p95 > 20ms），比整数 FPS 更稳；`fps` 由 `Math.round(frames*1000/dt)` 且 `dt>=1000ms` 每秒才更新一次，量化误差 ±1 |
| 升档阈值 | `fps > 57` | 17.54ms/帧 | 与 60fps 的 16.67ms 只差 0.87ms，回升窗口偏窄；45–57 的滞后带本身合理（避免抖动），建议保留滞后思想、改用 `p95` 双阈值（如降 >22ms / 升 <18ms） |
| 评估周期 | 每 ≥1000ms 一次 | 最坏 1s 才反应 | 从 `d=2` 降到 `d=0.75` 需 **5 步 ≥5s** 的持续低帧；建议在掉帧剧烈时允许首步更大降幅或缩短评估窗口，避免 BOSS 战开局长时间卡顿 |
| 步长 | 线性 `0.25` | 高档 -23% 像素 / 低档 +78% 像素 | **建议改为乘法档位**（如 ×0.85 / ÷0.85）或几何序列 `[0.75, 0.9, 1.1, 1.3, 1.6, 2.0]`，使每档像素变化幅度接近恒定；在低 DPR 段步子过大易造成"回升即掉帧"的振荡 |
| 下界 | `0.75` | 相对 d=2 仅 14% 像素 | 下限已较激进，但**没有"降到最低仍不达标"的上报/降级路径**；建议配合 `__WEBGL_INFO__` 与 `REAL` 模块做二级降级（见 3.3） |
| 上界 | `min(2, devicePixelRatio)` | 实测 DPR=1 设备 → `maxDPR=1`；`dprAdaptive` 项 `startTarget:1 → afterLowFpsTarget:0.75, lowered:true, minBound:0.75` | **实测发现**：`[0.75,1]` 只有 2 档可用，一次降档即触底，自适应几乎无调节空间（`dprFn:0.75`）。降档链路本身工作正常，问题在档位数量。更合理的是承认 DPR=1 设备上 DPR 自适应本就无收益，转而对写实层模块做能力分级（§3.3），而非放宽上界去超采样 |

### 3.2 `onDPRChange` 死接口的处置选项

`perf.js:58` 定义 `onDPRChange(fn)`、`perf.js:797` `applyDPR()` 遍历 `listeners`，实测 `listeners:0`。给出两个选项，**均不本轮实施**：

- **选项 A（推荐，改动最小）保留并说明为轮询**：在 `ADR-004` 决策文本与 `perf.js` 注释中明确「DPR 生效为 `fitToCanvas` 拉取式轮询，`listeners` 为预留扩展点，当前无注册者」；并在 `docs/architecture/architecture-review.md` 控制清单与本报告 §5 断言 3 中固定 `listeners === 0`，防止有人误以为推送式而漏接。**理由**：该接口本身零成本，且是未来给 T-61/T-60 做 DPR 变更埋点的天然挂点（例如记录每次档位变化的时间戳）。
- **选项 B 清理死代码**：删除 `listeners`/`onDPRChange`/`applyDPR` 的通知分支，简化 `applyDPR()` 为只改 `state.current`。代价是失去扩展点，且要改 `engine/perf.js`（**需改源码、须审批**）。
- 不建议的第三选项：把生效方式改成推送式（需 4 个 renderer 全部注册 listener，且要处理隐藏视图 resize 时机），改动面明显大于收益。

### 3.3 跨层能力分级建议（回应 art-director 风险）

`__WEBGL_INFO__.version` / `maxTex` 目前只被 F3 显示。建议（**仅建议**）把写实层 5 个模块做成可按能力启停：WebGL1 或 `maxTex < 4096` 或软件渲染（renderer 含 `SwiftShader`/`llvmpipe`）时，跳过 `water-realistic`（4 波 Gerstner + 解析法线）与 `sky-realistic` 的高次幂/噪声云，退回原始单层 sin 波水面；同时 `__PERF__` 在低端把下界与步长与能力挂钩。这属于**跨 ADR-002 包装层 + ADR-003 装配策略**的改动，须与本角色及主理人核对后再动。

同样地，若未来要做 `prefers-contrast` 着色器或色觉模式：会触及 `realistic/` 的包装层与 Three.js r149 的 GLSL ES 1.0 管线（`gl_FragColor`/`varying`），**必须与本角色核对**；T-31 的 Standard 方案已刻意规避该路径，本轮确认这一规避是合理的。

---

## 4. 质量判定、阻塞项与优化建议

### 判定：**CONCERNS**

- 支持 CONCERNS 的正面证据：冒烟 `errors:[]`、33/33 引用与 65 声明通过、写实层 5 模块与 7 钩子（实测 8，见下）挂载正常、鱼体材质 11 Physical / 虹彩归零符合 v2.1 目标、`setEnabled` 门控有效、分层解耦点齐全且可缺席回退。
- 不支持 PASS：无真实 GPU 基线（TD-09 未解决）、存在实测到的钩子累积、DPR 自适应在 DPR=1 设备退化、开关/时钟语义与文档不符（B-03）、4 上下文常驻无治理（TD-07）。
- 不支持 FAIL：无崩溃性缺陷，未发现真实运行错误；所有问题均可在既有架构内补齐。

### 具体阻塞项

| ID | 严重度 | 证据 | 影响 |
|----|--------|------|------|
| PB-01 | 高 | 无任何 `renderer.info` 埋点；`__PERF__.stats()` 只有合成 `fps`；1.2 节全部指标本轮未测 | 无法建立帧率/内存/draw call 预算，ADR-004 阈值缺乏依据；T-61 结论只能停留在静态分析 |
| PB-02 | 中高 | 实测 `hookGrowth.grew:true`（`before:3 → afterBuildScene:4`）、`frameHooks:3` vs 静态 2；`sky-realistic.js:69` 在 `onScene` 内注册，而 `buildScene` 包装每次调用都 `applyScene`；`refreshAll()` 再次调 `buildScene` | 切档次数 → 每帧钩子数线性增长；同构风险波及音频包装层 |
| PB-03 | 中 | 实测 `maxDPR:1` / `dpr:1`；`dprAdaptive` 显示 `1 → 0.75` 一次降档即触底；`[0.75, min(2,dpr)]` 在 DPR=1 设备只有 2 档 | 低端设备恰恰最需要自适应，却几乎没有调节空间 |
| PB-04 | 中 | B-03 已记录；`REAL.t` 只在 fish 页 tick；实测 `tFrozen` 语义 | 展缸焦散/天空云在非钓鱼页静止；`REAL.setEnabled(false)` 文档声称"回到原始画面"但不回滚 |
| PB-05 | 中 | 4 上下文常驻无 dispose；`context-guard.js` 只提示；`__WEBGL_INFO__` 未被业务层用于调档；无 2D 降级 | 移动端上下文名额与降级路径缺失（TD-07） |

### P0 / P1 优化建议（严格区分）

**P0 · 仅建议、不需改源码、可立即做**
1. 用 `tests/smoke-harness.html` + 真机 Chrome（非 SwiftShader）跑一轮，把 `__PERF__.stats()`、`canvas.w/cw`、F3 面板项记录为**真实设备基线**，按设备 DPR 分层（1 / 2 / 3）各留一份证据；补上 1.2 节缺口。
2. 把 §5 的 6 条断言纳入 T-60 检查清单，其中"`REAL.frameHooks.length` 切档前后不变"可直接暴露 PB-02。
3. 在 `architecture.md` / `ADR-004` 补一句"DPR 生效为 `fitToCanvas` 拉取式轮询、`listeners` 为预留扩展点"（选项 A），消除 art-director 指出的死 API 歧义。

**P1 · 仅建议（方案级，本轮不动手）**
4. ADR-004 阈值改为帧时间 p95 双阈值 + 乘法档位（§3.1），并在真实基线建立后校准。
5. 按 `__WEBGL_INFO__` 做写实层模块能力分级（§3.3）；移动端上下文治理（隐藏视图 `dispose` 或共享单 renderer + 多 canvas 方案评估）。
6. F3 增加一行 `voices / AudioContext.state`（**audio-director 建议，仅记录**）；音频包装层须规避 `onScene` 内注册的累积模式，且注意 `refreshAll()` 重建 `F` 场景时不重建音频层 → 包装须保证只装载一次、无重复绑定。

**需改源码、须用户审批（本轮一律不动）**
7. `engine/perf.js` 阈值/步长/边界调整或清理 `listeners`（§3.2 选项 B）。
8. `real-core.js` 增加 `off*` / 钩子去重、`sky-realistic.js` 把 `onFrame` 注册移出 `onScene`、`REAL.applyFrame` 提到主循环单点驱动、`setEnabled` 增加回滚语义（B-03）。
9. draw call / p95 帧时间埋点接入 `__PERF__.stats()` 与 F3。
10. B-01 最小 CI / B-02 扩展 `verify.py` 顺序断言 / F3 voices 行 / 音频接入 —— 见 §6。

---

## 5. 给 T-60 的可复查性能断言

全部基于现有手段（无头 Chrome SwiftShader + `tests/smoke-harness.html` + `__PERF__.stats()` + F3 + `verify.py`），**无需改源码**：

1. **指标字段与冒烟基线**：`__PERF__.stats()` 的 `fps` 为 number、`dpr`/`target` 在 `[0.75, min(2, devicePixelRatio)]` 内、`hidden` 为 boolean、`renderer` 为字符串，且 `dpr === __PERF__.dpr()`；F3 显示 FPS / 当前 DPR / 目标 DPR / WebGL 版本与渲染器；`errors === []`、`harnessErrors === []`；`python tools/verify.py` 输出 `33 个引用全部有效, 65 个顶层声明无冲突`。
2. **DPR 边界与画布一致**：`__PERF__.state.minDPR === 0.75`、`maxDPR === min(2, devicePixelRatio)`、`enabled === true`；且 `canvas.w === Math.floor(canvas.cw * __PERF__.dpr())`（`fitToCanvas` 轮询生效证据）。
3. **死接口与降档链路**：`C.perfBounds.listeners === 0`（用例须注明"轮询生效、非推送"）；`C.dprAdaptive.lowered === true` 且 `afterLowFpsTarget >= minBound`（当前 `1 → 0.75`），确认降档逻辑可用且未越下界。
4. **上下文与模块基线**：全项目 `new THREE.WebGLRenderer` 仍为 **4** 处；`artfx === 'not-loaded'`；`REAL.modules.length === 5`、`REAL.sceneHooks === 3`、`fishHooks === 1`、`tankHooks === 1`；`shader.waterGerstner`/`waterFresnel`/`skyScatter === true`，`fish.physical > 0 && fish.phong === 0`。
5. **钩子不累积回归断言（针对 PB-02）**：`C.hookGrowth.grew === false`（`before === afterBuildScene`）；当前实测 `grew:true`（`3 → 4`），**应作为已知失败项登记**，不得静默放过。等价手工路径：切档触发 `refreshAll()` 前后各读一次 `REAL.frameHooks.length`。
6. **帧时钟与开关语义**：连续 `renderScene(0.016)` 后 `REAL.t` 严格递增，且 `shader.uTimeAdvanced ≈ shader.skyUTime`（两套时间源同步）；`REAL.setEnabled(false)` 后断言 `C.toggle.tFrozen === true`、恢复后 `tResumed === true`；并单独记录"关闭不回滚已注入 shader"为已知限制（B-03）。

> 探针使用注意（§1.1）：`F`/`S`/`TV`/`BJ` 不是 `window` 属性，断言若写 `w.F`/`w.S` 会假阴性。当前探针已改用 `iframe.contentWindow.eval()`，故 `C.shader`/`C.tank`/`C.save`/`C.visibility` 均为有效值；后续新增断言一律沿用 `eval` 路径。

---

## 6. 待审批事项（仅给方案，本轮全部不动手）

| # | 事项 | 方案摘要 | 涉及路径 | 备注 |
|---|------|----------|----------|------|
| A-01 | **B-01 最小 CI** | 在 push/PR 上跑 `python tools/verify.py` + `tests/smoke-harness.html` 无头 Chrome 冒烟，断言 `errors:[]`、`THREE`/`init`/`bootGame` 就绪、`__PERF__`/`__WEBGL_INFO__` 就绪；保持零 npm 依赖 | `.github/`（新建）、`tests/` | 授权路径外，需用户审批；本轮未创建 |
| A-02 | **B-02 扩展 `verify.py` 顺序断言** | 增加：`main.js` 在 `real-core.js` 之前、`real-core.js` 在 5 个 `*-realistic.js` 之前、`real-orchestrator.js` 最后、`vendor/three.min.js` 在 `core/*` 之前；并断言 4 个包装目标是 `^function` 声明 | `tools/verify.py` | 授权路径外，需用户审批；本轮未改 |
| A-03 | **F3 增加 voices / AudioContext.state 行** | `engine/debug-hud.js` 的 `refresh()` 追加一行，缺省显示 `-`（音频层未接入时） | `engine/debug-hud.js` | audio-director 建议；仅记录，本轮不实施 |
| A-04 | **音频接入** | 若采用与 ADR-001/002 同构的经典脚本全局函数包装：须保证只装载一次、无重复绑定（尤其 `refreshAll()` 重建 `F` 场景但不重建音频层）；**不要**在 `onScene` 内注册帧钩子（PB-02 同构陷阱） | 待定（新目录 + `index.html`） | 整体待用户审批；本轮不实施 |
| A-05 | 本报告 P1 建议落地（阈值校准、能力分级、钩子去重、埋点、上下文治理） | 见 §3 / §4 第 7–9 条 | `engine/`、`realistic/`、`scene/`、`core/` | 均为源码改动，须逐项审批 |

**知识缺口**：无 `docs/engine-reference/<engine>/VERSION.md`，Three.js r149 的 `renderer.info` / `MeshPhysicalMaterial` 具体字段与 GLSL ES 1.0 管线约束仅由注释与 `docs/REALISTIC_RENDERING.md` 记录。本报告未臆造 r149 之外的 API；若要实施 A-05 的埋点，建议先补引擎版本参考文档。

---

## 附录 · 静态计数索引（代码事实，非运行实测）

| 项 | 值 | 来源 |
|----|----|------|
| `scene/` 规模 | 8 文件 3514 行 | 逐文件统计 |
| `scene/scene.js` 中 `new THREE.Mesh(` 构造点 | 86 | `grep -c` |
| `buildFishModel` 区间（793–1065）mesh / 材质构造点 | 20 / 16 | `grep -c` |
| `scene/tankdecor.js` mesh 构造点 | 15 | `grep -c` |
| `REAL` 静态钩子注册 | `onScene 3 / onFish 1 / onFrame 2 / onTank 1` | `grep` |
| 水面网格 | `PlaneGeometry(330,330,76,76)` → 5929 顶点 / 11552 三角形 | `scene/scene.js:65` |
| 天空网格 | `SphereGeometry(320,24,16)` | `scene/scene.js:46` |
| 鱼皮 canvas | `160×88` | `scene/scene.js:693` |
| 噪声贴图 | 2 × `256×256` × 4 octave | `real-core.js:noiseTexture`、`tank-realistic.js:ensureTextures` |
| 主循环周期 | `dt≤0.1`、`0.25s` UI、`>6s` 存档 | `core/storage.js:474–498` |

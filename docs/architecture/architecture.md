# 深渊低语 · 主架构文档

| 项 | 值 |
|----|----|
| 状态 | Accepted（描述 v2.1 线上实现，非重构提案） |
| 引擎 | Three.js **r149**，内联 `vendor/three.min.js`；GLSL ES 1.0（`gl_FragColor` / `varying`） |
| 工程形态 | 无 `package.json`、无构建工具、无 ES Module、`index.html` 顺序装配 33 个引用 |
| 部署 | 静态托管（VibeHub v2.1 已上线，`docs/CHANGELOG.md`） |
| 依据 | `index.html`、`main.js`、`core/`、`engine/`、`scene/`、`game/`、`ui/`、`realistic/real-core.js`、`realistic/real-orchestrator.js`、`tools/verify.py`、`tools/split.py`、`docs/ARCHITECTURE.md`、`docs/OPTIMIZATIONS.md`、`docs/REALISTIC_RENDERING.md` |

> 本文只描述**真实存在的代码**。历史实现说明见 `docs/ARCHITECTURE.md`（47 行），渲染细节见 `docs/REALISTIC_RENDERING.md`，优化定性说明见 `docs/OPTIMIZATIONS.md`。

---

## 1. 系统概览与硬约束

游戏是纯客户端单页应用：钓鱼（3D 场景 + 张力玩法）/ 水族馆（7 展缸 + 门票经济）/ 黑杰克 BOSS 战（三心制、10 个 BOSS）/ 日历与每日委托潮汐。

硬约束（决定了后面所有架构决策）：

1. **零构建链**：`python -m http.server` 即可跑；`file://` 在多数浏览器也可运行（README.md）。因此不能引入需要编译、打包、转译或模块解析的技术。
2. **零第三方依赖**：`vendor/three.min.js` 从原始 1.5MB 单体 HTML 中按行精确切片提取，未改动；`.gitignore` 忽略 `node_modules/` 并注明「本项目零依赖」。
3. **单体遗产**：原始 5.6 万行 `index.html` 由 `tools/split.py` 按段落注释标记精确切片，"不做语义改动"（`docs/ARCHITECTURE.md:13`）。拆分产物共享原单体文件的**同一个全局作用域**。
4. **已上线**：v2.1 已在 VibeHub 发布，架构变更必须保持向后兼容与"可一键回退到原始画面"的能力。

代码规模（实测）：`scene/` 8 文件 3514 行（占比最大）、`core/` 6 文件 659 行、`realistic/` 7 文件 651 行、`art/` 11 文件 760 行（已停用）、`engine/` 4 文件 222 行、`game/` 3 文件 222 行、`ui/` 2 文件 71 行。

---

## 2. 加载顺序与全局作用域模型

### 2.1 装配顺序（`index.html:277–310`，共 33 个 `src`/`href` 引用）

| # | 分组 | 文件 | 作用 |
|---|------|------|------|
| 1 | **引擎增强 L2** | `engine/webgl-check.js` → `context-guard.js` → `perf.js` → `debug-hud.js` | 在 Three.js **之前**执行；不依赖 `THREE` |
| 2 | 引擎 | `vendor/three.min.js` | 建立全局 `THREE` |
| 3 | **游戏逻辑 L1 · 核心** | `core/constants.js` → `state.js` → `utils.js` → `derived.js` | 常量/状态/工具/派生数值 |
| 4 | L1 | `game/fishgen.js` | 鱼类生成 |
| 5 | L1 · 场景 | `scene/scene.js` → `render.js` → `clowns.js` → `boss3d.js` → `tank3d.js` → `tankdecor.js` → `interact.js` → `interact-boss.js` | 建模/渲染/交互事件绑定 |
| 6 | L1 | `game/calendar.js` → `daily.js` | 日历、每日委托与潮汐、事件绑定（含 `activateTab`） |
| 7 | L1 | `ui/bubbles.js` → `settings.js` | 气泡与设置面板 |
| 8 | L1 | `core/autosave.js` → `storage.js` | 存档钩子、**主循环 `loop()`**、存档位 UI |
| 9 | L1 | `main.js` | 定义 `init()` / `bootGame()`，注册 `DOMContentLoaded` |
| 10 | **渲染增强 L3** | `realistic/real-core.js` → `water-` → `sky-` → `fish-` → `tank-` → `lighting-realistic.js` → `real-orchestrator.js` | 包装 4 个逻辑函数并注册钩子 |

`art/`（v2.0 科幻层）的脚本**不在** `index.html` 中；`index.html:302` 仍残留「科幻美术增强层：在游戏逻辑之后加载」注释，属陈旧注释（见 TD-03）。

### 2.2 全局作用域模型（这是全项目最关键的技术事实）

所有脚本都是**经典脚本**（非 module），共享浏览器的**同一个全局环境记录**：

- 顶层 `const` / `let` → **全局词法绑定**（global declarative record），可跨文件以**裸标识符**访问，但**不是 `window` 的属性**。例：`const F`（`scene/scene.js:6`）、`let S`（`core/state.js:354`）、`const TV`（`scene/tank3d.js:2`）、`const BJ`（`scene/scene.js:1953`）、`const fp`（`scene/scene.js:1522`）。
- 顶层 `function` 声明 → **`window` 的可写属性**。例：`buildScene`、`buildFishModel`、`renderScene`、`buildTankDecor`、`save`、`loop`、`advanceDay`。
- 因此：**同名 `const`/`let` 跨文件会导致第二个脚本解析期 `SyntaxError`**（`tools/verify.py` 第 2 项检查的就是这个，当前 65 个顶层声明无冲突）；而 `function` 同名会静默覆盖，不会被检测。
- 增强层用 IIFE + `window.REAL` / `window.ARTFX` / `window.__PERF__` / `window.__WEBGL_INFO__` 暴露命名空间，避免污染词法绑定；其内部访问 `F` / `TV` 时必须使用裸标识符 + `typeof` 守卫（`real-core.js:112` `typeof F !== 'undefined'`、`real-core.js:137` `typeof TV !== 'undefined'`），因为 `window.F` 不存在。

### 2.3 加载顺序契约（隐含但强约束）

`main.js:37–41`：尾部同步脚本执行时 `document.readyState === 'loading'`，故 `init()` 挂在 `DOMContentLoaded` 上。该事件在**所有**同步脚本（含第 10 组 `realistic/*`）执行完毕后才触发。

于是形成契约：

```
脚本全部解析完 → realistic/* 包装 window.buildScene 等 4 个函数
             → DOMContentLoaded → init() → 选择存档位 → startGame()
             → bootGame() → buildScene()（此时已是包装版）→ requestAnimationFrame(loop)
```

**任何把 `main.js` 改成 `defer`/提前触发 init、或把 `realistic/*` 移到 `main.js` 之后并让 init 立即执行的改动，都会让增强层静默失效**（包装发生在首次调用之后）。这是目前没有任何机器校验的隐式契约（见 B-02）。

`engine/` 之所以能排在 `vendor/three.min.js` 之前：`webgl-check.js` 用原生 canvas `getContext('webgl2'|'webgl')` 探测并 `loseContext()` 释放；`perf.js` 只用 `requestAnimationFrame`；`debug-hud.js` / `context-guard.js` 只操作 DOM。四者均**不引用 `THREE`**。

---

## 3. 模块边界与依赖

### 3.1 分层

| 层 | 目录 | 职责 | 允许依赖 | 禁止 |
|----|------|------|----------|------|
| **L1 游戏逻辑** | `core/ game/ scene/ ui/ main.js` | 状态、经济、玩法状态机、3D 建模与渲染、DOM/事件、主循环 | `THREE`、DOM、`window.__PERF__`（**仅 `scene.js:4` 一处，可缺席回退**） | 不引用 `REAL` / `ARTFX` |
| **L2 引擎增强** | `engine/` | 能力检测、上下文守护、动态 DPR、F3 调试 | DOM、原生 WebGL API | **不引用 `THREE`**、不引用 `S`/`F`、不改游戏逻辑 |
| **L3 渲染增强** | `realistic/`（启用）、`art/`（停用） | 通过包装钩子改写材质/shader/光照 | `THREE`、L1 的 4 个 `window` 函数、L1 词法绑定 `F`/`TV`（只读式增强） | 不改 L1 源码、不写 `S`/`fp`/`BJ` |

依赖方向严格 **L3 → L1 ← L2**（L2/L3 之间无依赖：`real-core.js:143` 只有一条防御性 `if (window.ARTFX && ARTFX.setEnabled) ARTFX.setEnabled(false)`，当前 `ARTFX` 未加载，是空分支）。

### 3.2 全局对象清单

| 对象 | 定义处 | 职责 |
|------|--------|------|
| `S` (`let`) | `core/state.js:354` | 玩家存档状态（金币/名声/天数/展缸/图鉴/每日委托…） |
| `SETTINGS`, `activeSlot` (`let`) | `core/state.js:299–300` | 设置项、当前存档位 |
| `F` (`const`) | `scene/scene.js:6` | 主钓鱼 3D 场景（renderer/scene/camera/鱼线/浮标） |
| `BV` / `CV` / `TV` (`const`) | `scene/boss3d.js:2`、`scene/scene.js:1433`、`scene/tank3d.js:2` | BOSS 小窗 / 上鱼弹窗 / 展缸 3D 视图 |
| `BJ` (`const`) | `scene/scene.js:1953` | 黑杰克对战状态（牌堆、血量、心、技能配额） |
| `fp` (`const`) | `scene/scene.js:1522` | 钓鱼流程状态机（idle/charging/biting/reeling） |
| `window.__PERF__` / `window.__WEBGL_INFO__` | `engine/perf.js:65`、`webgl-check.js:32` | L2 只读式接口 |
| `window.REAL` | `real-core.js:105` | L3 编排器（钩子注册 + 噪声贴图工具 + 帧时钟） |
| `window.ARTFX` | `art/art-core.js:73` | 历史编排器（未加载） |

### 3.3 已识别的边界违规

`scene/scene.js` 单文件约 2000 行，混合了：3D 建模（`ARCH`/`profileRadius`/`buildFishModel`）、渲染（`renderScene`/`fitToCanvas`）、玩法状态机（`fpIdle`/`beginCharge`/`releaseCast`/`updateFP`）、**黑杰克规则**（`buildDeck`/`cardVal`/`bjEnter`/`bjLeave`，`scene/scene.js:1953+`）。UI 渲染函数 `renderUp`/`renderCodex`/`renderAch`/`renderAqua` 位于 `scene/boss3d.js:49–414`，`updateTop` 位于 `scene/tankdecor.js:283`，`loop()` 位于 `core/storage.js:474`。即目录名不严格等于职责边界（历史切片的直接后果，TD-11）。

---

## 4. 三层解耦点

| 解耦点 | L1 侧 | L2/L3 侧 | 缺席时行为 |
|--------|-------|----------|-----------|
| **DPR 拉取** | `scene/scene.js:4` `const DPR = () => (window.__PERF__ && window.__PERF__.dpr()) \|\| Math.min(2, window.devicePixelRatio \|\| 1)` | `engine/perf.js` 的 `state.current` | 回退原始 DPR，游戏可用 |
| **画布尺寸校正** | `scene/scene.js:635` `fitToCanvas()` 每帧比对 `domElement.width === Math.floor(w*DPR())`，不一致才 `setPixelRatio` + `setSize(w,h,false)` | 无需 L2 主动推送 | 静态 DPR |
| **包装 `buildScene`** | `scene/scene.js:31` 函数声明 → window 属性 | `real-core.js:108–115` 先调原函数，再 `REAL.applyScene(F, F.scene)` | 原始场景 |
| **包装 `buildFishModel`** | `scene/scene.js:793` | `real-core.js:117–123` 取返回值 `THREE.Group` → `REAL.applyFish(g, fish, opts)` → 返回组 | 原始鱼模型 |
| **包装 `renderScene`** | `scene/scene.js:510` | `real-core.js:125–131` **先** `REAL.applyFrame(dt)`（推进 `REAL.t` 与帧钩子），**再**调原函数 | 原渲染 |
| **包装 `buildTankDecor`** | `scene/tankdecor.js:12` | `real-core.js:133–141` 原函数后 `if (TV.ready) REAL.applyTank(TV, i)` | 原始布景 |
| **总开关** | 无 | `real-orchestrator.js` `REAL.setEnabled(bool)`；`perf.js` `__PERF__.setEnabled(bool)` | — |
| **风格互斥** | 无 | `real-core.js:143` 若 `ARTFX` 存在则 `ARTFX.setEnabled(false)` | 空操作 |

`REAL` 提供 4 类钩子注册：`onScene(fn(F,scene))`、`onFish(fn(g,fish,opts))`、`onFrame(fn(dt,t))`、`onTank(fn(TV,index))`；每类 `apply*` 都带 `try/catch` + `console.warn`，**单个增强模块抛错不会中断主循环**（`real-core.js:28–51`）。这是 L3 最重要的容错设计。

实际注册情况：`water-realistic.js:89`（onScene）、`sky-realistic.js:48/69`（onScene + onFrame）、`fish-realistic.js:116`（onFish）、`tank-realistic.js:39/119`（onTank + onFrame）、`lighting-realistic.js:9`（onScene）。

`art/` 的 `art-core.js` 是同一模式的**较早版本**（只有 `onScene`/`onFish`/`onFrame`，无 `onTank`，用裸标识符访问 `F`），两者是并行的实现而非继承关系。

---

## 5. 运行时数据流

### 5.1 启动时序

```
DOMContentLoaded
  → init()                          main.js:2
      loadSettings/applySettings、恢复 activeSlot、renderSlots/renderSettings、initCalendar
  → [用户点存档位] newSlot()/enterSlot()  core/storage.js:537/557
      → loadSave(slotKeys(i))（失败回退 loadSave()）
      → startGame() → gameBooted ? refreshAll() : bootGame()
  → bootGame()                       main.js:10
      ensureDaily() → buildScene()(已包装) → buildRod()（try/catch，失败置 F.ready=false 并显示中文提示）
      → updateTop/renderUp/renderAqua/renderCodex/renderAch/renderCommission/renderCalendar
      → spawnClowns() → 隐藏 loading → requestAnimationFrame(loop)
```

### 5.2 主循环（`core/storage.js:474–498`，唯一权威循环）

```
loop(ts):  dt = min(0.1, (ts-lastTick)/1000); animT += dt
  if(!menuOpen):                       # 开始界面显示时暂停时间与场景
     if(currentTab==='fish')  → updateFP(dt); renderScene(dt)   # 唯一进入 REAL 帧钩子的路径
     if(catchOpen)            → renderCatchViewer(dt)
     if(BJ.on)                → renderBoss(dt)
     if(tankOverlay 可见)      → renderTank(dt)
     if(!busyUI())            → S.dayT += dt; 到 DAY_LEN(60s) → advanceDay()
     saveAcc += dt; 若 SETTINGS.autoSave && >6 → save()
  uiAcc += dt; 每 0.25s → updateTop()
  requestAnimationFrame(loop)
```

另有 `engine/perf.js:816–821` 的**独立采样 rAF 循环**（只做帧计数与每秒评估），不侵入 `loop`。

### 5.3 帧时序与 DPR 链路

```
loop → renderScene(dt)  [包装版]
        ├─ REAL.applyFrame(dt) → REAL.t += dt → 各 onFrame 更新 uTime / 焦散 offset
        └─ _renderScene(dt)    → fitToCanvas(renderer, cam, canvas)
                                    → DPR() → __PERF__.dpr() → state.current
                                    → 尺寸变化时 setPixelRatio + setSize + camera.aspect
```

`__PERF__` 的采样循环每秒评估：FPS < 45 时 `target -= 0.25`，FPS > 57 时 `target += 0.25`，区间 `[0.75, min(2, devicePixelRatio)]`；`applyDPR()` 更新 `current` 并通知 `listeners`（**当前无任何注册者，TD-06**），实际生效靠 `fitToCanvas` 的拉取式比对。`visibilitychange` 时冻结帧计数并重置采样窗口，避免切回误判。

### 5.4 状态与存档流

- 输入：`core/autosave.js`（空格键）、`game/daily.js:16` 段（Tab/抛竿/指针）、`scene/interact.js`（拖拽/缩放/双指）、`scene/interact-boss.js` → 修改 `fp` / `F` / `BJ` / `S`。
- 经济：`updateCommission(ctx)`（`game/daily.js:9`）→ `S.coins/fame/totalEarned`；`advanceDay()`（`game/daily.js:40`）→ `settleTicket()` → 天数+1 → `rollWeather()` → `applyLook()` → `ensureDaily()` → 每 `SEA_EVERY=5` 天 `showSeaPrompt()`。
- 存档键（`core/state.js:287–297`）：3 个存档位各 2 键（`deep-whisper-v2#slot{i}` / `#bak`）、手动档 2 键、兼容旧版 2 键、`SETTINGS_KEY`、`SLOT_INDEX_KEY`、`SLOT_ACTIVE_KEY`。`save()` 一次写 **4 个** key（当前槽主/备 + 旧版主/备）。
- `loadSave(keys)` 依次尝试主/备，用 `defaultState()` 白名单逐字段做类型收敛（`clamp`/`|0`/`Math.max`），损坏档回退；`beforeunload` 与 `visibilitychange(hidden)` 立即 `save()`（`core/autosave.js:3–4`）。
- 读手动档后 `BJ.on = false` 并关闭弹窗，避免 `bjLeave()` 把旧对局写回新档（`core/storage.js:448–455`）—— 一处有意识的状态一致性处理。

### 5.5 渲染器与上下文预算

共 **4 个独立 `THREE.WebGLRenderer`**：`F`（`scene.js:34`，`powerPreference:'high-performance'`）、`BV`（`boss3d.js:7`）、`CV`（`scene.js:1440`）、`TV`（`tank3d.js:9`），各绑定 `index.html` 中一个 canvas。`webgl-check.js:851` 主动 `loseContext()` 释放探测上下文，理由写明「移动端通常上限 8~16」。探测结果存 `window.__WEBGL_INFO__`（`ok/version/renderer/maxTex`）；不支持时显示中文降级面板而非白屏。`context-guard.js` 仅监听 `webglcontextlost/restored` 并提示刷新，**不做资源重建**。

---

## 6. 已知技术债

| ID | 债项与证据 | 影响 |
|----|-----------|------|
| TD-01 | 全局词法绑定耦合；`tools/verify.py` 只查 `^(const\|let)` 重名，**不查顶层 `function` 重名**（可静默覆盖），也不查加载顺序 | 新增/移动脚本可能静默破坏行为 |
| TD-02 | 无 CI、无 `tests/`、无 `package.json`；唯一自动检查是 `python tools/verify.py`（当前输出：33 个引用有效、65 个顶层声明无冲突） | 无回归门禁，全靠无头 Chrome 人工冒烟（`docs/OPTIMIZATIONS.md:35–44`） |
| TD-03 | `index.html:302` 残留「科幻美术增强层…加载」注释但 `art/*` 未装配；`real-core.js:143` 的 `ARTFX.setEnabled(false)` 为空分支；`art/` 760 行与 `realistic/` 651 行是**同模式并行实现** | 双维护面、误装配风险、入口注释误导 |
| TD-04 | `REAL.setEnabled(false)` 只把 `enabled` 置 false，**不回滚**已注入的 shader/材质/光照；`real-orchestrator.js` 注释自承「重新开启需刷新以重建场景」 | 开关语义是"后续钩子不再执行"，非"回到原始画面" |
| TD-05 | `REAL.applyFrame` 仅在 `renderScene` 包装内调用，而 `loop` 只在 `!menuOpen && currentTab==='fish'` 时调它 | 写实层时钟 `REAL.t` 在展缸/BOSS 弹窗、开始界面冻结；`tank-realistic.js:119` 的焦散滚动 consequently 冻结（该注释称「鱼缸有自己的 renderTank 循环，这里用全局帧钩子兜底」，但兜底路径本身不 tick） |
| TD-06 | `__PERF__.onDPRChange` / `listeners`（`perf.js:58,797`）无任何调用方 | 死接口；读者易误判为推送式，实际是 `fitToCanvas` 拉取式 |
| TD-07 | 4 个 WebGL 上下文常驻、无 dispose；`context-guard.js` 只提示刷新不做恢复；`renderer` 创建时无 `__WEBGL_INFO__.ok` 分支判断（`buildScene` 仅靠 try/catch 显示文字） | 移动端上下文名额与上下文丢失后的体验风险；无能力分级降级策略 |
| TD-08 | 存档明文 JSON、无版本号/校验和；`loadSave` 对 `codex`/`aqua`/`bossTank` 仅做浅层数组切片、未逐字段校验（`core/state.js:406–408`）；纯客户端无服务端权威 | 本地篡改可破坏经济与渲染（`tankValue` 读 `f.value`）；对单机网页可接受，但需明确记录为非目标 |
| TD-09 | 无帧率/内存/带宽预算与基线；`docs/OPTIMIZATIONS.md` 仅定性描述；`F3` HUD 只有 FPS/DPR/WebGL 版本 | Phase 6 `T-61 渲染性能剖析` 缺少可比基准 |
| TD-10 | 无 `docs/engine-reference/<engine>/VERSION.md`；r149 与 GLSL ES 1.0 约束只散落在注释与 `docs/REALISTIC_RENDERING.md` 兼容性段 | 引擎 API 升级/新成员上手时易臆造 API（知识缺口） |
| TD-11 | `scene/scene.js` ~2000 行混装建模/渲染/玩法状态机/黑杰克规则；`loop` 在 `core/storage.js`、`updateTop` 在 `scene/tankdecor.js` | 目录名≠职责边界；违反"ui 不持有游戏状态 / gameplay 数据驱动"类路径规范的适用前提 |
| TD-12 | `tools/split.py` 输出到 `build/`（被 `.gitignore` 忽略），源为 `legacy/index-v1-basic.html` | 拆分脚本产物与根目录已提升的工程可能漂移，无法用于验证现状 |

---

## 7. 演进方向（建议，非本次范围）

1. 把「加载顺序契约」写成机器可校验的规则（扩展 `verify.py` 或加一个 `tools/verify-order.py`），并接入最小 CI（见 `architecture-review.md` B-01/B-02）。
2. 统一 L3 编排器：让 `art/` 与 `realistic/` 复用同一个 hook 内核，或在入口明确标注 `art/` 为归档、禁止再装配。
3. 给 `REAL` 增加 `onFrame` 的主循环级驱动（在 `loop` 内单点调用），而非寄生于 `renderScene`；同时补 `dispose`/回滚语义。
4. 建立性能预算与 F3 可采集指标，供 Phase 6 T-61 使用。

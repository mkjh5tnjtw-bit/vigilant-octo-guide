# 《深渊低语》测试用例清单（v1.0 · lean）

> 共 18 条，全部对齐**真实函数与真实风险**。
> 自动化标记：`AUTO-L1` = `tools/verify.py`；`AUTO-L2` = `tests/smoke-harness.html`；`MANUAL` = 人工。
> 优先级：P0 最高。证据列中的数值均为 2026-12-18 无头实测（非推测）。

| ID | 名称 | 覆盖域 | 自动化 | 优先级 | 实测结论 |
|---|---|---|---|---|---|
| TC-01 | 入口引用完整性 | 模块加载顺序 | AUTO-L1 | P0 | PASS（33 引用） |
| TC-02 | 顶层声明无冲突 | 模块加载顺序 | AUTO-L1 | P0 | PASS（65 声明） |
| TC-03 | 三槽位隔离与自动保存 | 存档 | AUTO-L2 / MANUAL | P0 | PASS（3 槽渲染，slot2 主备双写） |
| TC-04 | 主档损坏回退备份档 | 存档 | AUTO-L2 | P0 | PASS（`loadSave` 返回 true，coins=12345） |
| TC-05 | 手动存/读档不污染自动档 | 存档 | MANUAL | P1 | 待人工 |
| TC-06 | 设置项持久化 | 存档/UI | MANUAL | P2 | 待人工 |
| TC-07 | WebGL 能力检测与降级 | WebGL | AUTO-L2（负向） | P0 | PASS（降级 UI 出现，无白屏） |
| TC-08 | WebGL 上下文丢失/恢复 | WebGL | MANUAL | P2 | 待人工 |
| TC-09 | 写实海面 shader 注入 | 写实层 | AUTO-L2 | P0 | PASS（Gerstner + Fresnel） |
| TC-10 | 写实天空 shader 与 uTime 驱动 | 写实层/帧钩子 | AUTO-L2 | P1 | PASS（uSunCol，uTime=0.73） |
| TC-11 | 鱼模型 Physical 材质升级 | 鱼模型 | AUTO-L2 | P0 | PASS（22 个 Physical，0 Phong） |
| TC-12 | 展缸/鱼缸写实增强 | 鱼缸 | AUTO-L2 | P1 | PASS（2 Physical + 砂 + 水面 + 顶光） |
| TC-13 | 帧钩子与动画 / 钩子幂等性 | 帧钩子 | AUTO-L2 | P0 | **FAIL（BUG-001 钩子增长）** |
| TC-14 | 后台可见性暂停与立即存档 | 后台 | AUTO-L2 / MANUAL | P1 | PASS（探针层） |
| TC-15 | DPR 自适应 | 性能 | AUTO-L2 | P1 | PASS（1 → 0.75） |
| TC-16 | 渲染层开关与 ARTFX 互斥 | 写实层开关 | AUTO-L2 | P1 | PASS（关/开/冻结/恢复） |
| TC-17 | 开始界面暂停时间与 bootGame | 主循环 | AUTO-L2 / MANUAL | P1 | 部分（menuOpen=false 已验） |
| TC-18 | F3 调试 HUD | 性能/工具 | MANUAL | P3 | 待人工 |

---

## TC-01 入口引用完整性（P0 · AUTO-L1）

- **前置**：位于项目根目录；Python 3 可用。
- **步骤**：执行 `python tools/verify.py`；核对 `index.html` 的 `<script src>` / `<link href>` 共 33 个引用（32 JS + 1 CSS）。
- **预期**：退出码 0；输出 `校验通过: 33 个引用全部有效, ...`；无 `缺失引用文件`；脚本顺序为 `engine/* → vendor/three.min.js → core/* → game/fishgen.js → scene/* → game/calendar,daily → ui/* → core/autosave,storage → main.js → realistic/real-core → 5 个写实模块 → real-orchestrator`；`real-core.js` 必须晚于 `main.js` 与被包装的 `buildScene` / `buildFishModel` / `renderScene` / `buildTankDecor` 定义。
- **实测**：`校验通过: 33 个引用全部有效, 65 个顶层声明无冲突`。

## TC-02 顶层声明无冲突（P0 · AUTO-L1）

- **前置**：同 TC-01。
- **步骤**：`python tools/verify.py`；关注正则 `^(?:const|let)\s+([A-Za-z_$][\w$]*)` 在排除 `vendor/`、`tools/` 后所有 `.js` 的跨文件重名。
- **预期**：0 个 `重复顶层声明`；65 个顶层声明基线不无故减少；`F`/`S`/`TV`/`CV`/`BV`/`DPR` 各仅一处定义。
- **风险**：经典脚本共享全局词法作用域，重名直接 `SyntaxError`，整站白屏（Blocker）。

## TC-03 三槽位隔离与自动保存（P0 · AUTO-L2 + MANUAL）

- **前置**：HTTP 服务已启动；`localStorage` 干净或记录初始快照。
- **步骤**：`newSlot(1)` → `startGame()`；`eval('S.coins=12345')` → `eval('activeSlot=2')` → `save()`；读 `slotKeys(2)[0]` / `[1]` 与 `slotMeta(2)`；检查 `SLOT_ACTIVE_KEY` / `SLOT_INDEX_KEY`；再 `enterSlot(1)` 检查 `S` 是否回到 1 号槽的数据。
- **预期**：`#slotList .slot` 恰 3 个；`slot2` 与 `slot2bak` 均非空；`slotMeta(2)` 返回 `{day:1, coins:12345, ...}` 且带有效 `ts`；`SLOT_INDEX_KEY` 为长度 3 的布尔数组（实测 `[true,false,false]`）；1/3 号槽数据不受 2 号槽写入影响；`loop` 中 `SETTINGS.autoSave && saveAcc>6` 每 6 秒写当前槽。
- **实测**：slot2/slot2bak=true，meta2.coins=12345，indexKey=`[true,false,false]`，slotCount=3。

## TC-04 主档损坏回退备份档（P0 · AUTO-L2）

- **前置**：TC-03 已写入 slot2 主备双 key。
- **步骤**：把 `slotKeys(2)[0]` 覆写为 `{broken-json`（非法 JSON）；调用 `loadSave(slotKeys(2))`；读 `eval('S.coins')`；恢复原值。
- **预期**：`loadSave` 跳过损坏主档、命中 `[1]` 备份档并返回 `true`；`S.coins` 恢复为 12345；无异常、无进度清空。
- **实测**：`fallback=true`，`coinsAfterFallback=12345`。
- **注意**：`newSlot()` 内部执行 `S = defaultState()` 会**重新绑定**全局 `S`；自动化脚本不可缓存 `S` 引用，必须每次 `eval` 取当前绑定（本轮探针曾因此产生误导读数，已修正）。

## TC-05 手动存/读档不污染自动档（P1 · MANUAL）

- **前置**：已进游戏且有可辨进度（金币/鱼竿等级与自动档不同）。
- **步骤**：点「💾 存档」→ 继续游戏改变金币 → 点「📂 读档」并确认 → 等待 >6 秒 → 回主界面看槽位元数据。
- **预期**：`saveManual()` 同时写 `SAVE_MANUAL` 与 `SAVE_MANUAL_BAK`；读档走 `loadSave([SAVE_MANUAL, SAVE_MANUAL_BAK])` 并立即 `save()` 同步自动档；`BJ.on=false`、上鱼/展缸/海域弹窗全部隐藏、`fpIdle('intro')` 复位；6 秒后自动存档不会把读档前旧进度写回。

## TC-06 设置项持久化（P2 · MANUAL）

- **前置**：开始界面「⚙️ 设置」可打开。
- **步骤**：关闭「自动存档」与「显示倒计时」→ 刷新页面 → 重新打开设置 → `eval('SETTINGS')` 核对；`applySettings()` 检查 `#ui-left` / `#ui-daybar` 的 `display`。
- **预期**：`loadSettings()` 从 `SETTINGS_KEY` 恢复 4 个布尔值；`autoSave=false` 时 `loop` 不再触发 `save()`；`vibrate`/`effects` 分别影响 `buzz()` / `edgeFlash()`；`toast` 提示正确。

## TC-07 WebGL 能力检测与降级（P0 · AUTO-L2 负向）

- **前置**：Chrome 追加 `--disable-webgl --disable-3d-apis`，其余同正向冒烟。
- **步骤**：加载 harness；读 `__WEBGL_INFO__` 与 `document.getElementById('webglFallback')`；检查 `F.ready` 与 `#sceneLoading` 文案。
- **预期**：`__WEBGL_INFO__.ok=false`、`version=0`、`reason='浏览器未提供 WebGL 上下文'`；`#webglFallback` 全屏中文提示出现（非白屏）；`bootGame()` 的 try/catch 设 `F.ready=false` 并写「3D 初始化失败：…」；UI 与游戏逻辑仍可运行。
- **实测**：以上均通过。**附带发现**：其他 3D 查看器（`ensureTankView` / 重复 `buildScene()`）仍尝试创建 `WebGLRenderer`，输出多条 `console.error`（见 BUG-002，Minor）。

## TC-08 WebGL 上下文丢失/恢复守护（P2 · MANUAL）

- **前置**：真实 GPU 浏览器，`F.ready=true`。
- **步骤**：控制台对 `#scene` 执行 `WEBGL_lose_context.loseContext()`，观察 `#ggContextTip`；随后 `restoreContext()`。
- **预期**：`onLost` 调 `preventDefault()` 并显示「图形上下文暂时中断…」；`onRestored` 移除提示且 `warned` 复位；不出现重复提示、不崩溃。

## TC-09 写实海面 shader 注入（P0 · AUTO-L2）

- **前置**：`buildScene()` 成功、`F.ready=true`、`REAL.enabled=true`。
- **步骤**：遍历 `F.scene` 找 `ShaderMaterial` 且 `uniforms.uShallow` 的水面；检查 `vertexShader` 含 `gerstner`、`fragmentShader` 含 `fres`、`transparent`、`F.waterRealU`；强制渲染 40 帧后读 `F.waterU.uTime.value`。
- **预期**：`real-core.js` 包装 `buildScene` → `REAL.applyScene` 触发 `water-realistic.js` 的 `onScene` 钩子；注入 4 层 Gerstner 顶点位移 + 解析法线 + Schlick 菲涅尔 + SSS + 泡沫 + 距离雾；补充 `uSkyTop/uSkyHorizon/uSunDir`，**保留原 `uTime` 引用**使 `renderScene` 的 `F.waterU.uTime.value += dt` 继续驱动（实测 0.73）；`needsUpdate=true` 触发重编译且无 GLSL 编译错误。
- **实测**：waterFound / waterGerstner / waterFresnel / waterTransparent 全 true，uTimeAdvanced=0.73，`errors=[]`。

## TC-10 写实天空 shader 与 uTime 驱动（P1 · AUTO-L2）

- **前置**：同 TC-09。
- **步骤**：找 `uniforms.uTop && uBot` 的天空 ShaderMaterial；检查 `fragmentShader` 含 `uSunCol`；读 `F.skyRealU.uTime.value`；检查 `REAL.frameHooks` 数量。
- **预期**：`sky-realistic.js` 注入大气散射 + 太阳光盘/光晕 + 薄云；`uSunDir`/`uSunCol` 取 `F.sun`；天气系统更新 `uTop/uBot` 不失效；`onFrame` 每帧把 `REAL.t` 写入 `u.uTime`。
- **实测**：skyFound / skyScatter 全 true，skyUTime=0.73，frameHooks=3。

## TC-11 鱼模型 Physical 材质升级（P0 · AUTO-L2）

- **前置**：`makeFish({})` 可调用；`REAL.fishHooks.length>=1`。
- **步骤**：`buildFishModel(makeFish({}), {})` → 遍历 group 统计 `isMeshPhysicalMaterial` / `isMeshPhongMaterial` / `iridescence>0`；检查 `userData.bodyMat.isMeshPhysicalMaterial` 与 `bodyMat.map.image.getContext`。
- **预期**：`real-core.js` 包装 `buildFishModel` → `REAL.applyFish` → `fish-realistic.js` 的 `repaintSkin()` 在原 canvas 贴图上重绘鳞片并把 `MeshPhong` 升级为 `MeshPhysicalMaterial`（clearcoat 0.85 / 0.55，roughness 0.30 / 0.34）；`iridescence=0`、去荧光自发光；不存在遗留 Phong 材质。
- **实测**：physical=22（随机品种，历史基线约 20）、phong=0、iridescenceNonZero=0、bodyMatPhysical=true、mapIsCanvas=true。

## TC-12 展缸/鱼缸写实增强（P1 · AUTO-L2）

- **前置**：`TV.ready=false` 初始态。
- **步骤**：`openTank(0)`（内部 `ensureTankView()` + `buildTankDecor(0)`）→ 连续 `renderTank(0.016)` 10 帧 → 遍历 `TV.decor` 统计 Physical 材质、`userData.realSand` / `realSurface`，检查 `TV._realLightAdded`。
- **预期**：`real-core.js` 包装 `buildTankDecor` 后 `REAL.applyTank` 触发 `tank-realistic.js`；玻璃/水面升级为 Physical、底砂为 `MeshStandardMaterial` + bumpMap/emissiveMap、背景板与布景 Phong→Standard；新增 2 盏方向光且 `TV._realLightAdded` 保证只加一次；`noiseTexture` 生成 2 张 256px 程序化噪声贴图；焦散 `offset` 由 `onFrame` 滚动。
- **实测**：ready=true、realLightAdded=true、physical=2、sand=1、surface=1、idx=0。

## TC-13 帧钩子与动画 / 钩子幂等性（P0 · AUTO-L2）

- **前置**：`REAL.t` 已推进；记录 `REAL.frameHooks.length`。
- **步骤**：调用 `buildScene()` 一次，再读 `REAL.frameHooks.length`；连续 `renderScene(0.016)` 观察 `REAL.t` 与 `F.waterU.uTime`、`F.skyRealU.uTime` 是否同步递增；`REAL.setEnabled(false)` 后再渲染检查冻结。
- **预期**：钩子数量**在重复 `buildScene()` 后保持不变**（幂等）；每帧 `REAL.applyFrame(dt)` 依次执行 `frameHooks`，`REAL.t` 单调递增，天空 `uTime` 与 `REAL.t` 一致；关闭时 `applyFrame` 直接 return，`REAL.t` 冻结。
- **实测**：**before=3 → afterBuildScene=4，`grew=true`，判定 FAIL**。`sky-realistic.js:69` 在 `REAL.onScene` 回调内部调用 `REAL.onFrame(...)`，而 `real-core.js` 的 `buildScene` 包装器每次都执行 `REAL.applyScene`（不受 `F.ready` 早退保护），因此每次 `buildScene()`（含 `refreshAll()` / 切存档位）都会追加一个重复帧钩子。登记为 BUG-001（Major / P1）。

## TC-14 后台可见性暂停与立即存档（P1 · AUTO-L2 + MANUAL）

- **前置**：`menuOpen=false`、游戏已启动。
- **步骤**：把 `document.hidden` 置 true 并派发 `visibilitychange`；读 `__PERF__.stats().hidden`；再置 false 复位并复查；人工部分验证 `beforeunload` 与 `visibilitychange` 触发 `save()`、`menuOpen=true` 时 `loop` 不推进 `S.dayT`。
- **预期**：`core/autosave.js` 的 `document.addEventListener('visibilitychange', ()=>{ if(document.hidden) save(); })` 立即落盘；`engine/perf.js` 的 `visibilitychange` 令 `state.hidden=true` 停止帧计数，恢复时 `lastSample=performance.now()` 避免切回瞬间误判掉帧；`core/storage.js` 的 `loop` 在 `menuOpen=true` 时不累加 `S.dayT`、不触发自动存档。
- **实测**：perfHiddenFlag=true、perfHiddenAfterRestore=false、menuOpen=false。`save()` 实际写入与 `menuOpen=true` 的暂停效果仍需人工真机确认（自动化只验到探针层）。

## TC-15 DPR 自适应（P1 · AUTO-L2）

- **前置**：`__PERF__.state` 可读，采样循环运行中。
- **步骤**：记录 `state.target`；伪造 `state.fps=20`、`state.lastSample = performance.now()-1200`，等待 >1 秒让 `evaluate()` 触发；读 `state.target` 与 `eval('DPR()')`；再伪造 60 FPS 观察回升。
- **预期**：FPS<45 时 `target` 降 0.25 档且不低于 `minDPR=0.75`；FPS>57 时回升且不超过 `maxDPR=min(2, devicePixelRatio)`；`scene.js` 的 `DPR()` 读 `__PERF__.dpr()`，`fitToCanvas()` 每帧按 `DPR()` 校正画布，无需重建渲染器。
- **实测**：startTarget=1 → afterLowFpsTarget=0.75、lowered=true、dprFn=0.75、minBound=0.75。（headless 原生 DPR=1，故 maxDPR=1。）
- **观察**：`__PERF__.listeners` 实测为 0（`onDPRChange` 无消费者），属未使用的扩展 API，非缺陷（OBS-001）。

## TC-16 渲染层开关与 ARTFX 互斥（P1 · AUTO-L2）

- **前置**：`REAL.version`、`REAL.modules` 可读。
- **步骤**：`REAL.setEnabled(false)` → 连续 `renderScene` → 记录 `REAL.t`；`REAL.setEnabled(true)` → 再渲染；读 `window.ARTFX`。
- **预期**：`real-orchestrator.js` 定义的 `setEnabled` 正确翻转 `REAL.enabled`；关闭时 `applyScene/applyFish/applyFrame/applyTank` 全部早退，`REAL.t` 冻结；重新开启后恢复推进；`real-core.js` 末尾 `if (window.ARTFX && ARTFX.setEnabled) ARTFX.setEnabled(false)` 保证两套增强不叠加。
- **实测**：disabled=true、tFrozen=true、tResumed=true、enabledBack=true；`ARTFX='not-loaded'`（v2.1 的 `index.html` 未加载 `art/*`，互斥退化为自然不叠加）。
- **注意**：注释称 `setEnabled(true)`「需刷新以重建场景」——已注入的 shader/材质不会因关闭而还原，关闭只停止后续钩子。人工验证时需刷新对比画面。

## TC-17 开始界面暂停时间与 bootGame（P1 · AUTO-L2 + MANUAL）

- **前置**：页面刚加载、`#startScreen` 可见。
- **步骤**：`init()` 后检查 `renderSlots()` / `renderSettings()` / `initCalendar()` 已执行；`newSlot(1)` → `startGame()` → `bootGame()`；检查 `F.ready`、`#sceneLoading.hidden`、`requestAnimationFrame(loop)`、`gameBooted` 幂等（二次 `startGame()` 走 `refreshAll()` 不重复绑定事件）。
- **预期**：`init()` 从 `SLOT_ACTIVE_KEY` 恢复 `activeSlot`（1..3）但不直接开局；`bootGame()` 中 `ensureDaily()`、`buildScene()`/`buildRod()` 异常被 catch 并写 `#sceneLoading`；`F.ready` 时才隐藏 loading；`loop` 只在 `currentTab==='fish'` 调 `renderScene`，`busyUI()` 时不推进 `S.dayT`。
- **实测**：F.ready=true、renderer=true、bootGame=function、menuOpen=false。二次启动幂等性待人工。

## TC-18 F3 调试 HUD（P3 · MANUAL）

- **前置**：桌面浏览器，游戏运行中。
- **步骤**：按 F3 两次，观察 `#ggDebugHud` 的显示/隐藏与 400ms 刷新。
- **预期**：显示 FPS、`DPR: current → target`、WebGL 版本与渲染器（截取 26 字符）；默认不显示、不影响正常游戏；`e.preventDefault()` 阻止浏览器默认行为。

---

## 覆盖映射（GDD 关键路径）

| 关键路径 | 已覆盖（不崩/可恢复层面） | 未覆盖（待 Playtest） |
|---|---|---|
| 抛竿 → 咬钩 → 收线 → 上鱼 | TC-09/10/11/17 场景与模型链路 | 完美抛竿金色区间、张力缓释、连击手感 |
| 上鱼 → 放入展缸 → 门票结算 | TC-12 展缸 3D 链路 | 繁荣度/门票倍率数值、7 缸规则 |
| 第 5 天神秘海域 → 黑杰克 BOSS | TC-01/02 脚本完整性 | 21 点规则、伤害公式、三心制 |
| 存档 → 退出 → 恢复 | TC-03/04/05/14 | 跨天跨设备长时存档、容量上限 |
| 低端机/后台/无 WebGL | TC-07/08/14/15 | 真机帧率、发热、上下文真实丢失 |

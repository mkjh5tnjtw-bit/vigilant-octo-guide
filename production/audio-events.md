# 《深渊低语》音频事件清单与实现策略

> Phase 6 · T-63 · audio-director（阮和鸣） · 评审强度 lean
> 姊妹文档：`production/audio-direction.md`（基调 / 调色板 / 场景对应 / 音量原则）
> 前提：**当前零音频实现**（见 direction §0），本清单为「从零接入」的目标态事件表，全部基于代码中真实存在的函数与 DOM 钩子，非臆造

## 0. 命名约定与优先级

**事件 ID 约定**：`aw.<域>.<动作>[.<变体>]`，全小写点分；全局 API 为 `AW.play(id, opts)` / `AW.setScene(name)` / `AW.setMuted(bool)` / `AW.unlock()`。
（与现有 `window.__PERF__` / `REAL` / `ARTFX` 一样为单个短全局对象，符合经典脚本全局共享风格。）
变体通过 `opts` 传入（如 `{ qi: fish.qi, big: fish.big }`），不为每个变体新增 ID。

| 优先级 | 含义 | 并发行为 |
|---|---|---|
| **P0** | 关键玩法/叙事信号，必须听到 | 永不抢占；触发时 duck 氛围床；无冷却（但同 ID 150 ms 去重） |
| **P1** | 重要状态变化 | 可抢占 P2/P3；冷却 80 ms |
| **P2** | 结果反馈 / 奖励 | 可抢占 P3；冷却 120 ms |
| **P3** | UI / 装饰 | 最先被抢占；冷却 60–200 ms |

**同发语音上限**：桌面 12、移动 8（`matchMedia('(max-width: 768px)')` 或 `navigator.hardwareConcurrency <= 4` 判定）。超限按低优先级先停（`gain` 20 ms 斜坡后 `stop()`），**不排队**——延迟的音效比丢失的音效更糟。持续音（氛围床 3 条 + 收线循环 1 条）常驻，不计入抢占池。

## 1. 可复用合成原语（`aw-core.js`，零素材）

| 原语 | 结构 | 典型参数 |
|---|---|---|
| `tone(o)` | `OscillatorNode` → `BiquadFilter(lowpass)` → `Gain(ADSR)` → bus | `f0/f1` 线性/指数扫频，10 ms attack 防爆音 |
| `noise(o)` | 复用 2 s 单声道白噪 `AudioBuffer` → `BiquadFilter(bandpass/lowpass)` → `Gain(ADSR)` | 随机 `offset` 起播避免重复感；`Q` 0.7–6 |
| `plop()` | `tone(420→90 Hz, 90 ms)` + `noise(lowpass 1.2 kHz, 40 ms)` | 落水 / 入缸 / 浮标 |
| `creak()` | `noise(bandpass 300→900 Hz 扫频, 180–400 ms)` | 竿身 / 鱼线张力 |
| `flick()` | `noise(highpass 1.5 kHz, 12 ms)` + `tone(triangle 700 Hz, 25 ms)` | 卡牌 / UI 点击 |
| `whisper()` | 2 × `sine`（失谐 0.4 Hz）+ `noise(bandpass 350 Hz Q=4)`，2–4 s 慢包络 | 低语动机 / 神秘海域 |
| `thud()` | `tone(sine 120→55 Hz, 220 ms)` + `noise(lowpass 700 Hz, 60 ms)` | 断线 / 扣心 / BOSS 受击 |
| `chime(qi)` | `tone(sine, 1 f0 + 1 五度, 300 ms)`，f0 随品质档位 440→880 Hz | 上鱼弹窗 / 品质区分 |

噪声 Buffer 在 `unlock()` 时生成一次（2 s × 48 kHz × 4 B ≈ **384 KB**），之后所有 `noise()` 共享并随机取偏移。所有一次性节点 `stop()` 均显式排程，`onended` 中 `disconnect()`，杜绝节点泄漏。

## 2. 事件清单

### 2.1 钓鱼流程（`scene/scene.js`、`scene/interact.js`、`game/daily.js`、`core/autosave.js`）

| 事件 ID | 触发点（真实函数） | 类型 / 优先级 | 触发时机与变体 | 程序化合成思路 |
|---|---|---|---|---|
| `aw.fishing.charge` | `beginCharge()` / `updateFP()` charging 分支 | 连续 / P2 | `fp.charging` 时启动单条持续音，随 `fp.power` 调 `bandpass` 截止 300→900 Hz 与增益；金色区间（0.70–0.86）叠极轻 `tone` 泛音 | `noise(bandpass)` 单常驻声，参数自动化，**不每帧生成节点** |
| `aw.fishing.cast` | `startCast(power, perfect)`（`releaseCast()` / `interact.js:40` 轻点水面） | 一次 / P1 | 松手瞬间；`perfect` 变体加一层上行泛音，`power` 决定扫频长度 0.18→0.4 s | `noise(bandpass 900→300 Hz)` 挥竿声 + `tone(180→120 Hz)` 鱼线离手 |
| `aw.fishing.cast.plop` | `updateFP()` 中 `fp.state: casting → waiting`（`fp.t > 0.62`） | 一次 / P2 | 浮标落水，与 `cast` 间隔约 620 ms | `plop()` + 极轻 `noise(lowpass 600 Hz)` 水花尾 |
| `aw.fishing.bite` | `startBite()` → `hookFx(fish)` | 一次 / **P0** | 咬钩瞬间，全项目最关键的"注意力"信号；变体按 `fish.big / giant / hidden` 与 `ratio = fish.struggle / rodAtk()` 分 3 档（<0.28 碾压 / 0.28–1.2 常规 / >1.2 巨物） | `thud()` 低频拽线 + `noise(bandpass 500 Hz, 60 ms)` 顿感 + `tone(600 Hz, 30 ms)` 提示；巨物档叠 `creak()` 与失谐音簇 |
| `aw.fishing.reel` | `fp.state==='biting' && fp.holding`（`updateFP`） | 连续 / P1 | 按住时启动、松开时 80 ms 淡出；速率/亮度随 `fp.charge`、`fp.tension` 自动化 | 单条循环噪声脉冲串（棘轮感），`playbackRate` 与 `bandpass` 截止随张力上抬 |
| `aw.fishing.tension.warn` | `updateTensionUI()` 跨越 0.6 / 0.82 阈值 | 一次 / P1 | 仅**跨越阈值**时触发，非每帧；与 `updateTensionGlow()` 的颜色分级（绿→黄→红）同步 | `creak()` 短促版，0.82 档音高 +20%、增益 +30% |
| `aw.fishing.surge` | `updateFP()` 中 `fp.surgeT <= 0`（同时加 `surge` class） | 一次 / P2 | 与视觉涟漪同帧 | `noise(lowpass 800 Hz, 90 ms)` 一记暗涌 |
| `aw.fishing.linebreak` | `lineBreak()` | 一次 / **P0** | 断线；之后 180 ms 近静默再回床 | `thud()` + `noise(highpass 1.2 kHz, 25 ms)` 崩断瞬态 + `tone(300→70 Hz)` 松脱 |
| `aw.fishing.escape` | `escapeFish()` | 一次 / P1 | 收线太慢脱钩 | 弱化 `plop()` + 下行 `tone(400→160 Hz)`，比 `linebreak` 轻 |
| `aw.fishing.land` | `landFish()` | 一次 / **P0** | 上鱼；变体按 `fish.qi`（5 档品质）/ `fish.giant` / `fish.hidden` / `ratio` 险胜档 | `plop()` 出水 + `chime(qi)` 品质泛音（传说档叠一层五度），险胜档（`ratio>1.2`）加 `creak()` 收尾；整体 ≤ 500 ms，迅速回归静谧 |
| `aw.catch.open` | `showCatch(fish)` | 一次 / P2 | 弹窗出现（`landFish()` 后 420 ms），变体 `fish.qi` | 轻 `chime(qi)` 单音 + `noise(lowpass 2 kHz, 30 ms)` 玻璃揭幕感 |
| `aw.catch.sell` | `#catchTake.onclick`（`scene.js:1894`） | 一次 / P2 | 卖出入账 | 两枚短 `tone(triangle 880/1320 Hz, 40 ms)` 硬币轻响，不做"金币雨" |
| `aw.catch.keep` | `#catchKeep.onclick` → `tank.push(fish)`（`scene.js:1910`） | 一次 / P2 | **入缸** | `plop()` + 3 个随机错开的上行气泡 `tone(200→500 Hz, 60 ms)`；与展缸场景的闷感一致（`lowpass 1.5 kHz`） |

### 2.2 水族馆 / 展缸（`scene/boss3d.js`、`scene/tankdecor.js`、`scene/interact-boss.js`）

| 事件 ID | 触发点 | 类型 / 优先级 | 触发时机与变体 | 程序化合成思路 |
|---|---|---|---|---|
| `aw.tank.open` | `openTank(i)` | 场景切换 / P2 | 进入展缸 3D 参观；`AW.setScene('tank')`，1.2 s 交叉淡化 | 无独立 SFX，仅氛围床 `lowpass → 400 Hz` 与混响发送量提升 |
| `aw.tank.close` | `#tankClose.onclick` / 遮罩点击（`core/autosave.js:31-34`） | 场景切换 / P3 | `AW.setScene('fishing')` | 无独立 SFX |
| `aw.tank.upgrade` | `#tankUp.onclick`（`tankdecor.js:212`） | 一次 / P2 | 展缸扩容成功 | `chime(2)` 上行两音 + 轻 `flick()` |
| `aw.tank.focus` | `interact-boss.js` `pick()` 命中 `hits.length` | 一次 / P3 | 点缸里的鱼聚焦 | 单个气泡 `tone(300→620 Hz, 70 ms)` |

### 2.3 神秘海域 / 黑杰克 BOSS（`scene/scene.js`、`scene/render.js`、`game/daily.js`、`core/autosave.js`）

| 事件 ID | 触发点 | 类型 / 优先级 | 触发时机与变体 | 程序化合成思路 |
|---|---|---|---|---|
| `aw.sea.prompt` | `showSeaPrompt()`（每 `SEA_EVERY=5` 天，`advanceDay()`） | 一次 / **P0** | 谜雾弹窗出现，对应 `index.html:224`「奇怪的声音」；**低语动机首次浮现** | `whisper()` 3 s 慢起慢落 + 氛围床短暂 duck；不做 jump scare |
| `aw.bj.enter` | `bjEnter(bossIdx)` via `#seaGo.onclick` | 场景切换 / **P0** | `BJ.on = true`、BOSS 弹窗出现；`AW.setScene('boss')`，0.6 s 快速交叉淡化 | 小二度失谐音簇淡入 + 心跳脉冲启动；叠一层极轻 `thud()` 落座 |
| `aw.bj.deal` | `bjStartRound()` / `draw()` 发牌 | 一次 / P2 | 每手发牌；一次最多 4 张，**错开 60 ms** 而非齐发 | `flick()`（复用于 `bjHit`），庄家暗牌可用更低 `lowpass` 变体 |
| `aw.bj.hit` | `bjHit()` / `#bjHit.onclick` | 一次 / P1 | 要牌；`v===21` 时叠一层上行 `tone` | `flick()` + 21 点变体 `tone(520→780 Hz, 120 ms)` |
| `aw.bj.stand` | `bjStand()` | 一次 / P2 | 停牌 | `noise(lowpass 900 Hz, 80 ms)` 落定感 |
| `aw.bj.double` | `bjDouble()` | 一次 / P1 | 加倍 | `flick()` + `thud()` 弱化版（下注重量） |
| `aw.bj.raise` | `bjRaise()` | 一次 / P1 | 加注 | 单次心跳脉冲提前触发 + 低音簇增益 +3 dB |
| `aw.bj.bust` | `bjHit()` 中 `v > 21` 且未被 `soft` 技能抵消 | 一次 / P1 | 爆牌 | 下行失谐 `tone(330→110 Hz, 300 ms)`，与 `lose` 区分 |
| `aw.bj.skill` | `#skPeek / #skPre / #skA / #skSplit` onclick（`render.js:140-143`） | 一次 / P2 | 技能发动 | `noise(bandpass 1.8 kHz Q=3, 140 ms)` 微光扫过，4 技能共用一个 ID |
| `aw.bj.win` | `bjResolve()` `res==='win'` → `bjDamage()` / `popDamage()` | 一次 / **P0** | 造成伤害；`h.doubled` / `BJ.raised` 变体增益 ×1.3 | `thud()` 冲击 + `tone(160→80 Hz)`；与 `popDamage()` 的 `-N` 跳字同帧 |
| `aw.bj.lose` | `bjResolve()` `lostHearts > 0` → `camShakeBoss()` | 一次 / **P0** | 扣心（加注时 −2）；`BJ.hearts` 变体：剩 1 心时低语密度上升 | `thud()` 闷击 + `whisper()` 0.8 s 短版；留 200 ms 静默 |
| `aw.bj.push` | `bjResolve()` `res==='push'` | 一次 / P3 | 平局 | 极轻 `tone(400 Hz, 90 ms)` 中性音 |
| `aw.bj.end.win` | `bjEnd(true)` | 一次 / **P0** | 击破 BOSS；`BOSS 标本送入陈列缸` | 音簇消解为单音 → `chime(4)` 克制版 → **3 s 淡出到静默**，兑现「海域变得平静了些许…」；**不做胜利号角** |
| `aw.bj.end.lose` | `bjEnd(false)` | 一次 / **P0** | 三心耗尽 | 下行 `tone(90→60 Hz, 1.2 s)` + 噪声洗流渐弱至静默 |
| `aw.bj.leave` | `bjLeave()` / `#bjBack.onclick` | 场景切换 / P2 | 撤退或离开，1.2 s 交叉淡化回 `fishing` | 无独立 SFX；心跳与低语簇淡出 |

### 2.4 UI / 系统（`core/utils.js`、`core/storage.js`、`game/daily.js`、`ui/settings.js`）

| 事件 ID | 触发点 | 类型 / 优先级 | 触发时机与变体 | 程序化合成思路 |
|---|---|---|---|---|
| `aw.game.start` | `startGame()`（由 `enterSlot()` / `newSlot()` 点击触发） | **解锁点** / P1 | 首次进入游戏；同时 `AW.unlock()`、`AW.setScene('fishing')` | 一层 1.2 s 氛围床淡入，无 SFX |
| `aw.game.home` | `#homeTab.onclick`（`daily.js:100`） | 场景切换 / P2 | 回开始界面 | `AW.setScene('menu')` 1.2 s 淡出 |
| `aw.ui.click` | **全局委托** `document.addEventListener('click', …)` + `e.target.closest('button')` | 一次 / P3 | 覆盖顶栏按钮、tab、设置/说明弹窗按钮、日历导航、存档按钮、升级按钮等 **20+ 处 onclick，零逐点改动**；200 ms 冷却 | `flick()` 最低增益版（0.08） |
| `aw.ui.tab` | `activateTab(name)` | 一次 / P3 | 切页；与 `ui.click` 同帧时由冷却去重 | 极轻 `noise(lowpass 2 kHz, 30 ms)`；非钓鱼页时氛围床 −3 dB |
| `aw.ui.toggle` | `ui/settings.js` `[data-set]` onclick | 一次 / P3 | 设置开关切换 | `ui.click` 基础上叠一枚 `tone(660/440 Hz, 50 ms)`（开/关变体） |
| `aw.ui.banner` | `banner(text, kind)`（`core/utils.js:65`） | 一次 / P2 | `kind` 变体：`warn` 低沉 / `gold` 明亮 / `cool` 中性 | 单 `tone` 短音（f0 220/660/440 Hz），**受 `SETTINGS.effects` 门控**，与横幅一致 |
| `aw.day.advance` | `advanceDay()` | 一次 / P2 | 每 60 秒过天；`wx()` 天气变体 | 0.6 s 噪声洗流渐变（新天气的滤波参数）+ 轻 `tone`；避免每日"叮"式提示造成疲劳 |
| `aw.tank.bubble` | 展缸场景 Tick（低频随机） | 一次 / P3 | 仅 `setScene('tank')` 时，2–6 s 随机间隔 | 单个 `plop()` 弱化气泡；由 AW 自身定时器驱动，不侵入 `renderTank()` |

### 2.5 明确**不发声音**的事件（防噪声明）

`save()` 自动存档（每 6 s）、`loop()` / `renderScene()` 每帧、`updateTop()`（0.25 s）、`pointermove` / `bindOrbit` 拖拽缩放、`wheel`、双击复位、`toast()`（高频）、`hintMap()` / `#fishHint` 文本变化、`TIPS` 气泡悬停（`ui/bubbles.js`）、`renderCalendar()` 内日历格点击（已由 `ui.click` 覆盖）、`addRipple()` / `addSplash()` 纯视觉特效。

> 原则：音频只标记**状态跃迁**，不标记**连续过程或重复刷新**。

## 3. 混音说明

总线结构、gain 数值、ducking 与响度原则见 `audio-direction.md` §5；此处补充事件侧规则：

- **优先级抢占**：`AW.play()` 先查同 ID 冷却 → 查当前活跃一次性语音数 → 超限则从最低优先级中挑最老的一条，20 ms 淡出后停止。
- **P0 duck**：`aw.fishing.bite` / `aw.fishing.linebreak` / `aw.fishing.land` / `aw.sea.prompt` / `aw.bj.*` P0 触发时，`amb.gain` 250 ms 内降到 0.30×，400 ms 回弹；连续 P0（如 `bj.win` 紧接 `bj.lose`）用 `cancelScheduledValues` 避免增益叠加。
- **静默窗口**：`lineBreak()` / `bj.end.lose` / `bj.lose` 之后 180–300 ms 内拒绝 P2/P3 事件，仅放行 P0。
- **场景互斥**：`setScene()` 保证同一时刻只有一套氛围床与心跳，UI 与玩法音效不随场景切换而中断（短音允许自然收尾）。
- **无 3D 定位**：全部单声道静态像；事件不使用距离衰减与 `PannerNode`（论证见 direction §6）。

## 4. 实现策略（lean，可直接落地）

### 4.1 接入点：非侵入式包装层

沿用项目已有的增强层惯例（`art/` 包装 `buildScene`/`buildFishModel`/`renderScene`，`realistic/` 用 `REAL` 钩子注册，`engine/` 暴露 `window.__PERF__`）。**推荐零改动游戏逻辑**的方案：

| 改动 | 内容 |
|---|---|
| 新增 `audio/aw-core.js` | `AW` 对象：单 `AudioContext`、总线、limiter、噪声 Buffer 复用、合成原语、语音池/抢占/冷却、场景状态机、独立 `requestAnimationFrame` tick（约 20 Hz 读 `S`/`fp`/`BJ`/`menuOpen`/`SETTINGS`）、`visibilitychange` 挂起 |
| 新增 `audio/aw-events.js` | 装载时**包装全局函数**（`startCast`、`startBite`、`landFish`、`lineBreak`、`escapeFish`、`showCatch`、`bjEnter`、`bjStartRound`、`bjHit`、`bjStand`、`bjDouble`、`bjRaise`、`bjResolve`、`bjEnd`、`bjLeave`、`advanceDay`、`activateTab`、`banner`、`startGame`、`openTank` 等），包装体内调用原函数后 `AW.play(...)`；再装全局 `click` 委托与 `#catchTake`/`#catchKeep`/`#seaGo`/`#homeTab` 等少量委托 |
| `index.html` | 在 `realistic/real-orchestrator.js`（:310）之后追加两行 `<script src="audio/aw-core.js"></script>`、`<script src="audio/aw-events.js"></script>`。**必须最后加载**：经典脚本全局 `function` 可重新赋值，包装须在原定义完成后执行；`const S/fp/BJ/SETTINGS` 位于全局词法环境，后续脚本可直接按名读取 |
| `core/state.js:13` | `DEFAULT_SETTINGS` 增加 `sound:true`（**必须**，否则 `loadSettings()` 会丢弃该键） |
| `ui/settings.js` | `SETTING_DEFS` 增加 `{ key:'sound', icon:'🔊', name:'声音', desc:'氛围音与游戏音效（首次点击后启用）' }`；`applySettings()` 增加 `if(window.AW) AW.setMuted(!SETTINGS.sound)` |

**为什么用包装而非逐函数插桩**：`scene/scene.js` 有 2289 行、事件点 30+ 处，逐点插入会污染写实层已依赖的函数引用，且与 `docs/ARCHITECTURE.md`「增强层解耦点」的既有做法相悖。包装层还满足「关闭优化：不加载 `engine/` 下的脚本即可」的同款可开关性——删掉两行 `<script>` 即完全回到无声现状，`AW` 缺席时所有调用点用 `if(window.AW)` 保护。

> 需要帧级参数（`fp.power` / `fp.tension` / `fp.charge`）的连续音，由 `AW` 独立 rAF tick 读取全局状态自行调参，**不包装 `updateFP()` / `loop()`**，避免动主循环。这与 `engine/perf.js` 的独立采样循环同构。

### 4.2 懒加载与用户手势解锁

1. `aw-core.js` 装载时**不创建 `AudioContext`**（`AW.ctx = null`），只定义 API；零启动开销、零自动播放警告。
2. `AW.unlock()` 只在用户手势内调用：`startGame()` 包装体（`enterSlot`/`newSlot` 皆是 click 回调）为首选；另加一次性兜底 `document.addEventListener('pointerdown'|'keydown', unlock, {once:true})`。
3. `unlock()`：`new (window.AudioContext || window.webkitAudioContext)()` → `ctx.resume()`（iOS Safari 必需）→ 建总线 + 生成 384 KB 噪声 Buffer → `setScene()` 淡入。解锁前的 `AW.play()` 一律**丢弃不排队**。
4. `visibilitychange` 隐藏时 `master` 120 ms 淡到 0 并 `ctx.suspend()`；回到前台时若 `ctx.state !== 'running'`，在下一次手势的 `unlock()` 里 `resume()`（不主动 resume，避免浏览器策略警告）。`core/autosave.js` 已有 `visibilitychange` 保存钩子，两套监听互不干扰。

### 4.3 可访问性与静音开关

- 设置面板「🔊 声音」开关复用现有 `saveSettings()` / `SETTINGS_KEY`，与「震动反馈」「屏幕特效」并列；`applySettings()` 中 `AW.setMuted()` 用 120 ms 增益斜坡，无爆音、无重载。
- 默认 `sound:true` 但**解锁前完全静默**——不制造"一进页面就响"的惊吓；可在开始界面 `.start-tip` 追加一句「点击存档开始后启用声音」。
- 静音时 `AW.play()` 直接短路（不创建节点），并在隐藏时挂起 context，省电省 CPU。
- **不引入纯听觉信息**：所有 P0 事件均已有 `banner`/`edgeFlash`/`buzz`/`addSplash`/`camShakeBoss` 对应物；音频是冗余强化。遵循 `production/accessibility-tier.md` 的 **Standard** 口径（音频提供音量控制），并沿用它对新增 UI 组件的 `aria-*`/焦点可见要求：若后续加顶栏快捷 🔇 按钮，须为 `<button aria-label="关闭声音" aria-pressed="…">` 并键盘可达。lean 阶段先只做设置面板开关。
- 可选（非本阶段）：`prefers-reduced-motion` 命中时降低 `aw.ui.banner` 与冲击类增益，与视觉减少动效保持一致。

### 4.4 性能注意事项

| 项 | 预算 / 做法 |
|---|---|
| `AudioContext` | 全局 1 个；不随 `buildScene()` / `refreshAll()` 重建（`core/storage.js:147` 会重跑 `buildScene()`） |
| 内存 | 噪声 Buffer 384 KB 一次性；**无音频文件、无解码、无网络请求**，符合零外部素材依赖 |
| 同发语音 | 一次性语音 ≤12（桌面）/ ≤8（移动）；持续音 ≤4（氛围床 2 osc + 1 噪声、收线循环 1）；超限优先级抢占 |
| 节点生命周期 | 所有 `OscillatorNode`/`BufferSource` 显式排程 `stop()`，`onended → disconnect()`；持续音用参数自动化而非反复新建 |
| CPU | 独立 tick 20 Hz 读状态 + 参数自动化；不进 `loop()`、不进 `renderScene()`、不占 WebGL 帧预算；无 draw call |
| 后台 | `document.hidden` 时 suspend，与 `engine/perf.js` 后台节能策略一致 |
| 移动端 | 60 Hz 高通 / 9 kHz 低通、单声道、limiter 防削波；低频体感交给已有 `buzz()`（`SETTINGS.vibrate`） |
| 不采用 | `<audio>` + 外部文件（违反工程约束）、`THREE.Audio`/`PositionalAudio`（耦合渲染对象树，见 direction §6）、任何音频中间件 CDN / 构建工具 |

## 5. 渐进落地与验收

| 阶段 | 范围 | 验收 |
|---|---|---|
| **S0 最小可听（推荐先做）** | `aw-core.js` + 6 个事件：`aw.game.start`、`aw.ui.click`、`aw.fishing.bite`、`aw.fishing.land`、`aw.catch.keep`、`aw.sea.prompt`；氛围床仅 `fishing` / `menu` | 点击存档后 `AW.ctx.state === 'running'`；设置开关可静音；无 JS 错误；移动端同发 ≤8 |
| **S1 全量事件** | `aw-events.js` 补齐 §2 清单；`setScene` 四态；P0 ducking 与抢占 | 逐一走一遍 `production/accessibility-matrix.md` / T-60 回归路径，确认事件与视觉反馈同帧、无重复音、无节点堆积（长跑 10 分钟后 `AW.voices` 归零） |
| **S2 打磨（可选）** | 5 海域 / 天气驱动滤波变体、`BJ.hearts`/`BJ.hp` 动态层级、程序化 IR 玻璃混响、方向选项 B 的三音动机 | 主观一致性回归：仍满足 direction §1 的「深海 / 写实 / 静谧」，未出现科幻音色与旋律疲劳 |

**风险与待核对**（经主理人转 engineering-lead）：
1. 经典脚本全局函数重赋值在严格模式 / 未来若改 ESM 时失效——当前 `docs/ARCHITECTURE.md` 明确为经典脚本，风险低；若工程化改造需同步改为显式事件总线。
2. `refreshAll()` 会重建 `F` 场景但不会重建 `AW`；包装层装载一次即可，须确认无重复绑定。
3. `AW` 独立 rAF tick 与 `engine/perf.js` 的采样 tick 并存，二者均不侵入主循环；建议在 F3 调试面板加一行 `voices/ctx.state`（属 engineering-lead 范围，需其确认）。

**待用户审批**：direction §8 的听觉方向选项（推荐 A 静谧写实）、默认音量档位、`aw.ui.click` 是否需要（部分用户偏好纯静谧、无 UI 音）。

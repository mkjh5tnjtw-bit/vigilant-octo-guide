# 《深渊低语》音频方向与调色板

> Phase 6 · T-63 · audio-director（阮和鸣） · 评审强度 lean
> 事实依据：`index.html`、`main.js`、`core/`、`game/`、`scene/`、`ui/`、`engine/`、`realistic/`、`assets/`、`docs/`
> 姊妹文档：`production/audio-events.md`（事件清单 + 混音 + 实现策略）

## 0. 现状结论（先决事实）

**项目当前完全没有音频实现，本任务是「从零接入音频」，不是打磨。**

| 核查项 | 结论 |
|---|---|
| 游戏逻辑中的 `AudioContext` / `OscillatorNode` / `createGain` / `decodeAudioData` / `new Audio()` / `.play()` / `playSound` / `bgm` / `sfx` | **0 处**（排除 `vendor/`、`legacy/` 后全库检索） |
| `<audio>` 标签、`assets/audio/` 目录、音频文件 | **无**；`assets/` 下仅 `css/style.css` |
| 唯一与"声音"相关的字面量 | `index.html:224` 叙事文案「发现了一片神秘海域，里面有一些奇怪的声音…」——纯文本伏笔，无音频 |
| `vendor/three.min.js` 与 `legacy/index-v1-*.html` | 含 `THREE.AudioContext` / `Audio` / `AudioLoader` / `AudioListener` / `PositionalAudio` / `AudioAnalyser` **类定义**，属引擎库代码；游戏逻辑从未实例化这些类（无 `THREE.AudioListener` / `new THREE.Audio` 调用）。是**潜在能力，不是实现** |
| 现有反馈通道 | 全为视觉 / 触觉：`buzz()`（`SETTINGS.vibrate` 门控）、`shakeUI()`、`edgeFlash()`、`banner()`、`toast()`、`camShake()`、`addSplash()`、`addRipple()`（`core/utils.js`、`scene/scene.js`）。**听觉通道完全缺失**，与 `production/accessibility-tier.md`「无非视觉反馈通道」判定一致 |
| 设置体系 | `core/state.js:13` `DEFAULT_SETTINGS = { vibrate, effects, autoSave, dayTimer }`；`loadSettings()` 只读取 `DEFAULT_SETTINGS` 中已有的键（:20）。**新增音频开关必须同步扩 `DEFAULT_SETTINGS`**，否则刷新后设置丢失 |

**工程约束**：零外部素材依赖、无构建工具、经典脚本按 `index.html` 顺序同步加载、全局作用域共享。因此音频方案必须是**纯 WebAudio 程序化合成**（Oscillator / 噪声 Buffer / Biquad / Gain / 可选程序化 IR Convolver），不得引入 `.mp3/.ogg/.wav`、`<audio>` 标签或音频中间件 CDN。

## 1. 情绪锚点

**深海 · 写实 · 静谧**。三个词各自约束具体听觉决策：

- **深海**：低重心、慢呼吸、被水吸收过的高频。噪声一律经低通，混响偏"水体/玻璃"而非"大厅"；声音来自远处与下方，不来自屏幕前。
- **写实**：对齐 v2.1 写实渲染层（`realistic/`：Gerstner 波、大气散射、物理玻璃、鳞片、焦散）。声音材质取**水、木、鱼线、气泡、玻璃、卡片**等真实物理意象，**禁止科幻霓虹音色**（明亮 supersaw、扫描线音效、激光 ping、电音鼓组）——那是已被替换的 `art/` v2.0 科幻层的调性，会与画面直接冲突。
- **静谧**：静默是默认态，声音是事件。不做旋律循环 BGM：一天 60 秒（`DAY_LEN=60`）、每 6 秒自动存档、长期挂机钓鱼，任何可辨识的循环旋律都会快速产生疲劳。以**缓慢演化的生成式氛围床**（无接缝、无节拍）+ **事件驱动 SFX** 取代。

**听觉身份 = "低语"**。标题《深渊低语》与 `index.html:224`「奇怪的声音」是同一伏笔：一对轻微失谐的低频正弦 + 带通滤波噪声缓慢起伏，构成可复用的 `whisper()` 动机。它只在**神秘海域 / BOSS 相关事件**出现，作为叙事钩子；击破 BOSS 后（`bjEnd(true)`「海域变得平静了些许…」）该动机短暂消解——用声音兑现文案。

**情感曲线**（对齐游戏循环）：

```
菜单(极简) → 海面钓鱼(稀疏/明亮) → 咬钩(注意力收拢) → 收线张力(渐强/滤波开)
→ 上鱼/入缸(短促奖赏, 迅速回归静谧) → 每 5 天神秘海域(低语首次浮现)
→ BOSS(压迫/幽闭/心跳) → 胜负(一次性释放) → 回归海面(更空、更静)
```

## 2. 声音调色板

| 层 | 材质 | 合成来源 | 频段 | 禁用 |
|---|---|---|---|---|
| 底层床 | 低频失谐双音 + 粉噪"水面洗流" | 2 × `sine`（失谐 0.3~0.6 Hz）+ 复用噪声 Buffer → `lowpass` 220–900 Hz，截止频率由慢 LFO（0.03–0.08 Hz）调制 | 80–900 Hz | 可辨识旋律、鼓点、循环接缝 |
| 低语 | 失谐低音 + 窄带噪声气流 | `whisper()`：sine 对 + `bandpass` 噪声，2–4 s 缓慢包络 | 90–700 Hz | 人声采样、可懂语义（保持"听不清"） |
| 水 | 落水、涟漪、气泡、玻璃 | `plop()` 快速下滑 sine（420→90 Hz）+ 短噪声；气泡用上行 sine + 轻微 `bandpass` | 120 Hz–4 kHz | 明亮电子水滴音 |
| 机械/物理 | 鱼线绷紧、竿身吱嘎、收线棘轮 | `creak()` 窄带噪声 + 缓慢 `bandpass` 扫频；`reel` 循环短噪脉冲串 | 300 Hz–3 kHz | 金属科幻滑音 |
| 卡牌/UI | 纸牌弹动、界面轻点 | `flick()` 5–20 ms 噪声瞬态 + 低增益三角波 | 800 Hz–6 kHz | 8-bit 方波、卡通 boop |
| 冲击 | 断线、扣心、BOSS 受击 | `thud()` 下滑 sine + 噪声瞬态 + 180 ms 后的短静默 | 60 Hz–2 kHz | 爆炸/管弦乐重击 |

**统一着色**：所有总线经 `highpass 60 Hz`（手机扬声器下切保护）与 `lowpass 9 kHz`（水下质感）；氛围/UI 总线再叠 `lowpass 4–6 kHz`。BOSS 心跳脉冲用 78 Hz + 156 Hz 谐波，保证手机上仍能感知。

## 3. 三处场景的对应关系

| 场景 | 状态判定（真实代码） | 氛围床 | 特征层 | 动态随动 |
|---|---|---|---|---|
| **开始界面 / 菜单** | `menuOpen === true`（`core/storage.js:47`），`#startScreen` 可见 | 单低音 + 极轻噪声洗流，比游戏内低 6 dB，近静默 | 无低语 | 无 |
| **海面钓鱼** | `currentTab === 'fish'` 且 `!menuOpen`；`S.map`、`S.wx` | 失谐双音（随海域 98 → 82 Hz）+ 低通噪声水面洗流 | 稀疏随机水滴（慢定时器，非每帧）、风 | `applyLook(S.map, true)`（`game/daily.js:45`）→ 5 张地图由浅入深：低通截止 900→220 Hz、噪声量递增、音高下移；`wx()` 晴天截止 +200 Hz / 雨天噪声密度增 / 雾天截止 −200 Hz；`fp.tension` ≥0.6 时截止上抬 +300 Hz、加轻微失真感（谐波） |
| **水族馆展缸** | `#tankOverlay` 非 hidden、`openTank(i)` | 同一床但 `lowpass 400 Hz`（隔玻璃的闷感） | 气泡上行音、水泵低频嗡鸣；可选 0.5 s 程序化 IR 的短混响发送（玻璃/室内） | 整体比钓鱼低 3 dB；`TV.focus` 命中鱼时单个气泡 tick |
| **黑杰克 BOSS** | `BJ.on === true`（`bjEnter()`） | 底层床 −6 dB，低通再收窄；加入小二度失谐音簇 | 心跳脉冲（约 1.6 s 一次）、`whisper()` 移到前景 | `BJ.hearts` 3→1：心跳间隔缩短、音簇失谐加大；`BJ.hp` 接近 0 时低语密度增；`bjEnd(true)` 后音簇消解为单音并 3 s 淡出至静默 |

**切换方式**：一律 `GainNode` 交叉淡入淡出，不做硬切。常规场景 1.2 s，`bjEnter()` 0.6 s（压迫感需要更快），`bjEnd` 3 s（平静感需要更慢）。`activateTab()` 切到非钓鱼页时**只降氛围床、不新增床**，避免多床叠加。

## 4. 动态层级

| 层级 | 进入条件 | 处理 |
|---|---|---|
| L0 菜单 | `menuOpen` | 仅极简床 |
| L1 探索 | 钓鱼 / 水族馆 | 主氛围床 + 场景特征层 |
| L2 张力 | `fp.state === 'biting'` | 收线循环音开启，氛围床 −3 dB，滤波随 `fp.tension` 上抬 |
| L3 BOSS | `BJ.on` | 交叉淡出 L1，启用心跳 + 低语簇，UI 总线 −3 dB |
| L4 高潮 | `bjEnd(win)` / `landFish()` 稀有以上 | 一次性释放，随后 180 ms 静默再缓慢回到 L1/L3 |

层级由 `AW` 的独立 `requestAnimationFrame` tick 以约 20 Hz 读取 `S` / `fp` / `BJ` / `menuOpen` 自行判定，**不侵入 `loop()`**（`core/storage.js:49`）。

## 5. 音量与混音原则

总线结构（单 `AudioContext`、单主链）：

```
destination
└─ master   Gain 0.70  （静音 → 0，120 ms 斜坡）
   └─ limiter  DynamicsCompressor (threshold -10 dB, knee 6, ratio 8, attack .004, release .18)
      ├─ amb   Gain 0.55   氛围床 / 低语 / 心跳
      ├─ sfx   Gain 0.85   玩法事件
      └─ ui    Gain 0.35   UI 反馈
                    └─ reverbSend (可选, 程序化 IR Convolver) ← amb/sfx 按事件少量发送
```

1. **峰值目标 ≤ −6 dBFS**，瞬态余量交给 limiter；任何合成原语的输出增益在 0.05–0.6 之间，禁止满幅叠加。
2. **静谧优先**：氛围床常态比 UI 低 ≥ 18 dB；UI 永远不掩盖 P0 事件。P0 触发时 `amb` 在 250 ms 内压到 0.30×，之后 400 ms 回弹（ducking）。
3. **静默是乐器**：`lineBreak()`、`bjEnd()` 等负向事件之后留 180–300 ms 的近静默，再让床缓慢回来；比"再补一个音效"更贴合标题。
4. **响度一致性**：同类事件（4 种卡牌音、6 档 UI 音）用同一原语 + 参数变化，不做逐条手工调音量，避免长期打磨成本。
5. **手机扬声器友好**：60 Hz 高通 + 9 kHz 低通，避免 <60 Hz 基频与 >10 kHz 齿音；低频压迫感交给已有的 `buzz()` / `camShake()` 触觉与视觉通道。
6. **单声道兼容**：全部单声道源、无立体声像依赖（场景是单一镜头中心视角，不需要 3D 定位音频）。

## 6. 不使用 THREE 音频类的理由（存疑项已标注）

`vendor/three.min.js` 已内置 `THREE.Audio` / `PositionalAudio` / `AudioListener`，理论可用，但**本阶段不采用**：

- 需把 `AudioListener` 挂到 `F.camera`，并为每条鱼/浮标创建节点，与 `F` / `BV` / `CV` / `TV` 四套渲染器对象树耦合，违背现有「非侵入式增强层」（`art/`、`realistic/`、`engine/`）惯例；
- 本项目所有事件都是镜头中心的**非空间化反馈**，3D 衰减/声像收益为 0；
- `THREE.Audio` 走 `AudioBuffer` 播放，仍需程序化生成并填充 buffer，比直接用 `OscillatorNode` 多一层内存与生命周期管理。

> 存疑项：若未来要做"展缸里不同位置的鱼发出不同气泡声"，需经主理人与 engineering-lead 核对 `F.camera` 的重建时机（`buildScene()` 在 `refreshAll()` 中会重跑），再评估切换 `THREE.PositionalAudio`。本阶段按 §5 的单声道方案落地。

## 7. 与现有体系的一致性

- 音频开关与 `SETTINGS.vibrate` / `SETTINGS.effects` 并列，沿用 `saveSettings()` / `loadSettings()`（`core/state.js`）与 `renderSettings()`（`ui/settings.js`），不新造持久化机制。
- 所有 P0 事件在代码中已有视觉或触觉对应物（`banner` / `edgeFlash` / `buzz` / `addSplash` / `camShakeBoss`），音频是**冗余强化**而非唯一信息通道，满足 `production/accessibility-tier.md` 的 Standard 口径「音频提供字幕/音量控制」，且不引入纯听觉信息。
- 与 `engine/perf.js` 的动态 DPR / 后台节能并列：音频独立 rAF tick、`visibilitychange` 时挂起，不占 WebGL 帧预算。

## 8. 给用户拍板的方向选项

| 选项 | 听觉取向 | 代价 |
|---|---|---|
| **A（推荐）静谧写实** | 本文方案：生成式氛围床 + 事件 SFX，无旋律，写实材质 | 最贴 v2.1 画面，最省资源，"存在感"较弱 |
| B 氛围 + 极简主题动机 | A 基础上，仅在 `bjEnter` / `bjEnd` 用 3 音动机呼应"低语" | 叙事辨识度更强，需额外 1 组音高设计与淡出，仍有轻微旋律疲劳风险 |
| C 科幻霓虹回归 | 合成器铺底 + 电子打击 | **不建议**，与 `realistic/` 写实层直接冲突 |

> 建议按 A 落地；B 作为后续可选增强。所有选项均不突破"零外部素材依赖"。

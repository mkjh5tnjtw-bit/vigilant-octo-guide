# 《深渊低语》可访问性特性矩阵

> Phase 3 · T-31 · art-director（林绘澄） · 评审强度 lean
> 分级依据：`production/accessibility-tier.md` → 当前 **Basic** / 目标 **Standard（WCAG 2.1 AA）**
> 现状均核对真实 DOM 与代码；行内 `文件:行` 可复查，非推测项。

**优先级口径**：`P0` = 阻断 Standard 达标或合规硬伤，须先修；`P1` = 达标必需、可排期；`P2` = Comprehensive 增强项。

## 一、视觉

| 维度 | 现状 | 缺口 | 优先级 | 建议措施 |
|---|---|---|---|---|
| 文本对比度 | 主文字达标（`.stat` #cfe0f5/#131824 ≈ 13.2:1；toast ≈ 14.9:1；`#bigBanner` ≈ 11.5:1）。次要文字偏低：`.hint`/`.panel-title .sub`/`.set-info small` #6b7d96/#1b2030 ≈ **3.86:1**；`.slot` ≈ 4.38:1；`.tabs.active` 白/#3b7dd8 ≈ **4.11:1**；`.btn-green` 白/#3fae5a ≈ **2.83:1**；禁用按钮 ≈ 2.48:1（`style.css:45-66,191,214,60,61`） | 正文普遍 8–13px，按"普通文本"须 ≥4.5:1；上述 5 类未达标； translucent 背景（`.overlay`/`.bj-wrap`/`#edgeFlash`）无实测口径 | **P0** | 抽出 `--fg-muted` 等 UI 语义色令牌，将 #6b7d96 提至 ≥ #9aa9c0 量级；深绿按钮改深底或深字；为 `.tabs.active`/`.slot`/禁用态单独定达标值；UI 组件边界 ≥3:1。**仅改 DOM/CSS 令牌，不动 `realistic/` 调色**。补一份对比度自动检查脚本纳入 T-60 |
| 字号 / 文本缩放 | 字号区间 8–19px，`.codex-card small` 8px、`.rod-chip` 8.5px、`.bj-dmg` 8.5px、`.hint` 10.5px（`style.css` 全文）；固定 px，无 rem/缩放变量 | 无文本缩放档位；`maximum-scale=1,user-scalable=no` 禁用捏合缩放（`index.html:5`）—— **WCAG 1.4.4 AA 直接不合规** | **P0** | 解除 viewport 的 `maximum-scale`/`user-scalable` 限制；字号改为 `rem` 并以 `:root{font-size}` 或 `--ui-scale` 驱动；设置面板加「文本缩放 100/125/150%」；验收 200% 缩放在 `#app{max-width:820px}` 下不重叠、不截断 |
| 色觉 / 颜色唯一编码 | 多数状态已有文字或图标兜底：BOSS 日 "☠️ BOSS"（`game/calendar.js:17-18`）、张力 `#tensionState` 文字、稀有度 ★ 数（`scene/boss3d.js:325`）、天气 emoji+中文、 hearts 附 `.hcnt` 数字 | 无专用色觉模式；仍存在颜色主导的通道：`.power-perfect` 金色区间、`.cb i` 绿→黄→红渐变张力条、`.card.red` 仅靠红色区分花色（扑克红桃/方块）、`.toast` 仅靠边框色区分语义、图鉴 `.r3/.r4` 边框色分级 | P1 | 保持"文字/形状/位置优先"策略：给金色区间加刻度与「完美」标签、张力条加分段刻度、`.card.red` 补 ♥/♦ 符号、toast 补图标或前缀（成功/警告/信息）；不引入改动渲染管线的色觉着色器 |
| 动效 / 闪烁 | `SETTINGS.effects` 门控 `edgeFlash()`、`banner()`（`core/utils.js:57,66`）；`SETTINGS.vibrate` 门控 `buzz()`（:43）；`#edgeFlash` 为 260–900ms 边缘彩色光晕，`transition:opacity .18s`（`style.css:129-130`），未见 >3Hz 连续全屏亮度闪烁 | **"屏幕特效=关" ≠ 减少动效**：未受门控的还有 `#sceneWrap.shake/.shake2`（`scene/scene.js:1668-1677` + `style.css:123-126`）、`shakeUI()`/`.vibe`（`core/utils.js:46`, `style.css:344-349`）、3D 镜头震动 `F.shake`（`scene/scene.js:503-527`）、无限 CSS 动画 `chhPulse`(72) / `clownHue` 5s 色相旋转 saturate(3.2)(271-276) / `bub`/`swim`(199-203) / `pop`(311) / `tf`(316)；全项目无 `@media (prefers-reduced-motion)`、`prefers-contrast` | **P0** | 新增 `motion` 分级（full/reduced）并默认读取 `prefers-reduced-motion`；把所有抖动/色相/脉冲/位移路径收口到统一门控（扩展 `SETTINGS.effects` 或新 `SETTINGS.motion`），CSS 用 `@media (prefers-reduced-motion:reduce)` 兜底；**保留 Gerstner 波、天空散射、鳞片、焦散、写实光照与鱼体游动**——写实资产是用户三轮诉求的核心，减少动效只作用于 UI 层与镜头震动 |
| 3D 场景可读性 | 场景徽标有半透明深底 + 描边（`style.css:91-95`）；天气/日历系统与写实层共用 `uTime` | 半透明底 rgba(10,13,20,.6~.78) 叠在写实海面上，亮度随波峰/太阳反射变化，徽标对比度不稳定；`#catchCanvas`/`#bossCanvas`/`#tankCanvas` 无 `aria-label`/替代文本（`index.html:207,249,238`） | P2 | 徽标底改为不透明或加 `backdrop-filter` 稳定层；给 3 个 canvas 加 `role="img"` + 简短中文 `aria-label`；写实景深不做降饱和处理 |

## 二、交互

| 维度 | 现状 | 缺口 | 优先级 | 建议措施 |
|---|---|---|---|---|
| 键盘 · 核心玩法 | 空格键覆盖蓄力/抛竿/咬钩收线（`core/autosave.js:5-18`），`busyUI()` 与 `isTabFish()` 做上下文保护；所有原生 `<button>` 天然可 Tab | 空格是**唯一**游戏键盘键；无键位重映射；`castBtn` 用 `pointerdown` 触发 `beginCharge()`、`document.pointerup` 释放（`game/daily.js:108-109`），按钮的 Enter/Space 原生 click 路径未覆盖蓄力语义 | P1 | 为 `castBtn` 补 `keydown`/`keyup` 与 `pointerdown`/`pointerup` 等价的按住语义；在玩法说明（`index.html:47-51`）明确列出键盘操作；键位重映射留待 Comprehensive |
| 键盘 · 弹窗与焦点 | `.overlay.hidden{display:none}` 使隐藏弹窗脱离 Tab 顺序（`style.css:252-253`）；F3 调试 HUD 可用键盘切换（`engine/debug-hud.js:44-46`） | 零 `role`/`aria-modal`/`tabindex`/`:focus-visible`/`outline`，无 Escape 关闭；弹窗打开后焦点仍留在被遮挡的触发按钮，无焦点陷阱与归还；`document.activeElement.blur()` 在长按 350ms 后主动清焦点（`scene/interact.js:70`） | **P0** | 6 个 `.overlay` 加 `role="dialog" aria-modal="true" aria-labelledby`；打开时把焦点移入首个控件、Tab 陷阱、Escape 关闭、关闭后归还焦点；全局 `:focus-visible` 高亮轮廓（≥3:1）；移除长按 blur，或仅在非聚焦控件上执行 |
| 键盘 · 提示与信息 | `.stat[data-tip]` 有 `click` 切换 tipbox（`ui/bubbles.js:29-36`）；`#dayStat` 用 `title="点击查看日历"`、`#homeTab`/`#saveManual`/`#loadManual` 有 `title` | `.stat` 是 `<div>`，不可聚焦 → hover/click 提示与"点击查看日历"对键盘用户不可用；`title` 悬停提示不可靠且不被一致朗读；已有「📅 日历」标签按钮作为日历的替代路径 | P1 | 把 `.stat[data-tip]`、`.stat.day` 改为 `<button type="button">` 或加 `tabindex="0"` + Enter/Space 激活；tipbox 加 `role="tooltip"` 与 `aria-describedby` 关联 |
| 指针 / 触控 | `pointerdown/move/up/cancel` + 双指捏合 + `wheel` + `dblclick` 复位（`scene/interact.js:1-54`）；展缸/BOSS 有独立交互（`scene/interact-boss.js`）；`touch-action:none` 防误触（`style.css:322`） | 视角旋转/缩放/复位、展缸选鱼全部只有指针路径，无键盘等价；`contextmenu`/`selectstart` 被全局 `preventDefault`（`interact.js:57-58`），`user-select:none`（`style.css:17,19`）阻断选择与复制 | P1 | 为相机 yaw/pitch/zoom/复位与展缸焦点提供方向键/+-/0 等价；放开非交互区域文本可选（保留 canvas 上的长按抑制，但不要全局 `preventDefault`） |
| 浏览器缩放 | — | `maximum-scale=1,user-scalable=no`（`index.html:5`）违反 WCAG 1.4.4 | **P0** | 见「视觉 · 字号/文本缩放」；同时验证 320px 窄屏下 `.topbar` 换行与 `.tabs` 7 个按钮不溢出 |
| 时间压力 | 弹窗期间 `busyUI()` 与 `menuOpen` 隐式暂停 `S.dayT`（`core/storage.js:51-63`）；张力/收线为实时条 | `SETTINGS.dayTimer` 仅隐藏 `#ui-left` 与进度条（`ui/settings.js:24-27`），**不停止计时**；`DAY_LEN=60`（`core/constants.js:2`）与张力快满松手机制无用户可调的放宽/暂停（WCAG 2.2.1） | P1 | 增设「放宽时限」选项（延长 `DAY_LEN` 或降低实时倍率）与显式暂停；或在设置中说明 `显示倒计时` 的真实语义（避免误导）；张力窗口可调属于 Comprehensive |

## 三、听觉

| 维度 | 现状 | 缺口 | 优先级 | 建议措施 |
|---|---|---|---|---|
| 音频 / 字幕 | 项目当前**无游戏音频**：业务代码中无 `<audio>` / Web Audio 调用；`AudioContext` 仅出现在 `vendor/three.min.js`（库内类）与 `legacy/` 备份 HTML | 无非视觉反馈通道：所有玩法信号靠 toast / banner / 文字条；因此当前**不需要**字幕，但 T-63（Phase 6 音频打磨）一旦引入音效，字幕/文本替代与音量控制须同步落地 | P2 | 保持"关键信息必有文字等价"的既有优点（toast/banner/`#fishHint`/`.bj-log`）；T-63 立项时把「字幕/音量/静音/单声道」列为音频交付前置条件，避免后期返工 |
| 音量 / 静音 | 无音频故无需求 | 设置面板无音量项（未来会有） | P2 | 随 T-63 一并加入 |
| 触觉反馈 | `SETTINGS.vibrate` 门控 `navigator.vibrate`（`core/utils.js:42-45`），设置面板可关 | `shakeUI()`/`.vibe` 视觉抖动未随该开关关闭，语义混淆（"震动反馈"实际含视觉抖动） | P1 | 拆分或明确语义：`vibrate` 只管马达，视觉抖动归入 `motion`/`effects` 门控 |

## 四、性能降级

| 维度 | 现状 | 缺口 | 优先级 | 建议措施 |
|---|---|---|---|---|
| DPR 自适应 | `engine/perf.js`：`minDPR=0.75`、`maxDPR=min(2,native)`、<45fps 降 / >57fps 升的滞后区间、页面隐藏时冻结采样；`DPR()` 被 `scene.js:4` 读取，`fitToCanvas()` 每帧比对尺寸使 4 个渲染器同步（`scene/scene.js:513,635-641`, `boss3d.js:27`, `tankdecor.js:232`） | 降级只作用于分辨率，不降低写实层特效复杂度（4 层 Gerstner、焦散、MeshPhysical 鳞片）；`__PERF__.onDPRChange()` 定义了但全项目无调用者（死 API，仅实现细节、非功能缺口） | P1 | 增加画质档位（高/中/低）联动：低档在 `REAL` 编排器层降低波层数/焦散更新频率/纹理尺寸；或清理 `onDPRChange` 死代码并在 ADR 中说明采用轮询而非监听 |
| WebGL 不支持降级 | 检测优先级 webgl2→webgl→experimental-webgl，读取 `MAX_TEXTURE_SIZE`、renderer 信息，释放探测上下文（`engine/webgl-check.js:8-29`）；失败时展示 `#webglFallback` 全屏中文提示与原因（:34-58），`DOMContentLoaded` 后挂载避免 DOM 未就绪 | 仅是**提示页**，无 2D / 无 3D 可玩降级；`window.__WEBGL_INFO__` 暴露了 `version`/`maxTex` 但业务层未据此调档；F3 面板只读展示 | P1 | 增加"继续以简化模式游玩"路径（隐藏 `#sceneWrap`，保留 UI/存档/经济与文字化钓鱼反馈）；按 `version`/`maxTex` 决定写实层模块启停；至少让提示页可返回开始界面而非死路 |
| WebGL 上下文丢失 | `webglcontextlost` 阻止默认并提示"正在恢复…若长时间未恢复请刷新"，恢复后移除提示（`engine/context-guard.js`） | 提示为 `#8a5e08` 底 + `#ffd257` 字，小号 12px；恢复后不重建 Three.js 资源（只移除提示），长时未恢复仅靠用户手动刷新 | P2 | 恢复时调用一次场景重建/资源校验；提示文案加可点击的"立即刷新"按钮（键盘可达） |
| 画质设置 / 可访问性入口 | 设置面板 4 个开关（`ui/settings.js:2-7`），`REAL.setEnabled()` / `ARTFX.setEnabled()` 仅控制台可用（`docs/REALISTIC_RENDERING.md:19-28`, `docs/ART_DIRECTION.md:7-9`）；F3 调试 HUD 展示 FPS/DPR/WebGL 版本（`engine/debug-hud.js:20-29`） | 无画质档位、无文本缩放/减少动效/高对比度/色觉等可访问性开关的 UI 入口；调试信息对普通玩家不可见 | **P0** | 把设置面板升格为可访问性中心：`SETTING_DEFS` 扩展「文本缩放 / 减少动效 / 高对比度 / 画质档位 / 放宽时限」，沿用现有 `localStorage` 持久化与 `saveSettings()`（`core/state.js:17-23`）；把 F3 面板的关键结论以可读形式暴露给玩家 |
| 后台节能 | `visibilitychange` 冻结帧计数与 DPR 应用、切后台立即存档（`engine/perf.js:75-78`, `core/autosave.js:2-3`），主循环 `dt` 上限 0.1s（`core/storage.js:50`） | 无缺口（Basic 已达标） | — | 保持；T-61 渲染性能剖析时复核 |

## 五、结构 / 语义

| 维度 | 现状 | 缺口 | 优先级 | 建议措施 |
|---|---|---|---|---|
| 语言与标题 | `<html lang="zh-CN">`、`<title>` 完整（`index.html:2,6`） | 无 `landmark`（`header`/`nav`/`main`）、无 `<h1>`（开始界面 `.start-logo .t` 为 `<div>`） | P1 | 给 `.topbar`/`.tabs`/`#app` 加语义标签与 `aria-label`；开始界面主标题升为 `<h1>`，弹窗标题用 `<h2>` 并与 `aria-labelledby` 关联 |
| 动态内容播报 | toast / banner / `#fishHint` / `.bj-log` 均为 DOM 文本 | 无 `aria-live`，屏幕阅读器不会播报"上钩""鱼线断了""委托完成"等关键瞬时事件（`#toasts`/`#bigBanner` 为 `pointer-events:none` 纯视觉层） | P2 | 关键事件加 `aria-live="polite"` 的状态区（视觉上可隐藏），错误/断线用 `assertive`；Comprehensive 阶段再做完整朗读顺序 |

---

## 最高优先级改进建议（P0，按建议落地顺序）

1. **解除缩放封锁并建立文本缩放**：修正 `index.html:5` 的 viewport，字号令牌改 `rem` + `--ui-scale`，设置面板加 100/125/150% 档；验收 200% 缩放与 320px 窄屏。这是唯一的 AA 一票否决项。
2. **对比度令牌整改**：把 `.hint`/`.panel-title .sub`/`.set-info small`、`.btn-green`、`.tabs.active`、`.slot`、禁用态提升到 AA 阈值以上（正文 ≥4.5:1、组件 ≥3:1），并补自动对比度检查。**只改 UI 令牌，不动 `realistic/` 写实调色**，避免反弹用户"画面不够真实"的诉求。
3. **真正的「减少动效」分级**：新增 `motion` 设置 + `@media (prefers-reduced-motion:reduce)`，把 CSS 抖动、色相旋转、3D 镜头震动、脉冲/位移关键帧统一收口到门控；明确 **Gerstner 波/大气散射/鳞片/焦散/写实光照/鱼体游动不在此列**，只对 UI 层与镜头震动降级。
4. **弹窗与键盘焦点体系**：6 个 `.overlay` 补 `role="dialog" aria-modal` + 焦点移入/陷阱/Escape/归还，全局 `:focus-visible`，移除 `scene/interact.js:70` 的长按 blur，并让 `.stat[data-tip]`、`.stat.day` 可聚焦。
5. **设置面板升格为可访问性中心**：在现有 `SETTING_DEFS` 结构上集中暴露文本缩放、减少动效、高对比度、画质档位、放宽时限；顺带修正 `dayTimer` 只隐藏显示却不停止计时的语义误导（`ui/settings.js:24-27`）。

## 验收口径（供 T-60 纳入回归）

- [ ] 浏览器 200% 缩放 / 捏合缩放可用，320–820px 宽度下无内容截断或重叠
- [ ] 正文对比度 ≥4.5:1、UI 组件边界 ≥3:1（自动脚本覆盖主要页面状态）
- [ ] 纯键盘可完成：选存档 → 钓鱼（蓄力/抛竿/收线）→ 上鱼弹窗 → 设置 → 返回主界面
- [ ] 每个弹窗可 Escape 关闭、焦点归还触发按钮、`:focus-visible` 清晰可见
- [ ] 开启「减少动效」后，UI 抖动/色相旋转/镜头震动停止，写实海面与鱼缸焦散仍正常
- [ ] WebGL 不支持时能看到明确原因说明，且不是死路
- [ ] 低帧率下 DPR 自动降档，F3 面板可见 FPS/DPR/WebGL 版本变化

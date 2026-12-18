# 《深渊低语》可访问性分级

> Phase 3 · T-31 · art-director（林绘澄） · 评审强度 lean
> 事实依据：`index.html`、`assets/css/style.css`、`engine/*.js`、`core/*.js`、`game/*.js`、`scene/*.js`、`ui/*.js`、`docs/*.md`
> 对应特性矩阵：`production/accessibility-matrix.md`

## 结论

| 项 | 判定 |
|---|---|
| **当前级别** | **Basic（基本达标，含 2 项硬伤）** |
| **目标级别** | **Standard（对齐 WCAG 2.1 AA）** |
| **不纳入本阶段** | Comprehensive / Exemplary（键位重映射、屏幕阅读器全语义、色觉着色器模式、字幕定制） |

## 分级口径

- **Basic**：设备不支持时不白屏、核心内容可达、无诱发癫痫的高频闪烁、单一输入路径可完成主循环、关键信息不因浏览器默认行为丢失。
- **Standard**（≈ WCAG 2.1 AA）：正文对比度 ≥ 4.5:1（大字号/UI 组件 ≥ 3:1）、支持 200% 缩放、全功能键盘可达且焦点可见、弹窗具备语义与焦点管理、遵循 `prefers-reduced-motion`、无纯颜色编码、可调时间压力、音频提供字幕/音量控制。
- **Comprehensive**：完整键位重映射、色觉模式、UI 文本缩放档位、屏幕阅读器语义与朗读顺序、字幕定制、多级画质/性能设置、认知负荷选项、成文的一致性测试。

## 判定依据 · 当前为何是 Basic

**已达成的 Basic 要件（有代码依据）**

1. WebGL 能力检测在 Three.js 之前执行，不支持时给出友好全屏说明而非白屏（`engine/webgl-check.js:8-58`）；主动释放探测上下文避免占用移动端上下文名额（:22-23）。
2. WebGL 上下文丢失/恢复守护（`engine/context-guard.js`）；`buildScene()` 异常捕获并在 `#sceneLoading` 显示错误（`main.js:13-21`）。
3. 动态 DPR 自适应 + 后台节能（`engine/perf.js`），`fitToCanvas()` 每帧轮询 DPR 使主场景/上鱼/BOSS/展缸四个渲染器同步降分辨率（`scene/scene.js:635-641`）。
4. 核心钓鱼循环存在键盘替代路径：空格负责蓄力/抛竿/咬钩后收线（`core/autosave.js:5-18`），"收线进度 · 按住画面 / 空格" 有文字提示（`index.html:104`）。
5. 设置面板提供 4 个开关（`ui/settings.js:2-7`）：震动反馈、屏幕特效、自动存档、显示倒计时；`edgeFlash()` / `banner()` 受 `SETTINGS.effects` 门控（`core/utils.js:57,66`），`buzz()` 受 `SETTINGS.vibrate` 门控（:43）。
6. 多数状态有非颜色兜底：BOSS 日附 "☠️ BOSS" 文字（`game/calendar.js:17-18`）、张力有「安全/警告/危险」文字（`#tensionState`）、稀有度用 ★ 数（`scene/boss3d.js:325`）、天气为 emoji + 中文名。
7. `<html lang="zh-CN">`（`index.html:2`）；未见 >3Hz 全屏亮度闪烁，WCAG 2.3.1 目前不构成明确违规。

**阻断升入 Standard 的硬伤（2 项一票否决）**

1. **浏览器缩放被显式禁用**：`index.html:5` 的 `maximum-scale=1,user-scalable=no` 直接违反 WCAG 1.4.4 Resize Text（AA）。叠加全局 `user-select:none`（`style.css:17,19`）、`contextmenu`/`selectstart` 的 `preventDefault`（`scene/interact.js:57-58`）与长按时 `activeElement.blur()`（:70），低视力用户既不能放大也不能选中文本。
2. **无键盘焦点体系与弹窗语义**：全项目零 `aria-*` / `role` / `tabindex` / `:focus-visible` / `outline` 规则、无 Escape 处理；`.overlay` 弹窗（设置/说明/上鱼/神秘海域/展缸/黑杰克）无 `role="dialog"`、`aria-modal`、焦点移入/陷阱/归还。

**其他 Standard 缺口**：正文最小 8px、大量 8.5–10.5px 文本；实测对比度不达标（`.hint` #6b7d96 / #1b2030 ≈ 3.86:1，`.btn-green` 白/绿 ≈ 2.83:1，`.tabs.active` ≈ 4.11:1，禁用按钮 ≈ 2.48:1）；无 `@media (prefers-reduced-motion)` / `prefers-contrast`；`SETTINGS.effects` 不覆盖 CSS 抖动/色相旋转/3D 镜头震动；`SETTINGS.dayTimer` 仅隐藏显示、不停止 `S.dayT` 计时（`core/storage.js:61-63`, `ui/settings.js:24-27`）；无游戏音频，因而无字幕/音量需求，但也无非视觉反馈通道；WebGL 不支持时无 2D 可玩降级。

## 目标为何定 Standard 而非 Comprehensive

- **用户诉求约束**：最近三轮诉求均为「画面不够真实」，Phase 6 的 T-61/T-62 也围绕渲染性能与写实资产。Comprehensive 的色觉着色器模式、全语义朗读顺序会侵入 `realistic/` 的 7 个非侵入式模块与 Three.js 渲染管线，与当前写实品质主线冲突、性价比低。
- **可达成性**：Standard 的绝大多数缺口集中在 `index.html` 的 viewport、`assets/css/style.css` 的令牌与媒体查询、`ui/settings.js` 的开关扩展、`core/utils.js` 的门控收口——均不改动 `realistic/` 着色器与游戏逻辑，符合项目的"零侵入增强层"架构原则，且可在 lean 评审强度下验收。
- **不牺牲写实**：高对比度与减少动效只作用于 **UI 层**（DOM/CSS），Gerstner 波海面、大气散射、鳞片、焦散与写实光照等核心写实资产保持不变。这条边界是本分级的强制约束。
- **风险提示**：`realistic/` 层加载时关闭科幻层 `ARTFX`（`docs/REALISTIC_RENDERING.md:11`），若未来引入 `prefers-contrast` 着色器或色觉模式，须经主理人与 engineering-lead 核对渲染管线，避免破坏非侵入式包装。

## 引用要求

- 任何 UX 规格、设置面板改版、UI 组件新增须显式引用本分级 **Standard**，并把 `production/accessibility-matrix.md` 中的 P0 项作为验收前置条件。
- Phase 6 的 T-60（QA 体系与 Playtest）应把下方「验收口径」纳入回归清单。

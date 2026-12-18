# ADR-002 · 增强层采用非侵入式函数包装钩子，而非改写原始游戏逻辑

| 项 | 值 |
|----|----|
| 状态 | **Accepted**（v2.0 `art/` 首创，v2.1 `realistic/` 沿用并扩展） |
| 日期 | 2026-12-18 |
| 影响范围 | `art/art-core.js`、`realistic/real-core.js`、全部 `*-realistic.js` / `art/*.js` 增强模块、`index.html` 装配尾部 |
| 相关 | ADR-001（`function` 声明是 window 可写属性）、ADR-003（层间替换） |

## 背景

需要给已稳定上线的游戏替换/叠加画面风格（科幻霓虹 → 物理写实），涉及海面着色器、天空、鱼体材质与贴图、鱼缸玻璃/底砂/焦散、光照。这些增强必须满足：

- **不改游戏逻辑源码**：原始逻辑来自单体精确切片，改动会破坏 ADR-001 的"行为一致"保证。
- **可一键关闭并回到原始画面**：线上出问题时要有退路。
- **增强模块彼此独立**：单个 shader/材质出错不能让整个游戏白屏。
- **可增量挂载**：每个渲染子系统应能独立开发、独立加载。

使该方案成立的关键语言事实（ADR-001 的直接后果）：`buildScene` / `buildFishModel` / `renderScene` / `buildTankDecor` 都是顶层 `function` 声明，因此是 `window` 的**可写**属性；而 `F` / `TV` 是 `const` 全局词法绑定，**不是** `window` 属性，只能用裸标识符访问。

## 备选方案

| 方案 | 评估 |
|------|------|
| **A. 直接改写 `scene/scene.js` 等逻辑文件** | 触碰 3514 行 `scene/` 的核心实现，回归面大；无法一键回退；与 ADR-001 的精确切片原则相悖 |
| **B. Three.js `onBeforeRender` / `scene.onBeforeRender` 挂载** | 只能覆盖逐帧渲染，无法在"建场景后""鱼模型生成时""鱼缸布景后"这些一次性时机注入材质替换与 shader 重写；且需要拿到每个 mesh 的引用 |
| **C. 派生/子类化渲染器或 fork Three.js r149** | `vendor/three.min.js` 约定"未改动"；fork 后无法回退到原版，且破坏零依赖约束 |
| **D. CSS/Canvas 2D 叠层覆盖** | 无法改变已由 WebGLRenderer 输出的 3D 内容（水面位移、鱼体材质、光照） |
| **E. 包装 `window.*` 函数 + 钩子注册表（选定）** | 精确命中 4 个时机；不改一行逻辑源码；天然可开关；新增增强只需再注册一个钩子 |

## 决策

采用 **E**：由编排器（`window.ARTFX` / `window.REAL`，均为 IIFE）在加载时保存原函数引用、用新函数覆盖 `window` 属性，在调用原函数**之前/之后**驱动钩子。

`realistic/real-core.js` 的具体契约：

| 包装目标 | 位置 | 时机 | 钩子 |
|----------|------|------|------|
| `window.buildScene` | `real-core.js:108–115` | 原函数**之后**，`typeof F !== 'undefined' && F.scene` | `onScene(fn(F, scene))` |
| `window.buildFishModel` | `real-core.js:117–123` | 取得原返回的 `THREE.Group` **之后** | `onFish(fn(g, fish, opts))`，返回组 |
| `window.renderScene` | `real-core.js:125–131` | 原函数**之前** `REAL.applyFrame(dt)` | `onFrame(fn(dt, t))`，`REAL.t += dt` |
| `window.buildTankDecor` | `real-core.js:133–141` | 原函数**之后**，`typeof TV !== 'undefined' && TV.ready` | `onTank(fn(TV, index))` |

配套决定：

1. 每个 `apply*` 用 `forEach` + `try/catch` + `console.warn` 包裹单个钩子（`real-core.js:28–51`），**单个增强失败不中断主循环**。
2. `REAL.enabled` 作为统一闸门；`REAL.setEnabled()` 由 `real-orchestrator.js` 暴露，不加载 `realistic/*` 亦可彻底关闭。
3. 提供确定性工具 `REAL.rng(seed)` 与 `REAL.noiseTexture(size, scale, seed)`，让程序化贴图跨刷新稳定、不引入随机不确定性与外部资产。
4. 钩子模块必须自守卫 `if (!window.REAL) return;`（各 `*-realistic.js` 首行均如此），保证乱序/缺失加载时静默跳过而非抛错。
5. 增强层内部访问 `F`/`TV` 一律用裸标识符 + `typeof` 守卫，不得写 `window.F`。

## 后果

### 正面

- 游戏逻辑源码零改动：`docs/REALISTIC_RENDERING.md` 与 `docs/CHANGELOG.md` v2.1 段均确认"不改动任何游戏逻辑源码"。
- 增量式：5 个写实子系统各注册自己的钩子，`real-orchestrator.js` 只列 `REAL.modules` 清单，新增子系统无需改编排器。
- 容错：钩子异常被隔离并打 warn；无头 Chrome（SwiftShader）实测零 JS 错误、钩子全部挂载。
- 复用性：同一模式被 v2.0 `art/` 与 v2.1 `realistic/` 两次成功复用，验证了模式本身的稳定性。

### 负面 / 代价

- **对语言细节的强耦合**：一旦把 `buildScene` 等改成 `const buildScene = ...`（全局词法绑定），`window.buildScene` 包装将完全失效且**无任何报错**。这是隐式脆弱点。
- **加载顺序依赖**：包装必须发生在首次调用之前（`DOMContentLoaded` 契约，见 `architecture.md:2.3`），目前无机器校验。
- **包装链不可组合**：`art/` 与 `realistic/` 包装同一批函数；若同时装配会形成嵌套包装。`real-core.js:143` 只做 `ARTFX.setEnabled(false)`（gate 钩子、不解除包装），语义是"不叠加画面"而非"不嵌套调用"。
- **开关无回滚语义**：`setEnabled(false)` 只阻止后续钩子执行，已注入的 shader/材质/光照仍在；`real-orchestrator.js` 注释自承"需刷新以重建场景"（TD-04）。
- **帧驱动寄生**：`applyFrame` 挂在 `renderScene` 包装里，而主循环只在 `!menuOpen && currentTab==='fish'` 调它，导致写实时钟与鱼缸焦散在其他界面冻结（TD-05）。
- **可观测性下降**：4 个核心函数在运行时的实际行为分散在多个文件，调试需知道包装链；钩子异常只 `console.warn`，不会进遥测或错误上报。
- 无钩子去重、无优先级、无注销（`off*`）API，钩子只增不减。

## 复核触发条件

需要热切换两套渲染风格、需要钩子优先级/注销、或需要把渲染层改造成可单元测试的模块时，应重新评审（考虑升级为主循环级事件总线）。

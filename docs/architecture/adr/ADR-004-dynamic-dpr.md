# ADR-004 · 动态 DPR 采用独立采样循环 + 滞后区间 + 拉取式生效，而非固定 DPR 或主循环内联

| 项 | 值 |
|----|----|
| 状态 | **Accepted**（v1.0 起生效，v2.1 仍有效） |
| 日期 | 2026-12-18 |
| 影响范围 | `engine/perf.js`、`scene/scene.js:4` (`DPR`)、`scene/scene.js:635` (`fitToCanvas`)、`engine/debug-hud.js`、`docs/OPTIMIZATIONS.md` |
| 相关 | ADR-001（L2 可缺席回退）、ADR-002（L2 不侵入 L1 主循环） |

## 背景

v1.0 把游戏 WebGL 化后，低端设备/集显在高负载场景（BOSS 战、多鱼展缸、写实层 shader）存在掉帧风险。项目有 4 个独立 `WebGLRenderer`（`F`/`BV`/`CV`/`TV`），且 ADR-003 后写实层引入多层 Gerstner 波与解析法线，GPU 压力上升。

约束：

- 不能侵入 `core/storage.js:474` 的主循环 `loop()`（改动逻辑源码违反 ADR-001/002 的零改动原则）。
- 不能依赖 `THREE`（`engine/*` 排在 `vendor/three.min.js` 之前）。
- 关闭 `engine/` 后游戏必须照常可用（"可单独启停"，`docs/OPTIMIZATIONS.md:3`）。

## 备选方案

| 方案 | 评估 |
|------|------|
| **A. 固定 `devicePixelRatio`（原始实现）** | 高 DPR 手机上 4 个 renderer 全分辨率渲染，无降级手段 |
| **B. 固定上限（如一律 `min(1.5, dpr)`）** | 高端设备白白损失清晰度；仍是全局静态策略 |
| **C. 在 `loop()` 内内联帧统计与 DPR 调整** | 改主循环源码，与"优化层独立可启停"冲突；每次优化改动都要回归逻辑层 |
| **D. 按 `WEBGL_debug_renderer_info` 做设备分级静态 DPR** | 渲染器字符串覆盖不全，`maxTex`/驱动/负载随场景变化；静态分级无法应对 BOSS 战瞬时负载 |
| **E. 独立 rAF 采样循环 + 每秒评估 + 滞后阈值 + L1 拉取式生效（选定）** | 只加一处 L1 接入（`DPR()` 读取 `__PERF__.dpr()`），其余全在 L2；可缺席、可启停 |

## 决策

采用 **E**，实现分布在三处：

1. **L2 采样（`engine/perf.js`）**：独立 `requestAnimationFrame(tick)` 只做 `state.frames++` 与每秒 `evaluate(now)`；`fps = frames*1000/dt`。
2. **滞后区间**：`fps < 45` → `target -= 0.25`；`fps > 57` → `target += 0.25`；45–57 之间不动。范围 `minDPR = 0.75`、`maxDPR = min(2, devicePixelRatio)`，步长 `0.25`，`toFixed(2)` 规整。滞后的目的是避免档位在阈值附近反复抖动。
3. **拉取式生效**：`scene/scene.js:4` 的 `const DPR = () => (window.__PERF__ && window.__PERF__.dpr()) || Math.min(2, window.devicePixelRatio || 1)`；`fitToCanvas()`（`scene/scene.js:635`）每帧比对 `renderer.domElement.width === Math.floor(w*DPR())`，不一致时才 `setPixelRatio(DPR())` + `setSize(w, h, false)` + 更新 `camera.aspect`。因此 **DPR 变化自动生效，无需重建渲染器**，4 个 renderer 各自在自己的渲染路径里走同一套 `DPR()`/`fitToCanvas`。
4. **后台节能**：`visibilitychange` 时冻结帧计数、恢复时重置 `state.lastSample`，避免切回瞬间误判掉帧（`perf.js:823–826`）。
5. **可观测/可关闭**：`__PERF__.stats()` 供 F3 面板（`debug-hud.js:22`）显示 FPS / 当前 DPR / 目标 DPR / WebGL 版本；`__PERF__.setEnabled(false)` 使 `dpr()` 回退原生 DPR。

## 后果

### 正面

- 解耦彻底：L1 只改了一行 `DPR()` 接入点，且带 `window.__PERF__ &&` 缺席回退；不加载 `engine/*` 游戏逻辑无需任何改动。
- 无需重建 renderer：`fitToCanvas` 的尺寸比对让档位变化自然触发 `setPixelRatio`/`setSize`，代价只是一次画布重分配。
- 滞后区间 + 0.25 步长避免抖动；后台采样冻结避免误降级。
- 收益明确：`docs/OPTIMIZATIONS.md:11` 记录低端设备/集显在高负载场景自动降分辨率保帧率。
- F3 面板让 DPR 策略可现场验证，为 Phase 6 性能剖析提供了唯一现成的运行时指标入口。

### 负面 / 代价

- **双 rAF 循环**：采样循环与主循环并行，本身有极小的固定开销；两者帧计数口径不同（采样循环统计浏览器 rAF 频率，`loop` 统计游戏逻辑帧），F3 显示的 FPS 不等价于游戏逻辑更新率。
- **死接口**：`__PERF__.onDPRChange(fn)` / `listeners`（`perf.js:58,797`）当前**无任何注册者**，`applyDPR()` 的推送逻辑是空转；真实生效路径是 `fitToCanvas` 的拉取式比对。读者容易误判为推送式（TD-06）。
- **无性能预算**：45/57 阈值、0.75/2 边界、0.25 步长都是硬编码经验值，没有与帧率/内存/带宽预算或场景复杂度挂钩；也无 A/B 或遥测验证收益（TD-09）。
- **只调分辨率**：不区分 CPU/GPU 瓶颈；若瓶颈在 JS（`updateFP`、4 个 renderer 的 draw call）或 shader 复杂度，降 DPR 收益有限甚至无效。
- **不感知上下文丢失**：`context-guard.js` 只提示刷新，`perf.js` 的 `state` 不会随上下文恢复而重置/重新采样。
- 无下限保护：`0.75` 已是硬地板，低于此不再降，极端设备仍可能掉帧；也无"降到最低仍不达标"的上报路径。
- `setEnabled(false)` 时 `state.enabled=false` 使 `dpr()` 返回原生 DPR，但采样循环仍在运行（只停止 `applyDPR`），属可接受但需知晓的行为。

## 复核触发条件

Phase 6 `T-61 渲染性能剖析` 建立帧率/内存预算后，应据实测数据重新校准 45/57 阈值与 0.75/2 边界；若要区分 CPU/GPU 瓶颈或做 A/B，需扩展 `__PERF__.stats()` 与遥测事件。

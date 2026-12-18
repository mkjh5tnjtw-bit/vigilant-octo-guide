# 优化说明

本次 WebGL 化改造中加入的直接优化，均为独立模块，可单独启停。

## 1. 动态分辨率（engine/perf.js）

- 以独立 `requestAnimationFrame` 采样循环统计帧率（不侵入游戏主循环）。
- 每秒评估一次：FPS < 45 时 DPR 降 0.25 档，FPS > 57 时回升，范围 `[0.75, min(2, 设备DPR)]`。
- 滞后区间设计避免档位频繁抖动。
- `scene.js` 的 `fitToCanvas()` 每帧按 `DPR()` 校正画布尺寸，因此分辨率调整自动生效，无需重建渲染器。
- 收益：低端设备 / 集显在高负载场景（BOSS 战、多鱼展缸）自动降分辨率保帧率。

## 2. WebGL 能力检测与降级（engine/webgl-check.js）

- 在 Three.js 加载前探测 WebGL / WebGL2 上下文，读取渲染器信息。
- 探测后主动 `loseContext()` 释放上下文，避免占用浏览器上下文名额（移动端通常上限 8–16）。
- 不支持时显示中文降级提示，而非白屏。
- 结果暴露于 `window.__WEBGL_INFO__`。

## 3. 图形上下文守护（engine/context-guard.js）

- 监听 `webglcontextlost` / `webglcontextrestored`。
- 丢失时 `preventDefault()` 允许浏览器恢复，并显示提示；恢复后自动清除提示。

## 4. 后台节能

- 性能引擎监听 `visibilitychange`，页面隐藏时停止帧计数、恢复时重置采样窗口，避免切回瞬间误判掉帧。
- （原游戏已有 `beforeunload` / `visibilitychange` 立即存档逻辑，见 `core/autosave.js`。）

## 5. 调试面板（engine/debug-hud.js）

- `F3` 切换，显示实时 FPS、当前/目标 DPR、WebGL 版本与渲染器。
- 默认关闭，不影响正常体验。

## 验证

使用无头 Chrome 对重构前后分别做加载冒烟测试，结果一致：

- 零 JS 错误（`errors: []`）
- `THREE` 就绪、`init` / `bootGame` 就绪
- 3D canvas 存在、3 个存档槽正常渲染
- WebGL 检测就绪、性能引擎就绪

说明工程化拆分与优化未改变游戏行为。

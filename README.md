# 深渊低语 · WebGL 工程版

一款钓鱼 / 水族馆 / 黑杰克 BOSS 战的单页游戏。基于 **Three.js r149 (WebGL)** 渲染 3D 钓鱼场景。

本仓库已从「单个 1.5MB 巨型 HTML」重构为**模块化 WebGL 工程**，并加入性能自适应、WebGL 能力检测等优化。原始单文件版本已归档至 [`legacy/`](legacy/)。

## 快速开始

无需构建工具，直接用任意静态服务器打开 `index.html` 即可：

```bash
# Python
python -m http.server 8080
# 然后访问 http://localhost:8080/
```

> 由于使用了 ES 模块之外的多脚本加载，直接双击 `index.html`（file://）在多数浏览器也可运行；推荐用静态服务器以获得最佳兼容性。

## 操作

- **抛竿**：按住空格键蓄力，在金色区间松手；或点按水面快速抛竿
- **收线**：咬钩后按住画面/空格收线，张力快满时松手缓释
- **转视角**：拖拽 3D 场景；滚轮 / 双指缩放；双击复位
- **调试**：按 `F3` 打开性能面板（FPS / DPR / WebGL 版本）
- **美术开关**：控制台执行 `ARTFX.setEnabled(false)` 关闭科幻增强，回到原始画面

## 目录结构

```
.
├── index.html              # 入口页面（DOM 结构 + 脚本装配）
├── main.js                 # 初始化与启动引导
├── assets/css/style.css    # 全部样式
├── vendor/three.min.js     # Three.js r149 引擎（从原单文件提取，未改动）
├── engine/                 # WebGL 增强层（能力检测 / 性能 / 调试）
│   ├── webgl-check.js       #   WebGL 能力检测与降级提示
│   ├── context-guard.js     #   图形上下文丢失/恢复处理
│   ├── perf.js              #   动态 DPR + 帧率自适应
│   └── debug-hud.js         #   F3 调试面板
├── art/                    # 科幻美术增强层（v2.0 新增，可开关）
│   ├── art-core.js          #   编排器：包装 buildScene/buildFishModel/renderScene
│   ├── fish-texture.js      #   鱼皮写实鳞片 + 发光侧线
│   ├── fish-material.js     #   Physical 虹彩清漆材质
│   ├── fish-parts.js        #   生物荧光斑点 + 数据流光环
│   ├── scene-particles.js   #   浮游粒子 + 能量气泡
│   ├── scene-grid.js        #   全息网格 + 传送门
│   ├── scene-atmosphere.js  #   双色补光 + 极光天空
│   ├── water-shader.js      #   霓虹水面
│   ├── boss-aura.js         #   BOSS 能量法阵
│   ├── rod-design.js        #   科幻鱼竿导光条
│   └── art-orchestrator.js  #   总开关与运行时 API
├── core/                   # 核心：常量、状态、工具、派生数值、存档
├── game/                   # 玩法：鱼类生成、日历、每日委托
├── scene/                  # 3D 场景：钓鱼、渲染、小丑、BOSS、展缸、交互
├── ui/                     # 界面：气泡提示、设置面板
├── legacy/                 # 原始单文件版本归档（基础版 / 增强版）
├── tools/split.py          # 从单体 HTML 生成模块化工程的拆分脚本
└── docs/                   # 架构与优化说明
```

文档（已按主题细化分类）：

- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — 工程架构与加载顺序
- [`docs/OPTIMIZATIONS.md`](docs/OPTIMIZATIONS.md) — 性能优化说明
- [`docs/ART_DIRECTION.md`](docs/ART_DIRECTION.md) — 科幻美术方向与模块清单
- [`docs/CHANGELOG.md`](docs/CHANGELOG.md) — 版本更新日志

## 设计说明

游戏逻辑模块之间原本共享同一全局作用域。为**零风险**地完成工程化，本次重构：

1. 按原始代码中的段落注释精确切片，代码本身不做语义改动；
2. 保持全局作用域模型（普通 `<script>` 顺序加载），模块间引用方式与单体版本一致；
3. 每个模块独立成文件，便于阅读、维护与按需加载。

优化层（`engine/`）以独立模块形式接入，仅对场景的 `DPR()` 做一处接入改动，其余完全解耦，可随时禁用。

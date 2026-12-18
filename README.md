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
- **黄金提竿**：咬钩后 0.95 秒内在金色区间轻点画面/空格 → 收线 ×1.15、张力 −8%、售价 +10%（错过自动普通提竿，不惩罚）
- **饵料**：每次抛竿消耗 1 份当前饵料（红虫 / 蜜香玉米 / 夜光珠饵 / 巨物腥饵 / 秘制香饵），在钓鱼面板饵料条切换，或到「升级 → 渔具铺」补货
- **采购订单**：每天 3 单，用展缸里的鱼交付换金币与知名度，当日全清额外 +20% 奖金
- **收线**：咬钩后按住画面/空格收线，张力快满时松手缓释
- **转视角**：拖拽 3D 场景；滚轮 / 双指缩放；双击复位
- **调试**：按 `F3` 打开性能面板（FPS / DPR / WebGL 版本）
- **美术开关**：当前为写实渲染（v2.3 时变低幅海面 + fBm 云层 + 5 张地图独立精模场景）；控制台执行 `REAL.setEnabled(false)` 可关闭增强层

## 目录结构

```
.
├── index.html              # 最小入口（head + #appRoot + 脚本装配，约 60 行）
├── ui/shell.js             # 页面外壳模板：注入整页 DOM 结构（模板与逻辑分离）
├── main.js                 # 初始化与启动引导
├── assets/css/style.css    # 全部样式
├── vendor/three.min.js     # Three.js r149 引擎（从原单文件提取，未改动）
├── engine/                 # WebGL 增强层（能力检测 / 性能 / 调试）
│   ├── webgl-check.js       #   WebGL 能力检测与降级提示
│   ├── context-guard.js     #   图形上下文丢失/恢复处理
│   ├── perf.js              #   动态 DPR + 帧率自适应
│   └── debug-hud.js         #   F3 调试面板
├── realistic/              # 写实渲染层（v2.3 当前启用，可开关）
│   ├── real-core.js         #   编排器 REAL：钩子注册 + 噪声贴图工具
│   ├── water-realistic.js   #   海面：低幅时变 Gerstner 波 + 噪声涟漪 + 菲涅尔/天空反射 + ACES
│   ├── sky-realistic.js     #   天空：大气散射 + 柔和太阳 + fBm 域扭曲云层
│   ├── fish-realistic.js    #   鱼体：写实鳞片贴图 + Physical 湿润材质
│   ├── tank-realistic.js    #   鱼缸：物理玻璃 + 颗粒底砂 + 动态焦散
│   ├── lighting-realistic.js#   光照：写实天光/日照/薄雾
│   ├── map-scenes.js        #   5 张地图独立写实场景：分形贴图 + 精模布景（岩/枯树/珊瑚/玄武岩）
│   └── real-orchestrator.js #   总开关与运行时 API
├── art/                    # 科幻美术增强层（v2.0，已被写实层替代，保留作历史）
├── core/                   # 核心：常量、状态、工具、派生数值、存档
├── game/                   # 玩法：鱼类生成、日历、每日委托、饵料、采购订单
│   ├── fishgen.js          #   鱼体生成与价值/挣扎计算
│   ├── baits.js            #   饵料库存 / 装备 / 购买 / 渔具铺渲染（v3.0）
│   └── orders.js           #   水族馆采购订单生成 / 匹配 / 交付 / 渲染（v3.0）
├── scene/                  # 3D 场景：钓鱼、渲染、小丑、BOSS、展缸、交互
├── ui/                     # 界面：页面外壳模板、气泡提示、设置面板
├── legacy/                 # 原始单文件版本归档（基础版 / 增强版）
├── tools/split.py          # 从单体 HTML 生成模块化工程的拆分脚本
└── docs/                   # 架构与优化说明
```

文档（已按主题细化分类）：

- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — 工程架构与加载顺序
- [`docs/OPTIMIZATIONS.md`](docs/OPTIMIZATIONS.md) — 性能优化说明
- [`docs/ART_DIRECTION.md`](docs/ART_DIRECTION.md) — 科幻美术方向（v2.0 历史）
- [`docs/REALISTIC_RENDERING.md`](docs/REALISTIC_RENDERING.md) — 写实渲染层说明（v2.1 当前）
- [`docs/CHANGELOG.md`](docs/CHANGELOG.md) — 版本更新日志

## 设计说明

游戏逻辑模块之间原本共享同一全局作用域。为**零风险**地完成工程化，本次重构：

1. 按原始代码中的段落注释精确切片，代码本身不做语义改动；
2. 保持全局作用域模型（普通 `<script>` 顺序加载），模块间引用方式与单体版本一致；
3. 每个模块独立成文件，便于阅读、维护与按需加载。

优化层（`engine/`）以独立模块形式接入，仅对场景的 `DPR()` 做一处接入改动，其余完全解耦，可随时禁用。

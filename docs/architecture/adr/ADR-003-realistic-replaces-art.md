# ADR-003 · 写实层通过"入口换装配 + 运行时互斥"替换科幻层，而非合并或删除

| 项 | 值 |
|----|----|
| 状态 | **Accepted**（v2.1 起生效；`art/` 保留但停用） |
| 日期 | 2026-12-18 |
| 影响范围 | `index.html:302–310`、`realistic/` 全 7 文件、`art/` 全 11 文件（停用）、`docs/ART_DIRECTION.md`（历史）、`docs/REALISTIC_RENDERING.md` |
| 相关 | ADR-002（两层共用同一包装模式）、ADR-001（换装配只需改 `index.html`） |

## 背景

v2.0 上线了 `art/` 科幻美术增强层（11 文件 760 行，`ARTFX` 编排器 + 包装 `buildScene`/`buildFishModel`/`renderScene`），画面为霓虹水面、全息网格、极光带、生物荧光鱼体。随后产品方向要求改为"物理写实渲染"（Gerstner 波、菲涅尔、大气散射、写实鳞片、物理玻璃鱼缸）。

约束：

- v2.0 已在 VibeHub 发布，历史资产与文档有留存价值，不宜直接删除。
- 两套层按 ADR-002 包装**同一批** `window` 函数、修改**同一批** `THREE` 对象（同一 `F.scene` 的水面/天空材质、同一鱼模型的材质），叠加会产生未定义的画面与多重 shader 注入。
- 要求保留"一键回到原始画面"的退路。

## 备选方案

| 方案 | 评估 |
|------|------|
| **A. 删除 `art/`，在原文件上改写为写实实现** | 丢失 v2.0 历史与回退能力；需要重写 11 个模块；与 ADR-002 的"不改逻辑、增量挂载"精神相悖 |
| **B. 两层同时装配，靠 `ARTFX.setEnabled(false)` 关闭旧层** | 形成嵌套包装链（两层都覆盖同 4 个函数），每次调用要穿过两层包装；`setEnabled(false)` 只 gate 钩子不解除包装，仍有 760 行代码被下载解析，移动端首屏有净损耗 |
| **C. 把两层合并为一个"风格可选"的编排器** | 需要统一钩子内核、定义风格切换与资源回滚语义，工作量大且 v2.1 无此需求；会牵动已上线的 v2.0 代码 |
| **D. 入口只装配 `realistic/*`（不加载 `art/*`），并保留一行运行时互斥守卫（选定）** | 最省改动、零额外下载、天然不叠加；`art/` 原样归档，随时可在 `index.html` 换回 |

## 决策

采用 **D**，由两个动作组成：

1. **入口换装配**：`index.html:304–310` 按 `real-core.js` → `water-` / `sky-` / `fish-` / `tank-` / `lighting-realistic.js` → `real-orchestrator.js` 顺序加载 7 个写实脚本；`art/*` 的 `<script>` 全部从入口移除（当前 `index.html` 中确实不存在 art 引用）。注意 `index.html:302` 的注释「科幻美术增强层：在游戏逻辑之后加载，非侵入式包装…」是**未清理的陈旧注释**，不代表仍有装配。
2. **运行时互斥守卫**：`real-core.js:143` 保留 `if (window.ARTFX && ARTFX.setEnabled) ARTFX.setEnabled(false);`，防止有人误把 `art/` 重新加回入口时两层画面叠加。当前 `ARTFX` 未加载，此分支为空操作（防御性）。

配套决定：

- `real-core.js` 在 ADR-002 的 3 类钩子上**新增 `onTank(fn(TV, index))`**（`buildTankDecor` 包装），因为写实鱼缸需要替换玻璃/底砂材质，而 `art/` 无此钩子。
- 版本与开关统一走 `REAL.version`（`v1.0-realistic`）、`REAL.setEnabled(bool)`、`REAL.modules`（`real-orchestrator.js`）。
- `art/` 保留在仓库作历史归档，`docs/ART_DIRECTION.md` 标注为 v2.0 历史；README 目录结构中注明"已被写实层替代，保留作历史"。

## 后果

### 正面

- 装配面最小：只改 `index.html` 一段 `<script>` 列表 + 新增 `realistic/` 目录，游戏逻辑与 `engine/` 完全未动。
- 不叠加：只有一层包装链，不存在双 shader 注入；`docs/CHANGELOG.md` v2.1 段与 `docs/REALISTIC_RENDERING.md` 兼容性段确认无头 Chrome 零 JS 错误、shader 注入成功。
- 零额外下载：760 行 `art/` 代码不再被浏览器请求/解析（在 ADR-001 无摇树的架构下，这是唯一有效的"减包"手段）。
- 回退清晰：把 `index.html` 尾部 7 行换回 `art/*` 即可回到 v2.0；移除 `realistic/*` 即回到 v1.0 原始画面。

### 负面 / 代价

- **两套并行实现**：`art/art-core.js`（`onScene`/`onFish`/`onFrame`、`glowTexture`/`rng`）与 `realistic/real-core.js`（多一个 `onTank`、`noiseTexture`/`rng`）是**同模式的重复实现**，无共享内核；未来修一处钩子容错缺陷需改两处（TD-03）。
- **陈旧注释误导**：`index.html:302` 描述的是已不存在的装配，容易被后续维护者当作真实依赖，是具体的架构文档债。
- **互斥守卫是空分支**：`ARTFX` 未定义时 `real-core.js:143` 什么都不做，一旦将来以不同变量名引入第三套层，守卫不会生效。
- **无风格切换能力**：从写实切回科幻必须改 `index.html` 并刷新；`REAL.setEnabled(false)` 也不等于"切回科幻"，只等于"关闭后续钩子"（TD-04）。
- 历史资产（760 行 JS + 封面/部署包）继续占用仓库与审计面，Phase 6 的资产审计需明确其排除范围。

## 复核触发条件

出现"运行时风格切换"需求、第三套渲染层、或决定永久移除 `art/` 时，应重新评审（届时考虑统一 hook 内核 + 显式风格注册表）。

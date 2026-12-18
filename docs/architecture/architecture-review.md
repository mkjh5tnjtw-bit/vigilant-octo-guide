# 架构评审 · 深渊低语 v2.1

| 项 | 值 |
|----|----|
| 评审强度 | lean（关键结论优先） |
| 范围 | 加载装配、模块边界、三层解耦、运行时数据流、工程化门禁 |
| 方法 | 逐文件核对 `index.html` / `main.js` / `core/` / `engine/` / `scene/` / `game/` / `ui/` / `realistic/` / `art/` / `tools/` / `docs/`；实跑 `python tools/verify.py` |
| 校验基线 | `校验通过: 33 个引用全部有效, 65 个顶层声明无冲突` |
| 关联文档 | `architecture.md`、`adr/ADR-001` ~ `ADR-004` |

## 判定：**CONCERNS**

**不是 PASS**：存在 3 个具体阻塞项，其中 B-01/B-02 直接削弱 ADR-001/ADR-002 赖以成立的"行为一致 + 加载顺序契约"，且 v2.1 已上线，任何装配改动目前都没有自动拦截手段。

**不是 FAIL**：核心分层本身是成立的且已被两次风格替换（v2.0 → v2.1）实证；四层解耦点都有真实代码落点、都带缺席回退；无崩溃性架构缺陷；线上版本可运行、钩子容错完备、无头 Chrome 冒烟零 JS 错误。缺陷集中在**工程化门禁与开关语义**，属于可在既有架构内补齐，不需要推翻重来。

### 通过项（已核实）

| 检查 | 结论 | 证据 |
|------|------|------|
| 装配完整性 | PASS | `tools/verify.py` 33/33 引用有效 |
| 全局声明冲突 | PASS | 65 个顶层 `const`/`let` 无冲突 |
| L2 不依赖 `THREE` | PASS | `engine/` 4 文件均用原生 canvas/DOM/rAF，排在 `vendor/three.min.js` 之前 |
| L1 只一处接入 L2 | PASS | `scene/scene.js:4` `DPR()` 带 `__PERF__ &&` 回退 |
| L3 不写游戏状态 | PASS | `realistic/` 只触碰 `THREE` 对象与 `F`/`TV`，不改 `S`/`fp`/`BJ` |
| 钩子容错 | PASS | `real-core.js:28–51` 每个钩子 `try/catch` + warn，单模块失败不中断主循环 |
| 缺席可降级 | PASS | 移除 `engine/*` → 原始 DPR；移除 `realistic/*` → 原始画面；`webgl-check.js` 不支持时中文提示 |
| 存档鲁棒性 | PASS | 每槽主/备双写、`loadSave()` 白名单类型收敛、`beforeunload`/`visibilitychange` 立即保存、读档后清 `BJ.on` 防旧对局回写 |
| ADR 与引擎版本兼容 | PASS（限定） | r149 + GLSL ES 1.0（`gl_FragColor`/`varying`），`docs/REALISTIC_RENDERING.md` 兼容性段一致；但缺 `docs/engine-reference/<engine>/VERSION.md`（TD-10） |

---

## 控制清单（部署前必检项 · 一页可执行规则）

> 每次改动 `index.html` 装配、任一 `scene/` 文件、`realistic/real-core.js` 或 `engine/perf.js` 后，上线前逐条执行。

| # | 检查项 | 执行方式 | 失败处理 |
|---|--------|----------|----------|
| C-01 | 引用完整性 + 顶层声明无冲突 | `python tools/verify.py` | 阻断；修重复声明/缺失文件 |
| C-02 | 装配顺序未变（或变更已评审） | 人工比对 `index.html:277–310` 与 `architecture.md:2.1` 的 10 组顺序 | 任何顺序调整需新 ADR 或本评审补充记录 |
| C-03 | `main.js` 仍注册 `DOMContentLoaded`，且 `realistic/*` 在 `main.js` 之后 | `grep -n "DOMContentLoaded\|real-core.js\|main.js" index.html main.js` | 阻断（ADR-002 加载顺序契约） |
| C-04 | 4 个被包装函数仍是**顶层 `function` 声明** | `grep -n "^function \(buildScene\|buildFishModel\|renderScene\|buildTankDecor\)" scene/*.js` | 阻断；改成 `const` 会让包装静默失效 |
| C-05 | 入口未装配 `art/*`，且 `real-core.js` 互斥守卫仍在 | `grep -n "art/" index.html`；`grep -n "ARTFX.setEnabled" realistic/real-core.js` | 若重新装配 `art/`，先评审 ADR-003 |
| C-06 | 新增增强模块有 `if (!window.REAL) return;` 自守卫 | `grep -L "if (!window.REAL) return" realistic/*-realistic.js` | 补守卫 |
| C-07 | 新增顶层 `const`/`let` 名称全局唯一；新增顶层 `function` 不与既有同名 | C-01 + 人工 `grep -rn "^function " --include=*.js --exclude-dir=vendor` | 阻断（`verify.py` 不查 function 重名） |
| C-08 | 加载冒烟：零 JS 错误、`THREE`/`init`/`bootGame` 就绪、3 个存档槽渲染、`__PERF__`/`__WEBGL_INFO__` 就绪 | 无头 Chrome（SwiftShader）跑 `index.html`，对照 `docs/OPTIMIZATIONS.md:35–44` 基线 | 阻断；记录 `errors: []` 证据 |
| C-09 | 写实层开关与回退可验证 | 控制台 `REAL.setEnabled(false)` 后**刷新**，确认回到原始画面；F3 显示 FPS/DPR | 记录实测结论；注意当前"关闭不回滚、需刷新"（TD-04） |
| C-10 | 不新增需要构建/npm/`type="module"` 的依赖 | 检查 `package.json`/`node_modules/` 仍未引入 | 阻断；触发 ADR-001 复核 |
| C-11 | 4 个 WebGL 上下文无增长 | 检查 `grep -rn "new THREE.WebGLRenderer" scene/` 仍为 4 处 | 新增需评审移动端上下文预算（TD-07） |

> 当前 **C-02/C-03/C-04/C-07/C-08 无自动化**，全部依赖人工；这是 B-01/B-02 的直接成因。

---

## 具体阻塞项

### B-01 · 无 CI 与自动化测试门禁（严重度：高）

- **证据**：无 `.github/`、无 `tests/`、无 `package.json`；唯一自动检查 `tools/verify.py` 未被任何流水线调用；`docs/OPTIMIZATIONS.md:35–44` 的冒烟测试是一次性人工无头 Chrome 结果，无脚本留存（`_smoke*.html` 还被 `.gitignore` 忽略）。
- **影响**：`verify.py` 只在有人记得跑的时候生效；C-08 冒烟证据无法复现；58 次提交以来没有回归拦截。对已上线产品，任何装配/顺序改动的错误都会直达用户。
- **建议修复**（架构内补齐，不引入构建工具）：新增最小 CI（如 GitHub Actions）在 push/PR 上跑 `python tools/verify.py` + 一段无头 Chrome 冒烟脚本（存到 `tests/` 或 `tools/`），断言 `errors: []`、`THREE`/`init`/`bootGame` 存在、`__PERF__`/`__WEBGL_INFO__` 就绪。保持零 npm 依赖。
- **验收**：CI 对故意破坏引用/重复声明的提交能红灯。

### B-02 · 加载顺序契约无机器校验（严重度：高）

- **证据**：`architecture.md:2.3` 的契约（全部脚本解析完 → 包装 → `DOMContentLoaded` → `init()` → `bootGame()` → 首次 `buildScene()`）完全隐式。`tools/verify.py` 只做 3 件事：引用存在、顶层 `const|let` 不重名、6 个关键文件存在；**不校验装配顺序、不校验顶层 `function` 重名、不校验包装链完整性**（TD-01）。
- **影响**：ADR-001（行为一致）与 ADR-002（包装生效）同时依赖这个契约。把 `realistic/*` 移到 `main.js` 之前、给脚本加 `defer`、或把 `buildScene` 改成 `const buildScene = ...`，都会**静默**让写实层失效或让 `__PERF__` 缺席，而 `verify.py` 依然报"校验通过"。
- **建议修复**：扩展 `verify.py`（或新增 `tools/verify-order.py`）增加顺序断言：`main.js` 在 `real-core.js` 之前、`real-core.js` 在其 5 个 `-realistic.js` 之前、`real-orchestrator.js` 最后、`vendor/three.min.js` 在 `core/*` 之前；并断言 4 个包装目标是 `^function` 声明。纳入 B-01 的 CI。
- **验收**：故意调换 `index.html` 两行脚本后校验脚本红灯。

### B-03 · 写实层开关无回滚语义 + 帧钩子只在钓鱼页 tick（严重度：中）

- **证据**：`real-orchestrator.js:4–6` 注释「`REAL.setEnabled(false)` 关闭写实层，回到原始画面」，但实现只是 `this.enabled = !!v`（`real-core.js` 的 `apply*` 早退），已注入的 shader/材质/光照不会撤销，故注释自承"重新开启需刷新以重建场景"（TD-04）。另 `REAL.applyFrame(dt)` 只挂在 `renderScene` 包装（`real-core.js:127–130`），而 `loop()`（`core/storage.js:480`）只在 `!menuOpen && currentTab === 'fish'` 调用 `renderScene`，导致 `REAL.t` 与 `onFrame` 在展缸详情、BOSS 战、开始界面冻结；`tank-realistic.js:119` 的焦散滚动注释称"用全局帧钩子兜底"，但兜底路径本身不 tick（TD-05）。
- **影响**：可观测的视觉缺陷（鱼缸焦散在非钓鱼页静止、写实层时钟不连续）；"一键关闭"的实际语义与文档/用户预期不符，线上应急回退时可能给出错误判断。
- **建议修复**：短期在 `docs/REALISTIC_RENDERING.md` 与 `real-orchestrator.js` 把开关语义改为"停止后续钩子生效，需刷新以彻底回退"；中期把 `REAL.applyFrame(dt)` 提到主循环 `loop()` 内的单点调用（这是唯一一处对 L1 的增量改动，需走 C-02 评审），或为 `renderTank` 提供独立的时钟源。
- **验收**：在展缸详情页观察焦散贴图 offset 随时间变化；开关文档与实测一致。

### 已记录但非阻塞（转 Phase 6 / 后续）

| ID | 事项 | 去向 |
|----|------|------|
| TD-09 | 无帧率/内存/带宽预算与基线，45/57 阈值、0.75/2 边界为硬编码经验值 | **Phase 6 T-61 渲染性能剖析**，用 `__PERF__.stats()` / F3 建立基线后校准 ADR-004 |
| TD-03 | `index.html:302` 陈旧注释；`art/` 与 `realistic/` 同模式重复实现 | Phase 6 T-62 写实资产审计明确 `art/` 为排除项；清理入口注释 |
| TD-07 | 4 个 WebGL 上下文常驻、`context-guard.js` 只提示不恢复 | Phase 6 T-61 一并评估 |
| TD-10 | 缺 `docs/engine-reference/three/VERSION.md`，r149 API 约束靠注释记忆 | 建议补一份引擎版本参考（知识缺口，需主理人确认是否补文档） |
| TD-08 | 存档明文、无校验和、无服务端权威 | 单机网页游戏，**明确记录为非目标**，不做改动 |
| TD-11 | `scene/scene.js` ~2000 行混装建模/渲染/玩法/黑杰克规则 | 属单体切片遗产，本次不重构（会破坏 ADR-001 行为一致保证） |

---

## 给 Phase 6 的技术接口信息

QA / 性能剖析 / 资产审计可直接使用的运行时与代码接口：

| 接口 | 位置 | 用途 |
|------|------|------|
| `window.__PERF__.stats()` | `engine/perf.js:808` | `{ fps, dpr(current), target, hidden, renderer }` —— 性能剖析的唯一现成指标入口 |
| `window.__PERF__.dpr()` / `setEnabled(bool)` / `onDPRChange(fn)` | `engine/perf.js:58–65` | 当前 DPR、总开关、DPR 变更订阅（**当前无注册者**，可安全用于 T-61 埋点） |
| `window.__WEBGL_INFO__` | `engine/webgl-check.js:32` | `{ ok, version(1\|2), renderer, maxTex }`，设备分层与降级判定 |
| F3 调试面板 | `engine/debug-hud.js`（`keydown` F3，400ms 刷新） | 手工验收 FPS/DPR/WebGL 版本 |
| `window.REAL` | `real-core.js:105` | `setEnabled(bool)`、`version`、`modules`、`t`、4 类钩子数组（`sceneHooks`/`fishHooks`/`frameHooks`/`tankHooks`）—— 资产审计可枚举已挂载增强 |
| `window.ARTFX` | `art/art-core.js:73` | **未加载**；T-62 审计须按"历史归档、非运行时资产"处理 |
| 主循环 `loop(ts)` | `core/storage.js:474` | 唯一计时/分支点；`dt = min(0.1, …)`、`menuOpen`、`currentTab`、`saveAcc>6` 自动存档 |
| 4 个 WebGLRenderer | `scene/scene.js:34`、`boss3d.js:7`、`scene/scene.js:1440`、`tank3d.js:9` | 上下文计数、draw call 与分辨率剖析的 4 个目标 |
| `fitToCanvas()` | `scene/scene.js:635` | DPR 生效点；分辨率剖析的必经路径 |
| `python tools/verify.py` | `tools/verify.py` | 唯一可脚本化的完整性检查（33 引用 / 65 声明），CI 接入入口 |
| 冒烟基线 | `docs/OPTIMIZATIONS.md:35–44` | 零 JS 错误、`THREE`/`init`/`bootGame` 就绪、3 存档槽、`__PERF__`/`__WEBGL_INFO__` 就绪 |

**测试证据路径约定**（供 T-60 落地）：`tests/` 目录当前不存在；建议证据落在 `tests/evidence/` 下，命名 `<阶段>-<场景>-<日期>.log`，由 `tools/verify.py` + 无头 Chrome 冒烟脚本生成，避免散落在被 `.gitignore` 忽略的 `_smoke*.html`。

> 待用户/主理人审批项：B-01 新增 CI 与 `tests/` 目录、B-02 扩展 `verify.py`（均在 `docs/architecture/` 之外的路径，需另行授权）；TD-10 是否补引擎版本参考文档。本次评审未执行任何 `git add` / `git commit`。

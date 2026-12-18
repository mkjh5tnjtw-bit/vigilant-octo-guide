# 《深渊低语》测试策略（v1.0 · lean）

> Owner: quality-lead（严守真） · 阶段 Phase 6 / T-60
> 适用版本：v2.1 写实渲染版（Three.js r149，经典脚本按 `index.html` 顺序同步加载）
> 本策略为**建议性门控（advisory）**：QA 给判定，最终放行由用户/主理人决定。

## 1. 现状与质量目标

| 项 | 现状 | 目标 |
|---|---|---|
| 静态校验 | `tools/verify.py` 已存在（引用完整性 + 顶层声明冲突） | 纳入每次提交前的必经步骤 |
| 自动化用例 | 原 `tests/` 为空、无框架、无 CI | 落盘可执行冒烟探针 `tests/smoke-harness.html` + 用例清单 + 回归清单 |
| Bug 管理 | 无落盘 Bug 报告/分级 | 统一分级定义，已确认缺陷进入 `qa-gate.md` |
| Playtest | 无人工试玩报告 | 明确「已验证证据」与「待人工真机」边界，不伪称完成 |

**质量目标（可量化）**
1. 零 JS 运行时错误（含 `console.error`）通过无头冒烟探针采集。
2. `tools/verify.py` 退出码为 0，且引用数 / 顶层声明数不无端下降。
3. 关键路径（存档三槽位、WebGL 降级、shader 注入、写实层开关）有可重复执行的断言。
4. 每个已修缺陷必须补一条回归用例；flaky 用例必须隔离，不得污染 CI 信号。

## 2. 范围

**In scope（本轮）**
- 模块加载顺序与引用完整性（`index.html` 32 个 `<script src>` + 1 CSS）
- 存档体系：`core/state.js`（`save` / `loadSave` / `slotKeys` / `slotMeta` / `loadSlotIndex`）、`core/storage.js`（`saveManual` / `newSlot` / `enterSlot` / `deleteSlot` / `renderSlots` / `loop` / `refreshAll`）、`core/autosave.js`（`beforeunload` / `visibilitychange`）
- 引擎层：`engine/webgl-check.js`、`engine/context-guard.js`、`engine/perf.js`、`engine/debug-hud.js`
- 写实层：`realistic/real-core.js` 钩子编排、`water/sky/fish/tank/lighting-realistic.js`、`real-orchestrator.js` 总开关
- 渲染入口：`scene/scene.js`（`buildScene` / `renderScene` / `buildFishModel` / `fitToCanvas` / `DPR`）、`scene/tank3d.js`、`scene/tankdecor.js`（`ensureTankView` / `openTank` / `buildTankDecor` / `renderTank`）
- 设置与开始界面：`ui/settings.js`、`main.js`（`init` / `bootGame`）

**Out of scope（本轮不测，需主理人另行立项）**
- 玩法数值平衡（属文策渊领域；QA 只做数据校验不做数值设计）
- 黑杰克 21 点完整对战规则矩阵、成就/图鉴全量条目、7 个展缸全部布景组合
- 音频（Phase 6 T-63 由 audio-director 负责）
- 真机 / 移动端 / 浏览器兼容性矩阵（需人工 Playtest，见 `playtest-report.md`）
- 线上 VibeHub 部署与回滚（发布签字须人工审批）

## 3. 分层（四层）

### L1 静态校验（自动 · 秒级）
- 命令：`python tools/verify.py`
- 覆盖：入口 `src`/`href` 全部存在；除 `vendor/`、`tools/` 外所有 `.js` 的顶层 `const/let` 无重名；6 个关键模块存在。
- 依据：经典脚本共享全局词法作用域，重复顶层声明会直接 `SyntaxError` 白屏。
- 出口条件：退出码 0，输出 `校验通过: N 个引用全部有效, M 个顶层声明无冲突`。
- 基线（2026-12-18 实测）：**33 个引用 / 65 个顶层声明**。

### L2 冒烟（自动 · 无头 Chrome）
- 载体：`tests/smoke-harness.html`（同源 iframe + `contentWindow.eval` + 错误捕获脚本注入）
- **关键约束**：`F` / `S` / `TV` / `activeSlot` / `SETTINGS` 是经典脚本的**全局词法绑定（const/let）**，不是 `window` 属性；必须用 `iframe.contentWindow.eval('F')` 访问。`function` 声明（`bootGame` / `buildScene` / `renderScene` / `save` / `openTank` / `newSlot` 等）才是 `window` 属性。
- 覆盖：启动链路、零 JS 错误、shader 注入、鱼/缸材质、存档回退、帧钩子、DPR、写实层开关、可见性。
- 出口条件：`SMOKE_RESULT.status=DONE`、`errors=[]`、`harnessErrors=[]`、关键断言全 true（见 `smoke-checklist.md`）。
- 负向路径：`--disable-webgl --disable-3d-apis` 复跑，验证降级 UI。

### L3 回归（自动 + 手动清单）
- 每次修复后，在 `smoke-checklist.md` 的「回归清单」补一条对应 TC-ID 的可重复命令/步骤；未补回归用例的 Bug 不得标记 Verified。
- 与 GDD 关键路径的映射：钓鱼 → 存档 → 水族馆 → BOSS 日的启动与存档链路，本轮由 TC-01/03/04/13/17 覆盖其**不崩、可存档、可恢复**部分；完整玩法路径留给人工 Playtest。
- **flaky 规则**：任何依赖 `Math.random()`（`makeFish` / `rollCommission`）、真实时间（`DAY_LEN=60`、6 秒自动存档）、或真实 GPU 帧率的断言，一律标记为 `timing/random-sensitive`，须改为固定种子 / 显式触发 / 阈值区间；连续 3 次结果不一致即隔离出主门控，单列「观察项」而非 FAIL 主信号。

### L4 Playtest（人工 · 必须真人签收）
- 分三段：新玩家体验 / 中盘系统 / 难度曲线，另加视觉与性能主观评分。
- 签收要求：≥1 桌面浏览器 + ≥1 移动设备，逐段记录，见 `playtest-report.md` 的待办清单。
- **不得**以自动化冒烟结果代替 Playtest 签收。

## 4. 环境要求

| 项 | 要求 |
|---|---|
| 浏览器 | `C:/Program Files/Google/Chrome/Application/chrome.exe`（headless=new，SwiftShader 软件渲染） |
| Chrome 参数 | `--headless=new --use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader --no-sandbox --disable-dev-shm-usage --disable-gpu-sandbox --virtual-time-budget=20000 --dump-dom` |
| 负向参数 | 追加 `--disable-webgl --disable-3d-apis` |
| 本地服务 | `python -m http.server 8765 --bind 127.0.0.1`（**必须 HTTP**，`file://` 下 fetch/localStorage 同源行为不可靠） |
| Python | 3.13（用于 `verify.py` 与解析 HTML 转义后的 JSON） |
| 产物路径 | 仅 `tests/`；不执行 `git add` / `git commit` |
| 人工 Playtest | 桌面 Chrome/Edge 最新版 + 一台真实移动设备（含低性能机优先），开启 F3 调试面板 |

## 5. Bug 分级定义

| 严重度 | 定义 | 本项目示例 | 门控影响 |
|---|---|---|---|
| **Blocker** | 完全无法进入游戏 / 白屏 / 存档全损，无可用绕行 | `index.html` 引用缺失导致 `THREE` 未定义；重复顶层 `const` 引发全局 `SyntaxError` | 立即 FAIL，停止放行 |
| **Critical** | 核心玩法链路断裂或数据损坏，仅有临时绕行 | `loadSave()` 双 key 同时损坏导致进度清空；`save()` 写错槽位覆盖他人存档 | FAIL，必须修复并补回归 |
| **Major** | 明显功能/性能退化，但不阻断主路径 | 重复 `buildScene()` 导致 `REAL.frameHooks` 单调增长；shader 注入失效回退到旧画面 | CONCERNS，需修复或明确接受风险 |
| **Minor** | 边缘场景、日志噪声、观感问题 | WebGL 不可用时其他 3D 查看器仍打印 `console.error`；F3 面板对齐 | 记录，不阻塞放行 |

**优先级**：P0 = 当前迭代必须处理；P1 = 本迭代内；P2 = 下迭代；P3 = 有空再说。

**Bug 报告必填字段**：ID、严重度、优先级、环境（浏览器/参数/版本）、前置条件、复现步骤（编号）、预期结果、实际结果、证据（命令 + 输出片段）、关联 TC-ID、回归用例。

## 6. 证据评审判定口径

| 判定 | 含义 |
|---|---|
| **ADEQUATE** | 断言覆盖目标函数与至少 1 个边缘情况，可重复执行，命名与 TC-ID 对齐 |
| **INCOMPLETE** | 有覆盖但缺边缘情况 / 无稳定断言 / 证据不可复现 |
| **MISSING** | 无落盘用例、无证据，仅有口头或文档声称 |

## 7. 门控流程

```
L1 verify.py ──FAIL──> 停止（Blocker）
      │ PASS
L2 smoke-harness（正向 + WebGL 负向）──FAIL──> 停止（Blocker/Critical）
      │ PASS
L3 回归清单（含已修 Bug 回归项）──有缺口──> CONCERNS
      │ 全通过
L4 人工 Playtest 签收 ──未签收──> CONCERNS（不得记为 PASS）
      │ 签收
最终 PASS（仍需用户发布签字）
```

当前判定见 `tests/qa-gate.md`。

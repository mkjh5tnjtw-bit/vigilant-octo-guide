# 最终 QA 门控判定（T-60 · 2026-12-18）

## 判定：**CONCERNS**（建议性门控 / advisory）

> 未发现 Blocker / Critical，**当前 v2.1 已上线版本的启动与核心渲染链路验证通过**；
> 但存在 1 个已确认 Major 缺陷、人工 Playtest 完全未做、回归与 CI 体系尚未闭环，因此**不给 PASS**，也不判 FAIL。
> 最终放行由用户/主理人决定；「发布签字」属高影响动作，须人工审批。

---

## 1. 分层门控表

| 层 | 项目 | 证据 | 判定 |
|---|---|---|---|
| L1 | 静态校验 | `python tools/verify.py` → `校验通过: 33 个引用全部有效, 65 个顶层声明无冲突`（退出码 0）；32 脚本加载顺序与 `docs/ARCHITECTURE.md` 一致 | **PASS** |
| L2 | 正向冒烟 | `errors=[]`、`harnessErrors=[]`；`F.ready=true`；shader / fish / tank / save / toggle / DPR 断言全通过 | **PASS** |
| L2 | 负向冒烟（WebGL 降级） | `ok=false`，中文 `#webglFallback` 出现（非白屏），`F.ready=false`；但 48 条 `console.error` | **PASS（带偏差）** |
| L3 | 回归 | 已落盘回归清单（6 类变更 → 必跑项），但**无自动化回归运行器、无 CI、无已修 Bug 的回归记录** | **INCOMPLETE** |
| L4 | Playtest | 有结构化报告与人工清单，**人工真机试玩 0 次，未签收** | **MISSING** |
| — | 证据评审 | 18 条用例中 14 条有可重复断言与实测值（TC-14/TC-17 仅探针层）；4 条纯 MANUAL 待办 | **INCOMPLETE** |
| — | flaky 稳定性 | 已识别 `fish.physical`（随机）、`real.t`/`uTime`（虚拟时间）、`perf.fps` 为 sensitive，已改为下界/布尔断言；尚未做「连续 3 次一致性」实测 | **INCOMPLETE** |

---

## 2. 阻塞项（Full QA Acceptance 的放行前置）

| ID | 阻塞项 | 类型 | 放行条件 |
|---|---|---|---|
| **B-01** | BUG-001 帧钩子重复注册，`REAL.frameHooks` 随 `buildScene()` 单调增长（3→4 实测） | Major / P1 | 修复 `sky-realistic.js:69`（把 `onFrame` 注册移出 `onScene` 回调或加幂等哨兵），并跑 `smoke-checklist.md §2` 的 `hookGrowth.grew=false` 回归；或由主理人书面接受风险降级为 P2 |
| **B-02** | 人工 Playtest 未执行、未签收 | 流程 / P0（对签收而言） | 完成 `playtest-report.md §3` 的 A/D 关键项（≥1 桌面 + ≥1 移动设备），三段体验结论 + 证据，人工签字 |
| **B-03** | 无 CI / 无自动触发的测试门 | 工程 / P1 | 把 `verify.py` + `smoke-harness.html` 两条命令接入任一 CI（或至少固化为提交前钩子），使 L1/L2 不依赖人工记忆 |
| **B-04** | 已修 Bug 无回归记录、flaky 未做 3 次一致性验证 | 工程 / P2 | 按 `smoke-checklist.md §5` 建立回归台账；连续跑 §2 三次确认布尔断言稳定，隔离项在表中登记 |

> B-01 ~ B-04 是「达成完整 QA 验收」的阻塞项，**不是**要求立即下线已上线的 v2.1。若主理人只对当前线上版本做健康度确认，结论是「可继续运行，带 CONCERNS 观察」。

---

## 3. 已确认 Bug / 观察项

### BUG-001 · 写实层帧钩子重复注册（Major / P1 · 非阻断）
- **环境**：Chrome headless=new + SwiftShader，`--virtual-time-budget=20000`；`REAL.enabled=true`。
- **前置**：`buildScene()` 已成功、`REAL.frameHooks.length=3`。
- **复现步骤**：
  1. 加载 `tests/smoke-harness.html`，完成 `newSlot(1)` + `startGame()` + 40 帧 `renderScene(0.016)`。
  2. 记录 `REAL.frameHooks.length`（=3）。
  3. 调用 `buildScene()` 一次（对应真实路径 `refreshAll()` / `enterSlot()` 切存档位）。
  4. 再读 `REAL.frameHooks.length`。
- **预期**：数量不变（幂等），`sceneHooks`/`tankHooks` 亦不变。
- **实际**：`before=3 → afterBuildScene=4`，`grew=true`。
- **根因**：`realistic/sky-realistic.js:69` 在 `REAL.onScene` 回调内部执行 `REAL.onFrame(...)`；`real-core.js:110-114` 的 `buildScene` 包装器每次都调用 `REAL.applyScene(F, F.scene)`，不受 `scene.js` 中 `if(F.ready) return` 早退影响（钩子在原函数返回后仍执行）。
- **影响**：长时间反复切存档位会线性增加帧钩子数量，每帧重复写 `u.uTime`，属性能/内存退化，不阻断当前主路径。
- **关联**：TC-13；回归项 `smoke-checklist.md §5` 第一行。

### BUG-002 · WebGL 不可用时渲染器日志噪声（Minor / P2）
- **环境**：Chrome 追加 `--disable-webgl --disable-3d-apis`。
- **步骤**：加载 harness，采集 `window.__ERRORS__`（含 `console.error` 钩子）。
- **预期**：降级提示出现且控制台无持续 Three.js 报错。
- **实际**：`fallbackShown=true`、`F.ready=false` 正确，但 `errors` 含 **48 条** `THREE.WebGLRenderer: A WebGL context could not be created / Error creating WebGL context`（`ensureTankView()` 捕获后仍 `console.error(e)`、重复 `buildScene()` 等），另有 1 条探针 `hookGrowth` 的预期异常。
- **建议**：`!__WEBGL_INFO__.ok` 时跳过/禁用其他 3D 查看器入口，或统一收敛错误上报。

### OBS-001（信息） · `__PERF__.listeners=0`
`onDPRChange` 注册 API 无任何消费者；DPR 自适应实际由 `scene.js:635` 的 `fitToCanvas()` 每帧读 `DPR()` 生效（实测伪造 20 FPS 后 `DPR()=0.75`）。功能正常，属未使用的扩展接口，不需修复。

### OBS-002（观察） · 虚拟时间下 `REAL.t` 曾为负
首次探针运行出现 `REAL.t=-1.1`，源于 `core/storage.js:50` 的 `dt = Math.min(0.1, (ts-lastTick)/1000) || 0` 未设下界（`Math.max(0, …)`）。修正探针时序后为正常 `0.73`，判为无头 `--virtual-time-budget` 环境伪影，**不登记为产品 Bug**；人工 Playtest 长时运行时观察 `animT` / `S.dayT` 是否异常回退即可。

---

## 4. 通过项摘要（可复现数值）

`errors=[]` · `harnessErrors=[]` · `__WEBGL_INFO__.ok=true, version=2, maxTex=8192` · `F.ready=true` · `slotCount=3` · `REAL v1.0-realistic`（3 场景 / 1 鱼 / 1 缸 / 3 帧钩子，5 模块） · 海面 `gerstner`+`fres`、天空 `uSunCol`，`uTime=0.73` 同步 · 鱼体 22 个 Physical / 0 Phong / 虹彩 0 · 展缸 2 Physical + 砂 + 水面 + 顶光 · 主档损坏后从备份档恢复 `coins=12345` · `setEnabled` 冻结/恢复正常 · DPR `1 → 0.75` · `visibilitychange` 隐藏标志正常。

---

## 5. 放行条件清单（勾选后方可改判 PASS）

- [ ] B-01：BUG-001 修复并跑通 `hookGrowth.grew=false` 回归，或主理人书面接受风险
- [ ] B-02：人工 Playtest 完成并签收（桌面 + 移动设备，三段体验结论 + 证据）
- [ ] B-03：`verify.py` + `smoke-harness.html` 接入 CI / 提交前门
- [ ] B-04：回归台账建立，flaky 三连一致性验证完成
- [ ] `smoke-checklist.md §4` 人工冒烟 8 项全部勾选
- [ ] BUG-002 降级日志噪声收敛至约定基线（可随 B-01 一同处理）
- [ ] 用户/主理人给出发布签字（高影响动作，人工审批）

---

## 6. 下一步建议（按优先级）

1. **P1** 把 BUG-001 交 engineering-lead 修（本轮仅出具报告，未改产品代码）；修完由 QA 跑 §2 + §5 回归。
2. **P1** 排一轮人工真机 Playtest，优先 `playtest-report.md §3` 的 A（新玩家 10 分钟）与 D（真实 GPU + 移动端），同时复核 BUG-001 的切槽位帧率趋势。
3. **P2** 把两条自动化命令固化为 CI 门；为已修 Bug 建立 `tests/regression-suite.md` 台账（本轮未产出，属后续迭代）。
4. **P2** 收敛 WebGL 不可用路径的 `console.error`（BUG-002）。
5. **P3** 补充黑杰克规则矩阵、7 展缸布景组合、图鉴/成就全量条目（本轮 out of scope，需主理人立项）。

---

## 7. 声明

- 本判定为**建议性门控（advisory）**：QA 提供证据与判定，放行权在用户/主理人。
- 未执行 `git add` / `git commit` 或任何提交动作；所有产物仅落盘于 `tests/`。
- 所有「已验证」结论均可用 `tests/smoke-checklist.md` 中的命令复现；未做人工试玩的部分已明确标注，未伪称完成。

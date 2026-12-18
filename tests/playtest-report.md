# 《深渊低语》Playtest 报告（v2.1 · 阶段性）

> 报告类型：**自动化/无头验证证据汇总 + 人工 Playtest 待办清单**
> **重要声明：本报告不包含任何人工真机试玩结果，也未完成 Playtest 签收。** 下述「已验证」栏全部来自可复现的脚本/无头 Chrome 探针，不代表玩家体验已通过。
> 复现命令见 `tests/smoke-checklist.md`；用例编号见 `tests/test-cases.md`。

## 1. 验证环境

| 项 | 值 |
|---|---|
| 版本 | v2.1 写实渲染版（提交 `75eabf2`），VibeHub 已上线 |
| 浏览器 | `C:/Program Files/Google/Chrome/Application/chrome.exe`，`--headless=new` |
| 渲染 | ANGLE / SwiftShader Vulkan 1.3.0（Subzero）软件渲染；`maxTex=8192` |
| 本地服务 | `python -m http.server 8765 --bind 127.0.0.1` |
| 探针 | `tests/smoke-harness.html`（正向 `--virtual-time-budget=20000`；负向追加 `--disable-webgl --disable-3d-apis`，`=15000`） |
| 静态校验 | `python tools/verify.py` → `校验通过: 33 个引用全部有效, 65 个顶层声明无冲突` |
| 视口 | iframe 960×640，`#scene` canvas 800×200（无头默认布局，非真实机型） |

---

## 2. 已验证结果（自动化证据，可复现）

### 2.1 启动与稳定性
- `errors=[]`、`harnessErrors=[]`：**零 JS 异常 / 零 console.error**（含 `window.onerror`、`unhandledrejection`、`console.error` 三路捕获）。
- `THREE` 就绪、`init`/`bootGame` 就绪、`F.ready=true`、`F.renderer=true`；3 个存档槽正常渲染（`slotCount=3`）。
- `__WEBGL_INFO__={ok:true, version:2, renderer:"ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)…), SwiftShader driver)", maxTex:8192}`。
- `__PERF__.stats()`：`fps=60, dpr=1, target=1, hidden=false`；`minDPR=0.75, maxDPR=1`。
- 与 `docs/OPTIMIZATIONS.md` 记载的历史「重构前后行为一致、零 JS 错误」结论一致。

### 2.2 写实渲染层（v2.1 核心变更）
| 项 | 实测 | 判定 |
|---|---|---|
| `REAL.version` / `REAL.modules` | `v1.0-realistic` / 5 个模块齐全 | PASS |
| 钩子注册 | `sceneHooks=3`（water/sky/lighting）、`fishHooks=1`、`tankHooks=1`、`frameHooks=3` | 见 §4 BUG-001 |
| 海面 shader | `waterFound=true`，`vertexShader` 含 `gerstner`、`fragmentShader` 含 `fres`，`transparent=true`，`F.waterRealU` 存在 | PASS |
| 天空 shader | `skyFound=true`，`fragmentShader` 含 `uSunCol`，`F.skyRealU` 存在 | PASS |
| 帧驱动 | `F.waterU.uTime=0.73`、`F.skyRealU.uTime=0.73`、`REAL.t=0.73` 三者同步 | PASS |
| 鱼体材质 | `buildFishModel(makeFish({}))` → 22 个 `MeshPhysicalMaterial`、0 个 Phong、`iridescence>0` 为 0、`bodyMatPhysical=true`、贴图为可重绘 canvas | PASS（历史基线约 20，随机品种浮动） |
| 展缸 | `openTank(0)` 后 `TV.ready=true`、`_realLightAdded=true`、2 个 Physical 材质、`realSand=1`、`realSurface=1` | PASS |
| 总开关 | `setEnabled(false)` → `REAL.t` 冻结；`true` → 恢复推进；`ARTFX='not-loaded'` 无叠加 | PASS |
| 科幻层互斥 | `index.html` 未加载 `art/*`，`real-core.js` 的 `ARTFX.setEnabled(false)` 为无操作 | 退化正常 |

> 上述 shader 结论为**源码注入 + 编译无错误**层面的验证（GLSL 字符串已挂载、`needsUpdate` 触发、渲染 40+ 帧无异常）。**画面是否"好看/写实"属主观视觉评估，无头 SwiftShader 不能替代，见 §3。**

### 2.3 存档与容错
- `save()` 同时写 `slotKeys(2)[0]/[1]` 双 key；`slotMeta(2)` 返回 `{day:1, coins:12345, rod:1, …}` 且带时间戳。
- 故意把主档写成 `{broken-json` 后，`loadSave(slotKeys(2))` 返回 `true`，`S.coins` 从备份档恢复为 12345。
- `SLOT_ACTIVE_KEY="1"`、`SLOT_INDEX_KEY="[true,false,false]"`。
- WebGL 不可用时：`__WEBGL_INFO__.ok=false`、中文 `#webglFallback` 出现（**非白屏**）、`F.ready=false`，UI/游戏逻辑仍可运行。

### 2.4 性能自适应与后台
- 伪造 20 FPS 后 `__PERF__.state.target` 由 1 → 0.75，`eval('DPR()')=0.75`，符合 `[0.75, min(2, devicePixelRatio)]` 与滞后区间设计。
- `document.hidden=true` 后 `__PERF__.stats().hidden=true`，恢复后为 `false`。
- `REAL.setEnabled(false)` 时 `applyFrame` 早退、`REAL.t` 冻结。

---

## 3. 需人工真机 Playtest 的项（**均未执行，不得伪称完成**）

### A. 新玩家体验（首次 10 分钟）
- [ ] 开始界面：三个存档位的「新建 / 进入 / 删除」文案与图标是否一眼可懂；玩法说明是否足够支撑第一次抛竿。
- [ ] 按住蓄力 → 金色区间松手 → 咬钩后长按收线 → 张力快满松手缓释，操作是否可学会、失败是否有反馈。
- [ ] `#centerHoldHint` 提示时机、力度条、张力条、连击提示是否可读（含小屏）。
- [ ] 首次载入「正在构建水域…」等待时长与 `#mapBadge` / `#dayBadge` 出现时机。
- [ ] 是否出现"不知道下一步做什么"的卡点（记录卡点分钟数）。

### B. 中盘系统（约第 3~10 天）
- [ ] 把鱼放入展缸 → 打开展缸 3D → 拖动旋转 / 滚轮缩放 / 点鱼聚焦；写实玻璃与焦散在真实 GPU 下是否过曝/穿模。
- [ ] 繁荣度、门票倍率、明日门票、每日结算次日到账是否与界面文案一致（**数值平衡检查需文策渊确认**）。
- [ ] 鱼竿强化 11 款、装修、海域解锁、图鉴、成就、日历 BOSS 红标的交互与刷新。
- [ ] 第 5 天神秘海域邀请 → 黑杰克 21 点 BOSS：要牌/停牌/分牌/技能、伤害公式、三心制、撤退后 `bjLeave()` 不把旧对局写回存档。
- [ ] 每日委托 / 潮汐增益刷新与领奖。
- [ ] 手动存档/读档后，上鱼弹窗、展缸弹窗、BOSS 弹窗是否全部正确关闭（TC-05 的 `BJ.on=false` 等复位）。
- [ ] 切换存档位 3 次以上，观察是否出现事件重复绑定、帧率下降（与 BUG-001 相关）。

### C. 难度曲线与长时体验
- [ ] 连续 15 天以上：金币/知名度成长是否卡死或通胀；每天 60 秒的节奏是否疲劳。
- [ ] 每 5 天 BOSS 来袭的间隔与准备时间是否足够。
- [ ] 展缸扩容成本（`TANK_GROW=1.42`）、容量上限 12 的后期目标感。
- [ ] 长时运行（≥30 分钟）内存/帧率是否劣化，切后台再回来是否异常。

### D. 视觉与性能主观评分（F3 面板辅助）
- [ ] 桌面 Chrome/Edge：海面 Gerstner 波、菲涅尔反射、太阳火花、天空薄云、鱼鳞 clearcoat 是否达到"写实"预期。
- [ ] 真实 GPU 下 FPS 与动态 DPR 档位跳变是否可感知（闪烁/模糊）；`__PERF__.listeners=0` 表明 DPR 变化靠 `fitToCanvas()` 每帧校正，需确认无跳帧。
- [ ] 移动端（至少 1 台真实手机，优先低性能机）：触摸抛竿/拖动转视角/双指缩放、`viewport-fit=cover` 安全区、震动反馈、发热与掉帧。
- [ ] `REAL.setEnabled(false)` 后刷新，与写实画面做 A/B 对比，确认开关真的可回退（关闭不还原已注入 shader，须刷新）。
- [ ] WebGL 不可用/上下文丢失的真实设备表现（TC-07/08），确认降级提示可读且可恢复。

### E. 签收要求
| 条件 | 状态 |
|---|---|
| ≥1 桌面浏览器完成 A~D 并记录 | 未完成 |
| ≥1 真实移动设备完成 A/D 关键项 | 未完成 |
| 逐段文字结论 + 卡点/建议 + 截图或录屏证据 | 未完成 |
| 无 Blocker/Critical 主观体验问题 | 未评估 |
| **Playtest 签收（人工签字）** | **未签收** |

---

## 4. 自动化暴露的问题（供人工 Playtest 重点复核）

| ID | 现象 | 严重度 | 人工复核建议 |
|---|---|---|---|
| BUG-001 | 每次 `buildScene()` 使 `REAL.frameHooks` 3→4 递增（`sky-realistic.js:69` 在 `onScene` 内注册 `onFrame`，而 `F.ready` 早退挡不住 `REAL.applyScene`） | Major | 反复切存档位/开合展缸 20 次，F3 观察 FPS 与内存趋势 |
| BUG-002 | WebGL 被禁用时仍有 48 条 `THREE.WebGLRenderer: A WebGL context could not be created` 类 `console.error` | Minor | 真机关闭硬件加速，确认降级页可读、无持续报错抖动 |
| OBS-001 | `__PERF__.listeners=0`，`onDPRChange` 无消费者（DPR 实际靠 `fitToCanvas()` 每帧取 `DPR()` 生效） | 信息 | F3 观察 DPR 档位切换是否平滑 |
| OBS-002 | 无头虚拟时间下曾出现 `REAL.t` 为负（`-1.1`），因 `loop` 的 `dt=Math.min(0.1,(ts-lastTick)/1000)` 未设下界；正常 rAF 下未复现，判为探针环境伪影 | 观察 | 真机长时运行观察 `animT`/`S.dayT` 是否异常回退 |

---

## 5. 结论

- **自动化证据评审：ADEQUATE（限启动链路、渲染注入、存档容错、性能探针层）**——18 条用例中 14 条有可重复执行的断言与实测数值（TC-14 / TC-17 仅覆盖到探针层），且含正向/负向两条路径；余 4 条（TC-05/06/08/18）为纯人工待办。
- **玩法与体验证据评审：MISSING**——新玩家体验、中盘系统、难度曲线、真实 GPU 视觉、移动端全部未做人工试玩。
- **Playtest 签收：未签收。** 自动化冒烟 PASS 不等于 Playtest PASS；本报告不得用作发布签字依据。
- 建议主理人把 §3 的 A/D 关键项排入下一轮人工试玩，并把 BUG-001 作为该轮的重点观察项。

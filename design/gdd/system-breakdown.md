# 系统拆解与依赖排序 · 《深渊低语》

> Phase 2 产物 · design-strategist（文策渊） · 评审强度 lean
> 性质：**逆向拆解**，不重新孵化概念。Phase 1 已豁免（游戏 v2.1 已上线），设计支柱从现有实现与 `docs/ART_DIRECTION.md`、`docs/REALISTIC_RENDERING.md` 反推。

## 0. 依据（已读实现）

`core/constants.js` `core/state.js` `core/utils.js` `core/derived.js` `core/autosave.js` `core/storage.js` · `game/fishgen.js` `game/daily.js` `game/calendar.js` · `scene/scene.js`(2289 行) `scene/render.js` `scene/boss3d.js` `scene/tank3d.js` `scene/tankdecor.js` `scene/interact.js` `scene/interact-boss.js` · `ui/settings.js` · `index.html` · `main.js` · `README.md` · `docs/` 5 篇。
架构约束来自 `docs/ARCHITECTURE.md`：经典 `<script>` 顺序加载、全局作用域共享，非 ES Module。

---

## 1. 从实现反推的设计支柱（Pillars）

| ID | 支柱 | 实现证据 | 若被破坏即为支柱漂移 |
|---|---|---|---|
| P1 | **一竿两难**：每一次渔获都是「时机 + 风险」两次判断 | `fp` 状态机（蓄力金色区间 0.70–0.86 / 张力 ≥0.985 断线）、`hookFx` 按 `struggle/rodAtk` 分 5 档反馈 | 把钓鱼简化为一键点击、移除张力 |
| P2 | **渔获变展馆**：资源在「即时变现」与「长期经营」之间二选一 | `showCatch` 的「卖出 / 放入水族馆」双按钮、`prosper→visitors→ticketMult→dailyTicket` 链 | 让展缸鱼也能同时全额变现（双重收益） |
| P3 | **每 5 天一次的低语**：日历驱动的稀缺 BOSS + 反直觉规则 | `SEA_EVERY=5`、`DAY_LEN=60`、`currentBossIdx`、`bjDamageOf = atk×(1+0.1×(21−点数))`（**低点数赢反而伤害更高**） | 把 BOSS 战改成随时可打、或改回「21 点=最高伤害」 |

**动词优先**：蓄力 / 松手 / 长按收线 / 松手缓释 / 卖出 / 陈列 / 扩容 / 装修 / 升级鱼竿 / 解锁海域 / 要牌 / 停牌 / 加倍 / 加注 / 撤退。核心动词是「**按住与松开**」，跨钓鱼与收线复用同一手势，认知负担低。

## 2. MDA 与玩家心理映射

| 层 | 内容 |
|---|---|
| **Mechanics** | 正弦蓄力条、双计量条（charge/tension）、`ratio=struggle/rodAtk` 难度轴、品质 5 档、海域 5 档均价、鱼竿 11 款 ×2、6 副牌黑杰克、3 心制、5 天周期、4 潮汐 / 4 天气、7 缸 / 7 装修 / 14 组成就 |
| **Dynamics** | 张力 ≥0.6 触发「高风险 · 收线×1.6」→ 玩家主动贴近断线边缘换效率（自调节心流）；连击 → 售价 ×1.6 上限 → 鼓励不失误；展缸鱼越多 → 门票越多 → 更快买竿 → 能钓更挣扎的鱼（正反馈闭环）；每 5 天 BOSS 前形成「攒钱/装修」准备期 |
| **Aesthetics** | 挑战（张力、三心）、发现（隐藏种/图鉴 155 种）、收集与经营（展缸/装修）、感官（写实海面、鱼体、震动/闪光/横幅）、叙事悬念（薄） |

- **自我决定论**：自主 = 卖出/陈列/加注/海域与委托安排；胜任 = `rodAtk` 对 `struggle` 的可见比值 + 张力掌控 + 11 级鱼竿阶梯；**归属缺失**（无角色、无社交、无对话），仅靠 `hintMap`「总感觉这片海域藏着点什么东西…」和 BOSS 击破文案支撑氛围。不阻塞，但不构成留存支柱。
- **心流**：难度轴显式 = `ratio = fish.struggle / rodAtk()`，同时驱动 `fp.reel`（收线时长）、`fp.tRate`（张力增速）、`hookFx` 反馈档位；鱼竿升级把 ratio 拉回舒适区，海域进阶把 ratio 推高 → 阶梯式心流通道。
- **Bartle**：Achiever（图鉴 155 / 成就 14 组 / 鱼竿 11 级）、Explorer（隐藏种、海域解锁、日历与潮汐预判）、Killer（BOSS、加注/分牌赌命）、**Socializer 无系统支撑**（展缸仅为单人观赏）。

## 3. 系统拆解（按依赖拓扑序）

优先级 P0 = 核心闭环不可缺；P1 = 完成度；P2 = 表现/外层。

| ID | 系统 | 实现落点 | 依赖 | 优先级 | 风险 |
|---|---|---|---|---|---|
| S1 | **常量与数据表** | `core/constants.js`（MAPS/RODS/SKILLS/BOSSES/QUALITIES/WEATHERS/TIDES/DECORS/ACHS/TANK_*/COMMISSION_KINDS） | 无（运行时依赖 `S`、`clamp`） | **P0** | 全部数值散在一个文件，改一处牵动全局；`TANK_BASE` 注释与实际序列不符（见 review C9） |
| S2 | **状态与存档/槽位** | `core/state.js`、`core/autosave.js`、`core/storage.js`（主循环 `loop`） | S1 | **P0** | 三槽 + 手动槽 + 旧入口 + 双 key 备份共 4 套写路径；`resetBtn` 未清槽位档（**B1 阻塞**） |
| S3 | **派生数值/经济内核** | `core/derived.js`（prosper/visitors/ticketMult/dailyTicket/perGuest） | S1,S2 | **P0** | `ticketMult` 硬顶 5；公式注释声称与旧版严格等价，后续改动易破平衡 |
| S4 | **钓鱼循环** | `scene/scene.js` §8 `fp`、`game/fishgen.js`、`scene/interact.js`、`scene/render.js`(部分) | S1,S2,S3,S7 | **P0** | 品质 roll 上限导致传说不可达（**B2 阻塞**）；`valueMult` 死参数（C2） |
| S5 | **上鱼结算 / 图鉴收录 / 展缸分流** | `showCatch`、`recCodex`、`fameFromFish`、`fishGain`、`tankForFish`、`scene/boss3d.js` §12 | S2,S4,S6 | **P0** | 图鉴 `codex` 键在 `loadSave` 无校验（低风险） |
| S6 | **水族馆展缸 / 装修 / 门票** | `scene/tankdecor.js`、`scene/tank3d.js`、`scene/boss3d.js` §14、`S.aqua/bossTank/decor/tankLv` | S2,S3,S5,S8 | **P1** | 展缸 3D 最多渲染 6 条（槽位可到 12），视觉与数据不一致需说明；满缸文案容量 3 vs 6（C4） |
| S7 | **时间 / 日历 / 天气 / 潮汐 / 每日委托** | `game/daily.js`、`game/calendar.js`、`core/constants.js` `rollCommission`、`advanceDay/settleTicket/rollWeather` | S1,S2 | **P1** | 委托奖励锚定「生成当日海域」，完成不校验当前海域 → 跨海域套利（C3） |
| S8 | **黑杰克 BOSS 战** | `scene/scene.js` §10 `BJ`、`scene/render.js` `renderBJ`+技能、`scene/boss3d.js` §1 | S1,S2,S7(5 天周期),S6(标本入缸) | **P1** | 21 点反直觉伤害 + 10 技能「冷却一局」= 认知过载（C8）；`bossDmg` 死状态（C7） |
| S9 | **成长与解锁 / 成就** | `scene/boss3d.js` §11/§13、`rodSkill/hasSkill`、`S.fame` 解锁 | S1,S2,S4,S8 | **P1** | 鱼竿第 2–11 款与 10 个技能一一绑定，技能不可自由搭配 |
| S10 | **反馈 / UX / 渲染增强层** | `core/utils.js` toast/banner/buzz/edgeFlash、`ui/settings.js`、`engine/*`、`realistic/*`、`art/*` | 全部（非侵入包装） | **P2** | 4 个独立 `WebGLRenderer`（F/BV/CV/TV）；`DPR()` 单一钩子；`REAL`/`ARTFX` 可关 |

## 4. 依赖图（文本 DAG）

```
S1 常量表 ──┬─> S2 状态/存档 ──┬─> S3 派生经济 ─────────────┐
            │                  ├─> S7 时间/委托/日历 ──┐     │
            │                  └─> S9 成长/成就         │     │
            └─> S3                                       │     │
                                                        v     v
                              S4 钓鱼循环 ──> S5 结算/图鉴 ──> S6 展缸/装修/门票
                                    ^                              ^
                                    │                              │
                              S7(潮汐/天气/张力乘子)        S8 标本入缸
                                    │                              │
                                    └────── S8 黑杰克 BOSS ────────┘
                              S10 反馈/渲染层（横切，非侵入包装）
```
**实现顺序 ≠ 加载顺序**：`index.html` 的脚本加载顺序是 `core/constants → state → utils → derived → fishgen → scene → render → … → daily → autosave → storage → main`。`constants.js` 的函数体引用 `S`（`tankCap`/`tankUpCost`）、`state.js` 的函数体引用 `clamp`（`utils.js`）——均为**运行时解析**的隐式反向依赖，仅在全部脚本加载后调用才成立。这是 Phase 3 架构文档必须记录的契约。

## 5. 跨系统关键契约

| 契约 | 内容 |
|---|---|
| C-状态 | 全局对象：`S`(存档) `F`(钓鱼场景) `BV`(BOSS 小窗) `CV`(上鱼弹窗) `TV`(展缸) `BJ`(对战) `fp`(钓鱼状态机) |
| C-时间冻结 | `loop()` 中 `if(!busyUI()){ S.dayT += dt; ... }`；`busyUI()` = `catchOpen ∨ BJ.on ∨ seaModal ∨ tankOverlay` → **上鱼弹窗 / BOSS 战 / 神秘海域邀请 / 展缸详情期间天数不推进**。返回主界面时 `menuOpen=true` 同样暂停 |
| C-资源流 | 钓鱼 → `fish{value,qi,struggle}` → 卖出 `S.coins += fishGain` 或 陈列 `S.aqua[ti].push` → `prosper()/visitors()/ticketMult()` → `dailyTicket()` 日切结算 → 金币 → 鱼竿/装修/扩容/海域解锁 → 更高 `MAPS[].avg` 与 `tough` |
| C-知名度 | `fame` 唯一来源：卖鱼/陈列 `fameFromFish`、图鉴新种 +15、成就档位、装修 +3、扩容 +4、委托 +fame、BOSS 击破 `60+mapIdx×40`。唯一用途：`S.fame >= MAPS[i].fame` 解锁海域 |
| C-难度轴 | `ratio = struggle / rodAtk()` 同时被 钓鱼(收线/张力/反馈)、BOSS(伤害基值=rodAtk)、升级页 使用，是跨系统的单一平衡杠杆 |
| C-存档 | `save()` 写 4 处：`slotN` 主/备、`SAVE_KEY`/`SAVE_BAK`；自动 6s、`beforeunload`/`visibilitychange` 立即存；手动槽 `SAVE_MANUAL*` 独立不被覆盖 |

## 6. 红线扫描（设计理论）

| 红线 | 判定 | 说明 |
|---|---|---|
| 主导策略 | ⚠ 存在 | C3 委托跨海域套利；P3「低点数赢=高伤害」使「停在 12–13 点等庄家爆牌」成为 BOSS 战稳定最优，需确认是否为设计意图（若是，应写进 GDD 并加强提示） |
| 经济失衡 | ⚠ 存在 | `rollCommission.gold` 随天数线性 `(1+(day-1)×0.06)` 无上限；`ticketMult` 硬顶 5 而鱼价按海域指数增长（`avg` 34→55000），后期门票收益相对渔获可忽略，展缸经营在深海域后失去意义（支柱 P2 后期漂移） |
| 认知过载 | ⚠ 存在 | 11 竿 ×10 技能 ×「冷却一局」+ 黑杰克反直觉伤害 + 4 天气 ×4 潮汐 ×7 缸 ×7 装修 ×14 组成就；技能书与详情已做折叠（`details`），但 BOSS 战内无伤害预览之外的策略引导 |
| 支柱漂移 | ✅ 未发现新增 | 现有实现与 P1/P2/P3 一致；仅「后期展缸收益相对贬值」属长期漂移风险 |

## 7. 给下游 Phase 的接口信息

- **Phase 3 架构 / ADR**：见 §4 隐式反向依赖、`docs/ARCHITECTURE.md` 加载顺序、`C-时间冻结`、`DPR()` 钩子（`scene.js:4` 读 `window.__PERF__`）、`REAL`/`ARTFX` 包装 `buildScene/buildFishModel/renderScene/buildTankDecor` 的非侵入模式、4 套存档 key 命名空间。
- **Phase 3 可访问性**：主输入为 `pointerdown/up`（长按收线）+ `Space`（`core/autosave.js:5-18`）；`contextmenu`/`selectstart` 全局禁用；无 ARIA/焦点管理；`SETTINGS` 已提供 `vibrate`/`effects` 开关、`dayTimer` 仅隐藏显示不暂停计时；张力已做「颜色 + 文本 + 百分比」三重编码（可作 A 级参考基线）。
- **Phase 6 QA**：各 GDD §8「验收标准」可直接转测试用例；优先边界：张力 0.985/0.4s、11s 未收线、满缸、BOSS 缸溢出 `shift`、牌堆 <24 重建、3 心耗尽、加注扣 2 心、跨天结算、三槽切换、重置按钮。
- **Phase 6 性能/资产**：4 个 `WebGLRenderer` + `fitToCanvas` 每帧校正；展缸最多 6 个 3D 模型；`TANK_STYLES`(7) / `QUALITIES` 色值 / `ROD_COLORS`(11) / `MAPS` 配色为写实层资产审计锚点。

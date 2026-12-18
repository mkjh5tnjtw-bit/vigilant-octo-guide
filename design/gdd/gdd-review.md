# 跨 GDD 一致性评审 · 《深渊低语》

> Phase 2 产物 · design-strategist（文策渊） · 评审强度 lean
> 检查范围：`system-breakdown.md` + `fishing.md` + `aquarium.md` + `blackjack-boss.md` + `progression.md`，对照全部实现源码与 `index.html` 文案。

## 判定：**CONCERNS**（有条件放行）

- 系统边界、状态所有权、公式、依赖拓扑在 5 份文档之间**无相互矛盾**，术语与数值引用一致 → 文档集内部 **PASS**。
- 但「GDD 验收标准 ↔ 实际实现」对照时发现 **2 条 FAIL 级阻塞项**（存档重置失效、传说品质不可达）与 **8 条 CONCERN 级冲突**。这些是**实现/既有文案与设计规格不符**，不是本次新建文档之间的冲突。
- 建议：Phase 3/6 可并行启动，但 B1/B2 需主理人裁决是否列入本期修复；若列入，先修再冻结 QA 验收基线。

---

## 1. 一致性矩阵（文档集内部，PASS 项）

| 检查项 | 结论 | 证据 |
|---|---|---|
| 状态所有权 | PASS | `S` 归 progression/S2；`fp` 归 fishing/S4；`BJ` 归 blackjack-boss/S8；`TV/BV/CV/F` 归 S10。四份 GDD 无重复定义、无跨系统直接改写对方状态 |
| 数值单一来源 | PASS | `DAY_LEN=60`、`SEA_EVERY=5`、`TANK_CAP_MAX=12`、`TANK_GROW=1.42`、`DECOR_GROW=1.55`、`codexTotal=155` 在 4 份文档中引用值完全一致 |
| 公式一致性 | PASS | `ratio=struggle/rodAtk`、`comboBonus`、`fishGain`、`prosper/visitors/ticketMult/dailyTicket`、`bjDamageOf`、`rollCommission` 在多文档出现处写法与单位一致 |
| 资源流方向 | PASS | 钓鱼 → 结算/图鉴 → 展缸 → 门票 → 金币 → 鱼竿/装修/扩容/海域 → 更高 avg/tough，四份 GDD 与 `system-breakdown §5` 闭环一致 |
| 时间冻结契约 | PASS | `busyUI()` 与 `menuOpen` 的冻结语义在 fishing/aquarium/blackjack-boss/progression 四份 §7 均引用同一契约 |
| 图鉴与成就 | PASS | `codexTotal=155` = `MAPS.length×31` = 成就 `codex` 最高档 155；`ACH_VAL` 14 组与 `defaultState` 字段一一对应 |
| BOSS 周期 | PASS | `SEA_EVERY=5` / `isBossDay` / `nextSeaDay` / `showSeaPrompt` / 日历红标 / `#seaBox` 全部使用 `day%5===0`（300 秒） |
| 技能配额 | PASS | `BJ.skill{peek:1,soft:1,predict:2,split:1,aFlip:2}` 与 `SKILLS` 的 `use`、`renderBJ` 的 `keyMap`、`cdTxt` 分母一致 |

## 2. 阻塞项（FAIL 级，需主理人裁决）

### B1 · 「重置全部进度」实际无效 —— 存档系统验收不通过

| 项 | 内容 |
|---|---|
| 位置 | `core/storage.js:35-40` `$('#resetBtn').onclick` vs `core/state.js:8-11`（`SLOT_PREFIX`/`SLOT_INDEX_KEY`）、`core/state.js:71-85` `save()` |
| 冲突 | `resetBtn` 只 `removeItem(SAVE_KEY, SAVE_BAK, SAVE_MANUAL, SAVE_MANUAL_BAK)` 后 reload；但当前生效的进度来自 `deep-whisper-v2#slotN` 与 `#bak`，且 `loadSlotIndex()` 仍返回 `[true,…]`、`slotMeta(i)` 仍能读出旧档。UI 文案是「确定重置全部进度？」，实施后进度**完全保留** |
| 影响 | 玩家无法清空存档；`defaultState()` 的初始体验不可达；`progression.md §8` 验收 1 与存档类边缘情况无法验证；Phase 6 QA 会把此判为功能缺陷 |
| 修复建议 | ① 最小修复：循环中额外 `removeItem` 三个 `#slotN` 与 `#slotN#bak`，并 `removeItem(SLOT_INDEX_KEY)`、`removeItem(SLOT_ACTIVE_KEY)`；② 更稳妥：提供「重置当前槽位」而非全局重置，避免误删其他两个存档位。二选一请主理人/用户拍板 |
| 归属 | 代码实现 → 程基岩（经主理人中转）；验收用例 → 严守真（Phase 6） |

### B2 · 「传说」品质在正常钓鱼中不可达，史诗仅完美抛竿可达

| 项 | 内容 |
|---|---|
| 位置 | `game/fishgen.js:11-17`（`roll` 与阈值 0.40/0.76/1.10/1.42）+ `scene/scene.js:1602-1608`（唯一 `luck` 来源 0.15）vs `core/constants.js:16-22` `QUALITIES[4] {name:'传说', mult:8.0}` |
| 冲突 | `roll = rand + luck + (perfect?0.12:0)`，最大 `1 + 0.15 + 0.12 = 1.27`。`qi=4` 需 `roll>1.42`（即 `rand>1.15`，不可能）；`qi=3`（史诗，`>1.10`）仅完美抛竿时 `rand>0.83` 可达。实际普通抛竿上限「稀有」，完美抛竿上限「史诗」 |
| 影响 | 5 档品质只用到 4 档；`QUALITIES[4]` 的 ×8.0 售价、`'#ffb036'` 色值、`codex` 星级 `★★` 展示路径在钓鱼侧是死内容（仅 `bjEnd` 的 BOSS 标本 `qi:4` 借用「传说」标签）；`fishing.md §5` 记录了这一事实，但设计规格与数据表不一致 |
| 修复建议 | 三选一请主理人/用户拍板：**(a)** 降低 `qi=4` 阈值至 ≈1.20（完美抛竿约 7% 传说）；**(b)** 提高完美抛竿 `luck` 至 ≈0.30；**(c)** 承认「传说」为 BOSS 标本专属档，从 `QUALITIES` 钓鱼文案与图鉴星级中移除。**推荐 (a)**，保留 5 档收集深度且不动成长曲线 |
| 归属 | 数值决策 → 主理人/用户；若动数值需同步复核 `aquarium.md`（门票鱼价）与 `progression.md`（成就 earn 档位） |

## 3. CONCERN 级冲突（具体位置 + 修复建议）

| ID | 位置 | 冲突描述 | 修复建议 |
|---|---|---|---|
| **C1** | `scene/render.js:161-165` `bjPeek()` vs `core/constants.js:66-67` `SKILLS.peek` 文案 | 文案把 A 归入「小牌区间（A/2~6）」，但 `cardVal('A')=11`，`if(v>=10)` 把 A 判成「大牌区间（10/J/Q/K）」。玩家在暗牌为 A 时得到反向情报，直接影响要牌/停牌决策 | 按 **rank 语义**分档：`c.r==='A' → 小牌`、`cardVal>=10 → 大牌`、`>=7 → 中牌`；或统一改文案为「A 属大牌」。推荐前者（符合技能描述与黑杰克直觉）。注意 `bjPredict` 用 `cardVal>=10` 判「大牌 ≥10」是自洽的，无需改 |
| **C2** | `scene/scene.js:1606` 传入 `valueMult` vs `game/fishgen.js:2-46` 未读取 | `valueMult = (perfect?1.18:1)×(1+0.22power)×tide.value` 是完全的死参数；`tide.value` 与 `perfect` 售价加成已在 `makeFish` 内单独应用（`fishgen.js:27,29`），**远投的 `1+0.22power` 售价加成从未生效**，与「远投深水区，大鱼概率提升」的引导强度不匹配 | 二选一：把 `opts.valueMult` 接入 `value` 计算并移除 `makeFish` 内重复的 `tide.value`/`perfect` 乘子（避免双算），或删除死参数并修正文案。**必须二选一**，否则 `fishing.md §5` 无法给出唯一权威公式 |
| **C3** | `core/constants.js:131-142` `rollCommission(day,mapIdx)` + `game/daily.js:10-24` `updateCommission` | 奖励按**生成当日** `MAPS[mapIdx].avg` 计算，`ensureDaily` 只在天数变化时重 roll；完成委托不校验当前海域。玩家可在高 `avg` 海域（熔岩 55000）触发新委托后切回晨曦小溪（avg 34）用低难度条件完成，拿高额金币/知名度 → **主导策略 / 经济套利** | 三选一：① `updateCommission` 结算时按 `S.map` 重算 `gold/fame`；② 委托绑定生成海域，仅在 `S.map===c.mapIdx` 时计进度（需在委托对象加 `mapIdx` 字段，并同步 `loadSave` 白名单）；③ 明确写进 GDD 作为「允许玩家规划出海」的意图。**推荐 ①**（改动最小、保留跨海域自由） |
| **C4** | `index.html:128`「普通缸 4 格、BOSS 缸 **3** 格 → 最高 12 格」vs `core/constants.js:6,8` `BOSS_TANK_CAP=6`、`TANK_START[6]=6` | 静态帮助文案与实际初始容量差一倍；`aquarium.md §3` 采用实现值 6 | 改 `index.html:128` 为「BOSS 缸 6 格」；`index.html:118` 的「7 个展缸」与实现一致，保留 |
| **C5** | `index.html:48,118,128`「每天结束结算、**次日到账**」vs `game/daily.js:40-42` + `scene/tankdecor.js:311-320` | `advanceDay()` 在 `S.day++` **之前**调 `settleTicket()`，后者立即 `S.coins += t` 并 toast「门票到账」。实际是**日切即时到账**，没有「次日」环节；`#aquaProspect` 的「明日门票」也只是按当前缸内容预估 | 统一为「每日结束结算、即时到账」，「明日门票」改为「预计门票」；避免玩家预期次日再领一次 |
| **C6** | `scene/render.js:75-80` UI 文案 vs `scene/scene.js:1969-1974` `draw()` / `core/constants.js:72-73` `SKILLS.memory.detail` | 文案「已见 **J/Q/K**：n 张」但 `seenHigh` 统计 `cardVal===10`，含 `'10'`；且 `draw()` 在牌堆 <24 重建整副时**不重置** `seenHigh`，而「剩余大牌比例」按当前牌堆算 → 累计值与比例值语义混用，信息型技能给出误导情报 | 文案改「已见 10/J/Q/K」；`buildDeck()` 重建时同步 `BJ.seenHigh=0`，或把 UI 改为只显示「剩余大牌比例」单一口径 |
| **C7** | `scene/scene.js:1996,2214,2236,2270,2282` 写 `S.bossDmg` vs `scene/boss3d.js:185`「不保留伤害，永远满血」 | `bossDmg` 被 5 处写入、`loadSave` 校验并持久化，但**无任何读取/展示**；每次 `bjEnter` 都重置为 0 → 死状态，增加存档体积与认知噪声 | 确认「BOSS 不保留伤害」为设计意图后，从 `defaultState/loadSave/save` 及 5 处写入中移除；若保留作为未来续战钩子，需在 GDD 明示并加 UI |
| **C8** | `core/constants.js:63-95` 10 技能「冷却：一局」 + `scene/scene.js:2148` `bjDamageOf` | 「一局」在黑杰克语境极易被读成「一手牌」，实际指**整场 BOSS 战**（离开海域再进入才恢复）；叠加「赢牌点数越低伤害越高」这一反直觉规则，BOSS 战内认知负荷过高，且「停在 12–13 点等庄家爆牌」成为稳定最优策略（主导策略） | 文案统一为「冷却：整场 BOSS 战」；在 `#bjDmgTip` 已显示系数的基础上补一句「赢牌点数越低，伤害越高，别硬凑 21 点」。低点数高伤害若为设计意图请在 `blackjack-boss.md §1` 签字确认，否则需重设 `bjDamageOf` 曲线 |

### 次要项（不阻塞，建议随文案修订一并处理）

| ID | 位置 | 问题 |
|---|---|---|
| C9 | `core/constants.js:7` 注释 vs `:9` `TANK_BASE` | 注释「扩容底价随海域经济递增」，但 `[4]=500000 → [5]=30000`（变异池）→ `[6]=120000` 打断递增。属刻意的变异池优惠，需在注释/文档中明示 |
| C10 | `core/constants.js:153-161` `DECORS[].tmult/tpros` vs `core/derived.js:8-20` | 7 件装修的「门票 +x%/级」「繁荣 +n/级」是**纯文案字段**，不进入计算；实际收益统一由 `prosper()/ticketMult()` 按等级和给出。玩家会据此做次优装修选择 |
| C11 | `game/fishgen.js:44` `f.big` vs `scene/scene.js:1601,1628` `giant` | `big`（`struggle/rodAtk>0.95` 或 隐藏且 >3kg）与 `giant`（5% 标记）是两个字段，UI 都写「🚨 巨物」；`showCatch` 的「· 🚨巨物」挂在品质行却用 `fish.giant`。建议分别命名「大鱼预警 / 巨物」 |
| C12 | `index.html:90` `#dayBadge` 初始「第1天 · **2:00**」 vs `DAY_LEN=60` | 静态占位与 `#ui-left` 初始「1:00」不符；首帧即被 `updateTop()` 覆盖，仅属 cosmetic |

## 4. 设计红线复扫（与 system-breakdown §6 对照）

| 红线 | 结论 | 关联项 |
|---|---|---|
| 主导策略 | ⚠ 2 处：委托跨海域套利（C3）、BOSS 低点数停牌（C8，待裁决是否为意图） | C3, C8 |
| 经济失衡 | ⚠ 2 处：委托 `gold` 随天数线性无上限；`ticketMult` 硬顶 ×5 与 `avg` 指数增长的长期错配 | progression §5、aquarium §5 |
| 认知过载 | ⚠ BOSS 战内 10 技能 + 反直觉伤害 + 「一局」术语；已用 `details` 折叠技能书与实时 `#bjDmgTip` 缓解 | C8 |
| 支柱漂移 | ✅ 文档层未发现；P1/P2/P3 与实现一致。仅「后期展缸收藏激励触顶」为长期风险 | — |

## 5. 放行建议与需用户/主理人拍板项

1. **裁决 B1**：全局重置 vs 仅重置当前槽位（涉及存档位误删风险，需用户确认）。
2. **裁决 B2**：传说品质三方案（推荐调阈值至 ≈1.20）。
3. **裁决 C8**：「低点数赢 = 高伤害」是否为 P3 设计意图；若不是，`bjDamageOf` 需重设并同步 `blackjack-boss.md §5`。
4. **裁决 C2/C3**：选择修复路径后，由我同步更新对应 GDD 的公式节与验收标准，再冻结 Phase 6 基线。
5. 其余 C1/C4/C5/C6/C7/C9–C12 均为文案或单点逻辑修订，可并入常规迭代，不阻塞 Phase 3/6。

## 6. 给 Phase 3 / Phase 6 的接口信息（本评审产出）

- **Phase 3 架构 / ADR**：把「`busyUI()` 冻结天数」「`menuOpen` 暂停时间与自动存档」「`save()` 四写路径 / `loadSave` 白名单」「`DPR()` 单钩子」「`REAL`/`ARTFX` 非侵入包装」写为显式契约；记录 `constants.js ↔ state.js ↔ utils.js` 的运行时反向解析依赖；B1 若修复需在 ADR 记一条「槽位与旧兼容档的清理由统一入口负责」。
- **Phase 3 可访问性**：以「张力颜色+文本+百分比三重编码」为 A 级参考；重点缺口为纯 pointer 长按输入（仅 `Space` 兜底）、无 ARIA/焦点管理、全局禁用 `contextmenu`/`selectstart`；C1 的情报分档若按颜色呈现需补文本编码。
- **Phase 6 QA 用例优先级**：B1（重置后三槽确实为空）、B2（完美抛竿 N 次出现传说）、C1（暗牌 A 归小牌）、C2（远投售价是否生效）、C3（高海域生成委托→切低海域完成的收益）、C5（门票到账时序）、C6（牌堆重建后 `seenHigh` 口径）、BOSS 缸 `shift()` 丢弃最旧标本、`deck<24` 重建、3 心耗尽与加注扣 2 心、满缸 `#catchKeep` 禁用。
- **Phase 6 性能 / 资产**：4 个 `WebGLRenderer`（F/BV/CV/TV）+ `fitToCanvas` 每帧校正；展缸最多 6 个 3D 模型 vs 12 槽位；`QUALITIES[4]` 色值若按 B2(c) 移除需同步写实层鱼体与图鉴星级资源。

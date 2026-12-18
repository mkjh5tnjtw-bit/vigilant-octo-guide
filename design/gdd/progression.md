# GDD · 存档与成长 / 经济 / 每日委托（Progression & Daily）

> 对应系统 S2、S7、S9（含 S1 数据表、S3 经济结算时序） · Phase 2 lean 八节
> 实现：`core/state.js` `core/storage.js` `core/autosave.js` `core/utils.js` `core/derived.js` `core/constants.js` · `game/daily.js` `game/calendar.js` · `scene/tankdecor.js` §15 · `scene/boss3d.js` §11/§13 · `ui/settings.js`

## 1. 目的

把「一竿一鱼」的短循环拉成 **11 款鱼竿 / 5 片海域 / 14 组成就** 的长线进度，并用 **60 秒一天** 的日历节奏（天气、潮汐、委托、5 天一次 BOSS）给每次上线一个可规划的短期目标。存档系统保证进度在多槽位/刷新/切后台下不丢。自我决定论「胜任」由鱼竿 ×2 攻击力阶梯与可见解锁门槛承担；「自主」由日历预判与海域选择承担。

## 2. 玩家动词

升级鱼竿、升级装修、解锁海域、前往海域、领取成就档位、新建/进入/删除存档位、手动存档/读档、重置、翻日历页/点日期、查看潮汐与委托、在设置中切换 4 个开关。

## 3. 规则与状态

**存档键位**（`localStorage`）：
| 键 | 用途 |
|---|---|
| `deep-whisper-v2#slotN` / `#bak`（N=1..3） | 三个独立存档位，各主档+备份 |
| `deep-whisper-slot-index` / `deep-whisper-slot-active` | 槽位存在标记 / 上次进入的槽位 |
| `deep-whisper-v2` / `#bak` | 旧入口兼容档（每次 save 同步写） |
| `deep-whisper-v2#manual` / `#manual#bak` | 手动槽，不被 6 秒自动保存覆盖 |
| `deep-whisper-settings` | 4 个布尔开关 |

`save()` 写 4 处并 `S.slotTs=Date.now()`；`loadSave(keys)` 依次尝试主/备，逐字段白名单校验（coins/rod/unlocked/day/wx/decor/tankLv/aqua/bossTank/codex/ach/daily…），失败回退下一 key。
**自动保存**：`loop()` 每 6 秒（`SETTINGS.autoSave`）；`beforeunload`/`visibilitychange(hidden)` 立即存。`menuOpen=true`（开始界面）时 `loop` 不推进时间也不自动存。

**`defaultState()`**：`coins:300, rod:1, fame:0, unlocked:[T,F,F,F,F], map:0, day:1, dayT:0, wx:'sunny', combo/maxCombo/catches/giants/totalEarned/perfects/hiddens:0, bossDmg:{}, bossDead:{}, seaVisits:0, decor[7]=0, tankLv[7]=0, aqua[6]=[], bossTank:[], codex:{}, ach:{}, lastTicket:0, seenMaps[5]=0, daily:{commission:null,tideDay:0}, slotTs:0`。

**时间循环**：`loop(ts)` → `dt=min(0.1, Δt/1000)` → 非 `busyUI()` 时 `S.dayT += dt` → `≥DAY_LEN(60s)` 调 `advanceDay()`：
`settleTicket()` → `S.day++` → `S.dayT=0` → `rollWeather()` → `applyLook(S.map,true)` → toast → `save()` → 各 render → `ensureDaily()` → `renderCommission/renderCalendar` → `if(day%5===0) showSeaPrompt()`。
`rollWeather()` 概率：晴 44% / 雨 26% / 雾 20% / 极光 10%。

**每日委托**：`ensureDaily()` 在 `commission.day !== S.day || tideDay !== S.day` 时 `rollCommission(S.day, S.map)` 并 `tideDay=S.day`。
`rollCommission` 用确定性 `rngFrom(day×7919 + mapIdx×104729)` 选 `COMMISSION_KINDS`，`scale = 1 + max(0,day−1)×k.step + mapIdx×0.12`；`target = max(1, round(k.base×scale))`，`combo/perfect` 上限 8、`giant` 上限 2；奖励 `gold = max(30, round(MAPS[mapIdx].avg × k.gold × (1+max(0,day−1)×0.06)))`、`fame = max(1, round(k.fame×(1+mapIdx×0.5)))`。
`updateCommission(ctx)`：`combo` 类需当场 `ctx.combo ≥ target` 才置满，其余按 `commissionProgress(kind,ctx)` 累加；达成时 `c.done=true`、`S.coins += gold`、`S.totalEarned += gold`、`S.fame += fame`、`save()` + 全量 render。

**潮汐**：`tideOfDay(day) = TIDES[(day−1) % 4]`（平潮/大潮/暗潮/涌潮），影响钓鱼 bite/value/hidden/giant/tension 乘子（见 fishing.md §5）。日历 `showCalDetail(d)` 用同一函数预告任意日潮汐 → **可预判**。

**成长**：`RODS[11]` atk 10→10240（×2），cost 0/150/570/1800/5400/16500/49500/157500/510000/1650000/5400000；升级 `S.coins -= cost; S.rod++`。技能 `rodSkill() = SKILLS[S.rod-2]`（第 2–11 竿各绑 1 个，共 10 个，冷却均为「一局」）。海域解锁 `S.fame >= MAPS[i].fame`（0/160/700/2000/4200）→ `S.unlocked[i]=true`；`[data-go]` 切换 `S.map` 并 `S.combo=0`、`fpIdle('arrived')`、`hintMap(i)`。

**成就**：14 组 `ACHS`，每组多档 `tiers`，`ACH_VAL` 用 `S`/派生值计算当前值，`renderAch` 允许领取 `v ≥ tiers[claimed]` 的下一档，奖励 `gold[claimed]` + `fame[claimed]` 并写 `S.ach[id]`。

**设置**：`DEFAULT_SETTINGS = {vibrate:true, effects:true, autoSave:true, dayTimer:true}`；`applySettings()` 仅切换 `#ui-left`/`#ui-daybar` 的 `display`（`dayTimer` **不暂停计时**）。

## 4. 输入与输出

**输入**：`loop` 的 `dt`、`SETTINGS`、`activateTab`、`#dayStat`/`#homeTab`、存档位按钮、`#saveManual/#loadManual/#resetBtn`、`#doUp/[data-decor]/[data-buy]/[data-go]/[data-ach]`、日历 `#calPrev/#calNext/#calToday/[data-day]`、设置 `[data-set]`。

**输出**：`S` 全字段、`localStorage` 全部键、`#ui-*` 顶栏（每 0.25s 刷新）、各页 render、`toast/banner/buzz`、日历 `#calGrid/#calDetail/#calBossInfo`、委托 `#commissionBox/#tideLine`、`#seaModal`。

## 5. 数值与平衡

| 公式 | 变量与单位 | 出处 |
|---|---|---|
| `DAY_LEN = 60` | 秒/天 | `constants.js:2` |
| `SEA_EVERY = 5` | 天/次神秘海域 → 300 秒 | `constants.js:3` |
| `RODS[i].atk = 10 × 2^i`；`cost` 约 ×3.3/级 | 攻击力(伤害点)、金币 | `constants.js:49-61` |
| `scale = 1 + (day−1)×step + mapIdx×0.12` | `step` 0.05–0.35，`day` 天 | `constants.js:134` |
| `gold = max(30, round(avg × k.gold × (1+(day−1)×0.06)))` | 金币；`k.gold` 3.5–9 | `constants.js:139` |
| `fame = max(1, round(k.fame × (1+0.5×mapIdx)))` | 知名度；`k.fame` 0.6–1.6 | `constants.js:140` |
| `isBossDay(d) = d % 5 === 0`；`nextSeaDay() = ceil(day/5)×5` | 天 | `calendar.js:3`、`scene.js:1983` |
| `MAPS[i].fame` = 0/160/700/2000/4200 | 知名度门槛 | `constants.js:25-45` |
| `MAPS[i].avg` = 34/230/1500/9000/55000 | 金币（单鱼均价） | 同上 |
| `ACH_VAL` 14 组、`tiers` 上限：catches 800 / codex 155 / maps 5 / boss 10 / combo 15 / aqua 24 / decor 105 / earn 5e6 / giant 20 / sea 12 / rod 11 / perfect 80 / hidden 15 / vet 50 | 混合单位 | `constants.js:177-206`、`boss3d.js:336-351` |

**`COMMISSION_KINDS`**（`base` / `step` / `gold` / `fame`）：catch 5/0.35/3.5/0.6、quality 3/0.22/5/0.9、perfect 2/0.10/6/1.0、combo 3/0.14/5.5/1.0、giant 1/0.05/9/1.6。

**平衡结论 / 红线**：
- ⚠ `gold` 随天数线性 `×(1+0.06(day−1))` **无上限**，而 `MAPS[].avg` 固定；第 50 天熔岩深渊的 giant 委托可达 `55000×9×3.94 ≈ 195万` 金币，接近末级鱼竿 540 万。属长期经济失衡风险。
- ⚠ 委托奖励锚定**生成当日**的 `S.map`，`updateCommission` 不校验完成时的海域 → 高海域生成高额委托后切回低海域完成，构成主导策略（C3）。
- `DAY_LEN=60s` 但 `busyUI()` 会冻结计时，实际「一天」可被弹窗/BOSS 战拉长无限久；这是设计意图（不被打断），但使日历预告的「还有 N 天」不能换算成真实时间。
- `ticketMult` 硬顶 ×5、成就 `aqua` 上限 24 条（7 缸×12 = 84 槽）→ 收藏激励存在封顶（详见 aquarium.md）。

## 6. 反馈与 UI

顶栏 `#ui-coins/#ui-fame/#ui-prosper/#ui-visitors/#ui-day/#ui-left/#ui-dayfill/#ui-wicon/#ui-wx`，每 0.25s `updateTop()`；`#mapBadge/#rodBadge/#dayBadge/#comboBadge`。
升级页：鱼竿卡 + 11 格 `#rodStrip`、技能详情与可折叠 `#skill-book`（10 技能全解）、7 行装修 `#decorList` + `#decorStat`、5 张地图卡（含知名度进度条）、`#seaBox`（BOSS 只读信息）。
成就页 `#achBox`（进度条 + 领取按钮）；日历页 `#calGrid`（30 天/页、BOSS 日红标）、`#calDetail`（点日期显示 BOSS 情报与潮汐）、`#calBossInfo`；钓鱼页 `#commissionBox` 进度条与 `#tideLine`。
开始界面 `#slotList` 显示 `第 N 天 · 金币 · Lv.鱼竿 · 渔获数 · 时间戳`；`toast/banner/buzz` 统一反馈。

## 7. 依赖与边界

- **依赖**：S1 常量、S3 派生（顶栏繁荣/游客）、S4 委托 ctx、S6 展缸链（门票结算）、S8 `showSeaPrompt`/BOSS 日、S10 反馈与 `applyLook`。
- **边界 1**：`loadSave` 逐字段白名单校验；`unlocked[0]` 强制 true；`map` 若未解锁回退 0；`b.dayT` clamp 到 `[0,60]`；`rod` clamp `[1,11]`；`decor` clamp `[0,15]`；`tankLv` clamp `[0,tankUpMax]`。**`codex`/`ach` 无键与档位上限校验**（低风险）。
- **边界 2**：读手动档会立即 `save()` 同步自动档（避免 6 秒后回写旧进度），并丢弃运行时对局（`BJ.on=false`、`catchOpen=false`、隐藏各 overlay）。
- **边界 3**：`#homeTab` 回主界面 `menuOpen=true` 并 `renderSlots()`，但 `S.dayT` 停止推进；`startGame()` 在 `gameBooted=true` 时走 `refreshAll()` 不重复绑定事件。
- **边界 4**：`nextSeaDay()` 在 `day%5===0` 时返回当天（0 天后），日历用 `left===0 → '就是今天！'` 处理；`#seaBox` 与 `showSeaPrompt` 用 `day%5===0` 分支规避。
- **边界 5**：`SETTINGS.dayTimer=false` 只隐藏倒计时显示，`S.dayT` 照常推进。
- **边界 6**：`resetBtn` 删除 4 个旧/手动键并 `location.reload()`，但**不删 `#slotN` 档与 `slot-index`** → 「重置全部进度」实际无效（**B1 阻塞**）。

## 8. 验收标准与边缘情况

**验收**：
1. `defaultState()` 初始值与 §3 一致；`save→loadSave` 往返后所有字段一致（含 `aqua/bossTank` 按容量截断）。
2. 三个槽位互相隔离；切换槽位后 `S` 与顶栏、各页 render 完全刷新；手动槽不被 6 秒自动保存覆盖。
3. `S.dayT` 从 0 到 60s 触发一次 `advanceDay()`：门票结算 → 天数 +1 → 天气变更 → 委托与潮汐刷新 → 每 5 天弹 `#seaModal`。
4. `rollCommission(day,mapIdx)` 对相同入参结果确定（`rngFrom` 种子）；`ensureDaily` 一天内不重 roll。
5. 委托达成后 `coins/totalEarned/fame` 增加且 `c.done=true`，`renderCommission` 显示「✅ 已完成 · 明日刷新新委托」。
6. 鱼竿升级扣费正确且 `rodAtk()` 翻倍；海域解锁受 `fame` 门槛约束；成就领取按档位递增。
7. `busyUI()`/`menuOpen` 为真时 `S.dayT` 不推进。

**边缘情况**（≥3 类）：
- **存档类**：主档损坏回退备份档；`localStorage` 不可用（catch 静默）；旧版单档自动迁入 1 号槽（`loadSlotIndex`）；`resetBtn` 未清槽位（B1）；`saveManual` 失败提示「本地存储不可用」。
- **时间类**：切后台 `visibilitychange` 立即存但 `dt` 被 clamp 0.1s，回来不会连跳多天；`dayTimer` 关闭仅隐藏 UI；`day` 无上限（32-bit `|0`）；`calPage` clamp `[1,999]`。
- **委托类**：`combo` 类必须当场达到目标连击（不是累加）；`perfect`/`giant` 的 target 上限 8/2；`commissionProgress` 对未知 kind 返回 0；重复 `updateCommission` 在 `c.done` 后直接 return。
- **交互类**：`#homeTab` 回主界面时 `activateTab('fish')` 不重置进行中的 `fp`（仅 `idle` 时调 `fpIdle`）；`refreshAll()` 只重建 UI 与场景状态、不重复绑定事件。
- **数值类**：`fame` 门槛与 `MAPS[i].fame` 比较用 `>=`；`S.unlocked[b.map]` 为 false 时 `loadSave` 强制 `map=0`。

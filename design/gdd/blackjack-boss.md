# GDD · 黑杰克 BOSS 战（Blackjack Boss）

> 对应系统 S8（依赖 S7 的 5 天周期、S6 的标本入缸、S9 的鱼竿/技能） · Phase 2 lean 八节
> 实现：`scene/scene.js` §10 (1936–2289)、`scene/render.js` `renderBJ`+4 个技能函数、`scene/boss3d.js` §1、`scene/interact-boss.js`、`core/constants.js` `SKILLS/BOSSES`、`core/autosave.js` `#seaGo/#seaNo/#bjLeave`

## 1. 目的

交付设计支柱 **P3「每 5 天一次的低语」**：用日历稀缺性制造准备期与仪式感，并把熟悉的 21 点规则**反转**为「赢的点数越低、伤害系数越高」，迫使玩家放弃「凑 21 点」的直觉、重新学习风险判断。三心制 + 加注/加倍/分牌提供 Killer 型玩家的赌命空间；10 款鱼竿技能把 BOSS 战与成长系统绑死。

## 2. 玩家动词

要牌 / 停牌 / 加倍 ×2 / 加注 ×2 / 继续下一手 / 撤退 / 离开海域；主动技能：观察暗牌、补牌预判、切换 A 点、强制分牌；查看 BOSS 小窗（拖动旋转、滚轮缩放）。入口动词：在 `#seaModal` 点「前往探查」或「暂时不去」。

## 3. 规则与状态

**入场**：`SEA_EVERY=5`，`DAY_LEN=60s` → BOSS 周期 300 秒。`advanceDay()` 中 `S.day % 5 === 0` 触发 `showSeaPrompt()`；`#seaGo` → `currentBossIdx()` → `bjEnter(bi)`。日历 `isBossDay(d) = d%5===0`、`nextSeaDay() = ceil(day/5)×5`。
`currentBossIdx()`：`!S.bossDead['mi-0'] ? 0 : (!S.bossDead['mi-1'] ? 1 : -1)`，每张图 2 个 BOSS（共 10 个），顺序解锁。
`bjEnter`：**每次进入满血**（`S.bossDmg[id]=0`、`BJ.hp=b.hp`）、`hearts=3`、新牌堆、技能配额重置、`S.seaVisits++`。

**`BJ` 状态**：`on, mapIdx, bossIdx, boss, bossId, hp, hpMax, hearts, deck, dealer, hands, active, hole, phase('idle'|'play'|'result'|'over'), raised, seenHigh, skill, skillMax, luckyHit, peekText, log, resultLines, gained`。

**牌与手牌**：6 副 ×4 花色 ×13 点 = **312 张**，`buildDeck()` Fisher-Yates 洗牌；`draw()` 在 `deck.length<24` 时重建整副。`cardVal`: A=11、J/Q/K=10、其余面值。`handValue(cards,aMode)` 累加后 `while(total>21 && aces>0) total-=10`；`aMode='low'` 强制 −10（仅在仍有 A 时生效），`'high'`/`null` 为软牌。`isBJ` = 2 张且 A + 10 点牌。

**回合**：`bjStartRound()` 发 `p=[draw,draw]`、`d=[draw,draw]`（`BJ.hole=true` 隐藏庄家第 2 张）→ 应用 `floor12` / `luckyBJ` → 任一方黑杰克直接 `bjResolve()`。玩家动作后经 `bjNextHand()`（多手时递进）进入 `bjResolve()` → `bjDealerPlay()` → 结算 → `phase='result'` → 「继续下一手」重开。

**庄家**：`standAt = hasSkill('dealer18') ? 18 : 17`，循环上限 14 次；`steady` 技能在庄家补到 20/21 时 40% 弃该张重抽。

**胜负优先级**（`bjResolve`）：爆牌→lose；pBJ && !dBJ→win；dBJ && !pBJ→lose；双方 BJ→push；庄家爆→win；pv>dv→win；相等→push；否则 lose。

## 4. 输入与输出

**输入**：`#seaGo/#seaNo`、`#bjHit/#bjStand/#bjDouble/#bjRaise/#bjNext/#bjBack/#bjLeave`、`#skPeek/#skPre/#skA/#skSplit`、`bindOrbit('#bossCanvas')`、`rodAtk()/rodSkill()/hasSkill()`、`S.map/S.day/S.bossDead/S.bossDmg/S.seaVisits`。

**输出**：
- 伤害 → `BJ.hp`、`S.bossDmg[id]`
- 胜利 → `S.bossDead[id]=true`、`S.coins += reward`、`S.totalEarned += reward`、`S.fame += 60+40×mapIdx`、BOSS 标本入 `S.bossTank`、成就 `boss`/`sea`/`rod` 联动
- 失败/撤退 → `S.bossDmg[id]=0`、`BJ.hp=hpMax`（满血恢复）
- 反馈：`#bjHpFill/#bjHpText/#bjHearts/#bjDealerCards/#bjHands/#bjLog/#bjActions/#bjSkills/#bjDmgTip`、dmg-pop、banner/toast/edgeFlash/buzz/camShakeBoss

## 5. 数值与平衡

> 变量单位：`atk`=鱼竿基础攻击力(伤害点)，`pv/dv`=玩家/庄家点数(点)，`dmg`=伤害(点)，`hp`=BOSS 血量(点)，`reward`=金币。

| 公式 | 出处 |
|---|---|
| `bjDamageOf(pv) = atk × (1 + 0.1×(21 − min(21,pv)))` | `scene.js:2148` |
| 单手结算：`dmg = round(max(1, bjDamageOf(pv) × (doubled?2:1) × (raised?2:1) × (pBJ∧luckyBJ∧!luckyHit?1.5:1) × (split?1.15:1)))` | `scene.js:2177-2183` |
| 失败扣心：`lose = raised ? 2 : 1`（每手分别结算，分牌两手最多扣 4 心，被 clamp 到 0） | `scene.js:2187` |
| `BJ.hp = max(0, hp − totalDmg)`；`S.bossDmg[id] = min(hpMax, hpMax − hp)`（累计已造成伤害） | `scene.js:2212` |
| `reward = b.reward \|\| round(hp×8)`；`S.fame += 60 + 40×mapIdx` | `scene.js:2238-2241` |
| 标本 `value = round(min(reward×0.18, 260000))`，`qi=4`（传说） | `scene.js:2245-2251` |

**BOSS 表**（`BOSSES[mi][k]`，hp / 形态参数 h / reward）：

| 海域 | BOSS-0 | BOSS-1 |
|---|---|---|
| 晨曦小溪 | 裂鳃·变异溪鲶 50 / 900 | 双首·白鳞蛟 100 / 2600 |
| 迷雾湖泊 | 雾生·沉湖巨鲵 200 / 7000 | 千目·湖心水母王 400 / 20000 |
| 珊瑚浅滩 | 六臂·腐化海妖 800 / 60000 | 尖牙·潮汐王鲷 1000 / 145000 |
| 深蓝海域 | 黑潮·深渊巨鱿 1400 / 330000 | 吞月·虚空鲸 2800 / 900000 |
| 熔岩深渊 | 熔心·不灭龙鱼 5600 / 2400000 | 终焉·混沌鲲 33333 / 9000000 |

**技能配额**（`BJ.skill = {peek:1, soft:1, predict:2, split:1, aFlip:2}`，冷却 = **一局 = 整场 BOSS 战**，离开再进入才恢复；被动常驻）：`peek` 暗牌分档、`soft` 15% 抵消爆牌（每局一次）、`memory` 显示剩余大牌比例、`steady` ≥17 提示停牌 + 庄家 20/21 40% 重抽、`flexA` 切 A、`predict` 看下一张大小档、`split` 起手同点值拆两手 ×1.15、`dealer18` 庄家停牌线抬到 18、`floor12` 起手 ≥12（最多重抽 12 次）、`luckyBJ` 25% 开局直接黑杰克 / 凑成黑杰克 ×1.5。

**平衡结论 / 红线**：
- **反直觉核心**：`pv=21` → ×1.0；`pv=12` → ×1.9。因此「凑黑杰克」反而是最低伤害；配合 `floor12`（起手 ≥12）与「庄家爆牌即赢」，**稳定最优策略是低点数停牌等庄家爆**，加注/加倍用于放大该策略。这是 P3 的设计意图还是疏漏，需主理人裁决（见 review）。
- `raised` 是**整轮**标记，分牌两手都 ×2 且各扣 2 心，风险收益同步翻倍，符合描述。
- `S.bossDmg` 被写入但从不被读取（UI 明示「不保留伤害，永远满血」），属死状态（C7）。
- `bjPeek` 用 `cardVal(dealer[1])>=10` 判大牌，而 A 的 `cardVal=11` → A 被归入「大牌区间」，与技能文案「小牌（A/2~6）」冲突（C1）。

## 6. 反馈与 UI

`#bjOverlay` 全屏 + `#clownBg` 小丑背景 + `BV` 3D BOSS 小窗（`buildHorrorBoss` 按 `mapIdx*2+bossIdx` 选形态，呼吸式逼近镜头）。血条、三颗心（♥/♡）、庄家暗牌 `🂠`、`#bjLog`（经 `safeHtml` 白名单净化）、`#bjDmgTip` 实时显示 `基础伤害 + 基础×(21−点数)×0.1 → 系数 ×.x ＝ 伤害`、技能区显示「本局剩余 n/m 次 · 用尽后需离开海域再进入才恢复」。
`popDamage` 浮动伤害数字；`camShakeBoss` + `edgeFlash` + `banner`/`toast` 区分胜败。战败文案「BOSS 已满血恢复 —— 5 天后再来时，它将以完整状态迎接你」；击破 BOSS-0 文案「海域变得平静了些许，但我总感到没那么简单」+「更深处的第二个 BOSS 已在这片海域苏醒…」——**当前唯一的叙事推进点**。
`BJ.on` 属于 `busyUI()` → **BOSS 战期间天数冻结**，战局不受 60s 日切打断。

## 7. 依赖与边界

- **依赖**：S1（`BOSSES/SKILLS/SEA_EVERY/RODS`）、S2 存档、S7（`advanceDay/showSeaPrompt/currentBossIdx/nextSeaDay`）、S9（`rodAtk/rodSkill/hasSkill`）、S6（`S.bossTank`/`tankCap(6)`/`renderAqua`）、S10（`BV`/`buildHorrorBoss`/`spawnClowns`/`safeHtml`）。
- **边界 1**：撤退 `bjLeave()` 在 `phase!=='over'` 时重置 `S.bossDmg` 与 `BJ.hp`；`#bjLeave` 在 `phase==='over'` 文案变「离开海域」。
- **边界 2**：读手动存档会强制 `BJ.on=false` 并隐藏 `#bjOverlay`，避免旧对局写回新档（`core/storage.js:23-30`）。
- **边界 3**：`bjRaise` 要求 `BJ.hearts≥2` 且 `!BJ.raised`；`bjDouble` 要求手牌恰 2 张；`bjSplit` 要求起手两张 `cardVal` 相同且不消耗额外下注。
- **边界 4**：`draw()` 在牌堆 <24 时重建整副但 `seenHigh` 不重置，`memory` 的「已见张数」为整局累计而「剩余大牌比例」按当前牌堆计算（C6）。
- **边界 5**：`BJ.phase='over'` 后不再调 `bjStartRound()`；胜负判定优先级高于心数判定（`BJ.hp≤0` 优先于 `hearts≤0`）。

## 8. 验收标准与边缘情况

**验收**：
1. 每 `S.day%5===0` 弹出 `#seaModal`；`nextSeaDay()` 与日历 `isBossDay` 一致。
2. `bjEnter` 后 `BJ.hp===hpMax`、`hearts===3`、技能配额为初始值；`S.seaVisits+1`。
3. 6 副牌 312 张、A=11/爆牌自动降 1、`floor12` 起手 ≥12、`dealer18` 庄家 17 点继续补牌。
4. 伤害公式与 `bjDamageOf` 一致：21 点 ×1.0、12 点 ×1.9；加倍/加注/分牌/幸运黑杰克倍率按 §5 叠加。
5. 胜利写入 `S.bossDead`、`reward`、`fame`、标本；失败或撤退后再次进入为满血。
6. 技能次数用尽后按钮置灰，仅 `bjLeave` 后再次 `bjEnter` 才恢复；被动技整局生效。
7. BOSS 战期间 `S.dayT` 不推进。

**边缘情况**（≥3 类）：
- **规则类**：双方黑杰克 → push 不扣心；庄家 20/21 被 `steady` 重抽；`bjDealerPlay` 循环上限 14；`handValue` 的 `aMode='low'` 在无 A 时提前返回（不生效）；`isBJ` 要求恰好 2 张。
- **多手类**：强制分牌后两手共享 3 心、都带 ×1.15、加注时两手都 ×2 且各扣 2 心；`bjNextHand()` 跳过已 `done` 的手。
- **状态类**：`BJ.hearts` 被 `Math.max(0, …)` clamp；`BJ.hp≤0` 与 `hearts≤0` 同帧时胜利优先；`phase==='over'` 时 `bjLeave` 不再重置。
- **容量/存档类**：`S.bossTank` 超过 `tankCap(6)` 时 `shift()` 丢最旧标本；`loadSave` 按 `capFromLv(6, S.tankLv[6])` 截断；`bossDmg` 写入但不影响任何显示。
- **输入类**：`#seaGo` 在 `currentBossIdx()<0` 时置灰「这片海域已无 BOSS」；`BJ.on` 时 `busyUI()` 阻断钓鱼输入与天数推进。

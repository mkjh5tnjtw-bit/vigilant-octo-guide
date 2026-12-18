# GDD · 钓鱼循环（Fishing Loop）

> 对应系统 S4（含 S5 上鱼结算/图鉴收录/展缸分流的交接） · Phase 2 lean 八节
> 实现：`scene/scene.js` §8 (`fp` 1522–1851)、§9 (`showCatch` 1873–1933)、`game/fishgen.js`、`scene/interact.js`、`core/autosave.js`

## 1. 目的

交付设计支柱 **P1「一竿两难」**：用「蓄力时机」+「收线张力风险」两次连续判断产生可掌控的紧张感，并作为全游戏唯一的**资源生产入口**（鱼 → 金币/知名度/图鉴/展缸）。心流由 `ratio = struggle/rodAtk` 显式调节；自我决定论「胜任」由可见的力量对比与张力条提供。

## 2. 玩家动词

| 动词 | 输入 | 生效条件 |
|---|---|---|
| 蓄力 | 按住 `castBtn` / `Space` | `fp.state==='idle'` ∧ `!busyUI()` ∧ `isTabFish()` |
| 松手抛竿 | `pointerup` / `keyup Space` | `fp.charging` |
| 快速抛竿 | 点按水面（未拖动、非蓄力） | `fp.state==='idle'`，直接 `startCast(0.62+rand×0.18, false)` |
| 长按收线 | 按住画面 / `Space` | `fp.state==='biting'` → `fp.holding=true` |
| 松手缓释 | `pointerup` / `keyup Space` | `fp.holding=false` |
| 转视角/缩放/复位 | 拖拽、滚轮、双指、双击 | 始终；拖动 >9px 阈值，避免轻点误判 |

## 3. 规则与状态

**状态机 `fp`**：`idle → charging → casting(0.62s) → waiting(咬钩计时) → biting → done → idle`。
`fp` 字段：`state, t, charging, power, perfect, holding, charge, tension, fish, biteTimer, surgeT, overt, reel, tRate, started`。

| 转移 | 条件 |
|---|---|
| `idle→casting` | `releaseCast()`，`perfect = (0.70 ≤ power ≤ 0.86)` |
| `casting→waiting` | `fp.t > 0.62` |
| `waiting→biting` | `fp.t ≥ fp.biteTimer`，调用 `startBite()` 生成鱼 |
| `biting→done` | `charge ≥ 1` → `landFish()`；`tension ≥ 0.985` 持续 `0.4s` → `lineBreak()`；`fp.t > 11s ∧ !started` → `escapeFish()` |
| `done→idle` | 断线/脱钩 `setTimeout 150ms` → `fpIdle(hint)`；上鱼 `420ms` → `showCatch()` → `closeCatch()` → `fpIdle()` |

**鱼对象**（`makeFish` 输出）：`{name, hidden, qi, weight, value, struggle, mapIdx, codexKey, codexSeed, seed, giant, big}`，`codexKey = mapIdx|hiddenFlag|name`。

**收线帧更新**（`updateFP(dt)`，`dt` 单位 s，上限 0.1s）：
- `risky = tension ≥ 0.6`
- 按住：`charge += dt / reel × (risky ? 1.6 : 1)`；`tension += dt × tRate × (risky ? 0.96 : 1)`
- 松开：`charge -= dt×0.12`；`tension -= dt×0.95`
- 突袭（`surgeT` 每 `0.9~2.5s`）：`tension += 0.05 + 0.09×ratio`

**上鱼后**：`S.combo++, S.catches++, S.giants/perfects/hiddens` 条件累加 → `updateCommission(ctx)` → `save()` → `showCatch(fish)`。弹窗内二选一：`卖出`（`S.coins += fishGain`、`S.totalEarned += gain`、`S.fame += fameFromFish`）或 `放入水族馆`（`S.aqua[ti].push(fish)`、`S.fame += fameFromFish`）。**两条路径互斥**，是 P2 的核心取舍。`recCodex(fish)` 在弹窗打开时无条件调用（新种 `S.fame += 15`）。

## 4. 输入与输出

**输入**：`pointerdown/up/cancel/wheel/dblclick`（`scene/interact.js`）、`Space` keydown/keyup（`core/autosave.js`）、`castBtn.pointerdown` 与全局 `pointerup`（`game/daily.js:108-112`）、`currentTab`、`busyUI()`、`S.map/S.day/S.wx/S.rod/S.combo`、`tideOfDay(S.day)`、`F.ready`。

**输出**：
- 鱼对象 → `S.aqua[ti]` / `fishGain()` / `recCodex()` / `showCatchFish()` 3D 展示
- 委托上下文 `ctx = {qi, perfect, combo, giant}` → `updateCommission()`（S7）
- 状态写回：`S.combo, S.maxCombo, S.catches, S.giants, S.perfects, S.hiddens, S.coins, S.totalEarned, S.fame, S.codex`
- 反馈：`toast/banner/edgeFlash/buzz/camShake/addSplash/addRipple`

## 5. 数值与平衡

> 统一记法：变量（单位）。`rand` ∈ [0,1) 均匀分布。

| 公式 | 变量与单位 | 出处 |
|---|---|---|
| `power(t) = (sin(t×1.75 − π/2)+1)/2` | `t`:秒，周期 `2π/1.75 ≈ 3.59s`；`power`:无量纲 0–1 | `scene.js:1801` |
| `biteTimer = clamp((1.3+2rand)×(0.82+0.35power)×(perfect?0.75:1)×tide.bite, 0.5, 4.2)` | 秒 | `scene.js:1589` |
| `hiddenChance = 0.055 × wx.hidden × tide.hidden × (1+0.5power) × (perfect?1.6:1)` | 概率 | `scene.js:1599` |
| `giantChance = 0.05 × (1+0.12×S.map) × tide.giant` | 概率 | `scene.js:1601` |
| `roll = rand + luck + (perfect?0.12:0)`；`qi` 阈值 `0.40/0.76/1.10/1.42` | `luck`:无量纲（完美抛竿 0.15） | `fishgen.js:11-17` |
| `struggle = tough × (0.72+idx/24) × (hidden?2.3:1) × (0.85+0.35rand) × struggleMult` | `tough`:海域难度 9→980；`idx`:鱼种序号 0–24 | `fishgen.js:32` |
| `value = max(1, round(avg × idxF × (q.mult/1.73) × ((0.85+0.3wRatio)/1.175) × wx.val × (hidden?5.5:1) × (giant?2.4:1) × (perfect?1.12:1) × tide.value))` | `avg`:海域均价(金币) 34/230/1500/9000/55000；`idxF=0.42+1.16×idx/24`；`wRatio=0.78+0.55rand`(kg 系数) | `fishgen.js:19-30` |
| `ratio = struggle / rodAtk()` | `rodAtk`:10→10240（11 款 ×2） | `scene.js:1612` |
| `fp.reel = clamp(2.3×max(ratio,0.06)^0.45, 0.55, 7.5)` | 秒（收线满进度基准） | `scene.js:1613` |
| `fp.tRate = clamp((0.10+0.30ratio)×tide.tension, 0.075, 0.9)` | 张力/秒 | `scene.js:1614` |
| `comboBonus = 1 + min(0.6, floor(max(0,S.combo−1)/3)×0.12)` | 倍率，上限 ×1.6（combo≥16） | `scene.js:1855` |
| `fishGain = max(1, round(value × comboBonus()))` | 金币 | `scene.js:1858` |
| `fameFromFish = 2 + qi + (giant?3:0) + (hidden?8:0)` | 知名度 | `boss3d.js:210` |

**乘子表**：`WEATHERS.val` 晴 1.00 / 雨 1.14 / 雾 1.06 / 极光 1.32；`wx.hidden` 1.0 / 1.1 / 2.0 / 1.6。`TIDES` bite 0.86–1.08、value 1.00–1.15、hidden 1.00–1.8、giant 1.00–1.6、tension 1.00–1.12。

**平衡结论 / 红线**：
- ⚠ **传说品质不可达**：`roll` 最大 = `1+0.15+0.12 = 1.27 < 1.42`，`QUALITIES[4]`（×8.0）在正常钓鱼中永不出现；史诗（>1.10）仅完美抛竿可达。→ 见 `gdd-review.md` B2。
- ⚠ **死参数**：`startBite()` 传入 `valueMult = (perfect?1.18:1)×(1+0.22power)×tide.value`，`makeFish` 未读取；`tide.value` 与 `perfect` 已在 `makeFish` 内单独生效，远投的售价加成 `1+0.22power` 完全缺失。→ C2。
- `tension ≥0.6` 时收线 ×1.6 而张力增速仅 ×0.96 → 高风险区净收益为正，是**有意的动态难度调节**，不构成主导策略（风险由 0.985/0.4s 断线与 surge 平衡）。

## 6. 反馈与 UI

关键 DOM：`#powerWrap/#powerFill/#powerText`（含 `.power-perfect` 金色区间）、`#chargeWrap/#chargeFill`、`#tensionWrap/#tensionFill/#tensionText/#tensionState`、`#fishHint`、`#centerHoldHint`、`#castBtn`、`#mapBadge/#rodBadge/#dayBadge/#comboBadge`、上鱼 `#catchOverlay`。
张力渐变 `tensionGlowColor(t)` 六段色标（蓝→青→黄→橙→红）同步 `#sceneWrap` 边框/光晕；`updateTensionUI()` 文字态：安全 / 高风险·收线×1.6（≥0.6）/ ⚠快断了（≥0.82）。
`hookFx` 按 ratio 分 5 档：>1.9 剧烈震屏+红闪+「竿身发出痛苦的吱嘎声！」、>1.2「巨物！线绷成了一条直线」、>0.72、>0.28、否则碾压金闪「轰——水面炸开一道白浪！」。上鱼时 `banner` 一竿到位 / 险胜 / 默认水花。所有屏幕特效受 `SETTINGS.effects`、`SETTINGS.vibrate` 控制。

## 7. 依赖与边界

- **依赖**：S1 常量（MAPS/QUALITIES/RODS/TIDES/WEATHERS）、S2 存档（`S`）、S3（`comboBonus` 仅本地，经济派生另见 aquarium）、S7（`tideOfDay`、`wx()`、委托 ctx）、S10（`F` 3D 场景、`DPR()`、反馈工具）。
- **边界 1**：`busyUI()` 为真时禁止蓄力、`loop` 不推进 `S.dayT`；`menuOpen=true` 时 `loop` 不调用 `updateFP`（但 `beginCharge` 不检查 `menuOpen`，开始界面键盘空格存在理论可触发窗口，低风险）。
- **边界 2**：`F.ready=false`（3D 初始化失败）时 `buildScene` 抛错被 `bootGame` 捕获，`#sceneLoading` 显示错误文案；钓鱼逻辑仍可跑（`if(F.ready)` 保护所有 3D 调用）。
- **边界 3**：`isTabFish()` 限制仅在钓鱼页响应 `Space`；切 tab 不重置 `fp`（`activateTab('fish')` 仅在 `idle` 时调 `fpIdle()`）。
- **边界 4**：`dt` 被 `Math.min(0.1, …)` 截断，切后台/掉帧不会瞬间断线或过天。
- **术语**：`big`（挣扎超过竿力/隐藏且 >3kg）与 `giant`（5% 巨物标记）是**两个不同字段**，UI 均显示「🚨 巨物」，需在文案评审中注意（见 review）。

## 8. 验收标准与边缘情况

**验收**（可脚本化 / Playtest）：
1. 蓄力条以 ≈3.59s 周期往返；松手 `power∈[0.70,0.86]` 触发完美抛竿提示且 `fp.perfect=true`。
2. `waiting` 时长等于 `biteTimer`，且落在 `[0.5,4.2]` 秒内。
3. `biting` 中按住使 `charge` 单调增、`tension` 增；松开后 `tension` 以 0.95/s 回落；`charge≥1` 必进 `landFish`。
4. `landFish` 后 `S.combo/catches` 递增且 `updateCommission` 被调用；卖出与陈列互斥，任意一次上鱼只产生一次收益。
5. 新鱼种首次出现 `S.codex[key]` 建立且 `S.fame += 15`；重复鱼种只更新 `n/qi/w`。
6. 关闭上鱼弹窗后 `fp.state==='idle'` 且各计量条归零。

**边缘情况**（≥3 类）：
- **输入类**：`pointercancel`/`pointerleave` 时 `fp.holding` 被清除但 `fp.charging` 由 `interact.js` 的 `stop` 处理、`daily.js` 的全局 `pointerup` 兜底；`e.repeat` 的空格不重复 `beginCharge`；拖动 >9px 不触发抛竿。
- **状态类**：`tension` 恰好卡在 0.985 且 `overt` 未达 0.4s 时不断线；`fp.t>11s` 且 `fp.started=0` 才脱钩（按住过一次即 `started=1`，永不脱钩）；断线/脱钩均 `S.combo=0` 但**不回退** `S.maxCombo`。
- **容量/数据类**：目标展缸满时 `#catchKeep` 置灰并提示「先去展缸取出或扩容」；`tankForFish` 对 `mapIdx≤4` 映射到同名缸、隐藏种强制进第 6 缸（变异池）；`loadSave` 会按 `capFromLv` 截断超容的缸数据。
- **环境类**：`tide.bite`/`tension` 与 `wx.hidden` 可叠乘，极端组合（雾天 hidden 2.0 × 暗潮 1.8 × power 1.5 × 完美 1.6）隐藏鱼概率可达 ≈47.5%，不构成溢出（概率未 clamp 但上限 <1）。

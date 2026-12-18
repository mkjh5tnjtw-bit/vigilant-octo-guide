# GDD · 水族馆 / 展缸与图鉴（Aquarium & Codex）

> 对应系统 S6（含 S3 派生经济内核、S5 图鉴收录的展示侧） · Phase 2 lean 八节
> 实现：`core/derived.js`、`core/constants.js` `TANK_*/DECORS/TANK_STYLES`、`scene/tankdecor.js`、`scene/tank3d.js`、`scene/interact-boss.js`、`scene/boss3d.js` §12/§14、`scene/scene.js` `showCatch/tankForFish`

## 1. 目的

交付设计支柱 **P2「渔获变展馆」**：把一次性渔获转化为持续产出（门票），并给收藏型玩家提供可逛、可看、可扩张的空间。自我决定论「自主」由「卖出 vs 陈列」及 7 件装修 ×15 级的自由投放提供；Bartle Achiever/Explorer 由图鉴 155 种与展缸槽位承接。

## 2. 玩家动词

陈列（上鱼弹窗 `#catchKeep`）、取出/放生（缸内槽位 `✕`）、扩容（`tankUp`）、装修升级（`[data-decor]`）、进入 3D 参观（`openTank`）、拖动旋转 / 滚轮缩放 / 点鱼聚焦、查看图鉴（`#view-codex`）。

## 3. 规则与状态

**容器**：`S.aqua` 为 6 个数组（索引 0–4 = 5 片海域缸，索引 5 = 变异池），`S.bossTank` 为第 7 缸（BOSS 陈列缸）。
`tankForFish(fish)`：`hidden ? 5 : min(4, mapIdx)` → **隐藏种一律进变异池，不按海域分缸**；BOSS 标本由 `bjEnd(true)` 直接 push 进 `S.bossTank`（不经过弹窗选择）。

**容量 / 扩容**：
- `TANK_START = [4,4,4,4,4,4,6]`，`TANK_CAP_MAX = 12`（`BOSS_TANK_CAP=6`）
- `capFromLv(i,lv) = TANK_START[i] + clamp(lv, 0, tankUpMax(i))`，`tankUpMax(i) = 12 − TANK_START[i]`（普通缸 8 次、BOSS 缸 6 次）
- `tankUpCost(i) = round(TANK_BASE[i] × 1.42^(S.tankLv[i]))`，`TANK_BASE = [900,4200,18000,90000,500000,30000,120000]`（金币）
- 扩容成功：`S.coins -= cost; S.tankLv[i]++; S.fame += 4`

**经济链**（每日日切由 `settleTicket()` 结算）：
```
陈列鱼 value 总和 ─┐
装修总等级 decor ──┼→ prosper() → visitors() → ticketMult() ─┐
图鉴已发现种数 ───┤                                          ├→ dailyTicket() → S.coins / S.totalEarned
BOSS 标本数 ──────┘              缸内鱼价 × 0.045 ───────────┘
```
`S.lastTicket` 记录上次结算值（仅展示/存档，不参与计算）。

**图鉴**：`S.codex` 键 `mapIdx|hiddenFlag|name`，值 `{n, qi, w}`（累计条数 / 最高品质 / 最大重量）。`recCodex` 在 `showCatch` 打开时调用；新种 `S.fame += 15`。`codexTotal() = MAPS.length × 31 = 155`（每图 25 普通 + 6 隐藏）。`fishSVG(seed)` 用确定性 `rngFrom` 生成 2D 轮廓，未发现时渲染黑剪影。

**3D 展缸**：`openTank(i)` 重建 `TV.group`，`showList = list.slice(0, 6)`（**最多渲染 6 个 3D 模型，槽位可到 12**），用 `rngFrom(1234+i×77)` 分配轨道参数；`renderTank(dt)` 每帧 `fitToCanvas` + 轨道动画 + 聚焦信息条。BOSS 缸 `K=1.72` 放大游动范围、相机距离 5.9（聚焦 4.0），普通缸 4.35（聚焦 2.85）。

## 4. 输入与输出

**输入**：上鱼弹窗的鱼对象、`S.aqua/bossTank/decor/tankLv/codex/coins`、`[data-tank]`/`[data-out]`/`#tankUp`/`[data-decor]` 点击、`#tankCanvas` pointer/wheel（`bindOrbit` + Raycaster 聚焦）、`ticketMult()`（被 renderAqua/renderUp/openTank 复用）。

**输出**：`S.coins`（扩容/装修支出、门票收入）、`S.fame`（扩容 +4、装修 +3、图鉴 +15）、`S.prosper` 派生值、`#aquaGrid` 2D 缸卡片、`#tankSlots` 槽位、`#codexBox` 图鉴卡、`#tankFocus` 聚焦条、`visitors()/perGuest()` 展示值；`dailyTicket()` 供 S7 `settleTicket()` 调用。

## 5. 数值与平衡

> 变量单位：`decor`=装修等级和(级)，`fish`=展缸鱼条数(条)，`codex`=已发现鱼种(种)，`boss`=BOSS 标本(件)，`value`=鱼价(金币)，`tanks`=非空缸数(个)。

| 公式 | 出处 |
|---|---|
| `decorTotal() = Σ S.decor[i]`；`aquaFishCount() = Σ S.aqua[i].length + S.bossTank.length` | `derived.js:2-5` |
| `prosper() = 4×decorTotal + 3×aquaFishCount + 1×codexCount + 25×S.bossTank.length` | `derived.js:8` |
| `visitors() = round(20 + 2×prosper + 6×decorTotal)` （人/日） | `derived.js:12` |
| `ticketMult() = min(5, round(1 + (visitors−20)/1000 + 0.014×decorTotal, 3))` | `derived.js:18` |
| 展开恒等式：`ticketMult = 1 + 0.028×decor + 0.006×fish + 0.002×codex + 0.05×boss`（未触顶时） | `derived.js:15-17` 注释 |
| `dailyTicket() = round((0.045×Σ所有缸鱼价 + 2×非空缸数) × ticketMult())`；无鱼时返回 0 | `derived.js:28` |
| `perGuest() = dailyTicket() / visitors()`（仅展示） | `derived.js:36` |
| `decorCost(i,lv) = round(DECORS[i].base × 1.55^lv)`，`DECOR_MAX=15`，`DECOR_GROW=1.55`，`base`=270–750 | `constants.js:174` |
| 装修收益：`DECORS[i].tmult`（0.008–0.025）与 `tpros`（2–6）——**注意**：实际收益由 `prosper/ticketMult` 统一公式决定，`tmult/tpros` 只用于文案 `desc`，不进入计算 | `constants.js:153-161` |

**平衡结论 / 红线**：
- `ticketMult` 硬顶 **×5**，但鱼价随海域 `avg` 从 34 涨到 55000（≈1600 倍）→ 后期「陈列一条深海域鱼」的门票增益（`0.045×value`，线性）仍随鱼价增长，**展缸经营不会完全失效**，但 `prosper/ticketMult` 侧的收藏激励在触顶后归零（成就 `aqua` 最高仅 24 条）。属长期支柱漂移风险，已记入 system-breakdown §6。
- `DECORS[].tmult/tpros` 是**纯文案字段**，与 `prosper()` 实际系数（装修 4/级、门票 0.014/级）不一致：例如「门票 +2.2%/级」的 `lamp` 与「繁荣 +6/级」的 `fount` 在 UI 上给出不同预期，实际都只按等级和计入。**术语/预期一致性问题**，见 review。
- `TANK_BASE[4]=500000 → [5]=30000` 打断「随海域经济递增」的注释约定（变异池刻意便宜），需在文档中明示。

## 6. 反馈与 UI

`#view-aqua` 汇总条：`#aquaProsper`（繁荣度）、`#aquaMult`（门票倍率）、`#aquaProspect`（明日门票）、`#aquaVisitors`（今日预计游客 / 人均）。7 张 `.tank-card` 用 `TANK_STYLES[i]` 的渐变底色与边框色，卡片内 `.mini` 最多 3 条 2D 鱼 SVG 做 CSS 游动、`#tankSlots` 列出全部槽位，`#tankInfo` 展示 `陈列 n/cap · 鱼价合计 · 每日门票约` 及扩容按钮，`#tankFocus` 显示聚焦鱼的品质/重量/鱼价。
`renderCodex()` 输出 `已发现 / 总鱼种 / 完成度%`，每海域一节、卡片按 `r{c.qi+1}` 着色、星级 `★`。成就 `aqua`/`codex`/`decor` 与本系统联动（见 progression.md）。
`busyUI()` 包含 `#tankOverlay` → **打开 3D 展缸期间天数冻结**。

## 7. 依赖与边界

- **依赖**：S1 常量（TANK_*/DECORS/TANK_STYLES/MAPS/QUALITIES）、S2 存档、S3 派生公式、S5 陈列入口、S7 `settleTicket`、S8 BOSS 标本、S10 3D 视图 `TV`/`DPR()`/`fitToCanvas`/`buildFishModel`/`buildHorrorBoss`/写实层 `tank-realistic.js`。
- **边界 1**：取出鱼 = **放生**，文案明确「不再产生门票」，不返还金币、不进图鉴（图鉴已在上鱼时记录）。
- **边界 2**：BOSS 缸满时 `bjEnd` 用 `S.bossTank.shift()` 丢最旧标本（无确认、无提示）；普通缸满则 `#catchKeep` 禁用。
- **边界 3**：`loadSave` 用 `slice(0, capFromLv(i, S.tankLv[i]))` 截断超容数据，保证存档与容量一致。
- **边界 4**：`TV.ready` 失败或 `canvas.clientWidth===0` 时 `renderTank` 提前返回，2D 缸卡片与槽位仍可用。
- **边界 5**：`perGuest()` 在 `visitors()>0` 时才有意义（`visitors` 下限 20，恒 >0）。

## 8. 验收标准与边缘情况

**验收**：
1. 陈列一条鱼后 `aquaFishCount()+1`、`prosper()` 增 3、`visitors()` 增 6、`ticketMult` 增 0.006（未触顶），`dailyTicket()` 随 `0.045×value` 增加。
2. 扩容一次：`cap` +1、`S.coins` 减 `tankUpCost`、`S.fame` +4；到 `tankUpMax` 后按钮显示「已达上限」。
3. 装修一次：`S.coins` 减 `decorCost`、`S.fame` +3、`decorTotal` +1；`lvl≥15` 显示「已满级」。
4. 门票数值与公式严格一致（可用 `dailyTicket()` 与 `settleTicket()` 对照验证，误差 ≤1 金币的取整）。
5. 图鉴总数恒为 155，完成度 = `codexCount/155`；未发现鱼显示黑剪影与「？？？」。
6. `openTank` 对 7 个缸均可打开，满缸时 3D 只渲染前 6 条而槽位列出全部。

**边缘情况**（≥3 类）：
- **容量类**：目标缸满、`tankLv` 已达上限、BOSS 缸 `shift()` 丢弃最旧标本、`loadSave` 截断超容数组。
- **空值类**：全部缸空 → `dailyTicket()=0`、`settleTicket()` 不发 toast 不加金币；`aquaProspect` 显示 0；`perGuest()` 分母恒 ≥20。
- **数值饱和类**：`ticketMult` 触顶 ×5 后继续装修/陈列不再提升倍率，但 `visitors()` 与 `prosper()` 仍无限增长（展示值与实际收益脱钩）；`decorTotal` 上限 105。
- **交互类**：拖动 >7px 时 Raycaster 聚焦不触发；`TV.focus` 取消后 `#tankFocus` 隐藏；`renderTank` 在 `canvas.clientWidth===0` 时跳过渲染但不报错。

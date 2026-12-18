/* ---------------- 1. 常量 ---------------- */
const DAY_LEN   = 60;    // 一天 1 分钟
const SEA_EVERY = 5;     // 每 5 天一次神秘海域
const TANK_CAP  = 4;     // 普通展缸初始容量
const TANK_CAP_MAX = 12; // 所有展缸可花钱扩到的最大容量
const BOSS_TANK_CAP = 6; // BOSS 缸初始容量（加大，可扩到 12）
/* 7 个缸：5 海域缸 + 变异池 + BOSS 缸，扩容底价随海域经济递增，每次 +1 格 */
const TANK_START = [TANK_CAP,TANK_CAP,TANK_CAP,TANK_CAP,TANK_CAP,TANK_CAP,BOSS_TANK_CAP];
const TANK_BASE = [900, 4200, 18000, 90000, 500000, 30000, 120000];
const TANK_GROW = 1.42;
function tankUpMax(i){ return TANK_CAP_MAX - TANK_START[i]; }
function capFromLv(i, lv){ return TANK_START[i] + clamp(lv|0, 0, tankUpMax(i)); }
function tankCap(i){ return capFromLv(i, S.tankLv ? (S.tankLv[i]|0) : 0); }
function tankUpCost(i){ return Math.round(TANK_BASE[i] * Math.pow(TANK_GROW, S.tankLv ? (S.tankLv[i]|0) : 0)); }

const QUALITIES = [
  { name:'普通', mult:1.0,  color:'#a8b4c4' },
  { name:'优良', mult:1.75, color:'#5cd65c' },
  { name:'稀有', mult:2.9,  color:'#4aa8ff' },
  { name:'史诗', mult:4.8,  color:'#c06bf0' },
  { name:'传说', mult:8.0,  color:'#ffb036' },
];

/* avg = 该海域单鱼均价（已按品质/重量浮动归一） · fame = 解锁所需知名度 */
const MAPS = [
  { name:'晨曦小溪', desc:'清澈见底的浅溪，新手渔夫的起点。', avg:34, tough:9, fame:0,
    sky:'#9fdcf5', water:'#3fa9d9', deep:'#1f6f9e', accent:'#ffe08a', ground:'#6b8f4e',
    fishNames:['小鲫鱼','白条','泥鳅','黄颡鱼','溪石斑','马口鱼','青虾','河蚌','草鱼','鲢鱼','黑鱼','鳜鱼','银鳞鱼','彩虹鳟','金线鲃','溪流鲈','红尾鱼','石爬鮡','花鳗','溪流锦鲤','溪畔鳑鲏','金丝鱼','棒花鱼','中华花鳅','溪吻虾虎'],
    hiddenNames:['晨光晶鳞鱼','古溪灵鲟','月影小龙虾','溪神圣鲤','晨露龙鳞','溪谷水灵'] },
  { name:'迷雾湖泊', desc:'终年薄雾笼罩的深湖，湖底似乎藏着古老的生灵。', avg:230, tough:34, fame:160,
    sky:'#b9c6d4', water:'#4a7a96', deep:'#28485c', accent:'#d8e8f0', ground:'#4a5a44',
    fishNames:['湖鲫','翘嘴','鳊鱼','鲶鱼','鳙鱼','青鱼','湖虾','田螺','大口黑鲈','斑鳜','银鲫','白鲢','湖鳗','水獭鱼','雾影鲈','蓝鳃太阳鱼','湖鲟','翡翠鳅','珍珠贝','湖底龙鱼','银白鱼','湖鲇','狗鱼','丁鱥','湖拟鲤'],
    hiddenNames:['雾中幽灵鱼','千岁湖龟','幽蓝水母','湖泊之心','雾隐鲛人','古湖龙王'] },
  { name:'珊瑚浅滩', desc:'五彩礁盘之上，热带的幻光在鱼群间流转。', avg:1500, tough:105, fame:700,
    sky:'#a8e6ff', water:'#2ec4c4', deep:'#157e8a', accent:'#fff0a0', ground:'#e0b070',
    fishNames:['小丑鱼','蓝吊','蝴蝶鱼','雀鲷','海星','寄居蟹','河豚','鹦嘴鱼','狮子鱼','虾虎鱼','海马','石头鱼','金鳞鱼','炮弹鱼','海鳗','八爪鱼','海葵鱼','珊瑚虾','独角鱼','玳瑁','蓝子鱼','金鼓鱼','天竺鲷','拟花鮨','扳机鲀'],
    hiddenNames:['七彩珊瑚龙','深海美人鱼','彩虹海马王','贝壳公主','珊瑚女王','潮汐精灵'] },
  { name:'深蓝海域', desc:'辽阔的远洋，巨物在光层之下游弋。', avg:9000, tough:330, fame:2000,
    sky:'#4a7fc1', water:'#1e4f8f', deep:'#0e2b55', accent:'#bfe0ff', ground:'#243a55',
    fishNames:['蓝鳍金枪鱼','旗鱼','剑鱼','鬼头刀','飞鱼','鲯鳅','马鲛鱼','竹荚鱼','真鲷','石斑鱼','海鲈','鲨鱼','魔鬼鱼','翻车鱼','灯笼鱼','皇带鱼','蓝环章鱼','深海蟹','鲸鲨','巨口鲨','长尾鲨','旗月鱼','鲣鱼','深海鮟鱇','皇带鱼幼体'],
    hiddenNames:['深渊王鲸','幽冥龙鱼','海神三叉鱼','蓝洞巨鱿','海皇波塞鱼','深渊星鲸'] },
  { name:'熔岩深渊', desc:'沸腾的岩浆水域，只有最疯狂的渔夫才敢下竿。', avg:55000, tough:980, fame:4200,
    sky:'#3b1f1f', water:'#c94b1a', deep:'#6b1608', accent:'#ff9a3c', ground:'#3a1a10',
    fishNames:['熔岩鳗','火鳞鱼','岩浆虾','玄武岩鲶','赤焰鲤','火山蟹','灼热鱿','熔渣鱼','黑曜石鲈','硫磺鳅','烈焰鲑','火山口鳗','火晶水母','熔铁贝','红莲鱼','熔流鲨','岩浆龟','火焰鳐','熔心鱼','炎爆龙鱼','硫火鲷','熔晶鳐','赤鳞鲨','焰须鲇','黑曜龙鱼'],
    hiddenNames:['熔岩龙王','不灭凤凰鱼','地心巨兽','赤红火灵','炎帝鲲','熔心凤凰'] },
];

/* 11 款鱼竿：攻击力 10 → 10240，升级需金币 */
const RODS = [
  { name:'朽木钓竿',   atk:10,    cost:0 },
  { name:'青竹竿',     atk:20,    cost:150 },
  { name:'钢骨鱼竿',   atk:40,    cost:570 },
  { name:'银纹长竿',   atk:80,    cost:1800 },
  { name:'秘银伸缩杆', atk:160,   cost:5400 },
  { name:'潮汐灵杆',   atk:320,   cost:16500 },
  { name:'星砂法杖',   atk:640,   cost:49500 },
  { name:'雷霆龙骨杆', atk:1280,  cost:157500 },
  { name:'虚空折叠杆', atk:2560,  cost:510000 },
  { name:'幽冥权杖',   atk:5120,  cost:1650000 },
  { name:'混沌神杆',   atk:10240, cost:5400000 },
];

/* 技能与第 2~11 款鱼竿一一对应 · 所有技能冷却时间 = 一局（整场 BOSS 战） */
const SKILLS = [
  { id:'peek', name:'冷静观察', tier:'弱', cd:'一局', use:1,
    desc:'每局可掀开庄家暗牌 1 次，只告诉你它落在「大牌 / 中牌 / 小牌」哪个区间，不显示具体点数。',
    detail:'主动技，冷却一局。开局庄家会扣一张暗牌，你无法判断自己该不该要牌。点「观察暗牌」后，系统把暗牌点数归入三档：大牌（10/J/Q/K）、中牌（7~9）、小牌（A/2~6）。暗牌偏大时优先停牌保伤害，偏小时可放心要牌冲低点数（点数越低伤害系数越高）。本局用完后按钮变灰，必须离开海域、下次再进入 BOSS 战才会恢复。' },
  { id:'soft', name:'缓手', tier:'弱', cd:'一局', use:1,
    desc:'被动，每局 1 次：当你爆牌（超过 21 点）时，有 15% 概率把这次爆牌抵消，撤回刚要的那张牌、点数保留。',
    detail:'被动技，冷却一局。触发时自动撤回导致爆牌的那张牌，本手继续进行且不扣心；未触发则正常爆牌。一局里只要触发过一次，本局后续爆牌不再享受保护。想冲 20 点以下的高倍伤害时可以赌一把，但别把它当保命符。' },
  { id:'memory', name:'点数记忆', tier:'偏弱', cd:'一局', use:0,
    desc:'被动常驻：战局中实时记录已经发出的 J/Q/K 数量，在界面上提示牌堆里剩余大牌的比例。',
    detail:'被动技，无需使用、不占冷却。牌堆是 6 副牌（312 张），每发出一张 10/J/Q/K 都会累计。剩余大牌比例高时要牌风险大，比例低时可大胆补牌。它只提供信息，不直接改牌，配合「补牌预判」效果最好。' },
  { id:'steady', name:'稳妥停牌', tier:'中等', cd:'一局', use:0,
    desc:'被动常驻：手牌 ≥17 点时提示你优先停牌；庄家若在抽牌中拿到 20 或 21 点，有 40% 概率被换掉重抽。',
    detail:'被动技。两层效果：① 你的决策提示，避免贪牌爆掉；② 暗改庄家补牌——当庄家补到 20/21 点时有 40% 概率弃掉该张重抽，直接压低庄家成牌率。不消耗次数，但整场 BOSS 战只在你持有本竿时生效，换竿即失效。' },
  { id:'flexA', name:'灵活A', tier:'中等', cd:'一局', use:2,
    desc:'主动，每局 2 次：手动把手牌里的 A 在 1 点 / 11 点之间来回切换，用来压低点数或避免爆牌。',
    detail:'主动技，冷却一局（本局共 2 次）。黑杰克中 A 默认按 11 点算、爆牌自动降为 1 点；本技能让你可以主动强制按 1 点计，从而把 17 点变成 7 点、放心再要一张冲更低点数。注意：赢牌点数越低，伤害系数越高（系数 = 1 + 0.1×(21−点数)），所以 A 切 1 点常常能换来更高伤害。手上没有 A 时按钮不可用。' },
  { id:'predict', name:'补牌预判', tier:'中强', cd:'一局', use:2,
    desc:'主动，每局 2 次：要牌前先看一眼下一张是「大牌 ≥10」还是「小牌 ≤9」，再决定要不要。',
    detail:'主动技，冷却一局（本局共 2 次）。点击后读取牌堆顶那张牌并只提示大小档位，不会消耗它。看到小牌就要牌压低点数、看到大牌就停牌保命，是稳定刷高伤害的核心技能。用完后本局不再恢复，需下次进入海域。' },
  { id:'split', name:'强制分牌', tier:'较强', cd:'一局', use:1,
    desc:'主动，每局 1 次：起手两张牌点数相同即可强行分成两手，各自补一张，两手赢牌都额外 +15% 伤害。',
    detail:'主动技，冷却一局。普通分牌要求对子且要额外下注，本技能无视限制：只要起手两张牌面值相同（如 8+8、K+K）就能拆成两手独立结算，等于一次出牌打两次伤害，且两手都带 1.15 倍加成。注意两手共享 3 颗心，输了也会各扣心，风险与收益同时翻倍。' },
  { id:'dealer18', name:'庄家约束', tier:'强', cd:'一局', use:0,
    desc:'被动常驻：把庄家停牌线从 17 点抬到 18 点——庄家 17 点必须继续补牌，爆牌概率大幅上升。',
    detail:'被动技。标准规则庄家 17 点即停牌，本技能强制它在 17 点继续要牌，很容易补成 22 点以上爆掉。庄家一爆，你这手直接判赢。它不消耗次数、不需要点击，但只在持有本竿的整场 BOSS 战中生效。' },
  { id:'floor12', name:'保底手牌', tier:'很强', cd:'一局', use:0,
    desc:'被动常驻：每手起牌保证至少 12 点，不会拿到两张极小点数的废牌。',
    detail:'被动技。发牌后若你的起手总点数低于 12，系统会逐张替换第二张牌直到达标（最多重抽 12 次）。它保证你永远有可操作的手牌，但注意：点数越高伤害系数越低，所以它是「下限保护」而不是「伤害加成」，想打高伤害仍要靠停牌时机。' },
  { id:'luckyBJ', name:'幸运黑杰克', tier:'最强', cd:'一局', use:0,
    desc:'被动常驻：每手开局 25% 概率直接发到 A+10/J/Q/K 的黑杰克；即使没触发，本手凑成黑杰克也额外 ×1.5 伤害。',
    detail:'被动技。开局直接黑杰克时可立刻结算并造成满额基础伤害；未触发的那 75% 手牌里，只要你靠要牌凑成 A+10 的黑杰克，伤害再乘 1.5。配合加倍 / 加注可以叠成爆发。概率每手独立判定，整局都有效，无使用次数限制。' },
];

/* 10 个 BOSS：每张地图 2 个 */
const BOSSES = [
  [{ n:'裂鳃·变异溪鲶', hp:50,    h:0.06, reward:900 },    { n:'双首·白鳞蛟',   hp:100,   h:0.55, reward:2600 }],
  [{ n:'雾生·沉湖巨鲵', hp:200,   h:0.40, reward:7000 },   { n:'千目·湖心水母王', hp:400, h:0.72, reward:20000 }],
  [{ n:'六臂·腐化海妖', hp:800,   h:0.92, reward:60000 },  { n:'尖牙·潮汐王鲷', hp:1000,  h:0.10, reward:145000 }],
  [{ n:'黑潮·深渊巨鱿', hp:1400,  h:0.62, reward:330000 }, { n:'吞月·虚空鲸',   hp:2800,  h:0.78, reward:900000 }],
  [{ n:'熔心·不灭龙鱼', hp:5600,  h:0.03, reward:2400000 },{ n:'终焉·混沌鲲',   hp:33333, h:0.68, reward:9000000 }],
];

const WEATHERS = {
  sunny:  { name:'晴天', icon:'☀️', val:1.00, hidden:1.0 },
  rain:   { name:'雨天', icon:'🌧️', val:1.14, hidden:1.1 },
  fog:    { name:'雾天', icon:'🌫️', val:1.06, hidden:2.0 },
  aurora: { name:'极光', icon:'🌌', val:1.32, hidden:1.6 },
};

/* ---------- 新增玩法 A：每日委托 ----------
   每天按天数确定性生成一项委托，难度随天数与海域缓慢提升，奖励与该海域经济挂钩。 */
const COMMISSION_KINDS = [
  { id:'catch',   label:'钓上 {n} 条鱼',            base:5,  step:0.35, gold:3.5, fame:0.6 },
  { id:'quality', label:'钓上 {n} 条优良以上的鱼',  base:3,  step:0.22, gold:5,   fame:0.9 },
  { id:'perfect', label:'完美抛竿 {n} 次',          base:2,  step:0.10, gold:6,   fame:1.0 },
  { id:'combo',   label:'达成 {n} 连击',            base:3,  step:0.14, gold:5.5, fame:1.0 },
  { id:'giant',   label:'钓上 {n} 条巨物',          base:1,  step:0.05, gold:9,   fame:1.6 },
];
/* ---------- 新增玩法 C：饵料（每次抛竿消耗 1 份，可随时切换） ---------- */
const BAITS = [
  { id:'none',  name:'空钩',     icon:'🪝', price:0,    bite:1.00, luck:0,    hidden:1.0, giant:1.0,  value:1.0,  struggle:1.0,  desc:'不挂饵，无任何加成。' },
  { id:'worm',  name:'红虫',     icon:'🪱', price:10,   bite:0.78, luck:0.02, hidden:1.0, giant:1.0,  value:1.0,  struggle:1.0,  desc:'腥味招鱼，咬钩等待时间 −22%。' },
  { id:'corn',  name:'蜜香玉米', icon:'🌽', price:45,   bite:0.92, luck:0.24, hidden:1.0, giant:1.05, value:1.0,  struggle:1.0,  desc:'甜香留鱼，品质运气 +0.24，更容易出高品。' },
  { id:'glow',  name:'夜光珠饵', icon:'🟢', price:260,  bite:0.90, luck:0.06, hidden:2.5, giant:1.0,  value:1.10, struggle:1.0,  desc:'幽光诱惑，变异隐藏鱼概率 ×2.5，鱼价 +10%。' },
  { id:'giant', name:'巨物腥饵', icon:'🐙', price:980,  bite:0.95, luck:0.05, hidden:1.15, giant:2.8, value:1.0,  struggle:1.08, desc:'浓腥重窝，巨物概率 ×2.8（挣扎强度 +8%）。' },
  { id:'feast', name:'秘制香饵', icon:'🍯', price:4800, bite:0.70, luck:0.22, hidden:1.7, giant:1.8,  value:1.20, struggle:1.0,  desc:'祖传配方：快咬、品质、隐藏、巨物、鱼价 +20% 全面提升。' },
];
function baitById(id){ return BAITS.find(b=> b.id === id) || BAITS[0]; }

/* ---------- 新增玩法 B：每日潮汐 ----------
   潮汐每天轮换，给出明确的正/负增益，鼓励玩家看日历安排出海。 */
const TIDES = [
  { id:'slack',  name:'平潮',   icon:'🌊', desc:'风平浪静，咬钩更快',  bite:0.86, value:1.00, hidden:1.00, giant:1.00, tension:1.00 },
  { id:'spring', name:'大潮',   icon:'🌊', desc:'鱼群活跃，鱼价 +15%', bite:1.00, value:1.15, hidden:1.00, giant:1.00, tension:1.00 },
  { id:'dark',   name:'暗潮',   icon:'🌑', desc:'深海异动，隐藏鱼概率 ×1.8', bite:1.08, value:1.00, hidden:1.8, giant:1.00, tension:1.12 },
  { id:'surge',  name:'涌潮',   icon:'⚡', desc:'巨物概率 ×1.6，张力增速 +12%', bite:1.05, value:1.05, hidden:1.00, giant:1.6, tension:1.12 },
];
function tideOfDay(day){ return TIDES[(Math.max(1,day|0) - 1) % TIDES.length]; }
function rollCommission(day, mapIdx){
  const r = rngFrom((day|0)*7919 + mapIdx*104729);
  const k = COMMISSION_KINDS[Math.floor(r()*COMMISSION_KINDS.length)];
  const scale = 1 + Math.max(0,(day|0)-1)*k.step + mapIdx*0.12;
  let target = Math.max(1, Math.round(k.base*scale));
  if(k.id === 'combo' || k.id === 'perfect') target = Math.min(target, 8);
  if(k.id === 'giant') target = Math.min(target, 2);
  const avg = MAPS[mapIdx].avg;
  const gold = Math.max(30, Math.round(avg * k.gold * (1 + Math.max(0,(day|0)-1)*0.06)));
  const fame = Math.max(1, Math.round(k.fame * (1 + mapIdx*0.5)));
  return { kind:k.id, label:k.label.replace('{n}', target), target, progress:0, done:false, gold, fame, day };
}
function commissionProgress(kind, ctx){
  if(kind === 'catch') return 1;
  if(kind === 'quality') return ctx.qi >= 1 ? 1 : 0;
  if(kind === 'perfect') return ctx.perfect ? 1 : 0;
  if(kind === 'combo') return ctx.combo >= 1 ? 1 : 0;
  if(kind === 'giant') return ctx.giant ? 1 : 0;
  return 0;
}

/* 7 件装修，各 15 级：提升繁荣度与门票倍率 */
const DECORS = [
  { id:'lamp',   name:'入口红灯笼', icon:'🏮', desc:'暖光招客，门票 +2.2%/级', base:450, tpros:2, tmult:0.022 },
  { id:'floor',  name:'大理石地面', icon:'🧱', desc:'光可鉴人，门票 +1.6%/级', base:345, tpros:4, tmult:0.016 },
  { id:'sign',   name:'霓虹招牌',   icon:'🏛️', desc:'远处可见，门票 +1.8%/级', base:300, tpros:3, tmult:0.018 },
  { id:'water',  name:'观景水幕',   icon:'🪟', desc:'水声叮咚，繁荣 +5/级',     base:570, tpros:5, tmult:0.010 },
  { id:'chime',  name:'风铃回廊',   icon:'🎐', desc:'清响不绝，门票 +1.5%/级', base:420, tpros:2, tmult:0.015 },
  { id:'fount',  name:'中央喷泉',   icon:'⛲', desc:'镇馆之宝，繁荣 +6/级',     base:270, tpros:6, tmult:0.008 },
  { id:'ticket', name:'贝壳售票亭', icon:'🐚', desc:'排队也甘愿，门票 +2.5%/级', base:750, tpros:3, tmult:0.025 },
];
const DECOR_MAX = 15, DECOR_GROW = 1.55;

/* 7 个展缸的 2D 底色：溪/湖/珊瑚/深蓝/熔岩/变异/BOSS 各不相同 */
const TANK_STYLES = [
  { bg:'linear-gradient(180deg,rgba(110,215,150,.45),rgba(8,55,40,.95))', bd:'#2a8a55' },
  { bg:'linear-gradient(180deg,rgba(150,170,180,.42),rgba(18,32,42,.96))', bd:'#4a5a66' },
  { bg:'linear-gradient(180deg,rgba(90,240,220,.45),rgba(10,85,95,.95))', bd:'#1aa5a5' },
  { bg:'linear-gradient(180deg,rgba(70,130,255,.32),rgba(4,18,55,.97))',  bd:'#1a3a7a' },
  { bg:'linear-gradient(180deg,rgba(255,120,40,.38),rgba(35,4,0,.97))',    bd:'#8a3a10' },
  { bg:'linear-gradient(180deg,rgba(200,90,255,.36),rgba(22,4,42,.97))',  bd:'#6a2a9a' },
  { bg:'linear-gradient(180deg,rgba(255,60,70,.32),rgba(28,2,5,.97))',     bd:'#7a1a24' },
];
function decorCost(i, lv){ return Math.round(DECORS[i].base * Math.pow(DECOR_GROW, lv)); }

/* 成就：多档，奖励金币 + 知名度 */
const ACHS = [
  { id:'catches', name:'初学垂钓', icon:'🎣', desc:'累计钓上 {n} 条鱼',
    tiers:[5,25,100,300,800], gold:[100,400,1500,6000,24000], fame:[1,4,10,25,55] },
  { id:'codex', name:'鱼类学者', icon:'📖', desc:'图鉴发现 {n} 种鱼',
    tiers:[5,20,50,100,155], gold:[120,500,2000,8000,32000], fame:[2,6,15,35,75] },
  { id:'maps', name:'海域行者', icon:'🗺️', desc:'解锁 {n} 张海域',
    tiers:[2,3,4,5], gold:[200,900,4000,16000], fame:[4,10,22,45] },
  { id:'boss', name:'深渊猎手', icon:'☠️', desc:'击破 {n} 个 BOSS',
    tiers:[1,3,6,10], gold:[600,3000,12000,45000], fame:[8,20,45,100] },
  { id:'combo', name:'连击大师', icon:'⚡', desc:'最高连击达到 {n}',
    tiers:[3,6,10,15], gold:[120,500,2000,8000], fame:[2,5,12,30] },
  { id:'aqua', name:'水族馆主', icon:'🐠', desc:'展缸中陈列 {n} 条鱼',
    tiers:[4,12,24], gold:[300,1500,7000], fame:[4,11,28] },
  { id:'decor', name:'装修大师', icon:'🏛️', desc:'装修总等级达到 {n}',
    tiers:[15,45,75,105], gold:[300,1500,7000,26000], fame:[4,11,25,55] },
  { id:'earn', name:'富甲一方', icon:'💰', desc:'累计收入达到 {n}',
    tiers:[5000,50000,500000,5000000], gold:[200,1200,6000,28000], fame:[3,9,22,50] },
  { id:'giant', name:'巨物终结者', icon:'🚨', desc:'钓上 {n} 条巨物',
    tiers:[1,5,20], gold:[200,1200,5000], fame:[2,8,20] },
  { id:'sea', name:'神秘访客', icon:'🌀', desc:'进入神秘海域 {n} 次',
    tiers:[1,5,12], gold:[400,2000,9000], fame:[5,15,38] },
  { id:'rod', name:'竿师之路', icon:'🪣', desc:'把鱼竿升到第 {n} 款',
    tiers:[2,4,6,8,11], gold:[300,1500,6000,22000,60000], fame:[3,8,18,40,90] },
  { id:'perfect', name:'完美抛竿', icon:'🎯', desc:'累计完美抛竿钓获 {n} 次',
    tiers:[3,10,30,80], gold:[150,700,2800,11000], fame:[2,6,14,32] },
  { id:'hidden', name:'变异猎人', icon:'🧬', desc:'钓上 {n} 条变异隐藏种',
    tiers:[1,3,8,15], gold:[300,1500,6000,20000], fame:[4,10,24,50] },
  { id:'vet', name:'深渊常客', icon:'📅', desc:'累计度过 {n} 天',
    tiers:[5,15,30,50], gold:[200,900,3500,12000], fame:[3,8,18,40] },
  { id:'hook', name:'黄金手', icon:'✋', desc:'完美提竿 {n} 次',
    tiers:[3,15,60], gold:[200,1200,6000], fame:[2,8,22] },
  { id:'orders', name:'供货达人', icon:'📋', desc:'交付采购订单 {n} 单',
    tiers:[1,10,40,100], gold:[300,1800,9000,40000], fame:[4,12,30,70] },
];

const ROD_COLORS = ['#8a5a2b','#9a8a45','#8d99a6','#cdd8e2','#6fd8ff','#3fa9d9','#b48cff','#ff9f43','#7fe6c8','#ff5ea8','#ffd257'];

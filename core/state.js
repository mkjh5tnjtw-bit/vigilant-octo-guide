/* ---------------- 2. 状态 ---------------- */
const SAVE_KEY = 'deep-whisper-v2';
const SAVE_BAK = 'deep-whisper-v2#bak';
/* 手动存档独立槽位：不被 6 秒自动保存覆盖 */
const SAVE_MANUAL = 'deep-whisper-v2#manual';
const SAVE_MANUAL_BAK = 'deep-whisper-v2#manual#bak';
/* 开始界面：三个独立存档位（元数据索引 + 各自主/备份档） */
const SLOT_INDEX_KEY = 'deep-whisper-slot-index';
const SLOT_ACTIVE_KEY = 'deep-whisper-slot-active';
const SLOT_PREFIX = 'deep-whisper-v2#slot';
const SLOT_NAMES = ['存档 1','存档 2','存档 3'];
const SETTINGS_KEY = 'deep-whisper-settings';
const DEFAULT_SETTINGS = { vibrate:true, effects:true, autoSave:true, dayTimer:true };
let SETTINGS = Object.assign({}, DEFAULT_SETTINGS);
let activeSlot = 1;

function loadSettings(){
  try{
    const d = JSON.parse(localStorage.getItem(SETTINGS_KEY) || 'null');
    if(d && typeof d === 'object') for(const k in DEFAULT_SETTINGS) SETTINGS[k] = d[k] !== undefined ? !!d[k] : DEFAULT_SETTINGS[k];
  }catch(e){}
}
function saveSettings(){ try{ localStorage.setItem(SETTINGS_KEY, JSON.stringify(SETTINGS)); }catch(e){} }
function slotKeys(i){ return [SLOT_PREFIX + i, SLOT_PREFIX + i + '#bak']; }
function slotMeta(i){
  const keys = slotKeys(i);
  let raw = null;
  try{ raw = localStorage.getItem(keys[0]) || localStorage.getItem(keys[1]); }catch(e){}
  if(!raw) return null;
  try{
    const d = JSON.parse(raw);
    return { day:Math.max(1,d.day|0), coins:Math.max(0,Math.floor(Number(d.coins)||0)),
             rod:clamp(d.rod|0||1,1,11), fame:Math.max(0,Math.floor(Number(d.fame)||0)),
             catches:Math.max(0,d.catches|0), ts:Number(d.slotTs)||0 };
  }catch(e){ return null; }
}
function loadSlotIndex(){
  try{ const a = JSON.parse(localStorage.getItem(SLOT_INDEX_KEY) || 'null'); if(Array.isArray(a) && a.length === 3) return a; }catch(e){}
  /* 兼容旧版：把已有进度放进 1 号位 */
  const migrated = [false,false,false];
  try{ if(localStorage.getItem(SAVE_KEY) || localStorage.getItem(SAVE_BAK)) migrated[0] = true; }catch(e){}
  for(let i=0;i<3;i++) if(slotMeta(i+1)) migrated[i] = true;
  return migrated;
}
function saveSlotIndex(flags){ try{ localStorage.setItem(SLOT_INDEX_KEY, JSON.stringify(flags)); }catch(e){} }

function defaultState(){
  return {
    coins: 300, rod: 1, fame: 0,
    unlocked: [true,false,false,false,false],
    map: 0,
    day: 1, dayT: 0, wx: 'sunny',
    combo: 0, maxCombo: 0, catches: 0, giants: 0, totalEarned: 0,
    perfects: 0, hiddens: 0,
    bossDmg: {}, bossDead: {},
    seaVisits: 0,
    decor: [0,0,0,0,0,0,0],
    tankLv: [0,0,0,0,0,0,0],    // 7 个展缸的扩建次数（容量 → 12）
    aqua: [[],[],[],[],[],[]],   // 6 个地图缸
    bossTank: [],                 // BOSS 缸
    codex: {},                    // key -> {n, qi, w}
    ach: {},                      // id -> 已领取档数
    lastTicket: 0,
    seenMaps: [0,0,0,0,0],   // 首次进入某片海域时的「藏着东西」提示记录
    daily: { commission: null, tideDay: 0 },  // 每日委托 / 潮汐
    bait: { eq: 'none', bag: {} },            // 饵料：当前装备 + 各饵库存
    perfectHooks: 0,                           // 黄金提竿成功次数
    orders: { day: 0, list: [], allDoneDay: 0 }, // 采购订单：生成日 / 当日订单 / 全清奖励日
    ordersDone: 0,                             // 累计交付订单数
    slotTs: 0,
  };
}
let S = defaultState();

function save(){
  /* 双 key 写入：主档损坏时自动回退到备份档，防止进度被清空 */
  S.slotTs = Date.now();
  let str;
  try{ str = JSON.stringify(S); }catch(e){ return; }
  /* 当前存档位（开始界面三个独立槽） */
  try{
    const ks = slotKeys(activeSlot);
    localStorage.setItem(ks[0], str);
    localStorage.setItem(ks[1], str);
  }catch(e){}
  /* 兼容旧入口与手动槽 */
  try{ localStorage.setItem(SAVE_KEY, str); }catch(e){}
  try{ localStorage.setItem(SAVE_BAK, str); }catch(e){}
}

function loadSave(keys){
  /* 依次尝试主档与备份档，读坏一个还有另一个；可传入手动槽位 */
  for(const key of (keys || [SAVE_KEY, SAVE_BAK])){
  try{
    const raw = localStorage.getItem(key);
    if(!raw) continue;
    const d = JSON.parse(raw);
    if(!d || typeof d !== 'object') continue;
    const b = defaultState();
    if(typeof d.coins === 'number' && isFinite(d.coins)) b.coins = Math.max(0, Math.floor(d.coins));
    b.rod = Math.min(11, Math.max(1, (d.rod|0) || 1));
    b.fame = Math.max(0, Math.floor(Number(d.fame)||0));
    if(Array.isArray(d.unlocked)) b.unlocked = b.unlocked.map((v,i)=> !!d.unlocked[i]);
    b.unlocked[0] = true;
    b.map = Math.min(MAPS.length-1, Math.max(0, (d.map|0) || 0));
    if(!b.unlocked[b.map]) b.map = 0;
    b.day = Math.max(1, (d.day|0) || 1);
    b.dayT = Math.max(0, Math.min(DAY_LEN, Number(d.dayT) || 0));
    b.wx = WEATHERS[d.wx] ? d.wx : 'sunny';
    b.combo = Math.max(0, d.combo|0);
    b.maxCombo = Math.max(0, d.maxCombo|0);
    b.catches = Math.max(0, d.catches|0);
    b.giants = Math.max(0, d.giants|0);
    b.perfects = Math.max(0, d.perfects|0);
    b.hiddens = Math.max(0, d.hiddens|0);
    b.totalEarned = Math.max(0, Number(d.totalEarned)||0);
    b.seaVisits = Math.max(0, d.seaVisits|0);
    b.lastTicket = Math.max(0, Number(d.lastTicket)||0);
    if(Array.isArray(d.seenMaps)){ for(let i=0;i<MAPS.length;i++) b.seenMaps[i] = d.seenMaps[i] ? 1 : 0; }
    else { for(let i=0;i<MAPS.length;i++) b.seenMaps[i] = b.unlocked[i] ? 1 : 0; }
    if(d.bossDmg && typeof d.bossDmg === 'object') for(const k in d.bossDmg) b.bossDmg[k] = Math.max(0, Number(d.bossDmg[k])||0);
    if(d.bossDead && typeof d.bossDead === 'object') for(const k in d.bossDead) if(d.bossDead[k]) b.bossDead[k] = true;
    if(Array.isArray(d.decor)) for(let i=0;i<7;i++) b.decor[i] = Math.min(DECOR_MAX, Math.max(0, (d.decor[i]|0)||0));
    if(Array.isArray(d.tankLv)) for(let i=0;i<7;i++) b.tankLv[i] = clamp((d.tankLv[i]|0)||0, 0, tankUpMax(i));
    if(Array.isArray(d.aqua)) for(let i=0;i<6;i++) if(Array.isArray(d.aqua[i])) b.aqua[i] = d.aqua[i].slice(0, capFromLv(i, b.tankLv[i]));
    if(Array.isArray(d.bossTank)) b.bossTank = d.bossTank.slice(0, capFromLv(6, b.tankLv[6]));
    if(d.codex && typeof d.codex === 'object') for(const k in d.codex) b.codex[k] = d.codex[k];
    if(d.ach && typeof d.ach === 'object') for(const k in d.ach) b.ach[k] = Math.max(0, d.ach[k]|0);
    if(d.daily && typeof d.daily === 'object'){
      const c = d.daily.commission;
      if(c && typeof c === 'object' && typeof c.kind === 'string')
        b.daily.commission = { kind:c.kind, label:String(c.label||''), target:Math.max(1,c.target|0),
          progress:Math.max(0,c.progress|0), done:!!c.done, gold:Math.max(0,Math.round(Number(c.gold)||0)),
          fame:Math.max(0,c.fame|0), day:Math.max(1,c.day|0) };
      b.daily.tideDay = Math.max(0, d.daily.tideDay|0);
    }
    /* 饵料 */
    if(d.bait && typeof d.bait === 'object'){
      if(typeof d.bait.eq === 'string' && typeof BAITS !== 'undefined' && BAITS.some(x=> x.id === d.bait.eq)) b.bait.eq = d.bait.eq;
      if(d.bait.bag && typeof d.bait.bag === 'object' && typeof BAITS !== 'undefined'){
        BAITS.forEach(x=>{ if(x.id !== 'none') b.bait.bag[x.id] = Math.max(0, Math.min(999999, d.bait.bag[x.id]|0)); });
      }
    }
    b.perfectHooks = Math.max(0, d.perfectHooks|0);
    b.ordersDone = Math.max(0, d.ordersDone|0);
    /* 采购订单 */
    if(d.orders && typeof d.orders === 'object'){
      b.orders.day = Math.max(0, d.orders.day|0);
      b.orders.allDoneDay = Math.max(0, d.orders.allDoneDay|0);
      if(Array.isArray(d.orders.list)){
        b.orders.list = d.orders.list.filter(o=> o && typeof o === 'object' && typeof o.kind === 'string' && typeof o.title === 'string' && o.need && typeof o.need === 'object')
          .slice(0,3).map(o=> ({
            kind:o.kind,
            mapIdx: o.mapIdx == null ? null : clamp(o.mapIdx|0, 0, MAPS.length-1),
            need: { name: typeof o.need.name === 'string' ? o.need.name : undefined,
                    qiMin: o.need.qiMin != null ? clamp(o.need.qiMin|0, 0, 4) : undefined,
                    weight: o.need.weight != null ? Math.max(0, Number(o.need.weight) || 0) : undefined,
                    giant: !!o.need.giant, hidden: !!o.need.hidden },
            count: Math.max(1, Math.min(5, o.count|0)),
            reward: Math.max(0, Math.round(Number(o.reward) || 0)),
            fame: Math.max(0, o.fame|0),
            title: String(o.title), sub: String(o.sub || ''), done: !!o.done,
          }));
      }
    }
    b.slotTs = Math.max(0, Number(d.slotTs)||0);
    S = b;
    return true;
  }catch(e){}
  }
  return false;
}

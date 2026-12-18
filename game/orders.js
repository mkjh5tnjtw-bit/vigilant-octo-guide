/* =====================================================================
   水族馆采购订单（v3.0）
   ---------------------------------------------------------------------
   · 每天刷新 3 单，确定性生成（按天数种子），奖励与当前海域经济挂钩
   · 订单只从水族馆展缸里「交付」：自动挑选满足条件且售价最低的鱼
   · 当日 3 单全部交付触发额外奖金（订单总奖励 ×20% + 知名度）
   · 状态：S.orders = { day, list:[{kind,mapIdx,need,count,reward,fame,title,sub,done}], allDoneDay }
           S.ordersDone = 累计交付单数（成就用）
   ===================================================================== */
const ORDER_KIND_ICON = { species:'🐟', quality:'⭐', weight:'⚖️', giant:'🚨', hidden:'🧬' };

function ensureOrders(force){
  if(!S.orders || typeof S.orders !== 'object') S.orders = { day:0, list:[], allDoneDay:0 };
  if(!Array.isArray(S.orders.list)) S.orders.list = [];
  if(S.ordersDone == null) S.ordersDone = 0;
  if(!force && S.orders.day === S.day && S.orders.list.length === 3) return;
  S.orders.day = S.day;
  S.orders.list = generateOrders(S.day);
  save();
}

function generateOrders(day){
  const unlocked = [];
  for(let i=0;i<MAPS.length;i++) if(S.unlocked[i]) unlocked.push(i);
  if(!unlocked.length) unlocked.push(0);
  const r = rngFrom(((day|0) * 7919 + 4241) >>> 0);
  const list = [], usedTitles = {};

  function pickMap(allowLow){
    if(allowLow) return unlocked[Math.floor(r() * unlocked.length)];
    /* 偏向已解锁的较深海域 */
    const idx = Math.min(unlocked.length - 1, Math.floor(Math.pow(r(), 0.8) * unlocked.length));
    return unlocked[idx];
  }

  for(let k=0;k<3;k++){
    let made = null, tries = 0;
    while(!made && tries++ < 12){
      /* 第一单固定为已解锁的最浅海域，保证每天至少有一单容易完成 */
      const mi = (k === 0) ? unlocked[0] : pickMap(false);
      const m = MAPS[mi], avg = m.avg;
      const roll = r();
      let kind;
      if(k === 0) kind = roll < 0.55 ? 'species' : 'quality';
      else if(roll < 0.30) kind = 'species';
      else if(roll < 0.56) kind = 'quality';
      else if(roll < 0.74) kind = 'weight';
      else if(roll < 0.86) kind = 'giant';
      else kind = (mi >= 1 || r() < 0.35) ? 'hidden' : 'species';

      let o = null;
      if(kind === 'species'){
        const name = m.fishNames[Math.floor(r() * m.fishNames.length)];
        const count = r() < 0.4 ? 2 : 1;
        const reward = Math.max(10, Math.round(avg * count * (1.75 + r() * 0.45)));
        o = { kind, mapIdx:mi, need:{ name }, count, reward,
              fame: 2 + mi*2 + (count-1),
              title:`收购「${name}」×${count}` };
      }else if(kind === 'quality'){
        let qMin = 1;
        if(r() < 0.42 + mi * 0.08) qMin = 2;
        if(mi >= 2 && r() < 0.22) qMin = 3;
        const count = qMin === 1 && r() < 0.4 ? 2 : 1;
        const qm = [1, 1.55, 2.7, 4.4][qMin];
        const reward = Math.max(12, Math.round(avg * count * 1.8 * qm));
        o = { kind, mapIdx:mi, need:{ qiMin:qMin }, count, reward,
              fame: 2 + mi*2 + qMin*2 + (count-1),
              title:`收购 ${QUALITIES[qMin].name}以上品质 ×${count}` };
      }else if(kind === 'weight'){
        const w = +(1.2 + mi * 0.45 + r() * 1.8).toFixed(1);
        const reward = Math.max(14, Math.round(avg * 2.2 * (1 + w / 4.5)));
        o = { kind, mapIdx:mi, need:{ weight:w }, count:1, reward,
              fame: 3 + mi*2 + Math.round(w),
              title:`收购体重 ≥ ${w} kg 的大鱼 ×1` };
      }else if(kind === 'giant'){
        const reward = Math.max(20, Math.round(avg * 3.0));
        o = { kind, mapIdx:mi, need:{ giant:true }, count:1, reward,
              fame: 6 + mi*3,
              title:'收藏家求购「巨物」×1' };
      }else{
        const reward = Math.max(40, Math.round(avg * 7.5));
        o = { kind:'hidden', mapIdx:null, need:{ hidden:true }, count:1, reward,
              fame: 10 + mi*4,
              title:'研究员求购变异隐藏种 ×1',
              sub:'任意海域的 ✦ 隐藏鱼均可交付（越深海域奖励越高）' };
      }
      if(!o) continue;
      /* 副标题：说明可交付条件 */
      const subMap = MAPS[o.mapIdx == null ? mi : o.mapIdx].name;
      if(!o.sub){
        if(kind === 'species') o.sub = `${subMap} · 指定鱼种 · 任意品质`;
        else if(kind === 'quality') o.sub = `${subMap} · 品质 ≥ ${QUALITIES[o.need.qiMin].name}`;
        else if(kind === 'weight') o.sub = `${subMap} · 不限鱼种与品质 · 按重量`;
        else if(kind === 'giant') o.sub = `${subMap} · 咬钩时出现 🚨 巨物标记的鱼`;
      }
      if(usedTitles[o.title]) continue;
      usedTitles[o.title] = 1;
      o.done = false;
      made = o;
    }
    if(made) list.push(made);
  }
  /* 极端情况兜底：补一条最浅海域的指定鱼种单 */
  while(list.length < 3){
    const m = MAPS[unlocked[0]];
    const name = m.fishNames[list.length % m.fishNames.length];
    list.push({ kind:'species', mapIdx:unlocked[0], need:{ name }, count:1,
      reward:Math.max(10, Math.round(m.avg * 1.8)), fame:2, done:false,
      title:`收购「${name}」×1`, sub:`${m.name} · 指定鱼种 · 任意品质` });
  }
  return list;
}

function orderMatch(o, f){
  if(!o || !f || f.isBoss) return false;
  if(o.mapIdx != null && f.mapIdx !== o.mapIdx) return false;
  switch(o.kind){
    case 'species': return f.name === o.need.name;
    case 'quality': return (f.qi || 0) >= (o.need.qiMin || 0);
    case 'weight':  return (Number(f.weight) || 0) >= (o.need.weight || 0);
    case 'giant':   return !!f.giant;
    case 'hidden':  return !!f.hidden;
  }
  return false;
}

/* 展缸 0~5 里的全部鱼（BOSS 标本不可交付） */
function orderPool(){
  const out = [];
  for(let ti=0; ti<6; ti++){
    const t = S.aqua[ti] || [];
    for(let fi=0; fi<t.length; fi++) out.push({ ti, fi, f:t[fi] });
  }
  return out;
}

/* 当前进度：auto-pick 的优先级与交付时一致（售价最低者优先） */
function orderProgress(o){
  const pool = orderPool().filter(p=> orderMatch(o, p.f));
  pool.sort((a,b)=> (Number(a.f.value)||0) - (Number(b.f.value)||0));
  const use = pool.slice(0, o.count || 1);
  return { got: Math.min(pool.length, o.count || 1), need: o.count || 1, picks: use };
}

function deliverOrder(i){
  ensureOrders();
  const o = S.orders.list[i];
  if(!o || o.done) return false;
  const pool = orderPool().filter(p=> orderMatch(o, p.f));
  if(pool.length < o.count){
    toast(`展缸里的鱼还不够：需要 ${o.count} 条符合条件的鱼`, '#ffb036');
    return false;
  }
  pool.sort((a,b)=> (Number(a.f.value)||0) - (Number(b.f.value)||0));
  const use = pool.slice(0, o.count);
  /* 按展缸分组，从后往前删避免下标漂移 */
  const byTank = {};
  use.forEach(u=>{ (byTank[u.ti] = byTank[u.ti] || []).push(u.fi); });
  Object.keys(byTank).forEach(ti=>{
    byTank[ti].sort((a,b)=> b - a).forEach(fi=> S.aqua[ti].splice(fi, 1));
  });

  S.coins += o.reward;
  S.totalEarned += o.reward;
  S.fame += o.fame;
  S.ordersDone = (S.ordersDone|0) + 1;
  o.done = true;

  const names = use.map(u=> u.f.name).join('、');
  toast(`📋 订单交付：${names} → +${kfmt(o.reward)} 💰 · +${o.fame} 🌟`, '#c9b6ff');
  banner('采购订单成交！', 'cool');
  buzz([22, 34, 22]);

  /* 当日全部订单清空：额外奖金 */
  if(S.orders.list.every(x=> x.done) && S.orders.allDoneDay !== S.day){
    S.orders.allDoneDay = S.day;
    const bonus = Math.round(S.orders.list.reduce((a, x)=> a + (x.reward || 0), 0) * 0.20);
    const bf = 4 + S.map * 2;
    S.coins += bonus; S.totalEarned += bonus; S.fame += bf;
    toast(`🏆 今日 ${S.orders.list.length} 单全部交付！额外奖金 +${kfmt(bonus)} 💰 · +${bf} 🌟`, '#ffd257');
    banner('今日订单全部完成！', 'gold');
  }
  save(); updateTop(); renderAqua(); renderAch();
  return true;
}

function renderOrders(){
  const box = $('#orderBox');
  if(!box) return;
  ensureOrders();
  const list = S.orders.list || [];
  const done = list.filter(o=> o.done).length;
  let html = `<div class="order-head">
    <span>今日已交付 <b>${done}/${list.length}</b>${done >= list.length ? ' · 🏆 全部完成' : ''}</span>
    <span>交付的鱼从展缸取出 · 随新的一天刷新</span>
  </div>`;
  html += '<div class="order-list">' + list.map((o, i)=>{
    const pg = orderProgress(o);
    const ok = !o.done && pg.got >= o.count;
    const pct = o.done ? 100 : Math.round(Math.min(1, pg.got / o.count) * 100);
    return `<div class="order-card${o.done?' done':''}${ok?' ready':''}">
      <div class="oi">${ORDER_KIND_ICON[o.kind] || '📋'}</div>
      <div class="ob">
        <b>${o.title}</b>
        <small>${o.sub || ''}${o.done ? ' · <span style="color:#8ee36b">已交付</span>' : ''}</small>
        <div class="obar"><i style="width:${pct}%"></i></div>
        <div class="ometa">进度 <b>${Math.min(pg.got, o.count)}/${o.count}</b> · 报酬 <b style="color:#ffd257">${kfmt(o.reward)} 💰</b> + <b style="color:#c9b6ff">${o.fame} 🌟</b></div>
      </div>
      <div class="oact">${o.done ? '<span class="odone">✔</span>' : `<button class="btn-sm ${ok?'btn-gold':''}" data-order="${i}" ${ok?'':'disabled'}>${ok?'交付':'鱼不足'}</button>`}</div>
    </div>`;
  }).join('') + '</div>';
  box.innerHTML = html;
  $$('#orderBox [data-order]').forEach(b=>{
    b.onclick = ()=> deliverOrder(+b.dataset.order);
  });
}

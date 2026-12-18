/* ---------- BOSS 小窗 3D ---------- */
const BV = { ready:false, renderer:null, scene:null, camera:null, holder:null, cur:null, t:0, userYaw:0, pitch:0, zoom:1 };
function ensureBossView(){
  if(BV.ready) return;
  try{
    const canvas = $('#bossCanvas');
    const renderer = new THREE.WebGLRenderer({ canvas, antialias:true, alpha:true });
    renderer.setPixelRatio(DPR());
    renderer.setClearAlpha(0);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, 2.6, 0.1, 60);
    camera.position.set(0, 0.1, 3.7);
    camera.lookAt(0, 0.03, 0);
    scene.add(new THREE.AmbientLight(0xffffff, 0.34));
    const d1 = new THREE.DirectionalLight(0xffb090, 1.15); d1.position.set(2.5, 3.5, 4); scene.add(d1);
    const d2 = new THREE.DirectionalLight(0x7f6bff, 0.75); d2.position.set(-4,-0.5,2); scene.add(d2);
    const d3 = new THREE.PointLight(0xff2040, 0.9, 8); d3.position.set(0, -1.4, 2.2); scene.add(d3);
    const holder = new THREE.Group();
    scene.add(holder);
    BV.renderer = renderer; BV.scene = scene; BV.camera = camera; BV.holder = holder;
    BV.ready = true;
  }catch(e){ console.error(e); }
}
function renderBoss(dt){
  if(!BV.ready || !BJ.on) return;
  const canvas = BV.renderer.domElement;
  fitToCanvas(BV.renderer, BV.camera, canvas);
  if(canvas.clientWidth === 0) return;
  BV.t += dt;
  const t = BV.t;
  /* 缓慢逼近再退回 → 呼吸式压迫感 */
  const push = 0.5 - 0.5*Math.cos(t*0.55);
  BV.holder.rotation.y = Math.sin(t*0.42)*0.22 + (BV.userYaw||0);
  BV.holder.rotation.x = Math.sin(t*0.31)*0.05 + (BV.pitch||0)*0.55;
  if(BV.cur){
    BV.cur.position.y = Math.sin(t*1.1)*0.035;
    animateHorrorBoss(BV.cur, t);
  }
  const baseZ = 3.7 - BJ.mapIdx*0.08;
  BV.camera.position.z = (baseZ - push*0.52) / (BV.zoom || 1);
  BV.camera.position.y = 0.1 + Math.sin(t*0.7)*0.07;
  BV.camera.lookAt(0, 0.03, 0);
  BV.renderer.render(BV.scene, BV.camera);
}

/* =====================================================================
   11. 升级页：鱼竿 / 装修 / 地图 / 神秘海域
   ===================================================================== */
function renderUp(){
  const rod = RODS[S.rod-1];
  const next = RODS[S.rod];
  const sk = rodSkill();
  const card = $('#rodCard');
  card.innerHTML = `
    <div class="rod-top">
      <span class="rod-name">🎣 ${rod.name}</span>
      <span class="rod-lv">Lv.${S.rod} / 11</span>
    </div>
    <div class="rod-atk">
      <div>基础攻击力<b>${fmt(rod.atk)}</b></div>
      <div>下一级攻击<b>${next ? fmt(next.atk) : '—'}</b></div>
      <div>持有金币<b>${kfmt(S.coins)}</b></div>
    </div>
    <div class="skill-box">
      ${sk
        ? `<span class="sn">${sk.name}</span><span class="tier">${sk.tier}</span><span class="cd-tag">冷却：一局</span><br>${sk.desc}<div class="sk-more">${sk.detail}</div>`
        : '本竿没有特殊技能。升级到第 2 款鱼竿即可获得「冷静观察」。'}
      <div class="sk-rule">⏳ 所有技能冷却时间均为 <b>一局</b>：整场 BOSS 战内次数用尽后不会恢复，离开海域、下次再进入才重新发放配额；被动技能则整局常驻。</div>
    </div>
    <details class="skill-book"><summary>📖 技能图鉴 · 10 款鱼竿技能全解</summary>
      ${SKILLS.map((s,ix)=>`<div class="sk-item ${sk && s.id===sk.id ? 'cur':''}">
        <div class="sk-h"><b>Lv.${ix+2} ${s.name}</b><span>${s.tier} · 冷却 ${s.cd}</span></div>
        <div class="sk-b">${s.desc}<br><span class="sk-x">${s.detail}</span></div>
      </div>`).join('')}
    </details>
    ${next
      ? `<button class="up-btn btn-gold" id="doUp" ${S.coins >= next.cost ? '' : 'disabled'}>⬆ 升级为 ${next.name} · ${kfmt(next.cost)} 💰</button>`
      : `<button class="up-btn" disabled>已是最强鱼竿 · 混沌神杆</button>`}
  `;
  if($('#doUp')){
    $('#doUp').onclick = ()=>{
      if(S.rod >= 11) return;
      const n = RODS[S.rod];
      if(S.coins < n.cost){ toast('金币不足', '#c94a4a'); return; }
      S.coins -= n.cost;
      S.rod++;
      if(F.ready) buildRod();
      toast(`升级成功！${RODS[S.rod-1].name} · 攻击力 ${fmt(rodAtk())}`, '#ffd257'); buzz([25,35,45]);
      banner('鱼竿强化！', 'gold');
      save(); updateTop(); renderUp(); renderAch();
    };
  }

  $('#rodStrip').innerHTML = RODS.map((r, i)=>{
    const lv = i+1;
    const cls = lv === S.rod ? 'cur' : (lv < S.rod ? 'done' : '');
    return `<div class="rod-chip ${cls}"><b>${lv}</b>${fmt(r.atk)}</div>`;
  }).join('');

  /* 装修 */
  $('#decorList').innerHTML = DECORS.map((d, i)=>{
    const lv = S.decor[i];
    const cost = lv >= DECOR_MAX ? 0 : decorCost(i, lv);
    const dots = Array.from({length: DECOR_MAX}, (_, k)=> `<i class="${k<lv?'on':''}"></i>`).join('');
    return `<div class="decor-row">
      <div class="di">${d.icon}</div>
      <div class="db">
        <b>${d.name}</b><span class="dlv" style="float:right">Lv.${lv}/${DECOR_MAX}</span>
        <small>${d.desc}</small>
        <span class="lvdot">${dots}</span>
      </div>
      <button class="${lv>=DECOR_MAX?'':'btn-gold'}" data-decor="${i}" ${lv>=DECOR_MAX || S.coins<cost ? 'disabled':''}>
        ${lv>=DECOR_MAX ? '已满级' : kfmt(cost)}
      </button>
    </div>`;
  }).join('');
  $('#decorStat').innerHTML = `装修总等级 <b>${decorTotal()}/${DECOR_MAX*7}</b> · 繁荣度 <b>${prosper()}</b> · 门票倍率 <b>×${ticketMult().toFixed(2)}</b>`;
  $$('#decorList [data-decor]').forEach(b=>{
    b.onclick = ()=>{
      const i = +b.dataset.decor;
      const lv = S.decor[i];
      if(lv >= DECOR_MAX) return;
      const c = decorCost(i, lv);
      if(S.coins < c){ toast('金币不足', '#c94a4a'); return; }
      S.coins -= c;
      S.decor[i]++;
      S.fame += 3;
      toast(`${DECORS[i].name} 升级至 Lv.${S.decor[i]}`, '#ffd257');
      save(); updateTop(); renderUp(); renderAqua(); renderAch();
    };
  });

  /* 地图：知名度解锁 */
  $('#mapList').innerHTML = MAPS.map((m, i)=>{
    const on = S.unlocked[i];
    const cur = S.map === i;
    const pm = '×' + (m.avg >= 1000 ? Math.round(m.avg) : m.avg);
    const can = S.fame >= m.fame;
    const btn = cur
      ? `<button disabled>当前所在</button>`
      : on
        ? `<button class="btn-green" data-go="${i}">前往该海域</button>`
        : `<button class="btn-purple" data-buy="${i}" ${can ? '' : 'disabled'}>解锁 · 知名度 ${fmt(m.fame)}</button>`;
    const pct = on ? 100 : clamp(S.fame / Math.max(1,m.fame) * 100, 0, 100);
    const cardBg = `linear-gradient(135deg, ${m.water}22, ${m.deep}1a 60%, #131824 100%)`;
    return `<div class="map-card ${cur?'cur':''} ${on?'':'lock'}" style="border-left:4px solid ${m.water};background:${cardBg}">
      <div class="map-h"><h3>${on ? '' : '🔒 '}${m.name}</h3><span class="pm">鱼价 ${pm} · 均价 ${kfmt(m.avg)}</span></div>
      <p>${m.desc}</p>
      ${on ? '' : `<div class="famebar"><i style="width:${pct}%"></i></div>
        <div style="font-size:9px;color:#8fa2ba;font-weight:normal;margin-bottom:4px">知名度 ${fmt(Math.min(S.fame,m.fame))} / ${fmt(m.fame)}</div>`}
      ${btn}
    </div>`;
  }).join('');
  $$('#mapList [data-go]').forEach(b=>{
    b.onclick = ()=>{
      const i = +b.dataset.go;
      S.map = i;
      applyLook(i, true);
      hintMap(i);
      S.combo = 0;
      fpIdle('arrived', MAPS[i].name);
      toast('抵达 ' + MAPS[i].name, '#66c8ff');
      save(); updateTop(); renderUp();
    };
  });
  $$('#mapList [data-buy]').forEach(b=>{
    b.onclick = ()=>{
      const i = +b.dataset.buy;
      const m = MAPS[i];
      if(S.fame < m.fame){ toast('知名度不足', '#c94a4a'); return; }
      S.unlocked[i] = true;
      toast(`解锁 ${m.name}！`, '#5cd65c');
      banner('新海域开放', 'cool');
      save(); updateTop(); renderUp(); renderAch();
    };
  });

  /* 神秘海域：只读信息 */
  const mi = S.map;
  const bi = currentBossIdx();
  const nd = nextSeaDay();
  const rows = BOSSES[mi].map((b, k)=>{
    const id = mi + '-' + k;
    const dead = !!S.bossDead[id];
    const hp = b.hp;   /* 不保留伤害，永远满血 */
    const locked = k === 1 && !S.bossDead[mi+'-0'];
    return `<div class="boss-row ${dead?'dead':''}">
      <div class="bn">${dead?'☠ ':''}${b.n}
        <small>${dead ? '已击破 · 标本在陈列缸' : `HP ${fmt(hp)} / ${fmt(b.hp)}`}${locked?' · 需先击破前一个':''}</small>
        ${dead ? '' : `<div class="hpmini"><i style="width:${hp/b.hp*100}%"></i></div>`}
      </div>
      <span class="tag">${dead ? '✔' : (locked ? '🔒 未苏醒' : (bi === k ? '⚔ 待战' : '休眠'))}</span>
    </div>`;
  }).join('');
  $('#seaBox').innerHTML = `
    <div class="hint" style="margin-bottom:6px">
      神秘海域<b>每 ${SEA_EVERY} 天</b>只在海面浮现一次，无法直接挑战。今天是第 <b>${S.day}</b> 天，
      ${S.day % SEA_EVERY === 0 ? '<b style="color:#ffd257">海域此刻正开着</b>' : `下一次浮现：第 <b>${nd}</b> 天（还要 ${nd - S.day} 天）`}。
    </div>
    ${rows}
    <div class="hint" style="margin-top:5px">
      战斗中输了扣 1 心，三心扣完即失败；加注输了扣 2 心。<br>
      战败或中途撤退后 BOSS 会<b>满血恢复</b> —— 下次挑战从满血开始，先升级鱼竿再战。
    </div>
  `;
  if(typeof renderBaitShop === 'function') renderBaitShop();
}
/* =====================================================================
   12. 图鉴
   ===================================================================== */
function fameFromFish(fish){
  let f = 2 + fish.qi;
  if(fish.giant) f += 3;
  if(fish.hidden) f += 8;
  return f;
}

function recCodex(fish){
  const k = fish.codexKey;
  const c = S.codex[k];
  if(!c){
    S.codex[k] = { n:1, qi:fish.qi, w:fish.weight };
    S.fame += 15;
    toast('图鉴新增 · ' + fish.name, '#9ad8ff');
  }else{
    c.n++;
    if(fish.qi > c.qi) c.qi = fish.qi;
    if(fish.weight > c.w) c.w = fish.weight;
  }
}

/* 2D 鱼形：品种 seed 决定轮廓与配色 */
function fishSVG(seed, opt){
  const o = opt || {};
  const r = rngFrom(seed);
  const hue = Math.floor(r()*360);
  const sat = 58 + Math.floor(r()*32);
  const lig = 42 + Math.floor(r()*16);
  const bw = 30 + Math.floor(r()*12);      // 体长
  const bh = 10 + Math.floor(r()*9);       // 半高
  const cx = 40, cy = 23;
  const tailH = 7 + Math.floor(r()*7);
  const tailKind = Math.floor(r()*3);
  const dorsal = Math.floor(r()*3);
  const got = !!o.got;
  const r3 = o.r3, r4 = o.r4, r5 = o.r5;

  const bodyD = `M${cx-bw/2},${cy} Q${cx-bw*0.32},${cy-bh} ${cx+bw*0.12},${cy-bh*0.86}
    Q${cx+bw*0.46},${cy-bh*0.4} ${cx+bw/2},${cy}
    Q${cx+bw*0.46},${cy+bh*0.4} ${cx+bw*0.12},${cy+bh*0.86}
    Q${cx-bw*0.32},${cy+bh} ${cx-bw/2},${cy} Z`;

  let tailD;
  if(tailKind === 0) tailD = `M${cx-bw/2+2},${cy} L${cx-bw/2-11},${cy-tailH} Q${cx-bw/2-4},${cy} ${cx-bw/2-11},${cy+tailH} Z`;
  else if(tailKind === 1) tailD = `M${cx-bw/2+2},${cy} L${cx-bw/2-13},${cy-tailH*0.5} L${cx-bw/2-13},${cy+tailH*0.5} Z`;
  else tailD = `M${cx-bw/2+2},${cy} L${cx-bw/2-10},${cy-tailH} L${cx-bw/2-6},${cy} L${cx-bw/2-10},${cy+tailH} Z`;

  let dorD = '';
  if(dorsal === 1) dorD = `M${cx-bw*0.3},${cy-bh*0.9} L${cx-bw*0.1},${cy-bh-7} L${cx+bw*0.18},${cy-bh*0.8} Z`;
  else if(dorsal === 2) dorD = `M${cx-bw*0.34},${cy-bh*0.85} L${cx-bw*0.22},${cy-bh-4} L${cx-bw*0.1},${cy-bh*0.92} L${cx},${cy-bh-6} L${cx+bw*0.12},${cy-bh*0.85} Z`;

  if(!got){
    return `<svg viewBox="0 0 80 46" class="cv" preserveAspectRatio="xMidYMid meet">
      <g fill="#0c121c" stroke="#3a4a5e" stroke-width="1.4">
        <path d="${bodyD}"/><path d="${tailD}"/>
        ${dorD ? `<path d="${dorD}"/>` : ''}
      </g>
      <circle cx="${cx+bw*0.28}" cy="${cy-bh*0.22}" r="2" fill="#26374a"/>
    </svg>`;
  }

  /* 斑点 */
  let spots = '';
  const n = 2 + Math.floor(r()*5);
  for(let i=0;i<n;i++){
    const a = r()*6.28, rr = r()*0.8;
    const sx = cx + Math.cos(a)*bw*0.3*rr;
    const sy = cy + Math.sin(a)*bh*0.6*rr;
    spots += `<circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="${(1.2+r()*2.2).toFixed(1)}" fill="hsl(${(hue+180)%360},90%,72%)" opacity=".55"/>`;
  }

  return `<svg viewBox="0 0 80 46" class="cv" preserveAspectRatio="xMidYMid meet">
    <defs><linearGradient id="g${seed%99999}" x1="0" y1="1" x2="0" y2="0">
      <stop offset="0" stop-color="hsl(${hue},${sat}%,${Math.max(18,lig-24)}%)"/>
      <stop offset=".55" stop-color="hsl(${hue},${sat}%,${lig}%)"/>
      <stop offset="1" stop-color="hsl(${hue},${sat-18}%,${Math.min(88,lig+26)}%)"/>
    </linearGradient></defs>
    <g>
      <path d="${tailD}" fill="hsl(${(hue+22)%360},${sat}%,${lig-6}%)" opacity=".92"/>
      ${dorD ? `<path d="${dorD}" fill="hsl(${(hue+16)%360},${sat}%,${lig+4}%)" opacity=".9"/>` : ''}
      <path d="${bodyD}" fill="url(#g${seed%99999})" stroke="hsl(${(hue+200)%360},70%,70%)" stroke-width=".9" stroke-opacity=".5"/>
      ${spots}
      <circle cx="${cx+bw*0.3}" cy="${cy-bh*0.24}" r="3" fill="#f4f8ff"/>
      <circle cx="${cx+bw*0.32}" cy="${cy-bh*0.24}" r="1.5" fill="#141a24"/>
      <circle cx="${cx+bw*0.36}" cy="${cy-bh*0.3}" r=".7" fill="#fff"/>
      <path d="M${cx+bw*0.48},${cy+bh*0.14} q3,1.6 0,3" fill="none" stroke="hsl(${hue},70%,26%)" stroke-width="1.2"/>
    </g>
  </svg>`;
}

function renderCodex(){
  const box = $('#codexBox');
  if(!box) return;
  const got = codexCount(), all = codexTotal();
  $('#codexGot').textContent = got;
  $('#codexAll').textContent = all;
  $('#codexPct').textContent = Math.round(got/all*100) + '%';

  let html = '';
  MAPS.forEach((m, mi)=>{
    const norm = m.fishNames.map(n=> ({ name:n, key: mi+'|0|'+n, hidden:false }));
    const hid  = m.hiddenNames.map(n=> ({ name:n, key: mi+'|1|'+n, hidden:true }));
    const allF = norm.concat(hid);
    const cnt = allF.filter(f=> S.codex[f.key]).length;
    html += `<div class="codex-sec">${m.name} <span style="font-size:9px;color:#6b7d96;font-weight:normal">${cnt}/${allF.length}</span></div>`;
    html += '<div class="codex-grid">';
    allF.forEach(f=>{
      const c = S.codex[f.key];
      const seed = hashStr(f.key + '|codex');
      const q = c ? QUALITIES[c.qi] : null;
      const cls = 'codex-card' + (c ? ' got r' + (c.qi+1) : '');
      html += `<div class="${cls}">
        ${fishSVG(seed, { got: !!c })}
        <b style="color:${c ? (f.hidden ? '#ffb036' : '#cfe0f5') : '#3c4757'}">${c ? f.name : '？？？'}</b>
        <small>${c ? `${q.name} · ${c.n} 条` : (f.hidden ? '变异种' : '未发现')}</small>
        ${c ? `<span class="qq" style="color:${q.color}">${c.qi>=3?'★'.repeat(c.qi-2):''}</span>` : ''}
      </div>`;
    });
    html += '</div>';
  });
  box.innerHTML = html;
}

/* =====================================================================
   13. 成就
   ===================================================================== */
const ACH_VAL = {
  catches: ()=> S.catches,
  codex:   ()=> codexCount(),
  maps:    ()=> S.unlocked.filter(Boolean).length,
  boss:    ()=> Object.keys(S.bossDead).length,
  combo:   ()=> S.maxCombo,
  aqua:    ()=> aquaFishCount(),
  decor:   ()=> decorTotal(),
  earn:    ()=> S.totalEarned,
  giant:   ()=> S.giants,
  sea:     ()=> S.seaVisits,
  rod:     ()=> S.rod,
  perfect: ()=> S.perfects,
  hidden:  ()=> S.hiddens,
  vet:     ()=> S.day,
  hook:    ()=> S.perfectHooks | 0,
  orders:  ()=> S.ordersDone | 0,
};

function achClaimedGold(){
  let g = 0;
  ACHS.forEach(a=>{
    const c = S.ach[a.id] | 0;
    for(let i=0;i<c && i<a.gold.length;i++) g += a.gold[i];
  });
  return g;
}
function renderAch(){
  const box = $('#achBox');
  if(!box) return;
  let done = 0, all = 0;
  ACHS.forEach(a=>{ all += a.tiers.length; done += (S.ach[a.id]|0); });
  $('#achDone').textContent = done;
  $('#achAll').textContent = all;
  $('#achGold').textContent = kfmt(achClaimedGold());

  box.innerHTML = ACHS.map(a=>{
    const v = ACH_VAL[a.id]();
    const claimed = S.ach[a.id] | 0;
    const idx = Math.min(claimed, a.tiers.length-1);
    const target = a.tiers[idx];
    const completed = claimed >= a.tiers.length;
    const can = !completed && v >= target;
    const pct = completed ? 100 : clamp(v / a.tiers[idx] * 100, 0, 100);
    const gold = completed ? a.gold[a.gold.length-1] : a.gold[idx];
    return `<div class="ach-row ${completed?'done':''}">
      <div class="ai">${a.icon}</div>
      <div class="ab">
        <b>${a.name}</b>
        <small>${a.desc.replace('{n}', completed ? a.tiers[a.tiers.length-1] : fmt(target))}
          ${completed ? ' · 全部达成' : ` · 奖励 ${kfmt(a.gold[idx])} 💰 / ${a.fame[idx]} 🌟`}</small>
        <div class="ach-bar"><i style="width:${pct}%"></i></div>
        <small style="color:#8fa2ba">${fmt(Math.min(v, completed?target:v))} / ${fmt(target)}</small>
      </div>
      ${completed
        ? '<span style="font-size:9px;color:#8ee36b">✔</span>'
        : `<button class="${can?'btn-gold':''}" data-ach="${a.id}" ${can?'':'disabled'}>${can?'领取':'进行中'}</button>`}
    </div>`;
  }).join('');

  $$('#achBox [data-ach]').forEach(b=>{
    b.onclick = ()=>{
      const a = ACHS.find(x=> x.id === b.dataset.ach);
      if(!a) return;
      const claimed = S.ach[a.id] | 0;
      if(claimed >= a.tiers.length) return;
      if(ACH_VAL[a.id]() < a.tiers[claimed]) return;
      const g = a.gold[claimed], f = a.fame[claimed];
      S.ach[a.id] = claimed + 1;
      S.coins += g; S.totalEarned += g; S.fame += f;
      toast(`成就达成 · ${a.name} +${kfmt(g)} 💰 +${f} 🌟`, '#ffd257');
      banner('成就达成！', 'gold');
      save(); updateTop(); renderAch(); renderUp();
    };
  });
}

/* =====================================================================
   14. 水族馆
   ===================================================================== */
function renderAqua(){
  const grid = $('#aquaGrid');
  if(!grid) return;
  $('#aquaProsper').textContent = prosper();
  $('#aquaMult').textContent = '×' + ticketMult().toFixed(2);
  $('#aquaProspect').textContent = kfmt(dailyTicket());
  const av = $('#aquaVisitors'); if(av) av.textContent = `今日预计游客 ${kfmt(visitors())} 人 · 人均 ${perGuest().toFixed(1)} 💰`;

  let html = '';
  for(let i=0;i<6;i++){
    const t = S.aqua[i];
    const val = tankValue(t);
    const mini = t.slice(0,3).map((f,k)=>{
      const left = 8 + k*26;
      const dur = (5 + (hashStr(f.codexKey)%30)/10).toFixed(1);
      const delay = (-(hashStr(f.codexKey+f.weight)%50)/10).toFixed(1);
      return `<span class="mini" style="left:${left}px;top:${6+k*13}px;animation-duration:${dur}s;animation-delay:${delay}s;transform-origin:center">${fishSVG(f.codexSeed || f.seed, {got:true})}</span>`;
    }).join('');
    const bubs = [0,1,2].map(k=>`<span class="bub" style="left:${18+k*26}px;animation-duration:${(3+k*1.2).toFixed(1)}s;animation-delay:${k*0.7}s"></span>`).join('');
    const st = TANK_STYLES[i];
    const cap = tankCap(i);
    html += `<div class="tank-card" data-tank="${i}" style="border-color:${st.bd}">
      <div class="tt"><span>${i===5?'🧬 变异池':MAPS[i].name}</span><small>${t.length}/${cap}${cap<TANK_CAP_MAX?' · 可扩容':''}</small></div>
      <div class="tank-water" style="background:${st.bg}">${bubs}${mini}</div>
      <div class="tf"><span>${t.length ? '鱼价 ' + kfmt(val) : '空缸'}</span><span>${t.length ? '门票 +' + kfmt(Math.round(val*0.045*ticketMult())) : '—'}</span></div>
    </div>`;
  }
  /* BOSS 缸 */
  const bt = S.bossTank;
  const bval = bt.reduce((a,b)=> a + (b.value||0), 0);
  const bmini = bt.slice(0,3).map((b,k)=> {
    const left = 10 + k*32;
    return `<span class="mini" style="left:${left}px;top:${8+k*10}px;width:36px;height:22px;animation-duration:${(6+k).toFixed(1)}s;animation-delay:${-k*1.5}s">${fishSVG(b.codexSeed||b.seed,{got:true})}</span>`;
  }).join('');
  html += `<div class="tank-card boss" data-tank="6" style="grid-column:1/-1;border-color:${TANK_STYLES[6].bd}">
    <div class="tt"><span>☠ BOSS 陈列缸</span><small>${bt.length}/${tankCap(6)}${tankCap(6)<TANK_CAP_MAX?' · 可扩容':''}</small></div>
    <div class="tank-water" style="height:64px;background:${TANK_STYLES[6].bg}">${bmini}</div>
    <div class="tf"><span>${bt.length ? bt.map(b=>b.name).join(' · ') : '尚未击破任何 BOSS'}</span><span>${bt.length ? '门票 +' + kfmt(Math.round(bval*0.045*ticketMult())) : '—'}</span></div>
  </div>`;
  grid.innerHTML = html;

  $$('#aquaGrid [data-tank]').forEach(el=>{
    el.onclick = ()=> openTank(+el.dataset.tank);
  });
  if(typeof renderOrders === 'function') renderOrders();
}

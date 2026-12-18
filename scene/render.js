/* ---------- 渲染 ---------- */
function cardEl(c, hidden, sm){
  const d = document.createElement('div');
  d.className = 'card' + (hidden ? ' back' : '') + ((c && (c.s === 1 || c.s === 2)) ? ' red' : '') + (sm ? ' sm' : '');
  if(hidden) d.innerHTML = '🂠';
  else d.innerHTML = `<span>${c.r}</span><span style="font-size:10px">${SUITS[c.s]}</span>`;
  return d;
}

/* 白名单净化：仅允许 <b>、</b>、<br>、<span style="color:#RRGGBB">、</span>，其余全部转义 */
function safeHtml(raw){
  let t = String(raw == null ? '' : raw);
  // 第一步：转义所有 & < > " '
  t = t.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  // 第二步：还原白名单标签（这些字面量在转义后形如 &lt;b&gt;）
  t = t.replace(/&lt;b&gt;/g,'<b>').replace(/&lt;\/b&gt;/g,'</b>');
  t = t.replace(/&lt;br&gt;/g,'<br>').replace(/&lt;br\s*\/&gt;/g,'<br>');
  t = t.replace(/&lt;span style=&quot;color:(#[0-9a-fA-F]{3,8})&quot;&gt;/g,'<span style="color:$1">');
  t = t.replace(/&lt;\/span&gt;/g,'</span>');
  return t;
}
function renderBJ(){
  $('#bjBossName').textContent = BJ.boss ? BJ.boss.n : '';
  const pct = BJ.boss ? Math.max(0, BJ.hp / BJ.hpMax * 100) : 0;
  $('#bjHpFill').style.width = pct + '%';
  $('#bjHpText').textContent = fmt(BJ.hp) + ' / ' + fmt(BJ.hpMax);

  const heartsEl = $('#bjHearts');
  heartsEl.textContent = '';
  for(let i=0;i<3;i++){
    const live = i < BJ.hearts;
    const sp = document.createElement('span');
    sp.style.color = live ? '#ff4a5a' : '#39404e';
    sp.style.textShadow = live ? '0 0 6px rgba(255,60,80,.7)' : 'none';
    sp.textContent = live ? '♥' : '♡';
    heartsEl.appendChild(sp);
  }
  const cntEl = document.createElement('span');
  cntEl.className = 'hcnt';
  cntEl.textContent = '剩余 ' + BJ.hearts + ' 心';
  heartsEl.appendChild(cntEl);

  const dc = $('#bjDealerCards');
  dc.innerHTML = '';
  BJ.dealer.forEach((c, i)=>{
    const hide = BJ.hole && i === 1;
    dc.appendChild(cardEl(c, hide));
  });
  if(BJ.hole){
    $('#bjDealerPt').textContent = BJ.dealer.length ? cardVal(BJ.dealer[0]) + ' + ?' : '?';
  }else{
    const v = handValue(BJ.dealer).total;
    $('#bjDealerPt').textContent = v + (v > 21 ? ' 爆' : '');
  }

  const hb = $('#bjHands');
  hb.innerHTML = '';
  BJ.hands.forEach((h, i)=>{
    const box = document.createElement('div');
    box.className = 'hand-box' + (i === BJ.active && BJ.phase === 'play' ? ' act' : '') + (h.done ? ' done' : '');
    const v = handValue(h.cards, h.aMode);
    const tag = BJ.hands.length > 1 ? `第 ${i+1} 手 · ` : '';
    box.innerHTML = `<div class="hand-tag">${tag}${h.doubled?'已加倍 · ':''}${h.split?'分牌优势 · ':''}<b style="color:${v.total>21?'#ff6b6b':'#8ee36b'}">${v.total} 点</b>${v.soft?' · 软牌':''}</div>`;
    const cc = document.createElement('div');
    cc.className = 'cards';
    h.cards.forEach(c=> cc.appendChild(cardEl(c, false, BJ.hands.length > 1)));
    box.appendChild(cc);
    hb.appendChild(box);
  });

  let lg = BJ.log;
  if(BJ.phase === 'result' && BJ.resultLines.length) lg = BJ.resultLines.join('<br>');
  if(BJ.phase === 'over') lg = BJ.log;
  if(BJ.peekText) lg += `<br><span style="color:#c8b8f0">👁 ${BJ.peekText}</span>`;
  if(hasSkill('memory')){
    const total = BJ.deck.length || 1;
    const highLeft = BJ.deck.filter(c=> cardVal(c) === 10).length;
    const ratio = highLeft / total;
    lg += `<br><span style="color:#9d8bff">🧠 已见 J/Q/K：${BJ.seenHigh} 张 · 剩余大牌比例 ${(ratio*100).toFixed(0)}%</span>`;
  }
  if(hasSkill('steady') && BJ.phase === 'play'){
    const hv = BJ.hands.map(h=> handValue(h.cards, h.aMode).total);
    if(hv.some(v=> v >= 17 && v <= 21))
      lg += `<br><span style="color:#8ee36b">🛡 稳妥停牌：手牌已 ≥17，建议优先停牌</span>`;
  }
  $('#bjLog').innerHTML = safeHtml(lg) || '…';

  const act = $('#bjActions');
  if(BJ.phase === 'play'){
    const h = bjActiveHand();
    const canDouble = h && !h.done && h.cards.length === 2;
    const canRaise = BJ.hearts >= 2 && !BJ.raised;
    act.innerHTML = `
      <button id="bjHit" class="btn-green">要牌</button>
      <button id="bjStand" class="btn-gold">停牌</button>
      <button id="bjDouble" class="btn-purple" ${canDouble?'':'disabled'}>加倍 ×2</button>
      <button id="bjRaise" class="btn-red ${canRaise?'':'black'}" ${canRaise?'':'disabled'}>加注 ×2</button>`;
    $('#bjHit').onclick = bjHit;
    $('#bjStand').onclick = bjStand;
    $('#bjDouble').onclick = bjDouble;
    $('#bjRaise').onclick = bjRaise;
  }else if(BJ.phase === 'result'){
    act.innerHTML = `<button id="bjNext" class="btn-green wide">继续下一手（心 ${BJ.hearts}）</button>`;
    $('#bjNext').onclick = ()=> bjStartRound();
  }else if(BJ.phase === 'over'){
    act.innerHTML = `<button id="bjBack" class="btn-gold wide">离开海域</button>`;
    $('#bjBack').onclick = bjLeave;
  }

  const sk = rodSkill();
  const sb = $('#bjSkills');
  if(!sk){
    sb.innerHTML = '<span style="font-size:9px;color:#6b7d96;font-weight:normal">本竿无技能 · 升级鱼竿可解锁黑杰克技能</span>';
  }else{
    let btn = '';
    if(sk.id === 'peek'){
      const ok = BJ.skill.peek > 0 && BJ.hole && BJ.phase === 'play';
      btn = `<button id="skPeek" ${ok?'':'disabled'}>👁 观察暗牌 (${BJ.skill.peek||0})</button>`;
    }else if(sk.id === 'predict'){
      const ok = BJ.skill.predict > 0 && BJ.phase === 'play';
      btn = `<button id="skPre" ${ok?'':'disabled'}>🔮 补牌预判 (${BJ.skill.predict||0})</button>`;
    }else if(sk.id === 'flexA'){
      const h = bjActiveHand();
      const ok = h && h.cards.some(c=>c.r==='A') && BJ.skill.aFlip > 0 && BJ.phase === 'play';
      btn = `<button id="skA" ${ok?'':'disabled'}>🔁 切换 A 点 (${BJ.skill.aFlip||0})</button>`;
    }else if(sk.id === 'split'){
      const h = bjActiveHand();
      const ok = h && h.cards.length === 2 && cardVal(h.cards[0]) === cardVal(h.cards[1]) && BJ.phase === 'play';
      btn = `<button id="skSplit" ${ok?'':'disabled'}>✂ 强制分牌</button>`;
    }else{
      btn = `<button disabled>被动 · ${sk.name}</button>`;
    }
    const keyMap = { peek:'peek', predict:'predict', flexA:'aFlip', split:'split' };
    const key = keyMap[sk.id];
    const left = key ? (BJ.skill[key]||0) : null;
    const cdTxt = left === null ? '被动常驻 · 整局生效' : `本局剩余 ${left}/${BJ.skillMax ? BJ.skillMax[key] : sk.use} 次 · 用尽后需离开海域再进入才恢复`;
    sb.innerHTML = `<div class="sk-row">${btn}<span class="sk-name">${sk.name}（${sk.tier}）</span></div>
      <div class="sk-cd">⏳ 冷却：<b>一局</b> · ${cdTxt}</div>
      <div class="sk-detail">${sk.detail}</div>`;
    if($('#skPeek')) $('#skPeek').onclick = bjPeek;
    if($('#skPre')) $('#skPre').onclick = bjPredict;
    if($('#skA')) $('#skA').onclick = bjFlipA;
    if($('#skSplit')) $('#skSplit').onclick = bjSplit;
  }

  const h0 = BJ.hands[0];
  if(BJ.phase === 'play' && h0 && !h0.done){
    const pv = handValue(h0.cards, h0.aMode).total;
    const base = bjDamageOf(pv);
    const mult = (1 + 0.1*(21 - Math.min(21, pv))).toFixed(1);
    $('#bjDmgTip').innerHTML = `基础伤害 <b style="color:#ffd257">${fmt(rodAtk())}</b> ＋ 基础 ×(21−${Math.min(21,pv)})×0.1 → 系数 ${mult} ＝ <b style="color:#ffd257">${fmt(base)}</b>`;
  }else{
    $('#bjDmgTip').textContent = '伤害 = 鱼竿基础伤害 + 鱼竿基础伤害 × (21 − 赢的点数) × 0.1';
  }
  $('#bjLeave').textContent = BJ.phase === 'over' ? '离开海域' : '撤退';
}

function bjPeek(){
  if(!hasSkill('peek') || BJ.skill.peek <= 0 || !BJ.hole || BJ.phase !== 'play') return;
  BJ.skill.peek--;
  const v = cardVal(BJ.dealer[1]);
  let r;
  if(v >= 10) r = '大牌区间（10 / J / Q / K）';
  else if(v >= 7) r = '中牌区间（7 ~ 9）';
  else r = '小牌区间（A / 2 ~ 6）';
  BJ.peekText = '暗牌是 ' + r;
  buzz(22);
  renderBJ();
}

function bjPredict(){
  if(!hasSkill('predict') || BJ.skill.predict <= 0 || BJ.phase !== 'play') return;
  BJ.skill.predict--;
  if(BJ.deck.length < 24) BJ.deck = buildDeck();
  const c = BJ.deck[BJ.deck.length-1];
  const big = cardVal(c) >= 10;
  BJ.peekText = '下一张是' + (big ? '大牌（≥10）' : '小牌（≤9）');
  buzz(22);
  renderBJ();
}

function bjFlipA(){
  const h = bjActiveHand();
  if(!hasSkill('flexA') || !h || !h.cards.some(c=>c.r==='A') || BJ.skill.aFlip <= 0) return;
  BJ.skill.aFlip--;
  h.aMode = h.aMode === null ? 'low' : (h.aMode === 'low' ? 'high' : null);
  BJ.log = '灵活A：点数切换为 ' + handValue(h.cards, h.aMode).total;
  buzz(22);
  renderBJ();
}

function bjSplit(){
  if(!hasSkill('split') || BJ.skill.split <= 0 || BJ.phase !== 'play') return;
  const h = bjActiveHand();
  if(!h || h.cards.length !== 2) return;
  if(cardVal(h.cards[0]) !== cardVal(h.cards[1])) return;
  BJ.skill.split--;
  const c0 = h.cards[0], c1 = h.cards[1];
  BJ.hands = [
    { cards:[c0, draw()], doubled:false, done:false, aMode:null, split:true },
    { cards:[c1, draw()], doubled:false, done:false, aMode:null, split:true },
  ];
  BJ.active = 0;
  BJ.log = '✂ 强制分牌！两手牌都获得基础优势（伤害 +15%）';
  buzz(22);
  renderBJ();
}

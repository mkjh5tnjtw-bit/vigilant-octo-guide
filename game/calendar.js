/* ---------- 日历 ---------- */
let calPage = 1;   // 以 30 天为一页
function isBossDay(d){ return d % SEA_EVERY === 0; }
function renderCalendar(){
  const grid = $('#calGrid');
  if(!grid) return;
  const month = calPage;
  const start = (month-1)*30 + 1;
  const lead = (start - 1) % 7;   // 第 1 天从周一起算，简单对齐
  const title = $('#calTitle');
  if(title) title.textContent = `第 ${month} 月 · 第 ${start}–${month*30} 天`;
  let html = ['一','二','三','四','五','六','日'].map(w=>`<div class="cal-w">${w}</div>`).join('');
  for(let i=0;i<lead;i++) html += '<div class="cal-d out"></div>';
  for(let d=start; d<=month*30; d++){
    const boss = isBossDay(d);
    const today = d === S.day;
    html += `<div class="cal-d${boss?' boss':''}${today?' today':''}" data-day="${d}">
      <span>${d}</span>${boss?'<span class="bd">☠️ BOSS</span>':''}</div>`;
  }
  grid.innerHTML = html;
  grid.querySelectorAll('.cal-d[data-day]').forEach(el=>{
    el.addEventListener('click', ()=> showCalDetail(+el.dataset.day));
  });
  /* 下一次 BOSS */
  const nd = nextSeaDay();
  const left = Math.max(0, nd - S.day);
  const sub = $('#calBossSub');
  if(sub) sub.textContent = left === 0 ? '就是今天！' : `还有 ${left} 天`;
  const info = $('#calBossInfo');
  if(info){
    if(isBossDay(S.day)){
      const bi = currentBossIdx();
      if(bi >= 0){
        const b = BOSSES[S.map][bi];
        info.innerHTML = `⚠️ <b>今日海面起雾</b>：${MAPS[S.map].name} 盘踞着 <b style="color:#ff8a5c">${b.n}</b>（血量 ${fmt(b.hp)}）。<br>点击顶部「⬆ 升级 → 神秘海域」即可前往挑战。`;
      }else info.innerHTML = '这片海域的 BOSS 已被你全部击破，换一片海域或前往更深处。';
    }else{
      info.innerHTML = `下一次神秘海域在 <b>第 ${nd} 天</b> 浮现（${left} 天后）。可提前强化鱼竿、提升水族馆繁荣度，为 BOSS 战做准备。`;
    }
  }
}
function showCalDetail(d){
  const el = $('#calDetail');
  if(!el) return;
  const boss = isBossDay(d);
  let html = `<b>第 ${d} 天</b> · ${d === S.day ? '今天' : d < S.day ? '已过去' : '未来'}<br>`;
  if(boss){
    const mi = S.map;
    const b0 = BOSSES[mi][0], b1 = BOSSES[mi][1];
    html += `<span class="warn">☠️ 神秘海域浮现日</span><br>${MAPS[mi].name} 的守卫：<b>${b0.n}</b>（${fmt(b0.hp)} HP）→ <b>${b1.n}</b>（${fmt(b1.hp)} HP）`;
  }else{
    html += '平静的日常。适合钓鱼、经营水族馆、强化鱼竿。';
  }
  const tide = tideOfDay(d);
  html += `<br>🌊 潮汐：<b>${tide.name}</b> · ${tide.desc}`;
  el.innerHTML = html;
}
function initCalendar(){
  const go = (delta)=>{ calPage = clamp(calPage + delta, 1, 999); renderCalendar(); };
  $('#calPrev').onclick = ()=> go(-1);
  $('#calNext').onclick = ()=> go(1);
  $('#calToday').onclick = ()=>{ calPage = Math.max(1, Math.ceil(S.day/30)); renderCalendar(); showCalDetail(S.day); };
}

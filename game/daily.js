/* ---------- 每日委托 / 潮汐 ---------- */
function ensureDaily(){
  if(!S.daily || typeof S.daily !== 'object') S.daily = { commission:null, tideDay:0 };
  if(!S.daily.commission || S.daily.commission.day !== S.day || S.daily.tideDay !== S.day){
    S.daily.commission = rollCommission(S.day, S.map);
    S.daily.tideDay = S.day;
    save();
  }
}
function updateCommission(ctx){
  ensureDaily();
  const c = S.daily.commission;
  if(c.done) return;
  /* 连击类：必须当场达到目标连击数才算完成，不是每次上鱼累加 */
  if(c.kind === 'combo'){ if((ctx && ctx.combo || 0) >= c.target) c.progress = c.target; }
  else c.progress += commissionProgress(c.kind, ctx || {});
  if(c.progress >= c.target){
    c.progress = c.target; c.done = true;
    S.coins += c.gold; S.totalEarned += c.gold; S.fame += c.fame;
    toast(`📜 委托完成！+${kfmt(c.gold)} 💰 · +${c.fame} 🌟`, '#c9b6ff');
    banner('每日委托达成！', 'cool'); buzz([30,40,30]);
    save(); renderCommission(); updateTop(); renderAch();
  }else renderCommission();
}
function renderCommission(){
  const box = $('#commissionBox');
  if(!box) return;
  ensureDaily();
  const c = S.daily.commission;
  box.className = 'commission' + (c.done ? ' done' : '');
  box.innerHTML = `
    <div class="ch"><span>📜 今日委托 · <b>${c.label}</b></span><span>${c.done ? '✅ 已完成' : `${Math.min(c.progress,c.target)}/${c.target}`}</span></div>
    <div class="cd">奖励 <b>${kfmt(c.gold)}</b> 💰 · <b>${c.fame}</b> 🌟　${c.done ? '明日刷新新委托' : '完成自动结算'}</div>
    <div class="cbar"><i style="width:${Math.min(100,Math.round(c.progress/c.target*100))}%"></i></div>`;
  const tide = tideOfDay(S.day);
  const tl = $('#tideLine');
  if(tl) tl.innerHTML = `<span class="tide-tag">${tide.icon} ${tide.name}</span> ${tide.desc}　<span style="color:#6b7d96">每日天气 <b id="ui-wx-mini"></b></span>`;
}

function advanceDay(){
  settleTicket();
  S.day++;
  S.dayT = 0;
  rollWeather();
  applyLook(S.map, true);
  const w = wx();
  toast(`第${S.day}天 · ${w.icon}${w.name} · 鱼价 ×${w.val}`, '#66c8ff');
  save();
  updateTop();
  renderUp();
  renderAqua();
  renderAch();
  ensureDaily();
  if(typeof ensureOrders === 'function'){ ensureOrders(); renderOrders(); }
  if(typeof renderBaitBar === 'function'){ renderBaitBar(); }
  if(typeof renderBaitShop === 'function' && currentTab === 'up') renderBaitShop();
  renderCommission();
  renderCalendar();
  if(S.day % SEA_EVERY === 0) showSeaPrompt();
}

function showSeaPrompt(){
  const mi = S.map;
  const bi = currentBossIdx();
  const info = $('#seaBossInfo');
  if(bi < 0){
    info.innerHTML = `<b style="color:#8ee36b">${MAPS[mi].name} 的 BOSS 已被你全部击破。</b><br>换一片海域，或去更深处看看。`;
    $('#seaGo').disabled = true;
    $('#seaGo').textContent = '这片海域已无 BOSS';
  }else{
    const b = BOSSES[mi][bi];
    info.innerHTML = `迷雾深处盘踞着 <b style="color:#ff8a5c">${b.n}</b><br>
      血量 ${fmt(b.hp)} · 你的攻击力 ${fmt(rodAtk())}<br>
      规则：黑杰克 21 点，三心制。加注 / 加倍可让伤害翻倍；战败或撤退后它会满血恢复。`;
    $('#seaGo').disabled = false;
    $('#seaGo').textContent = '前往探查';
  }
  $('#seaDay').textContent = S.day;
  $('#seaModal').classList.remove('hidden');
}

/* =====================================================================
   16. 事件绑定
   ===================================================================== */
function activateTab(name){
  currentTab = name;
  $$('.tabs button[data-tab]').forEach(b=> b.classList.toggle('active', b.dataset.tab === name));
  $$('.view').forEach(v=> v.classList.toggle('active', v.id === 'view-' + name));
  if(name === 'up') renderUp();
  if(name === 'aqua') renderAqua();
  if(name === 'codex') renderCodex();
  if(name === 'ach') renderAch();
  if(name === 'cal'){ calPage = Math.max(1, Math.ceil(S.day/30)); renderCalendar(); }
  if(name === 'fish'){ renderCommission(); if(fp.state === 'idle') fpIdle(); }
  save();
}
$$('.tabs button[data-tab]').forEach(btn=>{
  btn.addEventListener('click', ()=> activateTab(btn.dataset.tab));
});
/* 点击顶栏「第 N 天」直接打开日历，并定位到当前天所在页 */
$('#dayStat').addEventListener('click', ()=>{ activateTab('cal'); });
/* 返回主界面（开始界面 / 存档选择） */
$('#homeTab').addEventListener('click', ()=>{
  save();
  try{ activateTab('fish'); }catch(e){}
  menuOpen = true;
  renderSlots();
  $('#startScreen').classList.remove('hidden');
});

castBtn.addEventListener('pointerdown', e=>{ e.preventDefault(); beginCharge(); });
document.addEventListener('pointerup', ()=>{
  if(fp.charging) releaseCast();
  fp.holding = false;
});
document.addEventListener('pointercancel', ()=>{ fp.holding = false; });

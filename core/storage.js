/* ---------- 手动存档 / 读档 ---------- */
function saveManual(){
  let str;
  try{ str = JSON.stringify(S); }catch(e){ return false; }
  let ok = false;
  try{ localStorage.setItem(SAVE_MANUAL, str); localStorage.setItem(SAVE_MANUAL_BAK, str); ok = true; }catch(e){}
  return ok;
}

$('#saveManual').onclick = ()=>{
  if(saveManual()){ toast('手动存档成功', '#8ee36b'); buzz(25); }
  else toast('存档失败：本地存储不可用', '#ff6b6b');
};

$('#loadManual').onclick = ()=>{
  const has = [SAVE_MANUAL, SAVE_MANUAL_BAK].some(k=>{
    try{ return !!localStorage.getItem(k); }catch(e){ return false; }
  });
  if(!has){ toast('暂无手动存档', '#ffb036'); return; }
  if(!confirm('读取手动存档将覆盖当前进度（自动存档不受影响），确定继续？')) return;
  if(!loadSave([SAVE_MANUAL, SAVE_MANUAL_BAK])){ toast('手动存档损坏，读取失败', '#ff6b6b'); return; }
  save();  /* 立即同步到自动档，避免 6 秒后回写旧进度 */
  /* 直接丢弃读档前的运行时对局，避免 bjLeave() 把旧对局写回新档 */
  BJ.on = false;
  $('#bjOverlay').classList.add('hidden');
  catchOpen = false;
  $('#catchOverlay').classList.add('hidden');
  $('#tankOverlay').classList.add('hidden');
  $('#seaModal').classList.add('hidden');
  try{ fpIdle('intro'); }catch(e){}
  updateTop(); renderUp(); renderAqua(); renderCodex(); renderAch();
  toast('已读取手动存档', '#9ad8ff'); buzz(25);
};

$('#resetBtn').onclick = ()=>{
  if(confirm('确定重置全部进度？')){
    localStorage.removeItem(SAVE_KEY); localStorage.removeItem(SAVE_BAK);
    localStorage.removeItem(SAVE_MANUAL); localStorage.removeItem(SAVE_MANUAL_BAK);
    location.reload();
  }
};

/* =====================================================================
   17. 主循环
   ===================================================================== */
let lastTick = performance.now(), uiAcc = 0, saveAcc = 0;
let menuOpen = true;   /* 开始界面显示时暂停时间与场景，避免后台偷偷过天 */

function loop(ts){
  const dt = Math.min(0.1, (ts - lastTick)/1000) || 0;
  lastTick = ts;
  animT += dt;

  if(!menuOpen){
    if(currentTab === 'fish'){ updateFP(dt); renderScene(dt); }
    if(catchOpen) renderCatchViewer(dt);
    if(BJ.on) renderBoss(dt);
    if(!$('#tankOverlay').classList.contains('hidden')) renderTank(dt);

    if(!busyUI()){
      S.dayT += dt;
      if(S.dayT >= DAY_LEN) advanceDay();
    }

    saveAcc += dt;
    if(SETTINGS.autoSave && saveAcc > 6){ saveAcc = 0; save(); }
  }

  uiAcc += dt;
  if(uiAcc > 0.25){ uiAcc = 0; updateTop(); }

  requestAnimationFrame(loop);
}

/* =====================================================================
   开始界面 / 存档位 / 设置
   ===================================================================== */
let gameBooted = false;
let slotIndex = [false,false,false];

function renderSlots(){
  slotIndex = loadSlotIndex();
  const list = $('#slotList');
  if(!list) return;
  let html = '';
  for(let i=1;i<=3;i++){
    const meta = slotMeta(i);
    const name = SLOT_NAMES[i-1];
    if(meta){
      const d = new Date(meta.ts);
      const ts = meta.ts ? `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')} ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}` : '未知时间';
      html += `<div class="slot">
        <div class="si">${i===1?'🎣':i===2?'🐠':'🌀'}</div>
        <div class="sb"><div class="sn">${name}</div>
          <div class="sd">第 ${meta.day} 天 · ${kfmt(meta.coins)} 💰 · Lv.${meta.rod} 鱼竿<br>${meta.catches} 条渔获 · ${ts}</div></div>
        <div class="sa"><button class="btn-sm btn-green" data-enter="${i}">进入</button><button class="btn-sm btn-red" data-del="${i}">删除</button></div>
      </div>`;
    }else{
      html += `<div class="slot empty">
        <div class="si">➕</div>
        <div class="sb"><div class="sn">${name} · 空</div><div class="sd">新建后从第一天开始</div></div>
        <div class="sa"><button class="btn-sm" data-new="${i}">新建</button></div>
      </div>`;
    }
  }
  list.innerHTML = html;
  list.querySelectorAll('[data-enter]').forEach(b=> b.onclick = ()=> enterSlot(+b.dataset.enter));
  list.querySelectorAll('[data-new]').forEach(b=> b.onclick = ()=> newSlot(+b.dataset.new));
  list.querySelectorAll('[data-del]').forEach(b=> b.onclick = ()=> deleteSlot(+b.dataset.del));
}

function newSlot(i){
  if(slotMeta(i) && !confirm(`${SLOT_NAMES[i-1]} 已有存档，确定覆盖吗？`)) return;
  activeSlot = i;
  try{ localStorage.setItem(SLOT_ACTIVE_KEY, String(i)); }catch(e){}
  S = defaultState();
  S.daily.commission = rollCommission(S.day, S.map);
  S.daily.tideDay = S.day;
  save();
  slotIndex[i-1] = true; saveSlotIndex(slotIndex);
  renderSlots();
  startGame();
}
function deleteSlot(i){
  if(!slotMeta(i)){ toast('该存档位为空', '#ffb036'); return; }
  if(!confirm(`确定删除 ${SLOT_NAMES[i-1]}？此操作不可恢复！`)) return;
  const ks = slotKeys(i);
  try{ localStorage.removeItem(ks[0]); localStorage.removeItem(ks[1]); }catch(e){}
  slotIndex[i-1] = false; saveSlotIndex(slotIndex);
  renderSlots(); toast('存档已删除', '#ff8a5c');
}
function enterSlot(i){
  if(!slotMeta(i)){ toast('该存档位为空，请先新建', '#ffb036'); return; }
  activeSlot = i;
  try{ localStorage.setItem(SLOT_ACTIVE_KEY, String(i)); }catch(e){}
  if(!loadSave(slotKeys(i))){ loadSave(); }
  startGame();
}
function startGame(){
  $('#startScreen').classList.add('hidden');
  menuOpen = false;
  lastTick = performance.now();
  if(gameBooted){ refreshAll(); return; }
  gameBooted = true;
  bootGame();
}
function refreshAll(){
  /* 已启动过：仅重建当前存档的 UI 与场景状态，不重复绑定事件 */
  try{
    if(F.ready){ F.lastMap = -1; F.lastRod = -1; }
    buildScene(); buildRod();
  }catch(e){}
  try{ fpIdle('intro'); }catch(e){}
  ensureDaily();
  if(typeof ensureBait === 'function'){ ensureBait(); renderBaitBar(); }
  if(typeof ensureOrders === 'function'){ ensureOrders(); }
  renderCommission(); renderCalendar();
  updateTop(); renderUp(); renderAqua(); renderCodex(); renderAch();
}

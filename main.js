/* ---------------- 初始化 ---------------- */
function init(){
  loadSettings(); applySettings();
  /* 恢复上次进入的存档位（不直接开始，先显示开始界面） */
  try{ const a = parseInt(localStorage.getItem(SLOT_ACTIVE_KEY),10); if(a>=1 && a<=3) activeSlot = a; }catch(e){}
  renderSlots(); renderSettings();
  initCalendar();
}

function bootGame(){
  if(!S.daily) S.daily = { commission:null, tideDay:0 };
  ensureDaily();
  try{
    buildScene();
    buildRod();
  }catch(e){
    console.error(e);
    F.ready = false;
    const ld = $('#sceneLoading');
    if(ld) ld.textContent = '3D 初始化失败：' + (e && e.message ? e.message : e);
  }
  fpIdle('intro');
  updateTop();
  renderUp();
  renderAqua();
  renderCodex();
  renderAch();
  if(typeof ensureBait === 'function'){ ensureBait(); renderBaitBar(); }
  if(typeof ensureOrders === 'function'){ ensureOrders(); renderOrders(); }
  renderCommission(); renderCalendar();
  spawnClowns();
  const ld = $('#sceneLoading');
  if(F.ready && ld) ld.classList.add('hidden');
  /* 开局悬念：第一次踏足某片海域时提示「总感觉这片海域藏着点什么东西…」 */
  setTimeout(()=>{ try{ hintMap(S.map); }catch(e){} }, 1600);
  requestAnimationFrame(loop);
}

if(document.readyState === 'loading'){
  document.addEventListener('DOMContentLoaded', init);
}else{
  init();
}

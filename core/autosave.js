/* ---------- 存档保护：切后台/关页立即保存 ---------- */
window.addEventListener('beforeunload', save);
document.addEventListener('visibilitychange', ()=>{ if(document.hidden) save(); });

document.addEventListener('keydown', e=>{
  if(e.code === 'Space'){
    if(busyUI() || !isTabFish()) return;
    e.preventDefault();
    if(fp.state === 'biting'){
      if(fp.hookOpen && !e.repeat && typeof hookInput === 'function') hookInput();
      fp.holding = true; return;
    }
    if(fp.state === 'idle' && !e.repeat) beginCharge();
  }
});
document.addEventListener('keyup', e=>{
  if(e.code === 'Space'){
    if(fp.charging) releaseCast();
    fp.holding = false;
  }
});

$('#seaGo').onclick = ()=>{
  $('#seaModal').classList.add('hidden');
  const bi = currentBossIdx();
  if(bi >= 0) bjEnter(bi);
};
$('#seaNo').onclick = ()=>{
  $('#seaModal').classList.add('hidden');
  toast('你退回了熟悉的水域 · 5 天后海面会再次起雾', '#8fb4e0');
};
$('#bjLeave').onclick = ()=> bjLeave();

$('#tankClose').onclick = ()=> $('#tankOverlay').classList.add('hidden');
$('#tankOverlay').addEventListener('click', e=>{
  if(e.target === $('#tankOverlay')) $('#tankOverlay').classList.add('hidden');
});

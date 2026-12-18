/* ---------- 3D 互动：钓鱼场景（拖拽转视角 / 滚轮与双指缩放 / 双击复位） ---------- */
(function(){
  const sw = $('#sceneWrap');
  const pts = new Map();
  let lx = 0, ly = 0, sx0 = 0, sy0 = 0, moved = false, pinchD = 0;
  sw.addEventListener('pointerdown', e=>{
    if(e.pointerType === 'mouse' && e.button !== 0) return;
    pts.set(e.pointerId, { x:e.clientX, y:e.clientY });
    if(pts.size === 1){
      lx = e.clientX; ly = e.clientY; sx0 = lx; sy0 = ly; moved = false;
      if(fp.state === 'biting'){
        /* 提竿窗口内：轻点先结算黄金提竿判定，再进入长按收线 */
        if(fp.hookOpen && typeof hookInput === 'function') hookInput();
        fp.holding = true;
      }
      try{ sw.setPointerCapture(e.pointerId); }catch(err){}
    }else if(pts.size === 2){
      const a = [...pts.values()];
      pinchD = Math.hypot(a[0].x-a[1].x, a[0].y-a[1].y);
    }
  });
  sw.addEventListener('pointermove', e=>{
    if(!pts.has(e.pointerId)) return;
    pts.set(e.pointerId, { x:e.clientX, y:e.clientY });
    if(pts.size >= 2){
      const a = [...pts.values()];
      const d = Math.hypot(a[0].x-a[1].x, a[0].y-a[1].y);
      if(pinchD > 0 && d > 0) F.zoom = clamp(F.zoom * pinchD / d, 0.55, 1.9);
      pinchD = d;
      return;
    }
    const dx = e.clientX - lx, dy = e.clientY - ly;
    lx = e.clientX; ly = e.clientY;
    /* 手机端点击（未拖动）不转视角，避免"一点屏幕就乱看" */
    if(!moved && Math.hypot(e.clientX - sx0, e.clientY - sy0) < 9) return;
    moved = true;
    F.yaw = clamp(F.yaw - dx*0.004, -1.4, 1.4);
    F.pitch = clamp(F.pitch - dy*0.0025, -0.3, 0.28);
  });
  const stop = e=>{
    /* 手机端轻点水面即可抛竿；拖动过（转视角）则不触发 */
    if(e.type === 'pointerup' && !moved && !fp.charging
       && fp.state === 'idle' && isTabFish() && !busyUI()){
      startCast(0.62 + Math.random()*0.18, false);
    }
    pts.delete(e.pointerId);
    if(pts.size < 2) pinchD = 0;
    if(!pts.size) moved = false;
  };
  sw.addEventListener('pointerup', stop);
  sw.addEventListener('pointercancel', stop);
  sw.addEventListener('pointerleave', stop);
  sw.addEventListener('wheel', e=>{
    e.preventDefault();
    F.zoom = clamp(F.zoom * (e.deltaY > 0 ? 0.92 : 1.09), 0.55, 1.9);
  }, { passive:false });
  sw.addEventListener('dblclick', ()=>{ F.yaw = 0; F.pitch = -0.05; F.zoom = 1; toast('视角已复位', '#8fb4e0'); });
})();

/* 手机端全局禁用长按系统菜单（拷贝/搜一搜/翻译/查询） */
document.addEventListener('contextmenu', e=>{ e.preventDefault(); }, false);
document.addEventListener('selectstart', e=>{ e.preventDefault(); return false; }, false);
/* touch 兜底：长按超过 350ms 视为长按，阻止后续系统菜单；短按不影响点击 */
(function(){
  var lpTimer=null, lpStart=null, lpMoved=false;
  document.addEventListener('touchstart', function(e){
    if(e.touches.length!==1){ return; }
    lpMoved=false;
    lpStart={x:e.touches[0].clientX,y:e.touches[0].clientY};
    var t=e.target;
    lpTimer=setTimeout(function(){
      // 长按时主动失焦并清选中，切断系统的 selection/callout
      if(window.getSelection){ try{ window.getSelection().removeAllRanges(); }catch(err){} }
      if(document.activeElement && document.activeElement.blur){ document.activeElement.blur(); }
    }, 350);
  }, {passive:true});
  document.addEventListener('touchmove', function(e){
    if(lpStart && e.touches.length===1){
      var dx=e.touches[0].clientX-lpStart.x, dy=e.touches[0].clientY-lpStart.y;
      if(dx*dx+dy*dy>100){ lpMoved=true; if(lpTimer){clearTimeout(lpTimer);lpTimer=null;} }
    }
  }, {passive:true});
  function endTouch(){ if(lpTimer){clearTimeout(lpTimer);lpTimer=null;} }
  document.addEventListener('touchend', endTouch, {passive:true});
  document.addEventListener('touchcancel', endTouch, {passive:true});
})();

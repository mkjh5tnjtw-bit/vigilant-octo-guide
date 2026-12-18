/* ---------- 3D 互动：BOSS / 展缸 / 上鱼弹窗（偏航 + 俯仰 + 滚轮缩放） ---------- */
function bindOrbit(sel, st, lim){
  const el = $(sel);
  if(!el) return;
  const L = lim || {};
  const yawMax = L.yaw != null ? L.yaw : 2.4;
  const zMin = L.zmin != null ? L.zmin : 0.55;
  const zMax = L.zmax != null ? L.zmax : 2.4;
  let drag = false, lx = 0, ly = 0;
  el.addEventListener('pointerdown', e=>{
    drag = true; lx = e.clientX; ly = e.clientY;
    try{ el.setPointerCapture(e.pointerId); }catch(err){}
  });
  el.addEventListener('pointermove', e=>{
    if(!drag) return;
    st.userYaw = clamp((st.userYaw||0) + (e.clientX - lx)*0.009, -yawMax, yawMax);
    st.pitch   = clamp((st.pitch||0)   + (e.clientY - ly)*0.005, -0.5, 0.62);
    lx = e.clientX; ly = e.clientY;
  });
  const stop = ()=>{ drag = false; };
  el.addEventListener('pointerup', stop);
  el.addEventListener('pointercancel', stop);
  el.addEventListener('wheel', e=>{
    e.preventDefault();
    st.zoom = clamp((st.zoom||1) * (e.deltaY > 0 ? 0.92 : 1.08), zMin, zMax);
  }, { passive:false });
}
bindOrbit('#bossCanvas',  BV, { yaw: 1.0, zmin: 0.8, zmax: 2.0 });
bindOrbit('#tankCanvas',  TV, { yaw: 1.15, zmin: 0.7, zmax: 2.2 });
bindOrbit('#catchCanvas', CV, { yaw: 2.4, zmin: 0.7, zmax: 2.0 });

/* 点展缸里的鱼 → 镜头聚焦并显示信息（点空白处取消） */
(function(){
  const el = $('#tankCanvas');
  if(!el) return;
  let sx = 0, sy = 0, moved = false, tracking = false;
  el.addEventListener('pointerdown', e=>{ sx = e.clientX; sy = e.clientY; moved = false; tracking = true; });
  el.addEventListener('pointermove', e=>{
    if(tracking && Math.hypot(e.clientX - sx, e.clientY - sy) > 7) moved = true;
  });
  const pick = e=>{
    if(!tracking) return;
    const wasMoved = moved;
    tracking = false;
    if(wasMoved || !TV.ready || !TV.fish.length) return;
    const r = el.getBoundingClientRect();
    if(!r.width || !r.height) return;
    const nx = ((e.clientX - r.left)/r.width)*2 - 1;
    const ny = -((e.clientY - r.top)/r.height)*2 + 1;
    const ray = new THREE.Raycaster();
    ray.setFromCamera({ x:nx, y:ny }, TV.camera);
    const hits = ray.intersectObjects(TV.fish, true);
    if(hits.length){
      let o = hits[0].object;
      while(o && o.parent && o.parent !== TV.group) o = o.parent;
      TV.focus = (o && o !== TV.group) ? o : null;
    }else{
      TV.focus = null;
    }
  };
  el.addEventListener('pointerup', pick);
  el.addEventListener('pointercancel', ()=>{ tracking = false; });
})();

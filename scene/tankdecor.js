/* ---------- 每个展缸的专属 3D 布景 ---------- */
const TANK3D = [
  { kind:'kelp',    bg:0x0e3a2e, sand:0x35543a, fog:0x0a2418, fogD:0.09,  glass:0xa8ffd8, surf:0x6fe0b0, light:0xd8ffe8 },
  { kind:'dead',    bg:0x22323e, sand:0x3a4650, fog:0x1a2830, fogD:0.14,  glass:0xb8ccd8, surf:0x8fb4c4, light:0xbfd4e0 },
  { kind:'coral',   bg:0x0a4a5e, sand:0xe8d9b0, fog:0x083040, fogD:0.07,  glass:0xa0f4ff, surf:0x66e8ff, light:0xffe8c0 },
  { kind:'spire',   bg:0x041a3a, sand:0x1a2a44, fog:0x02102a, fogD:0.06,  glass:0x9fc8ff, surf:0x5fa8ff, light:0x8fb4ff },
  { kind:'lava',    bg:0x2a0d08, sand:0x1c0d08, fog:0x1a0503, fogD:0.11,  glass:0xffb090, surf:0xff8a60, light:0xff9a5c },
  { kind:'crystal', bg:0x1c0a2e, sand:0x140a20, fog:0x12061f, fogD:0.10,  glass:0xd8a8ff, surf:0xb878ff, light:0xd0a0ff },
  { kind:'bone',    bg:0x1a0508, sand:0x160608, fog:0x0f0305, fogD:0.13,  glass:0xffb0b8, surf:0xff8090, light:0xff7080 },
];

function buildTankDecor(i){
  if(!TV.ready) return;
  const cfg = TANK3D[Math.min(TANK3D.length-1, Math.max(0,i))];
  const g = TV.decor;
  clearGrp(g);
  TV.scene.fog.color.set(cfg.fog);
  TV.scene.fog.density = cfg.fogD;
  TV.pLight.color.set(cfg.light);

  const B = i === 6 ? 1.78 : 1;   /* BOSS 缸整体放大，避免标本穿出缸壁 */
  const glass = new THREE.Mesh(new THREE.BoxGeometry(3.5*B, 2.0*B, 1.5*B),
    new THREE.MeshPhongMaterial({ color: cfg.glass, transparent:true, opacity:0.09, side:THREE.DoubleSide, shininess:140, depthWrite:false }));
  glass.position.y = 0.05*B; g.add(glass);
  const surf = new THREE.Mesh(new THREE.PlaneGeometry(3.4*B, 1.4*B),
    new THREE.MeshPhongMaterial({ color: cfg.surf, transparent:true, opacity:0.22, side:THREE.DoubleSide }));
  surf.rotation.x = -Math.PI/2; surf.position.y = 1.0*B; g.add(surf);
  const bgp = new THREE.Mesh(new THREE.PlaneGeometry(12*B, 7*B), new THREE.MeshBasicMaterial({ color: cfg.bg, side: THREE.DoubleSide }));
  bgp.position.z = -2.2*B; g.add(bgp);
  const sand = new THREE.Mesh(new THREE.BoxGeometry(3.5*B, 0.22*B, 1.5*B),
    new THREE.MeshLambertMaterial({ color: cfg.sand }));
  sand.position.y = -0.92*B; g.add(sand);

  /* 布景装进独立子组，随 BOSS 缸一起放大 */
  const DG = new THREE.Group(); DG.scale.setScalar(B);
  const r = rngFrom(31337 + i*977);
  if(cfg.kind === 'coral'){
    const pc = [0xff6b9a, 0xffa04a, 0x9a5aff, 0x3ad0ff];
    for(let k=0;k<9;k++){
      const cl = new THREE.Group();
      const col = pc[Math.floor(r()*pc.length)];
      for(let q=0;q<4;q++){
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.05+r()*0.07, 6, 5),
          new THREE.MeshPhongMaterial({ color: col, emissive: new THREE.Color(col).multiplyScalar(0.35), shininess:60 }));
        b.position.set((r()-0.5)*0.22, r()*0.28, (r()-0.5)*0.18);
        cl.add(b);
      }
      cl.position.set(-1.5 + k*0.38, -0.8, -0.45 + r()*0.35);
      DG.add(cl);
    }
  }else if(cfg.kind === 'lava'){
    for(let k=0;k<7;k++){
      const h = 0.35 + r()*0.7;
      const w = new THREE.Mesh(new THREE.ConeGeometry(0.09, h, 5),
        new THREE.MeshPhongMaterial({ color: 0x1c1210, shininess:30 }));
      w.position.set(-1.5 + k*0.5, -0.8 + h/2, -0.45 + r()*0.3);
      w.rotation.z = (r()-0.5)*0.4;
      DG.add(w);
    }
    for(let k=0;k<5;k++){
      const pool = new THREE.Mesh(new THREE.CircleGeometry(0.14 + r()*0.2, 8),
        new THREE.MeshBasicMaterial({ color: 0xff5a1a }));
      pool.rotation.x = -Math.PI/2;
      pool.position.set((r()-0.5)*2.6, -0.80, (r()-0.5)*1.0);
      DG.add(pool);
    }
  }else if(cfg.kind === 'crystal'){
    for(let k=0;k<8;k++){
      const w = new THREE.Mesh(new THREE.OctahedronGeometry(0.08 + r()*0.10, 0),
        new THREE.MeshPhongMaterial({ color: 0xa86aff, emissive: 0x6a30d0, shininess:90 }));
      w.position.set(-1.5 + k*0.4, -0.74 + r()*0.2, -0.45 + r()*0.3);
      w.rotation.set(r()*3, r()*3, r()*0.6);
      DG.add(w);
    }
  }else if(cfg.kind === 'bone'){
    for(let k=0;k<7;k++){
      const h = 0.3 + r()*0.6;
      const w = new THREE.Mesh(new THREE.ConeGeometry(0.05, h, 5),
        new THREE.MeshLambertMaterial({ color: 0xcfc4b4 }));
      w.position.set(-1.5 + k*0.5, -0.8 + h/2, -0.45 + r()*0.3);
      w.rotation.z = (r()-0.5)*0.7;
      DG.add(w);
    }
    for(let k=0;k<4;k++){
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 5),
        new THREE.MeshBasicMaterial({ color: 0xff2040 }));
      orb.position.set((r()-0.5)*2.8, -0.5 + r()*0.9, (r()-0.5)*0.8);
      DG.add(orb);
    }
  }else if(cfg.kind === 'dead'){
    for(let k=0;k<6;k++){
      const h = 0.4 + r()*0.7;
      const m = new THREE.MeshLambertMaterial({ color: 0x2f2a22 });
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.05, h, 5), m);
      w.position.set(-1.5 + k*0.55, -0.8 + h/2, -0.45 + r()*0.3);
      w.rotation.z = (r()-0.5)*0.8;
      DG.add(w);
      const br = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.25, 4), m);
      br.position.set(w.position.x + 0.1, -0.8 + h*0.7, w.position.z);
      br.rotation.z = 1.0;
      DG.add(br);
    }
  }else if(cfg.kind === 'spire'){
    for(let k=0;k<6;k++){
      const h = 0.5 + r()*0.9;
      const w = new THREE.Mesh(new THREE.ConeGeometry(0.07 + r()*0.08, h, 5),
        new THREE.MeshLambertMaterial({ color: 0x18314f }));
      w.position.set(-1.5 + k*0.55, -0.8 + h/2, -0.45 + r()*0.3);
      DG.add(w);
    }
  }else{ /* kelp 绿藻缸 */
    for(let k=0;k<7;k++){
      const h = 0.5 + r()*0.6;
      const w = new THREE.Mesh(new THREE.ConeGeometry(0.07, h, 5),
        new THREE.MeshLambertMaterial({ color: k%2 ? 0x2f6b4a : 0x3f7a3a }));
      w.position.set(-1.5 + k*0.5, -0.8 + h/2, -0.45 + r()*0.3);
      w.rotation.z = (r()-0.5)*0.3;
      DG.add(w);
    }
  }
  /* 光柱 */
  for(let k=0;k<3;k++){
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.3, 2.2, 8, 1, true),
      new THREE.MeshBasicMaterial({ color: cfg.light, transparent:true, opacity:0.055, side:THREE.DoubleSide, depthWrite:false }));
    cone.position.set(-1.1 + k*1.0, 0.2, 0.1);
    cone.rotation.x = Math.PI;
    DG.add(cone);
  }
  g.add(DG);
}

function openTank(i){
  ensureTankView();
  buildTankDecor(i);
  TV.idx = i;
  TV.userYaw = 0; TV.pitch = 0.06; TV.zoom = 1; TV.focus = null;
  const isBoss = i === 6;
  const list = isBoss ? S.bossTank : S.aqua[i];
  const title = isBoss ? '☠ BOSS 陈列缸' : (i === 5 ? '🧬 变异池' : MAPS[i].name + ' 展缸');
  $('#tankTitle').textContent = title;
  if($('#tankFocus')) $('#tankFocus').classList.add('hidden');

  /* 重建缸里的鱼（轨道半径收在玻璃之内，避免穿模） */
  if(TV.ready){
    while(TV.group.children.length){
      const c = TV.group.children[0];
      TV.group.remove(c);
      disposeGroup(c);
    }
    TV.fish = [];
    const r = rngFrom(1234 + i*77);
    /* 满缸时最多渲染 6 个 3D 模型，避免十条以上鱼/BOSS 标本拖慢帧率；槽位仍列出全部 */
    const showList = list.slice(0, 6);
    showList.forEach((f, k)=>{
      let m;
      if(isBoss || f.isBoss){
        m = buildHorrorBoss({ n: f.name }, (f.mapIdx != null ? f.mapIdx : 0), (f.mapIdx != null ? f.mapIdx : 0)*2 + (f.bossIdx|0));
        m.scale.setScalar(isBoss ? 0.42 : 0.48);
      }else{
        m = buildFishModel(f, {});
        m.scale.setScalar(0.58);
      }
      m.userData.orbit = {
        a: r()*6.28, rad: 0.42 + r()*0.42, y: -0.46 + r()*0.90,
        sp: (0.40 + r()*0.50) * (r() > 0.5 ? 1 : -1), ph: r()*6.28, isBoss,
        fish: f,
      };
      m.userData.tankFish = f;
      TV.group.add(m);
      TV.fish.push(m);
    });
  }

  /* 槽位：7 个缸都能扩容（容量 → 12） */
  const cap = tankCap(i);
  let slots = '';
  for(let k=0;k<cap;k++){
    const f = list[k];
    if(f){
      const q = QUALITIES[f.qi || 0];
      slots += `<div class="slot has"><span class="x" data-out="${k}">✕</span><b style="color:${q.color}">${f.name}</b>${q.name} · ${kfmt(f.value)}💰</div>`;
    }else{
      slots += `<div class="slot">空位</div>`;
    }
  }
  $('#tankSlots').innerHTML = slots;
  $$('#tankSlots [data-out]').forEach(b=>{
    b.onclick = ()=>{
      const k = +b.dataset.out;
      if(isBoss) S.bossTank.splice(k,1); else S.aqua[i].splice(k,1);
      toast('已取出 · 该鱼放生，不再产生门票', '#8fb4e0');
      save(); renderAqua(); renderUp(); openTank(i);
    };
  });

  const val = list.reduce((a,f)=> a + (f.value||0), 0);
  let infoHtml = list.length
    ? `陈列 <b>${list.length}/${cap}</b> 条 · 鱼价合计 <b>${kfmt(val)}</b> · 每日门票约 <b style="color:#ffd257">${kfmt(Math.round(val*0.045*ticketMult()))}</b> 💰<br>
       <span style="color:#6b7d96">拖动旋转视角 · 滚轮/双指缩放 · 点缸里的鱼可聚焦查看</span>`
    : `空缸。钓到鱼时选择「放入水族馆」即可陈列。<br><span style="color:#6b7d96">${isBoss ? '击破 BOSS 会掉落标本并自动送入此缸。' : '鱼每天为你带来门票收入。'}</span>`;
  const lv = S.tankLv[i]|0;
  const cost = tankUpCost(i);
  if(lv >= tankUpMax(i)){
    infoHtml += `<div class="tank-up"><span>容量已满级 <b>${TANK_CAP_MAX}</b> 格</span><button class="btn-sm" disabled>已达上限</button></div>`;
  }else{
    const canPay = S.coins >= cost;
    infoHtml += `<div class="tank-up"><span>容量 <b>${cap}</b> → <b style="color:#8ee36b">${cap+1}</b>（最高 ${TANK_CAP_MAX}）</span>
      <button class="btn-sm ${canPay?'btn-gold':''}" id="tankUp" ${canPay?'':'disabled'}>扩容 · ${kfmt(cost)} 💰</button></div>`;
  }
  $('#tankInfo').innerHTML = infoHtml;
  if($('#tankUp')){
    $('#tankUp').onclick = ()=>{
      const lv = S.tankLv[i]|0;
      if(lv >= tankUpMax(i)) return;
      const c = tankUpCost(i);
      if(S.coins < c){ toast('金币不足', '#c94a4a'); return; }
      S.coins -= c;
      S.tankLv[i] = lv + 1;
      S.fame += 4;
      toast(`展缸扩容至 ${tankCap(i)} 格`, '#5cd65c'); buzz([20,30,40]);
      save(); updateTop(); renderAqua(); renderUp(); openTank(i);
    };
  }

  $('#tankOverlay').classList.remove('hidden');
  renderTank(0.016);
}

function renderTank(dt){
  if(!TV.ready) return;
  const canvas = TV.renderer.domElement;
  fitToCanvas(TV.renderer, TV.camera, canvas);
  if(canvas.clientWidth === 0) return;
  TV.t += dt;
  const t = TV.t;
  const K = TV.idx === 6 ? 1.72 : 1;   /* BOSS 缸内游动范围同步放大 */
  TV.fish.forEach(f=>{
    const o = f.userData.orbit;
    if(!o) return;
    const a = o.a + t*o.sp;
    const vx = -Math.sin(a)*o.sp;
    const vz = Math.cos(a)*0.42*o.sp;
    f.position.set(Math.cos(a)*o.rad*1.18*K, (o.y + Math.sin(t*1.2 + o.ph)*0.07)*K, Math.sin(a)*o.rad*0.42*K);
    f.rotation.y = Math.atan2(-vz, vx);
    if(o.isBoss) animateHorrorBoss(f, t + o.ph); else animateFishModel(f, t + o.ph);
  });

  /* 轨道相机：拖动偏航/俯仰，滚轮缩放；聚焦时镜头贴近某条鱼 */
  const yaw = TV.userYaw || 0, pitch = TV.pitch || 0, zm = TV.zoom || 1;
  const cam = TV.camera;
  let tx = 0, ty = 0, tz = 0;
  if(TV.focus && TV.focus.position){
    tx = TV.focus.position.x*0.72; ty = TV.focus.position.y*0.80; tz = TV.focus.position.z*0.65;
  }
  const R = (TV.idx === 6 ? (TV.focus ? 4.0 : 5.9) : (TV.focus ? 2.85 : 4.35)) / zm;
  cam.position.set(
    tx + Math.sin(yaw)*Math.cos(pitch)*R,
    ty + 0.10 + Math.sin(pitch)*R + Math.sin(t*0.22)*0.05,
    tz + Math.cos(yaw)*Math.cos(pitch)*R
  );
  cam.lookAt(tx, ty, tz);

  /* 聚焦信息条 */
  if(TV.focusKey !== (TV.focus ? TV.focus.uuid : '')){
    TV.focusKey = TV.focus ? TV.focus.uuid : '';
    const el = $('#tankFocus');
    if(el){
      if(TV.focus){
        const f = TV.focus.userData.tankFish || {};
        const q = QUALITIES[Math.min(4, f.qi||0)];
        el.innerHTML = `<b style="color:${q.color}">${f.name || '标本'}</b> · ${q.name}${f.weight ? ' · ' + f.weight.toFixed(2) + ' kg' : ''} · ${kfmt(f.value||0)} 💰 <span style="color:#8fa2ba">点空白处取消</span>`;
        el.classList.remove('hidden');
      }else el.classList.add('hidden');
    }
  }

  TV.renderer.render(TV.scene, cam);
}

/* =====================================================================
   15. 天数 / 门票 / 天气
   ===================================================================== */
function updateTop(){
  $('#ui-coins').textContent = kfmt(S.coins);
  $('#ui-fame').textContent = kfmt(S.fame);
  $('#ui-prosper').textContent = prosper();
  const vEl = $('#ui-visitors'); if(vEl) vEl.textContent = kfmt(visitors());
  $('#ui-day').textContent = S.day;
  const left = Math.max(0, DAY_LEN - S.dayT);
  const mm = Math.floor(left/60), ss = Math.floor(left%60);
  const leftTxt = `${mm}:${ss<10?'0':''}${ss}`;
  $('#ui-left').textContent = leftTxt;
  $('#ui-dayfill').style.width = Math.round(S.dayT/DAY_LEN*100) + '%';
  $('#ui-wicon').textContent = wx().icon;
  $('#ui-wx').textContent = wx().name;
  const wmini = $('#ui-wx-mini'); if(wmini) wmini.textContent = wx().name;

  $('#mapBadge').textContent = MAPS[S.map].name;
  $('#rodBadge').textContent = '🎣 ' + RODS[S.rod-1].name;
  $('#dayBadge').textContent = `第${S.day}天 · ${leftTxt}`;
  const cb = $('#comboBadge');
  cb.textContent = `连击 ${S.combo}` + (S.combo >= 3 ? ` ×${comboBonus().toFixed(2)}` : '');
  cb.style.color = S.combo >= 6 ? '#ff6b6b' : '#ffb036';
}

function rollWeather(){
  const r = Math.random();
  S.wx = r < 0.44 ? 'sunny' : r < 0.7 ? 'rain' : r < 0.9 ? 'fog' : 'aurora';
}

function settleTicket(){
  const t = dailyTicket();
  S.lastTicket = t;
  if(t > 0){
    S.coins += t;
    S.totalEarned += t;
    toast(`🎫 第${S.day}天 · ${kfmt(visitors())} 位游客 · 门票到账 +${kfmt(t)} 💰`, '#9ad8ff');
    buzz(30);
  }
  return t;
}

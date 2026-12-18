/* ---------------- 5. 3D 钓鱼场景 ---------------- */
/* DPR 由性能引擎动态管理：帧率偏低时自动降分辨率，性能充足时回升。
   若性能引擎未加载则回退到原始逻辑，保证独立可用。 */
const DPR = () => (window.__PERF__ && window.__PERF__.dpr()) || Math.min(2, window.devicePixelRatio || 1);

const F = {
  ready:false, renderer:null, scene:null, camera:null,
  yaw:0, pitch:-0.05, zoom:1, shake:0, shakeAmp:0, punch:0,
  rodGroup:null, rodTip:null, line:null, linePos:null,
  bobber:null, bobPos:new THREE.Vector3(0.1,0.06,-5.6), bobTarget:new THREE.Vector3(0.1,0.06,-5.6),
  bobT:0, flying:false, flyFrom:new THREE.Vector3(), flyT:0,
  ripples:[], parts:[], under:new THREE.Group(),
  waterU:null, skyU:null, sun:null, hemi:null, clouds:null, mtn:null, bank:null, grass:null,
  lastMap:-1, rodLv:0,
};
const ROD_POS = new THREE.Vector3(1.02, -0.42, 1.34);
const ROD_ROT = { x:-1.02, y:0.16, z:-0.14 };

function mat(color, opts){
  return new THREE.MeshLambertMaterial(Object.assign({ color }, opts || {}));
}
function clearGrp(g){
  while(g.children.length){
    const c = g.children[0];
    g.remove(c);
    if(c.geometry) c.geometry.dispose();
    if(c.material){ const ms = Array.isArray(c.material)?c.material:[c.material]; ms.forEach(m=> m.dispose()); }
  }
}

function buildScene(){
  if(F.ready) return;
  const canvas = $('#scene');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias:true, powerPreference:'high-performance' });
  renderer.setPixelRatio(DPR());
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x0d1018, 0.010);
  const camera = new THREE.PerspectiveCamera(56, 16/9, 0.05, 640);
  camera.position.set(0, 1.92, 4.7);
  camera.rotation.order = 'YXZ';
  scene.add(camera);
  F.renderer = renderer; F.scene = scene; F.camera = camera;

  /* 天空 */
  const skyU = { uTop:{value:new THREE.Color('#7fc4ea')}, uBot:{value:new THREE.Color('#dff2fb')} };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(320, 24, 16), new THREE.ShaderMaterial({
    uniforms: skyU, side: THREE.BackSide, depthWrite:false,
    vertexShader:`varying vec3 vW; void main(){ vW = normalize(position);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader:`uniform vec3 uTop; uniform vec3 uBot; varying vec3 vW;
      void main(){ float h = clamp(vW.y*1.35+0.12,0.0,1.0);
        vec3 c = mix(uBot, uTop, pow(h,0.75)); gl_FragColor = vec4(c,1.0); }`,
  }));
  sky.frustumCulled = false;
  scene.add(sky);
  F.skyU = skyU;

  /* 光照 */
  F.hemi = new THREE.HemisphereLight(0xdfefff, 0x3a4a3a, 0.9); scene.add(F.hemi);
  F.sun = new THREE.DirectionalLight(0xfff3d0, 1.05);
  F.sun.position.set(-16, 26, -30);
  scene.add(F.sun);

  /* 水面 */
  const wGeo = new THREE.PlaneGeometry(330, 330, 76, 76);
  wGeo.rotateX(-Math.PI/2);
  const waterU = {
    uTime:{value:0},
    uShallow:{value:new THREE.Color('#3fa9d9')},
    uDeep:{value:new THREE.Color('#1f6f9e')},
    uSun:{value:new THREE.Color('#ffe08a')},
    uFog:{value:new THREE.Color('#9fdcf5')},
    uFogD:{value:0.0105},
  };
  const water = new THREE.Mesh(wGeo, new THREE.ShaderMaterial({
    uniforms: waterU, transparent:true,
    vertexShader:`
      uniform float uTime; varying vec3 vW; varying float vH;
      float wv(vec2 p){ return sin(p.x*0.55+uTime*1.25)*0.17 + sin(p.y*0.71-uTime*1.02)*0.13
        + sin((p.x+p.y)*0.33+uTime*0.72)*0.075 + sin((p.x-p.y)*1.35+uTime*1.9)*0.03; }
      void main(){ vec3 p = position; float h = wv(p.xz); p.y += h; vH = h;
        vec4 wp = modelMatrix*vec4(p,1.0); vW = wp.xyz;
        gl_Position = projectionMatrix*viewMatrix*wp; }`,
    fragmentShader:`
      uniform vec3 uShallow; uniform vec3 uDeep; uniform vec3 uSun; uniform vec3 uFog; uniform float uFogD; uniform float uTime;
      varying vec3 vW; varying float vH;
      void main(){
        float near = smoothstep(-2.0,14.0,vW.z);
        vec3 base = mix(uDeep, uShallow, near);
        float rip = sin(vW.x*2.6+uTime*1.7)*sin(vW.z*2.2-uTime*1.35);
        float spec = pow(max(rip*0.5+vH*3.0,0.0),3.0)*0.28;
        float spark = pow(max(rip,0.0),22.0)*0.38;
        vec3 col = base + uSun*(spec+spark) + vH*0.7;
        float d = length(vW.xz - cameraPosition.xz);
        float fogF = 1.0 - exp(-pow(d*uFogD,2.0));
        col = mix(col, uFog, clamp(fogF,0.0,0.96));
        gl_FragColor = vec4(col,0.96);
      }`,
  }));
  water.position.set(0, 0, -110);
  scene.add(water);
  F.waterU = waterU;

  /* 岸 */
  const bg = new THREE.BufferGeometry();
  bg.setAttribute('position', new THREE.BufferAttribute(new Float32Array([
    -70,0.62,26,  70,0.62,26,  70,-0.05,1.55,
    -70,0.62,26,  70,-0.05,1.55, -70,-0.05,1.55,
  ]), 3));
  bg.computeVertexNormals();
  F.bank = new THREE.Mesh(bg, mat('#6b8f4e'));
  F.bank.material.side = THREE.DoubleSide;
  scene.add(F.bank);

  F.grass = new THREE.Group(); scene.add(F.grass);

  /* 远山 */
  F.mtn = new THREE.Group(); scene.add(F.mtn);

  /* 云 */
  F.clouds = new THREE.Group(); scene.add(F.clouds);
  for(let i=0;i<9;i++){
    const c = new THREE.Group();
    const puffs = 3 + Math.floor(Math.random()*3);
    for(let k=0;k<puffs;k++){
      const s = 3 + Math.random()*5;
      const m = new THREE.Mesh(new THREE.SphereGeometry(1,7,5),
        new THREE.MeshBasicMaterial({ color:0xffffff, transparent:true, opacity:0.5, depthWrite:false }));
      m.scale.set(s*1.6, s*0.55, s);
      m.position.set((Math.random()-0.5)*12, (Math.random()-0.5)*2.4, (Math.random()-0.5)*7);
      c.add(m);
    }
    c.position.set(-140+Math.random()*280, 34+Math.random()*26, -120-Math.random()*60);
    F.clouds.add(c);
  }

  /* 水下鱼影 */
  scene.add(F.under);
  for(let i=0;i<8;i++){
    const g = new THREE.Group();
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 6), mat(0x0d3247, { transparent:true, opacity:0.5 }));
    b.scale.set(1.9, 0.8, 0.5);
    g.add(b);
    const t = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.34, 4), mat(0x0d3247, { transparent:true, opacity:0.5 }));
    t.rotation.z = Math.PI/2; t.position.x = -0.6;
    g.add(t);
    g.userData = { sp: 0.7 + Math.random()*1.5, ph: Math.random()*9, z: -4 - Math.random()*12, y: -0.55 - Math.random()*0.8 };
    F.under.add(g);
  }

  /* 鱼竿 */
  F.rodGroup = new THREE.Group();
  F.rodGroup.position.copy(ROD_POS);
  F.rodGroup.rotation.set(ROD_ROT.x, ROD_ROT.y, ROD_ROT.z);
  scene.add(F.rodGroup);
  buildRod();

  /* 鱼线 */
  const lg = new THREE.BufferGeometry();
  F.linePos = new Float32Array(18*3);
  lg.setAttribute('position', new THREE.BufferAttribute(F.linePos, 3));
  F.line = new THREE.Line(lg, new THREE.LineBasicMaterial({ color:0xdfe8f5, transparent:true, opacity:0.55 }));
  F.line.frustumCulled = false;
  scene.add(F.line);

  /* 浮标 */
  const bob = new THREE.Group();
  const b1 = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), new THREE.MeshPhongMaterial({ color:0xff4444, shininess:80 }));
  b1.scale.y = 0.85;
  bob.add(b1);
  const b2 = new THREE.Mesh(new THREE.SphereGeometry(0.076, 10, 8), new THREE.MeshPhongMaterial({ color:0xf2f6ff, shininess:80 }));
  b2.scale.y = 0.42; b2.position.y = 0.052;
  bob.add(b2);
  const st = new THREE.Mesh(new THREE.CylinderGeometry(0.012,0.012,0.2,6), mat(0xeeeeee));
  st.position.y = 0.16; bob.add(st);
  bob.position.copy(F.bobPos);
  scene.add(bob);
  F.bobber = bob;

  F.ready = true;
  applyLook(S.map, true);
}

function buildRod(){
  const g = F.rodGroup;
  if(!g) return;
  while(g.children.length){
    const c = g.children[0];
    g.remove(c);
    if(c.geometry) c.geometry.dispose();
    if(c.material) c.material.dispose();
  }
  const col = new THREE.Color(ROD_COLORS[S.rod-1]);
  const glow = S.rod >= 7;
  const blankMat = new THREE.MeshPhongMaterial({
    color: col, shininess: 90, specular: 0xffffff,
    emissive: glow ? col.clone().multiplyScalar(0.35) : new THREE.Color(0x000000),
  });
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.042,0.038,0.62,10), mat(0x2a2018));
  handle.position.y = 0.26;
  g.add(handle);
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.048,0.048,0.2,10), mat(0x151a22));
  grip.position.y = 0.62;
  g.add(grip);

  const len = 3.9;
  const blank = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.032, len, 8), blankMat);
  blank.position.y = 0.7 + len/2;
  g.add(blank);

  for(let i=0;i<4;i++){
    const k = 0.35 + i*0.2;
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.006, 5, 10), mat(0xcfd8e4));
    r.rotation.x = Math.PI/2;
    r.position.y = 0.7 + len*k;
    g.add(r);
  }
  const tipS = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 8),
    new THREE.MeshBasicMaterial({ color: glow ? 0xfff2c0 : 0xdfe8f5 }));
  tipS.position.y = 0.7 + len;
  g.add(tipS);
  if(glow){
    const halo = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8),
      new THREE.MeshBasicMaterial({ color: col, transparent:true, opacity:0.35, depthWrite:false }));
    halo.position.copy(tipS.position);
    g.add(halo);
    F.tipHalo = halo;
  }else{
    F.tipHalo = null;
  }
  const tipObj = new THREE.Object3D();
  tipObj.position.y = 0.7 + len + 0.02;
  g.add(tipObj);
  F.rodTip = tipObj;
}

function applyLook(idx, force){
  if(!F.ready) return;
  if(!force && F.lastMap === idx) return;
  F.lastMap = idx;
  const m = MAPS[idx];
  const w = S.wx;
  const skyTop = new THREE.Color(m.sky);
  const skyBot = new THREE.Color(m.sky).lerp(new THREE.Color(0xffffff), 0.55);
  if(w === 'aurora'){ skyTop.set('#101a38'); skyBot.set('#3c2a66'); }
  else if(w === 'rain'){ skyTop.multiplyScalar(0.7); skyBot.multiplyScalar(0.85); }
  else if(w === 'fog'){ skyTop.lerp(new THREE.Color(0xc8d2da), 0.55); skyBot.lerp(new THREE.Color(0xdde4ea), 0.6); }
  F.skyU.uTop.value.copy(skyTop);
  F.skyU.uBot.value.copy(skyBot);

  F.waterU.uShallow.value.set(m.water);
  F.waterU.uDeep.value.set(m.deep);
  F.waterU.uSun.value.set(m.accent);
  F.waterU.uFog.value.copy(skyBot);
  F.waterU.uFogD.value = w === 'fog' ? 0.030 : [0.0105, 0.020, 0.011, 0.0075, 0.013][idx];

  F.bank.material.color.set(m.ground);
  F.scene.fog.color.copy(skyBot);
  F.scene.fog.density = w === 'fog' ? 0.030 : [0.009, 0.017, 0.009, 0.007, 0.012][idx];

  /* 岸上草丛与石头 */
  while(F.grass.children.length){
    const c = F.grass.children[0];
    F.grass.remove(c);
    if(c.geometry) c.geometry.dispose();
    if(c.material) c.material.dispose();
  }
  const rnd = rngFrom(idx*911 + 7);
  const bladeMat = mat(new THREE.Color(m.ground).multiplyScalar(0.72).getHex());
  for(let i=0;i<44;i++){
    const x = (rnd()-0.5)*46, z = 2.6 + rnd()*13;
    const h = 0.24 + rnd()*0.5;
    const b = new THREE.Mesh(new THREE.ConeGeometry(0.055, h, 3), bladeMat);
    b.position.set(x, 0.55 + h*0.4, z);
    b.rotation.z = (rnd()-0.5)*0.5;
    b.rotation.y = rnd()*6;
    F.grass.add(b);
  }
  const rockMat = mat(0x6a6a70);
  for(let i=0;i<15;i++){
    const s = 0.12 + rnd()*0.26;
    const r = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), rockMat);
    r.position.set((rnd()-0.5)*40, 0.48, 2 + rnd()*11);
    r.rotation.set(rnd()*3, rnd()*3, rnd()*3);
    F.grass.add(r);
  }

  /* 远山 */
  while(F.mtn.children.length){
    const c = F.mtn.children[0];
    F.mtn.remove(c);
    if(c.geometry) c.geometry.dispose();
    if(c.material) c.material.dispose();
  }
  const mCol = new THREE.Color(m.deep).multiplyScalar(idx === 4 ? 0.42 : 0.62);
  const mMat = new THREE.MeshBasicMaterial({ color: mCol, fog:false });
  for(let i=0;i<11;i++){
    const h = idx === 1 ? 8 + rnd()*14 : (idx === 4 ? 26 + rnd()*40 : 16 + rnd()*30);
    const r = idx === 2 ? 10 + rnd()*16 : 16 + rnd()*26;
    const c = new THREE.Mesh(new THREE.ConeGeometry(r, h, (idx === 4 ? 4 : 5 + (i%3))), mMat);
    c.position.set(-190 + i*38 + (rnd()-0.5)*20, h/2 - 2, -150 - rnd()*60);
    c.rotation.y = rnd()*3;
    F.mtn.add(c);
  }

  /* ---- 每片海域的专属布景：小溪/湖泊/珊瑚/远洋/熔岩各不相同 ---- */
  if(!F.props){ F.props = new THREE.Group(); F.scene.add(F.props); }
  if(!F.embers){
    const eg = new THREE.BufferGeometry();
    const ea = new Float32Array(70*3);
    for(let i=0;i<70;i++){ ea[i*3]=(Math.random()-0.5)*30; ea[i*3+1]=Math.random()*8; ea[i*3+2]=-4-Math.random()*16; }
    eg.setAttribute('position', new THREE.BufferAttribute(ea, 3));
    F.embers = new THREE.Points(eg, new THREE.PointsMaterial({ color:0xff8a3c, size:0.09, transparent:true, opacity:0.85 }));
    F.embers.visible = false;
    F.scene.add(F.embers);
  }
  clearGrp(F.props);
  const PP = F.props;
  const pr = rngFrom(idx*3571 + 13);
  if(idx === 0){
    /* 晨曦小溪：踏石、芦苇、木桩栈桥、野花 */
    const stoneM = mat(0x8a929c);
    for(let i=0;i<12;i++){
      const st = new THREE.Mesh(new THREE.SphereGeometry(0.28 + pr()*0.3, 7, 5), stoneM);
      st.scale.y = 0.5;
      st.position.set((pr()-0.5)*26, 0.1, -1.5 - pr()*7);
      PP.add(st);
    }
    const reedM = mat(0x9ab04a);
    for(let i=0;i<26;i++){
      const h = 0.7 + pr()*0.9;
      const r = new THREE.Mesh(new THREE.ConeGeometry(0.045, h, 4), reedM);
      r.position.set((pr()-0.5)*40, 0.05 + h*0.42, -2.5 - pr()*13);
      r.rotation.z = (pr()-0.5)*0.35;
      PP.add(r);
    }
    const woodM = mat(0x5a3f24);
    for(let i=0;i<4;i++){
      const pl = new THREE.Mesh(new THREE.CylinderGeometry(0.13,0.15,0.9,7), woodM);
      pl.position.set(-8 + i*1.1, 0.45, -4 - i*0.6);
      PP.add(pl);
    }
    const fCol = [0xffd257, 0xff8ab0, 0xffffff];
    for(let i=0;i<10;i++){
      const f = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 5), mat(fCol[i%3]));
      f.position.set((pr()-0.5)*36, 0.12, -3 - pr()*12);
      PP.add(f);
    }
  }else if(idx === 1){
    /* 迷雾湖泊：枯树、浮叶、低垂雾团 */
    const trunkM = mat(0x3a2f28);
    for(let i=0;i<7;i++){
      const h = 2.4 + pr()*2.2;
      const t = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.2, h, 6), trunkM);
      t.position.set((pr()-0.5)*40, h*0.4 - 0.1, -8 - pr()*16);
      t.rotation.z = (pr()-0.5)*0.5;
      PP.add(t);
      for(let k=0;k<3;k++){
        const br = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.9+pr()*0.7, 4), trunkM);
        br.position.set(t.position.x + (pr()-0.5)*0.8, h*0.55, t.position.z + (pr()-0.5)*0.6);
        br.rotation.z = 0.8 + pr()*0.8;
        PP.add(br);
      }
    }
    const lilyM = new THREE.MeshBasicMaterial({ color:0x3f8a4a, side:THREE.DoubleSide });
    for(let i=0;i<14;i++){
      const l = new THREE.Mesh(new THREE.CircleGeometry(0.22 + pr()*0.2, 9), lilyM);
      l.rotation.x = -Math.PI/2;
      l.position.set((pr()-0.5)*34, 0.05, -1.4 - pr()*8);
      PP.add(l);
    }
    const mistM = new THREE.MeshBasicMaterial({ color:0xdde8ee, transparent:true, opacity:0.10, depthWrite:false });
    for(let i=0;i<8;i++){
      const mst = new THREE.Mesh(new THREE.SphereGeometry(2.6 + pr()*3, 8, 6), mistM);
      mst.position.set((pr()-0.5)*50, 0.8 + pr()*1.4, -6 - pr()*14);
      PP.add(mst);
    }
  }else if(idx === 2){
    /* 珊瑚浅滩：七彩珊瑚丛、棕榈树、海星 */
    const cCol = [0xff6b9a, 0xffa04a, 0x9a5aff, 0x3ad0ff, 0xff5a5a];
    for(let i=0;i<16;i++){
      const cl = new THREE.Group();
      const cc = cCol[i%5];
      const n = 3 + Math.floor(pr()*4);
      for(let k=0;k<n;k++){
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.10 + pr()*0.12, 6, 5), mat(cc));
        b.position.set((pr()-0.5)*0.5, pr()*0.34, (pr()-0.5)*0.4);
        cl.add(b);
      }
      cl.position.set((pr()-0.5)*40, 0.10, -3 - pr()*14);
      PP.add(cl);
    }
    for(let i=0;i<5;i++){
      const x = (pr()-0.5)*36, z = -22 - pr()*18;
      const islet = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.7, 0.24, 10), mat(0xe8d9b0));
      islet.position.set(x, 0.03, z);
      PP.add(islet);
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.07,0.11,2.6,6), mat(0x8a6a3a));
      tr.position.set(x, 0.9, z);
      tr.rotation.z = (pr()-0.5)*0.5;
      PP.add(tr);
      for(let k=0;k<5;k++){
        const lf = new THREE.Mesh(new THREE.ConeGeometry(0.34, 1.3, 4), mat(0x3fae5a));
        const a = k/5*Math.PI*2;
        lf.position.set(x + Math.cos(a)*0.5, 2.1, z + Math.sin(a)*0.5);
        lf.rotation.set(Math.sin(a)*1.1, 0, -Math.cos(a)*1.1);
        PP.add(lf);
      }
    }
    for(let i=0;i<6;i++){
      const st = new THREE.Mesh(new THREE.SphereGeometry(0.16, 5, 4), mat(0xffb036));
      st.scale.set(1.5, 0.5, 1);
      st.position.set((pr()-0.5)*34, 0.08, -2 - pr()*10);
      PP.add(st);
    }
  }else if(idx === 3){
    /* 深蓝海域：红色浮标、暗礁、远岛剪影 */
    for(let i=0;i<6;i++){
      const g2 = new THREE.Group();
      const fl = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 6), mat(0xd03a3a));
      fl.scale.y = 1.4; g2.add(fl);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03,0.03,0.7,5), mat(0xdddddd));
      pole.position.y = 0.55; g2.add(pole);
      const top = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 5), new THREE.MeshBasicMaterial({ color:0xffd257 }));
      top.position.y = 0.95; g2.add(top);
      g2.position.set((pr()-0.5)*44, 0.25, -2.5 - pr()*10);
      PP.add(g2);
    }
    const reefM = mat(0x2a3a4a);
    for(let i=0;i<10;i++){
      const r = new THREE.Mesh(new THREE.DodecahedronGeometry(0.3 + pr()*0.5, 0), reefM);
      r.position.set((pr()-0.5)*40, 0.1, -1.2 - pr()*6);
      PP.add(r);
    }
    const isl = new THREE.Mesh(new THREE.ConeGeometry(26, 12, 6), new THREE.MeshBasicMaterial({ color: 0x0a1c34, fog:false }));
    isl.position.set(24, 4, -60);
    PP.add(isl);
  }else{
    /* 熔岩深渊：黑曜石尖塔、熔岩池、龟裂河岸、漫天余烬 */
    const obsM = new THREE.MeshPhongMaterial({ color:0x14161c, shininess:60, specular:0x3a3a4a });
    for(let i=0;i<12;i++){
      const h = 1.2 + pr()*3.4;
      const sp = new THREE.Mesh(new THREE.ConeGeometry(0.16 + pr()*0.24, h, 5), obsM);
      sp.position.set((pr()-0.5)*40, h*0.4 - 0.15, -4 - pr()*16);
      sp.rotation.z = (pr()-0.5)*0.4;
      PP.add(sp);
    }
    const lavaM = new THREE.MeshBasicMaterial({ color:0xff5a1a });
    for(let i=0;i<8;i++){
      const pool = new THREE.Mesh(new THREE.CircleGeometry(0.3 + pr()*0.5, 8), lavaM);
      pool.rotation.x = -Math.PI/2;
      pool.position.set((pr()-0.5)*36, 0.075, -2 - pr()*14);
      PP.add(pool);
    }
    const crackM = new THREE.MeshBasicMaterial({ color:0xff7a2a });
    for(let i=0;i<10;i++){
      const c = new THREE.Mesh(new THREE.BoxGeometry(0.9 + pr()*1.6, 0.02, 0.08 + pr()*0.1), crackM);
      c.position.set((pr()-0.5)*38, 0.08, -2 - pr()*14);
      c.rotation.y = pr()*3;
      PP.add(c);
    }
  }
  /* 云与余烬随地图切换 */
  F.clouds.visible = idx !== 4;
  const cloudCol = idx === 3 ? 0x9fb4cc : (idx === 1 ? 0xdfe6ec : 0xffffff);
  F.clouds.children.forEach(c=> c.children.forEach(m2=>{ if(m2.material) m2.material.color.set(cloudCol); }));
  F.embers.visible = idx === 4;

  if(F.sun) F.sun.color.set(idx >= 3 ? m.accent : 0xfff3d0);
  if(F.hemi){ F.hemi.color.set(skyTop); F.hemi.groundColor.set(m.ground); }
}

/* 涟漪 & 粒子 */
function addRipple(x, z, scale){
  if(!F.ready) return;
  const g = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.38, 26),
    new THREE.MeshBasicMaterial({ color:0xffffff, transparent:true, opacity:0.75, depthWrite:false, side:THREE.DoubleSide }));
  g.rotation.x = -Math.PI/2;
  g.position.set(x, 0.06, z);
  g.scale.setScalar(scale || 1);
  g.userData.life = 0;
  F.scene.add(g);
  F.ripples.push(g);
}

function addSplash(count, power){
  if(!F.ready) return;
  const col = new THREE.Color(MAPS[S.map].accent);
  const geo = new THREE.SphereGeometry(0.05, 6, 5);
  for(let i=0;i<count;i++){
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: col, transparent:true, opacity:0.95 }));
    m.position.set(F.bobPos.x + (Math.random()-0.5)*0.5, 0.06, F.bobPos.z + (Math.random()-0.5)*0.5);
    m.userData = {
      vx:(Math.random()-0.5)*1.9*power, vy:(1.6 + Math.random()*2.6)*power, vz:(Math.random()-0.5)*1.9*power,
      life: 0, max: 0.9 + Math.random()*0.5,
    };
    F.scene.add(m);
    F.parts.push(m);
  }
}

function camShake(amp, dur){
  F.shakeAmp = Math.max(F.shakeAmp, amp);
  F.shake = Math.max(F.shake, dur || 0.45);
  if(amp > 0.04) buzz(18);
}

/* 每帧渲染 */
const _tipW = new THREE.Vector3();
function renderScene(dt){
  if(!F.ready) return;
  const cam = F.camera;
  fitToCanvas(F.renderer, cam, F.renderer.domElement);
  if(F.renderer.domElement.clientWidth === 0) return;

  F.shake = Math.max(0, F.shake - dt);
  const amp = F.shake > 0 ? F.shakeAmp * Math.min(1, F.shake*3) : 0;
  const sx = amp ? (Math.random()-0.5)*amp*0.14 : 0;
  const sy = amp ? (Math.random()-0.5)*amp*0.14 : 0;

  F.punch = Math.max(0, F.punch - dt*2);
  const fov = 56 - F.punch*8;
  if(Math.abs(cam.fov - fov) > 0.01){ cam.fov = fov; cam.updateProjectionMatrix(); }

  cam.rotation.set(F.pitch + sy*0.5, F.yaw + sx*0.5, amp ? (Math.random()-0.5)*amp*0.03 : 0);
  cam.position.set(sx, 1.92 + F.pitch*0.12 + sy, 4.7*F.zoom);
  if(amp <= 0) F.shakeAmp = 0;

  const skyMesh = F.scene.children[0];
  if(skyMesh && skyMesh.geometry && skyMesh.geometry.type === 'SphereGeometry') skyMesh.position.copy(cam.position);

  F.waterU.uTime.value += dt;

  /* 熔岩余烬上升 */
  if(F.embers && F.embers.visible){
    const pa = F.embers.geometry.attributes.position;
    for(let i=0;i<pa.count;i++){
      let y = pa.getY(i) + dt*(0.5 + (i%5)*0.14);
      if(y > 8) y = 0;
      pa.setY(i, y);
    }
    pa.needsUpdate = true;
  }

  /* 云 */
  F.clouds.children.forEach((c,i)=>{
    c.position.x += (2 + i*0.3)*dt;
    if(c.position.x > 170) c.position.x = -170;
  });

  /* 水下鱼影 */
  F.under.children.forEach(g=>{
    const u = g.userData;
    u.ph += dt*u.sp*0.5;
    g.position.set(Math.sin(u.ph)*22, u.y + Math.sin(u.ph*1.7)*0.12, u.z);
    g.rotation.y = Math.cos(u.ph) > 0 ? 0 : Math.PI;
    g.rotation.z = Math.sin(u.ph*2)*0.1;
  });

  /* 鱼竿姿态 */
  let rx = ROD_ROT.x, rz = ROD_ROT.z;
  if(fp.state === 'casting'){
    const p = clamp(fp.t/0.55, 0, 1);
    if(p < 0.4){ rx = lerp(ROD_ROT.x, ROD_ROT.x-0.62, p/0.4); }
    else { const k = (p-0.4)/0.6; rx = lerp(ROD_ROT.x-0.62, ROD_ROT.x+0.34, 1-Math.pow(1-k,3)); }
  }else if(fp.state === 'biting'){
    const t = clamp(fp.tension, 0, 1);
    rx = ROD_ROT.x + 0.16 + t*0.3;
    rz = ROD_ROT.z + Math.sin(animT*(14+t*16))*(0.012 + t*0.03);
  }else if(fp.state === 'waiting'){
    rx = ROD_ROT.x + 0.05;
  }
  F.rodGroup.rotation.set(rx, ROD_ROT.y, rz);
  if(F.tipHalo) F.tipHalo.material.opacity = 0.25 + 0.2*Math.sin(animT*4);

  /* 浮标 */
  if(F.flying){
    F.bobT += dt/0.42;
    const k = clamp(F.bobT, 0, 1);
    F.bobPos.lerpVectors(F.flyFrom, F.bobTarget, k);
    F.bobPos.y = lerp(F.flyFrom.y, 0.06, k) + Math.sin(Math.PI*k)*1.7;
    if(k >= 1){ F.flying = false; addRipple(F.bobPos.x, F.bobPos.z, 0.8); addSplash(6, 0.7); }
  }else{
    if(fp.state === 'biting'){
      const t = fp.tension;
      F.bobPos.x = F.bobTarget.x + Math.sin(animT*(9+t*14))*(0.06 + t*0.28);
      F.bobPos.z = F.bobTarget.z + Math.cos(animT*(7+t*12))*(0.05 + t*0.22);
      F.bobPos.y = 0.06 - (fp.fish && fp.fish.big ? 0.1*t : 0.03*t);
    }else{
      F.bobPos.x = lerp(F.bobPos.x, F.bobTarget.x, 1-Math.pow(0.001, dt));
      F.bobPos.z = lerp(F.bobPos.z, F.bobTarget.z, 1-Math.pow(0.001, dt));
      F.bobPos.y = 0.06 + Math.sin(animT*2.2)*0.02;
    }
  }
  F.bobber.position.copy(F.bobPos);
  F.bobber.rotation.z = Math.sin(animT*3)*0.12;

  /* 鱼线 */
  F.rodTip.getWorldPosition(_tipW);
  const N = 18;
  const sag = fp.state === 'biting' ? 0.02 + (1-fp.tension)*0.35 : 0.45;
  for(let i=0;i<N;i++){
    const k = i/(N-1);
    const x = lerp(_tipW.x, F.bobPos.x, k);
    const z = lerp(_tipW.z, F.bobPos.z, k);
    const y = lerp(_tipW.y, F.bobPos.y, k) - Math.sin(Math.PI*k)*sag;
    F.linePos[i*3] = x; F.linePos[i*3+1] = y; F.linePos[i*3+2] = z;
  }
  F.line.geometry.attributes.position.needsUpdate = true;

  /* 涟漪 */
  for(let i=F.ripples.length-1;i>=0;i--){
    const g = F.ripples[i];
    g.userData.life += dt;
    const k = g.userData.life / 1.3;
    g.scale.setScalar((g.scale.x) + dt*1.4);
    g.material.opacity = 0.75 * Math.max(0, 1-k);
    if(k >= 1){ F.scene.remove(g); g.geometry.dispose(); g.material.dispose(); F.ripples.splice(i,1); }
  }

  /* 水花 */
  for(let i=F.parts.length-1;i>=0;i--){
    const m = F.parts[i], u = m.userData;
    u.life += dt;
    u.vy -= 9.5*dt;
    m.position.x += u.vx*dt; m.position.y += u.vy*dt; m.position.z += u.vz*dt;
    if(m.position.y < 0.02){ m.position.y = 0.02; u.vy *= -0.35; u.vx *= 0.7; u.vz *= 0.7; }
    m.material.opacity = Math.max(0, 1 - u.life/u.max);
    if(u.life > u.max){ F.scene.remove(m); m.material.dispose(); F.parts.splice(i,1); }
  }

  F.renderer.render(F.scene, cam);
}

function fitToCanvas(renderer, camera, canvas){
  const w = Math.max(60, canvas.clientWidth|0);
  const h = Math.max(60, canvas.clientHeight|0);
  if(renderer.domElement.width === Math.floor(w*DPR()) && renderer.domElement.height === Math.floor(h*DPR())) return;
  renderer.setPixelRatio(DPR());
  renderer.setSize(w, h, false);
  if(camera){ camera.aspect = w/h; camera.updateProjectionMatrix(); }
}

/* =====================================================================
   6. 魔幻鱼建模（每条鱼都由 seed 唯一生成）
   ===================================================================== */
const ARCH = {
  stream: { w:0.20, h:0.40, full:0.72, tail:0.16, snout:0.34, len:1.10 },
  round:  { w:0.30, h:0.46, full:0.55, tail:0.22, snout:0.42, len:0.92 },
  deep:   { w:0.17, h:0.62, full:0.48, tail:0.18, snout:0.30, len:0.98 },
  eel:    { w:0.13, h:0.20, full:0.95, tail:0.30, snout:0.55, len:1.85 },
  flat:   { w:0.38, h:0.16, full:0.62, tail:0.26, snout:0.50, len:1.05 },
  spike:  { w:0.24, h:0.48, full:0.60, tail:0.20, snout:0.26, len:1.02 },
};
const ARCH_KEYS = Object.keys(ARCH);

/* 体型剖面：细尾柄 → 饱满躯干 → 圆钝的头，避免"菱形"；头端衰减放缓，让吻部圆润过渡 */
function profileRadius(u, p){
  u = clamp(u, 0, 1);
  const tail = 1 - Math.exp(-u * 7.5);
  const belly = Math.pow(Math.sin(Math.PI * clamp(u*0.60 + 0.14, 0, 1)), 0.55);
  const hc = clamp((u - 0.86)/0.14, 0, 1);
  const head = 1 - hc*hc*0.40 - Math.pow(hc, 9)*0.50;
  return Math.max(0.018, tail*belly*head);
}

function bodyGeo(arch, r){
  const p = ARCH[arch];
  const N = 32, pts = [];
  for(let i=0;i<=N;i++){
    const u = i/N;
    const rad = profileRadius(u, p);
    pts.push(new THREE.Vector2(Math.max(0.012, rad*p.w), (-0.5 + u)*p.len));
  }
  const geo = new THREE.LatheGeometry(pts, 26);
  geo.rotateZ(-Math.PI/2);
  geo.scale(1, p.h/p.w, 1);
  const pos = geo.attributes.position;
  const ph = r()*6.28, ph2 = r()*6.28;
  for(let i=0;i<pos.count;i++){
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const ang = Math.atan2(y, z);
    const n = 1 + 0.055*Math.sin(ang*3 + x*8 + ph) + 0.028*Math.sin(x*15 + ph2);
    pos.setXYZ(i, x, y*n, z*n);
  }
  geo.computeVertexNormals();
  return geo;
}

/* 花纹贴图：竖条 / 斑点 / 鳞片 / 星云 / 光带 */
function skinTexture(seed, pal, kind){
  const cv = document.createElement('canvas');
  cv.width = 160; cv.height = 88;
  const c = cv.getContext('2d');
  const r = rngFrom(seed ^ 0x9e3779b9);
  const grd = c.createLinearGradient(0, 0, 0, 88);
  grd.addColorStop(0, pal.dark); grd.addColorStop(0.42, pal.mid); grd.addColorStop(1, pal.belly);
  c.fillStyle = grd; c.fillRect(0, 0, 160, 88);

  if(kind === 0){
    for(let i=0;i<10;i++){
      const x = i*17 + r()*9;
      c.fillStyle = `rgba(${pal.stripe},${0.16 + r()*0.28})`;
      c.fillRect(x, 0, 2 + r()*6, 88);
    }
  }else if(kind === 1){
    for(let i=0;i<42;i++){
      c.beginPath(); c.arc(r()*160, r()*88, 1.4 + r()*5.5, 0, 7);
      c.fillStyle = `rgba(${pal.stripe},${0.18 + r()*0.42})`; c.fill();
    }
  }else if(kind === 2){
    for(let y=0;y<90;y+=9){
      for(let x=0;x<170;x+=11){
        c.beginPath();
        c.arc(x + ((y/9)%2)*5.5, y, 5.4, Math.PI*1.05, Math.PI*1.95);
        c.strokeStyle = `rgba(255,255,255,${0.03 + r()*0.08})`; c.lineWidth = 1.4; c.stroke();
      }
    }
  }else if(kind === 3){
    for(let i=0;i<26;i++){
      const x = r()*160, y = r()*88, rad = 5 + r()*24;
      const g2 = c.createRadialGradient(x, y, 0, x, y, rad);
      g2.addColorStop(0, `rgba(${pal.glow},${0.18 + r()*0.3})`);
      g2.addColorStop(1, `rgba(${pal.glow},0)`);
      c.fillStyle = g2; c.beginPath(); c.arc(x, y, rad, 0, 7); c.fill();
    }
    for(let i=0;i<40;i++){
      c.fillStyle = `rgba(255,255,255,${0.08 + r()*0.22})`;
      c.fillRect(r()*160, r()*88, 1.4, 1.4);
    }
  }else if(kind === 4){
    for(let i=0;i<7;i++){
      c.beginPath();
      let x = -10, y = r()*88;
      c.moveTo(x, y);
      for(let k=0;k<8;k++){
        x += 22; y += (r()-0.5)*22;
        c.lineTo(x, y);
      }
      c.strokeStyle = `rgba(${pal.glow},${0.25 + r()*0.4})`;
      c.lineWidth = 1 + r()*1.8; c.stroke();
    }
  }else{
    for(let i=0;i<8;i++){
      const y = i*11 + r()*5;
      c.fillStyle = `rgba(255,255,255,${0.03 + r()*0.09})`;
      c.fillRect(0, y, 160, 1.6 + r()*3);
    }
  }
  /* 腹部提亮 */
  const g3 = c.createLinearGradient(0, 52, 0, 88);
  g3.addColorStop(0, 'rgba(255,255,255,0)');
  g3.addColorStop(1, `rgba(255,255,255,0.06)`);
  c.fillStyle = g3; c.fillRect(0, 52, 160, 36);

  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(1.6, 1);
  return tex;
}

function palFor(fish, r){
  const baseHue = ((fish.seed % 997) / 997 * 0.92 + (r()-0.5)*0.06 + 0.02);
  /* 隐藏/变异鱼：色相偏移，仍然每条都独一无二，而非统一金黄 */
  const hue = fish.hidden ? (baseHue + 0.42 + (r()-0.5)*0.06) : baseHue;
  const sat = fish.hidden ? 0.84 : 0.58 + r()*0.24;
  const light = fish.hidden ? 0.42 : 0.38 + r()*0.12;
  const mk = (h,s,l)=>{
    const c = new THREE.Color(); c.setHSL(((h%1)+1)%1, clamp(s,0,1), clamp(l,0,1));
    return c;
  };
  const mid = mk(hue, sat, light);
  const dark = mk(hue + 0.02, sat*0.95, light*0.48);
  const belly = mk(hue + 0.04, sat*0.32, Math.min(0.70, light + 0.26));
  const glowC = mk(hue + (fish.hidden ? 0.0 : 0.45), 0.95, 0.62);
  const rgb = c => `${(c.r*255)|0},${(c.g*255)|0},${(c.b*255)|0}`;
  return {
    mid: '#'+mid.getHexString(), dark: '#'+dark.getHexString(), belly: '#'+belly.getHexString(),
    midC: mid, darkC: dark, bellyC: belly, glowC,
    stripe: fish.hidden ? rgb(new THREE.Color(0xffffff)) : rgb(glowC),
    glow: rgb(glowC),
  };
}

function finGeo(pts){
  const s = new THREE.Shape();
  s.moveTo(pts[0][0], pts[0][1]);
  for(let i=1;i<pts.length;i++) s.lineTo(pts[i][0], pts[i][1]);
  s.closePath();
  return new THREE.ShapeGeometry(s, 8);
}

function buildFishModel(fish, opts){
  const o = opts || {};
  const g = new THREE.Group();
  /* 结构由品种 seed 决定（图鉴形象稳定），配色由个体 seed 微调 → 每条鱼都略有不同 */
  const structSeed = fish.codexSeed || fish.seed || 4242;
  const r = rngFrom(structSeed);
  const cr = rngFrom(((fish.seed || structSeed) ^ 0x9e3779b9) >>> 0);
  const arch = ARCH_KEYS[Math.floor(r()*ARCH_KEYS.length)];
  const pal = palFor(fish, cr);
  const boss = !!o.boss;

  /* 材质 */
  const tex = skinTexture(structSeed, pal, Math.floor(r()*6));
  const bodyMat = new THREE.MeshPhongMaterial({
    map: tex, emissiveMap: tex,
    color: 0xffffff,
    emissive: new THREE.Color(pal.glowC).multiplyScalar(fish.hidden ? 0.18 : 0.09),
    shininess: 58, specular: 0x8fa8c0, side: THREE.DoubleSide,
  });
  const finMat = new THREE.MeshPhongMaterial({
    color: new THREE.Color(pal.midC).lerp(new THREE.Color(0xffffff), 0.22),
    emissive: new THREE.Color(pal.glowC).multiplyScalar(fish.hidden ? 0.18 : 0.07),
    shininess: 60, specular: 0xffffff, side: THREE.DoubleSide,
    transparent: true, opacity: 0.88,
  });

  /* 身体 */
  const body = new THREE.Mesh(bodyGeo(arch, r), bodyMat);
  g.add(body);
  const blen = ARCH[arch].len;

  /* 沿体轴取半径，用于把鳍、眼、嘴贴合在体表 */
  const P = ARCH[arch];
  const radAt = u => profileRadius(u, P);
  const xAt = u => (-0.5 + u) * blen;

  /* 尾鳍 */
  const tailKind = Math.floor(r()*4);
  const tailGrp = new THREE.Group();
  let tGeo;
  if(tailKind === 0) tGeo = finGeo([[0,0],[-0.34,0.30],[-0.26,0.10],[-0.30,-0.02],[-0.26,-0.14],[-0.34,-0.30]]);
  else if(tailKind === 1) tGeo = finGeo([[0,0.16],[-0.20,0.02],[-0.06,0],[-0.20,-0.02],[0,-0.16],[-0.30,0]]);
  else if(tailKind === 2) tGeo = finGeo([[0,0.10],[-0.52,0.05],[-0.40,0],[-0.52,-0.05],[0,-0.10]]);
  else tGeo = finGeo([[0,0.13],[-0.30,0.34],[-0.16,0.06],[-0.44,0.12],[-0.28,0],[-0.44,-0.12],[-0.16,-0.06],[-0.30,-0.34],[0,-0.13]]);
  const tailMat = finMat.clone();
  tailMat.opacity = 1;
  tailMat.emissive = new THREE.Color(pal.glowC).multiplyScalar(fish.hidden ? 0.28 : 0.14);
  const tail = new THREE.Mesh(tGeo, tailMat);
  tail.scale.set(1.6, 1.55, 1);
  tail.position.x = -0.5*blen + 0.02;
  tailGrp.add(tail);
  g.add(tailGrp);
  g.userData.tail = tailGrp;

  /* 背鳍 */
  const dorsalKind = Math.floor(r()*4);
  if(dorsalKind > 0){
    let dGeo; const dx = 0.02;
    if(dorsalKind === 1) dGeo = finGeo([[-0.28,0],[-0.18,0.30],[0.10,0.26],[0.24,0]]);
    else if(dorsalKind === 2) dGeo = finGeo([[-0.30,0],[-0.22,0.16],[-0.12,0.05],[-0.02,0.19],[0.10,0.04],[0.22,0.15],[0.26,0]]);
    else dGeo = finGeo([[-0.24,0],[-0.05,0.42],[0.20,0]]);
    const dorsal = new THREE.Mesh(dGeo, finMat);
    dorsal.position.set(dx, radAt(0.5)*P.h*0.96, 0.01);
    g.add(dorsal);
  }

  /* 臀鳍 */
  if(r() > 0.35){
    const anal = new THREE.Mesh(finGeo([[-0.16,0],[-0.04,-0.18],[0.12,0]]), finMat);
    anal.position.set(-0.02, -radAt(0.42)*P.h*0.9, 0.01);
    g.add(anal);
  }

  /* 胸鳍 */
  const pecKind = r() > 0.4 ? 1 : 0;
  const pGeo = pecKind ? finGeo([[0,0],[0.06,0.24],[-0.18,0.20],[-0.10,0]]) : finGeo([[0,0],[0.02,0.16],[-0.14,0.12]]);
  [-1,1].forEach(side=>{
    const pec = new THREE.Mesh(pGeo, finMat);
    pec.position.set(xAt(0.78), -radAt(0.78)*P.h*0.34, side*radAt(0.78)*P.w*0.82);
    pec.rotation.y = side * 1.05;
    pec.rotation.z = -0.25;
    g.add(pec);
    g.userData['pec'+(side>0?'R':'L')] = pec;
  });

  /* 眼睛（贴合体表） */
  const eyeN = fish.hidden && r() > 0.55 ? 4 : 2;
  const uEye = 0.83;
  const ex = xAt(uEye), ey = radAt(uEye)*P.h*0.34;
  const eyeR = clamp(radAt(uEye)*P.h*0.34, 0.042, 0.075);
  const eyeCol = fish.hidden ? new THREE.Color(0xfff0a0) : new THREE.Color(pal.glowC).lerp(new THREE.Color(0xffffff), 0.35);
  const eyeWhiteMat = new THREE.MeshPhongMaterial({ color: 0xf7fbff, emissive: 0x223040, shininess: 120 });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x080b11 });
  const irisMat = new THREE.MeshBasicMaterial({ color: eyeCol });
  for(let i=0;i<eyeN;i++){
    const side = i === 0 ? 1 : (i === 1 ? -1 : (i === 2 ? 1 : -1));
    const row = i < 2 ? 0 : 1;
    const rx = ex - row*eyeR*2.1;
    const ez = side*radAt(uEye - row*0.03)*P.w*0.74;
    const eye = new THREE.Mesh(new THREE.SphereGeometry(eyeR, 10, 8), eyeWhiteMat);
    eye.position.set(rx, ey + row*eyeR*1.1, ez);
    g.add(eye);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(eyeR*0.56, 8, 6), pupilMat);
    pupil.position.set(rx + eyeR*0.5, ey + row*eyeR*1.1, ez + side*eyeR*0.4);
    g.add(pupil);
    const iris = new THREE.Mesh(new THREE.SphereGeometry(eyeR*0.76, 8, 6), irisMat);
    iris.position.set(rx + eyeR*0.3, ey + row*eyeR*1.1, ez + side*eyeR*0.2);
    g.add(iris);
  }

  /* 腹鳍：贴在腹面，增加细节 */
  if(r() > 0.3){
    [-1,1].forEach(side=>{
      const pel = new THREE.Mesh(finGeo([[0,0],[0.05,-0.16],[-0.10,-0.05]]), finMat);
      pel.position.set(xAt(0.62), -radAt(0.62)*P.h*0.84, side*radAt(0.62)*P.w*0.5);
      pel.rotation.y = side*1.15;
      pel.rotation.z = 0.2;
      g.add(pel);
    });
  }

  /* ---- 吻部与嘴：全部按吻部椭球表面解析贴合，杜绝"嘴和身体分离" ----
     椭球：中心 C=(snoutX,0,0)，半轴 (a,b,c)。
     嘴是一段弧，圆心压在椭球内部、半径经过计算让弧身恰好贴着下巴表面。 */
  const sa = blen*0.062, snoutX = xAt(0.965);
  const sb = radAt(0.98)*P.h*0.53, sc = radAt(0.98)*P.w*0.53;
  const snout = new THREE.Mesh(new THREE.SphereGeometry(0.5, 18, 14),
    new THREE.MeshPhongMaterial({
      color: new THREE.Color(pal.midC).lerp(new THREE.Color(0xffffff), 0.12),
      emissive: new THREE.Color(pal.glowC).multiplyScalar(0.12), shininess: 90,
    }));
  snout.scale.set(sa*2, sb*2, sc*2);
  snout.position.set(snoutX, 0, 0);
  g.add(snout);

  /* 嘴：弧面贴着吻部下缘的"唇线" */
  const mGeo = new THREE.TorusGeometry(sb*0.34, 0.013, 6, 18, Math.PI*1.25);
  mGeo.rotateZ(-Math.PI*1.125);          /* 弧段以正下方为中心对称展开 */
  const mouth = new THREE.Mesh(mGeo,
    new THREE.MeshPhongMaterial({ color: new THREE.Color(pal.darkC).multiplyScalar(0.8), shininess: 40 }));
  mouth.rotation.y = Math.PI/2;          /* 弧面立在 y-z 平面上，正对前方 */
  mouth.scale.set(clamp(sc/Math.max(1e-4, sb), 0.45, 2.3), 1, 1);
  mouth.position.set(snoutX + sa*0.90, -sb*0.24, 0);
  g.add(mouth);

  /* 鳃纹：沿体表解析生成的短弧（贴在身体侧面，不做环绕线圈，避免穿模） */
  const gillMat = new THREE.MeshPhongMaterial({
    color: new THREE.Color(pal.darkC).multiplyScalar(0.86), shininess: 30,
    transparent: true, opacity: 0.62, depthWrite: false,
  });
  [-1,1].forEach(side=>{
    const gp = [];
    for(let k=0;k<=8;k++){
      const s = k/8;
      const u = 0.70 + s*0.15;
      const th = -0.92 + s*1.84;
      gp.push(new THREE.Vector3(
        xAt(u),
        radAt(u)*P.h*1.015*Math.sin(th),
        side*radAt(u)*P.w*1.015*Math.cos(th)
      ));
    }
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(gp), 12, 0.008, 4, false), gillMat));
  });

  if(o.simple) return g;

  /* ---- 魔幻装饰 ---- */
  const decoR = rngFrom((fish.seed||1) ^ 0x5bf03635);
  const auraMat = new THREE.MeshBasicMaterial({
    color: pal.glowC, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false,
  });

  /* 背棘 / 水晶脊 */
  if(decoR() > 0.45 || boss){
    const n = boss ? 7 : 4 + Math.floor(decoR()*3);
    const spineMat = new THREE.MeshPhongMaterial({
      color: new THREE.Color(pal.glowC).lerp(new THREE.Color(0xffffff), 0.25),
      emissive: new THREE.Color(pal.glowC).multiplyScalar(0.55), shininess: 120, transparent: true, opacity: 0.85,
    });
    for(let i=0;i<n;i++){
      const k = 0.2 + i/(n+1)*0.62;
      const sp = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.16 + decoR()*0.14, 6), spineMat);
      sp.position.set(xAt(0.5 - k*0.5), radAt(0.5 - k*0.5)*P.h*0.92, 0);
      sp.rotation.z = (decoR()-0.5)*0.3;
      g.add(sp);
    }
  }

  /* 头角 */
  if(decoR() > 0.62 || boss){
    const hornMat = new THREE.MeshPhongMaterial({
      color: new THREE.Color(pal.bellyC), emissive: new THREE.Color(pal.glowC).multiplyScalar(0.3), shininess: 90,
    });
    [-1,1].forEach(side=>{
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.22, 6), hornMat);
      horn.position.set(xAt(0.88), radAt(0.88)*P.h*0.55, side*radAt(0.88)*P.w*0.4);
      horn.rotation.z = -0.5 - decoR()*0.3;
      horn.rotation.x = side*0.25;
      g.add(horn);
    });
  }

  /* 灯笼诱饵 */
  if(decoR() > 0.72 || boss){
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, 0.36, 5),
      new THREE.MeshPhongMaterial({ color: pal.midC }));
    stalk.position.set(xAt(0.94), radAt(0.94)*P.h*0.7, 0);
    stalk.rotation.z = 0.85;
    g.add(stalk);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8),
      new THREE.MeshBasicMaterial({ color: pal.glowC }));
    bulb.position.set(xAt(0.94) + 0.13, radAt(0.94)*P.h*0.7 + 0.2, 0);
    g.add(bulb);
    const haloT = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8),
      new THREE.MeshBasicMaterial({ color: pal.glowC, transparent: true, opacity: 0.3, depthWrite: false }));
    haloT.position.copy(bulb.position);
    g.add(haloT);
    g.userData.orb = haloT;
  }

  /* 触须 */
  if(decoR() > 0.55){
    const n = 2 + Math.floor(decoR()*3);
    const tentMat = new THREE.MeshPhongMaterial({
      color: pal.midC, transparent: true, opacity: 0.75, side: THREE.DoubleSide,
      emissive: new THREE.Color(pal.glowC).multiplyScalar(0.2),
    });
    for(let i=0;i<n;i++){
      const pts = [];
      let px = xAt(0.96), py = -radAt(0.96)*P.h*0.2, pz = (decoR()-0.5)*0.1;
      for(let k=0;k<5;k++){
        pts.push(new THREE.Vector3(px, py, pz));
        px -= 0.16 + decoR()*0.06;
        py -= 0.05 + decoR()*0.08;
        pz += (decoR()-0.5)*0.12;
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 8, 0.012, 5, false), tentMat);
      g.add(tube);
    }
  }

  /* 环绕光点 */
  const moteN = fish.hidden ? 9 : (boss ? 12 : 4);
  const motes = [];
  for(let i=0;i<moteN;i++){
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.02 + decoR()*0.022, 6, 5),
      new THREE.MeshBasicMaterial({ color: pal.glowC, transparent: true, opacity: 0.9 }));
    m.userData = { a: decoR()*6.28, rad: 0.5 + decoR()*0.4, sp: 0.5 + decoR()*1.2, yy: (decoR()-0.5)*0.5 };
    g.add(m);
    motes.push(m);
  }
  g.userData.motes = motes;

  /* 光环 */
  if(fish.hidden || boss){
    [0.55, 0.74].forEach((rad, k)=>{
      const halo = new THREE.Mesh(new THREE.RingGeometry(rad, rad + 0.05, 30), auraMat.clone());
      halo.material.opacity = k ? 0.12 : 0.26;
      halo.rotation.y = Math.PI/2;
      g.add(halo);
    });
  }

  g.userData.bodyMat = bodyMat;
  g.userData.finMat = finMat;
  g.userData.pal = pal;
  return g;
}

function animateFishModel(g, t){
  if(!g || !g.userData) return;
  const u = g.userData;
  if(u.tail) u.tail.rotation.y = Math.sin(t*5.5)*0.42;
  if(u.pecL) u.pecL.rotation.z = -0.25 + Math.sin(t*4.2)*0.2;
  if(u.pecR) u.pecR.rotation.z = -0.25 + Math.sin(t*4.2 + 1.1)*0.2;
  if(u.motes) u.motes.forEach((m,i)=>{
    const d = m.userData;
    const a = d.a + t*d.sp;
    m.position.set(Math.cos(a)*d.rad*0.9 + 0.05, d.yy + Math.sin(a*1.6)*0.22, Math.sin(a)*d.rad*0.55);
  });
  if(u.orb) u.orb.material.opacity = 0.2 + 0.16*Math.sin(t*3);
}

/* =====================================================================
   6b. 变异 BOSS 专用建模（恐怖 / 压迫感）
   ===================================================================== */
/* =====================================================================
   6b. 十个 BOSS 各自独立的恐怖形态（v5）
   · 嘴部用「与头颅同曲率、同中心的球冠」嵌在脸表面，侧面绝不分离
   · 每个 BOSS 的头型 / 配色 / 眼 / 角 / 附肢全部不同
   · 呼吸动画记录 baseScale，不再覆写外部设置的缩放（修展缸穿模）
   ===================================================================== */
const BOSS_FORMS = [
  /* 0 裂鳃·变异溪鲶：扁宽头 + 八根长须 */
  { hx:1.32, hy:0.80, hz:0.92, flesh:0x4c6a38, glow:0xa8ff5e, eye:2, ec:0xffe14a,
    horn:'none',   limb:'barbel',   ln:8,  jaw:0.60, tooth:16, ring:false, twin:false },
  /* 1 双首·白鳞蛟：左右两颗头 + 鹿角 */
  { hx:0.94, hy:0.94, hz:1.00, flesh:0xd9d2be, glow:0x8fe0ff, eye:3, ec:0x5ad8ff,
    horn:'antler', limb:'frill',    ln:6,  jaw:0.52, tooth:14, ring:false, twin:true  },
  /* 2 雾生·沉湖巨鲵：超扁圆头 + 宽嘴 + 短肢 */
  { hx:1.44, hy:0.68, hz:0.88, flesh:0x4f6874, glow:0x8fe0d0, eye:2, ec:0xffd257,
    horn:'none',   limb:'flipper',  ln:4,  jaw:0.76, tooth:10, ring:false, twin:false },
  /* 3 千目·湖心水母王：半透明伞盖 + 无数眼 + 长触手 */
  { hx:1.16, hy:1.06, hz:0.86, flesh:0x7a4fb0, glow:0xff6ad5, eye:9, ec:0xffd6f5,
    horn:'bell',   limb:'tentacle', ln:12, jaw:0.42, tooth:0,  ring:false, twin:false },
  /* 4 六臂·腐化海妖：兜帽头 + 六条粗腕 */
  { hx:1.02, hy:1.14, hz:0.96, flesh:0x3d2b52, glow:0xb46aff, eye:3, ec:0xff4f8a,
    horn:'hood',   limb:'arm',      ln:6,  jaw:0.56, tooth:20, ring:false, twin:false },
  /* 5 尖牙·潮汐王鲷：高背 + 独眼 + 巨齿 */
  { hx:0.90, hy:1.36, hz:0.86, flesh:0x8a4a28, glow:0xffa33c, eye:1, ec:0xffe14a,
    horn:'dorsal', limb:'fin',      ln:5,  jaw:0.64, tooth:24, ring:false, twin:false },
  /* 6 黑潮·深渊巨鱿：锥形长头 + 十条腕 */
  { hx:0.80, hy:0.82, hz:1.42, flesh:0x2b1d3e, glow:0x6affd8, eye:2, ec:0x7affea,
    horn:'cone',   limb:'arm',      ln:10, jaw:0.48, tooth:12, ring:false, twin:false },
  /* 7 吞月·虚空鲸：巨大椭球 + 月牙环 + 背鳍 */
  { hx:1.56, hy:1.02, hz:1.10, flesh:0x182a4a, glow:0x9fc8ff, eye:2, ec:0xcfe8ff,
    horn:'moon',   limb:'fin',      ln:4,  jaw:0.82, tooth:8,  ring:false, twin:false },
  /* 8 熔心·不灭龙鱼：龙角 + 火焰鬃 + 竖瞳 */
  { hx:1.00, hy:1.00, hz:1.06, flesh:0x7a2110, glow:0xff7a2a, eye:2, ec:0xffd23f,
    horn:'dragon', limb:'flame',    ln:9,  jaw:0.58, tooth:22, ring:false, twin:false },
  /* 9 终焉·混沌鲲：巨体 + 六翼 + 悬浮光环 */
  { hx:1.48, hy:1.22, hz:1.12, flesh:0x2a0f3a, glow:0xff4fd8, eye:5, ec:0xffd23f,
    horn:'crown',  limb:'wing',     ln:6,  jaw:0.72, tooth:26, ring:true,  twin:false },
];

/* 单位球经 rotateX(PI/2) 后的表面点：+y 极 → +z（正对镜头） */
function _bp(theta, phi){
  return new THREE.Vector3(
    Math.sin(theta)*Math.cos(phi),
    -Math.sin(theta)*Math.sin(phi),
    Math.cos(theta)
  );
}

function buildHorrorBoss(boss, mi, formIdx){
  const g = new THREE.Group();
  let fi = formIdx;
  if(fi == null || isNaN(fi)){
    const nm = [];
    for(const row of BOSSES) for(const b of row) nm.push(b.n);
    fi = nm.indexOf(boss && boss.n);
    if(fi < 0) fi = Math.min(9, (mi|0)*2);
  }
  fi = ((fi|0) % 10 + 10) % 10;
  const C = BOSS_FORMS[fi];
  const r = rngFrom(hashStr((boss && boss.n || 'boss') + '|v5|' + fi));
  const HZ = -0.06;
  const flesh = new THREE.Color(C.flesh), glow = new THREE.Color(C.glow);
  const bone  = new THREE.Color(0xe8dfc6);

  const fleshMat = new THREE.MeshPhongMaterial({
    color: flesh, emissive: flesh.clone().multiplyScalar(0.16),
    specular: flesh.clone().lerp(new THREE.Color(0xffffff), 0.35),
    shininess: 48, flatShading: true,
    transparent: C.horn === 'bell', opacity: C.horn === 'bell' ? 0.82 : 1,
  });
  const boneMat = new THREE.MeshPhongMaterial({ color: bone, emissive: 0x2a2418, shininess: 80, flatShading:true });
  const mawMat  = new THREE.MeshBasicMaterial({ color: 0x070309, side: THREE.DoubleSide });
  const lipMat  = new THREE.MeshPhongMaterial({ color: flesh.clone().multiplyScalar(0.55), emissive: flesh.clone().multiplyScalar(0.12), shininess: 26, flatShading:true, side: THREE.DoubleSide });
  const glowMat = new THREE.MeshBasicMaterial({ color: glow });

  const jaws = [], eyes = [], tents = [], motes = [];

  /* 生成一颗完整的头（双首 BOSS 会调用两次），所有部件都基于同一椭球表面 */
  function makeHead(k, ox){
    const u = new THREE.Group();
    const hx = C.hx*k, hy = C.hy*k, hz = C.hz*k, hzZ = HZ;
    const S = new THREE.Vector3(hx, hy, hz);
    const surf = (th, ph, out)=>{
      const p = _bp(th, ph);
      return new THREE.Vector3(p.x*S.x*(out||1), p.y*S.y*(out||1), p.z*S.z*(out||1) + hzZ);
    };

    /* --- 头颅：标准椭球（不加非对称扰动，保证嘴冠精确贴合） --- */
    const head = new THREE.Mesh(new THREE.SphereGeometry(1, 30, 22), fleshMat);
    head.scale.copy(S); head.position.set(ox, 0, hzZ);
    u.add(head);

    /* --- 嘴：与头颅同球心、同曲率、同缩放的球冠，嵌在脸表面 --- */
    const jawG = new THREE.Group();
    jawG.position.set(ox, 0, 0);
    const jt = C.jaw;
    const mawGeo = new THREE.SphereGeometry(1, 30, 18, 0, Math.PI*2, 0, jt);
    mawGeo.rotateX(Math.PI/2);
    const maw = new THREE.Mesh(mawGeo, mawMat);
    maw.scale.copy(S).multiplyScalar(1.012);
    maw.position.z = hzZ;
    jawG.add(maw);

    /* 唇环：贴着冠片边缘的一圈肉色窄带 */
    const lipGeo = new THREE.SphereGeometry(1, 30, 5, 0, Math.PI*2, Math.max(0.05, jt-0.06), 0.085);
    lipGeo.rotateX(Math.PI/2);
    const lip = new THREE.Mesh(lipGeo, lipMat);
    lip.scale.copy(S).multiplyScalar(1.022);
    lip.position.z = hzZ;
    jawG.add(lip);

    /* 獠牙：牙根埋在唇线（椭球表面）里，牙尖朝口腔中心 */
    if(C.tooth > 0){
      for(let ring=0; ring<2; ring++){
        const cnt = ring === 0 ? C.tooth : Math.max(4, Math.floor(C.tooth*0.6));
        for(let i=0;i<cnt;i++){
          const ph = (i/cnt)*Math.PI*2 + ring*0.19;
          const th = jt - (ring ? -0.10 : 0.015);
          const root = surf(th, ph, 1.008);
          const len = (ring ? 0.10 : 0.17) + r()*0.13;
          const th0 = new THREE.Mesh(new THREE.ConeGeometry(0.022 + r()*0.024, len, 6), boneMat);
          const dir = new THREE.Vector3(-root.x*0.42, -root.y*0.42, (hz*(1-Math.cos(th)) + 0.22)).normalize();
          th0.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0), dir);
          th0.position.copy(root).addScaledVector(dir, len*0.34);
          jawG.add(th0);
        }
      }
    }
    /* 口内幽光 */
    const inner = new THREE.Mesh(new THREE.SphereGeometry(0.10, 8, 6),
      new THREE.MeshBasicMaterial({ color: glow, transparent:true, opacity:0.55 }));
    inner.position.set(0, 0, hzZ + hz*0.90);
    jawG.add(inner);
    u.add(jawG);
    jaws.push(jawG);

    /* --- 眼睛：半球埋进头颅表面，绝不悬空 --- */
    for(let i=0;i<C.eye;i++){
      const big = i < 2;
      const th = big ? 0.60 + i*0.06 : 0.62 + (i%4)*0.16;
      const ph = C.eye === 1 ? Math.PI*1.5 : Math.PI + (i/Math.max(1,C.eye-1))*Math.PI*0.92 + Math.PI*0.04;
      const p = surf(th, ph, 1.0);
      const es = (big ? 0.135 : 0.058 + r()*0.045) * k;
      const sclera = new THREE.Mesh(new THREE.SphereGeometry(es, 16, 12),
        new THREE.MeshPhongMaterial({ color: 0xe6dfc8, emissive: new THREE.Color(C.ec).multiplyScalar(0.10), shininess: 65 }));
      sclera.position.copy(p).addScaledVector(_bp(th,ph), es*0.42);
      sclera.position.x += ox;
      u.add(sclera);
      const iris = new THREE.Mesh(new THREE.SphereGeometry(es*0.52, 12, 10),
        new THREE.MeshBasicMaterial({ color: C.ec }));
      iris.position.copy(sclera.position).addScaledVector(_bp(th,ph), es*0.60);
      u.add(iris);
      if(big || C.eye <= 4){
        const pup = new THREE.Mesh(new THREE.SphereGeometry(es*0.24, 10, 8),
          new THREE.MeshBasicMaterial({ color: 0x08040a }));
        pup.position.copy(iris.position).addScaledVector(_bp(th,ph), es*0.44);
        u.add(pup);
      }
      eyes.push(iris);
    }

    /* --- 角 / 冠 / 鳍：全部从椭球表面长出来 --- */
    const addSpike = (th, ph, len, rad, mat, tilt)=>{
      const p = surf(th, ph, 0.94); p.x += ox;
      const sp = new THREE.Mesh(new THREE.ConeGeometry(rad, len, 6), mat);
      const n = _bp(th, ph); n.z += (tilt||0);
      sp.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0), n.clone().normalize());
      sp.position.copy(p).addScaledVector(n.clone().normalize(), len*0.42);
      u.add(sp);
    };
    if(C.horn === 'antler'){
      for(const sx of [-1,1]){
        const p = surf(0.40, Math.PI*1.5 + sx*0.30, 0.96); p.x += ox;
        const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.075, 0.72, 6), boneMat);
        tr.position.copy(p).add(new THREE.Vector3(sx*0.10, 0.34, -0.02));
        tr.rotation.z = -sx*0.30; u.add(tr);
        for(let b=0;b<3;b++){
          const br = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.032, 0.30+b*0.06, 5), boneMat);
          br.position.copy(p).add(new THREE.Vector3(sx*(0.13+b*0.09), 0.55+b*0.14, 0));
          br.rotation.z = -sx*(0.6+b*0.12); u.add(br);
        }
      }
    }else if(C.horn === 'hood'){
      const hoodGeo = new THREE.SphereGeometry(1, 22, 12, 0, Math.PI*2, 0, 0.95);
      hoodGeo.rotateX(Math.PI/2);
      const hood = new THREE.Mesh(hoodGeo, new THREE.MeshPhongMaterial({ color: flesh.clone().multiplyScalar(0.72), side:THREE.DoubleSide, transparent:true, opacity:0.9, flatShading:true }));
      hood.scale.copy(S).multiplyScalar(1.12); hood.position.set(ox, 0, hzZ-0.10);
      u.add(hood);
    }else if(C.horn === 'dorsal'){
      for(let i=0;i<7;i++){
        const p = surf(1.20 - i*0.13, Math.PI*1.5, 0.95); p.x += ox;
        const d = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.34 + (6-i)*0.075, 5), fleshMat);
        d.position.copy(p).add(new THREE.Vector3(0, 0.17, -0.05)); u.add(d);
      }
    }else if(C.horn === 'cone'){
      const p = surf(0.16, 0, 0.92); p.x += ox;
      const c = new THREE.Mesh(new THREE.ConeGeometry(0.46, 1.05, 9), fleshMat);
      c.position.copy(p).add(new THREE.Vector3(0,0,-0.42)); c.rotation.x = -Math.PI/2; u.add(c);
    }else if(C.horn === 'moon'){
      const mc = new THREE.Mesh(new THREE.TorusGeometry(0.94, 0.045, 8, 40, Math.PI*1.35), glowMat);
      mc.position.set(ox, 0.18, hzZ-0.15); mc.rotation.z = -0.55; u.add(mc);
    }else if(C.horn === 'dragon'){
      for(const sx of [-1,1]){
        const p = surf(0.44, Math.PI*1.5 + sx*0.34, 0.95); p.x += ox;
        const a = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.78, 7), boneMat);
        a.position.copy(p).add(new THREE.Vector3(sx*0.13, 0.36, -0.10));
        a.rotation.z = -sx*0.42; a.rotation.x = -0.30; u.add(a);
      }
    }else if(C.horn === 'crown'){
      const cnt = 9;
      for(let i=0;i<cnt;i++) addSpike(0.46, Math.PI*1.5 + (i/cnt-0.5)*2.5, 0.42 + r()*0.34, 0.055, boneMat, -0.22);
    }else if(C.horn === 'bell'){
      const bg = new THREE.SphereGeometry(1, 28, 14, 0, Math.PI*2, 0, Math.PI*0.56);
      const bell = new THREE.Mesh(bg, new THREE.MeshPhongMaterial({ color: flesh, emissive: glow.clone().multiplyScalar(0.16), transparent:true, opacity:0.62, side:THREE.DoubleSide, shininess:90 }));
      bell.scale.set(hx*1.20, hy*0.86, hz*1.20); bell.position.set(ox, 0.26, hzZ);
      u.add(bell);
    }
    return u;
  }

  if(C.twin){
    g.add(makeHead(0.64, -0.62));
    g.add(makeHead(0.64,  0.62));
    /* 双头之间的颈脊 */
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.40, 0.9, 8), fleshMat);
    neck.rotation.z = Math.PI/2; neck.position.set(0, -0.55, -0.35); g.add(neck);
  }else{
    g.add(makeHead(1, 0));
  }

  /* --- 附肢：起点埋进头颅表面，向下 / 向外延展 --- */
  const limbMat = new THREE.MeshPhongMaterial({
    color: flesh.clone().lerp(new THREE.Color(0x000000), 0.18),
    emissive: glow.clone().multiplyScalar(0.12), shininess: 24, flatShading:true,
    transparent: C.limb === 'tentacle' || C.limb === 'flame', opacity: C.limb === 'tentacle' ? 0.86 : 1,
  });
  for(let i=0;i<C.ln;i++){
    const grp = new THREE.Group();
    const side = (i/(C.ln-1||1) - 0.5);
    const th = C.limb === 'tentacle' || C.limb === 'arm' ? 1.55 : 1.28;
    const ph = Math.PI + side*2.0;
    const root = _bp(th, ph).multiply(new THREE.Vector3(C.hx, C.hy, C.hz));
    root.z += HZ;
    const pts = [];
    let px = root.x, py = root.y, pz = root.z;
    const seg = 6;
    for(let k2=0;k2<seg;k2++){
      pts.push(new THREE.Vector3(px, py, pz));
      const f = k2/seg;
      if(C.limb === 'wing'){
        px += side*0.30 + 0.06; py += 0.10 - f*0.22; pz -= 0.10;
      }else if(C.limb === 'fin'){
        px += side*0.14; py -= 0.09; pz -= 0.16;
      }else if(C.limb === 'flame'){
        px += (r()-0.5)*0.12; py += 0.20; pz -= 0.05;
      }else if(C.limb === 'frill'){
        px += side*0.16; py -= 0.06; pz -= 0.18;
      }else{ /* barbel / tentacle / arm / flipper */
        px += (r()-0.5)*0.16; py -= 0.19 + r()*0.10; pz += (r()-0.5)*0.09;
      }
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    let rad = 0.036;
    if(C.limb === 'arm') rad = 0.075;
    if(C.limb === 'tentacle') rad = 0.022;
    if(C.limb === 'flipper') rad = 0.085;
    if(C.limb === 'fin' || C.limb === 'wing' || C.limb === 'frill') rad = 0.055;
    if(C.limb === 'flame') rad = 0.070;
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, rad, 6, false), limbMat);
    grp.add(tube);
    if(C.limb === 'arm'){
      for(let s=1;s<5;s++){
        const p = curve.getPoint(s/5);
        const cup = new THREE.Mesh(new THREE.SphereGeometry(rad*0.72, 6, 5), lipMat);
        cup.position.copy(p).add(new THREE.Vector3(0,0,rad*0.7)); grp.add(cup);
      }
    }
    if(C.limb === 'wing' || C.limb === 'fin' || C.limb === 'frill'){
      const blade = new THREE.Mesh(new THREE.ConeGeometry(0.20, 0.72, 3), limbMat);
      blade.position.copy(curve.getPoint(0.55)); blade.rotation.z = side*0.9; grp.add(blade);
    }
    if(C.limb === 'flame'){
      const tip = curve.getPoint(0.92);
      const fl = new THREE.Mesh(new THREE.ConeGeometry(0.10, 0.34, 6), glowMat);
      fl.position.copy(tip); grp.add(fl);
    }
    g.add(grp);
    tents.push(grp);
  }

  if(C.ring){
    const halo = new THREE.Mesh(new THREE.TorusGeometry(1.28, 0.032, 8, 48), glowMat);
    halo.rotation.x = 1.15; halo.position.set(0, 0.14, HZ-0.2); g.add(halo);
    g.userData.halo = halo;
  }

  /* --- 周身黑雾 / 悬浮暗粒 / 口内点光 --- */
  const fog = new THREE.Mesh(new THREE.SphereGeometry(1.62, 18, 14),
    new THREE.MeshBasicMaterial({ color: flesh.clone().multiplyScalar(0.22), transparent:true, opacity:0.18, depthWrite:false, side:THREE.BackSide }));
  fog.position.z = HZ - 0.05; g.add(fog);
  for(let i=0;i<22;i++){
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.012 + r()*0.02, 5, 4),
      new THREE.MeshBasicMaterial({ color: glow, transparent:true, opacity:0.75 }));
    m.userData = { a:r()*6.28, rad:0.9+r()*0.8, sp:0.3+r()*0.8, yy:-0.9+r()*1.9 };
    g.add(m); motes.push(m);
  }
  const pl = new THREE.PointLight(glow.getHex(), 1.0, 6);
  pl.position.set(0, -0.1, C.hz*0.9 + HZ); g.add(pl);

  g.userData.jaw   = jaws[0];
  g.userData.jaws  = jaws;
  g.userData.eyes  = eyes;
  g.userData.tents = tents;
  g.userData.motes = motes;
  g.userData.fog   = fog;
  g.userData.light = pl;
  g.userData.bodyMat = fleshMat;
  g.userData.isBoss  = true;
  g.userData.form    = fi;
  return g;
}

function animateHorrorBoss(g, t){
  if(!g || !g.userData) return;
  const u = g.userData;
  /* 基准缩放只记录一次：展缸 / 小窗设置的 scale 不再被动画覆写 */
  if(!u.baseScale) u.baseScale = g.scale.clone();
  const bs = u.baseScale;
  g.scale.set(bs.x, bs.y*(1 + 0.012*Math.sin(t*1.5)), bs.z);
  if(u.jaws) u.jaws.forEach((j,i)=>{ j.rotation.x = 0.026*Math.sin(t*1.9 + i); });
  if(u.tents) u.tents.forEach((tn,i)=>{
    tn.rotation.x = Math.sin(t*1.25 + i*0.7)*0.10;
    tn.rotation.z = Math.cos(t*0.9 + i*0.5)*0.08;
  });
  if(u.eyes) u.eyes.forEach((e,i)=>{
    const k = 0.75 + 0.45*Math.sin(t*(2.2 + (i%3)*0.7) + i);
    e.scale.setScalar(0.9 + k*0.16);
  });
  if(u.motes) u.motes.forEach((m,i)=>{
    const d = m.userData;
    const a = d.a + t*d.sp*0.6;
    m.position.set(Math.cos(a)*d.rad, d.yy + Math.sin(t*0.9 + i)*0.25, Math.sin(a)*d.rad*0.7);
    m.material.opacity = 0.35 + 0.35*Math.abs(Math.sin(t*1.6 + i));
  });
  if(u.fog) u.fog.material.opacity = 0.13 + 0.08*Math.sin(t*1.1);
  if(u.light) u.light.intensity = 0.8 + 0.4*Math.sin(t*2.6);
  if(u.halo) u.halo.rotation.z = t*0.35;
}

/* =====================================================================
   7. 上鱼展示（3D）
   ===================================================================== */
const CV = { ready:false, renderer:null, scene:null, camera:null, holder:null, cur:null, spin:0, stars:null, userYaw:0, pitch:0, zoom:1 };

function ensureCatchViewer(){
  if(CV.ready) return;
  const canvas = $('#catchCanvas');
  if(!canvas) return;
  try{
    const renderer = new THREE.WebGLRenderer({ canvas, antialias:true, alpha:true });
    renderer.setPixelRatio(DPR());
    renderer.setClearAlpha(0);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, 1.6, 0.1, 60);
    camera.position.set(0, 0.22, 2.75);
    camera.lookAt(0, 0, 0);
    scene.add(new THREE.AmbientLight(0xffffff, 0.46));
    const k1 = new THREE.DirectionalLight(0xffffff, 0.92); k1.position.set(3, 5, 4); scene.add(k1);
    const k2 = new THREE.DirectionalLight(0x8fd8ff, 0.5); k2.position.set(-4, -2, 2); scene.add(k2);
    const k3 = new THREE.PointLight(0xffd8a0, 0.42, 12); k3.position.set(0, -2, 2); scene.add(k3);

    /* 星尘背景 */
    const sg = new THREE.BufferGeometry();
    const arr = new Float32Array(240*3);
    for(let i=0;i<240;i++){
      arr[i*3] = (Math.random()-0.5)*9;
      arr[i*3+1] = (Math.random()-0.5)*6;
      arr[i*3+2] = -1 - Math.random()*5;
    }
    sg.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    const stars = new THREE.Points(sg, new THREE.PointsMaterial({ color:0x9fd4ff, size:0.05, transparent:true, opacity:0.7 }));
    scene.add(stars);

    const holder = new THREE.Group();
    scene.add(holder);

    CV.renderer = renderer; CV.scene = scene; CV.camera = camera;
    CV.holder = holder; CV.stars = stars;
    CV.ready = true;
  }catch(e){ console.error(e); }
}

function disposeGroup(g){
  g.traverse(o=>{
    if(o.geometry) o.geometry.dispose();
    if(o.material){
      const ms = Array.isArray(o.material) ? o.material : [o.material];
      ms.forEach(m=>{ if(m.map) m.map.dispose(); m.dispose(); });
    }
  });
}

function showCatchFish(fish, boss){
  ensureCatchViewer();
  if(!CV.ready) return;
  while(CV.holder.children.length){
    const c = CV.holder.children[0];
    CV.holder.remove(c);
    disposeGroup(c);
  }
  const m = buildFishModel(fish, { boss });
  let s = boss ? 1.55 : clamp(1.28 + fish.weight * 0.20, 1.25, 2.6);
  if(fish.qi >= 3) s *= 1.1;
  m.scale.setScalar(s);
  m.rotation.y = -0.24;
  CV.holder.add(m);
  CV.cur = m;
  CV.spin = 0;
}

function renderCatchViewer(dt){
  if(!CV.ready || !catchOpen) return;
  const canvas = CV.renderer.domElement;
  fitToCanvas(CV.renderer, CV.camera, canvas);
  if(canvas.clientWidth === 0) return;
  CV.spin += dt*0.75;
  CV.holder.rotation.y = Math.sin(CV.spin*0.7)*0.42 - 0.12 + (CV.userYaw||0);
  CV.holder.rotation.x = (CV.pitch||0)*0.6;
  CV.camera.position.z = 2.75 / (CV.zoom || 1);
  if(CV.cur){
    CV.cur.position.y = Math.sin(animT*1.7)*0.05;
    CV.cur.rotation.z = Math.sin(animT*1.1)*0.05;
    animateFishModel(CV.cur, animT);
  }
  if(CV.stars) CV.stars.rotation.z += dt*0.03;
  CV.renderer.render(CV.scene, CV.camera);
}

/* =====================================================================
   8. 钓鱼流程
   ===================================================================== */
const fp = {
  state:'idle', t:0, charging:false, power:0, perfect:false,
  holding:false, charge:0, tension:0, fish:null,
  biteTimer:0, surgeT:0, overt:0, reel:2, tRate:0.2, started:0,
  /* v3.0：饵料 + 黄金提竿 */
  bait:null,
  hookOpen:false, hookT:0, hookDur:0.95, hookPos:0, hookPerfect:false,
  hookZoneL:0.58, hookZoneR:0.80,
};
let catchOpen = false, animT = 0, currentTab = 'fish';

const castBtn = $('#castBtn');

function closeHookUI(){
  fp.hookOpen = false;
  const hw = $('#hookWrap'); if(hw) hw.classList.remove('on');
  const hMain = $('#holdMain'), hSub = $('#holdSub');
  if(hMain) hMain.textContent = '点击该区域';
  if(hSub) hSub.textContent = '长按收线 · 松开缓释';
}

function fpIdle(hintKey, hintName){
  clearTensionGlow();
  fp.state = 'idle'; fp.t = 0; fp.charging = false; fp.holding = false;
  fp.charge = 0; fp.tension = 0; fp.fish = null; fp.overt = 0;
  fp.hookPerfect = false; fp.hookT = 0; fp.hookPos = 0;
  closeHookUI();
  $('#powerWrap').classList.remove('charging');
  $('#powerFill').style.width = '0%';
  $('#powerText').textContent = '0%';
  clearTensionGlow();
  $('#chargeWrap').classList.remove('on');
  $('#tensionWrap').classList.remove('on','surge');
  $('#chargeFill').style.width = '0%';
  $('#tensionFill').style.width = '0%';
  castBtn.disabled = false;
  castBtn.textContent = '🎣 按住蓄力 · 松手抛竿';
  castBtn.className = 'btn-green';
  if(hintKey === 'arrived'){
    const el = $('#fishHint');
    el.textContent = '已抵达 ';
    const b = document.createElement('b');
    b.textContent = hintName || '';
    el.appendChild(b);
    el.appendChild(document.createTextNode('，开始抛竿吧。'));
  } else if(hintKey === 'tension'){
    $('#fishHint').innerHTML = '💡 张力快满时<b>松开</b>缓释再按。升级鱼竿能大幅提升控线能力。';
  } else if(hintKey === 'bite'){
    $('#fishHint').innerHTML = '💡 咬钩后要立刻按住画面收线，犹豫会空竿。';
  } else if(hintKey === 'intro'){
    $('#fishHint').innerHTML = '按住抛竿键蓄力，金色区间松手；咬钩后按住画面收线，张力快满时松手缓释。';
  }
}

function beginCharge(){
  if(fp.state !== 'idle' || fp.charging || busyUI() || !isTabFish()) return;
  fp.charging = true; fp.t = 0; fp.power = 0;
  $('#powerWrap').classList.add('charging');
  $('#fishHint').innerHTML = '蓄力中…在 <b style="color:#ffd257">金色区间</b> 松手可完美抛竿！';
}
function releaseCast(){
  if(!fp.charging) return;
  fp.charging = false;
  $('#powerWrap').classList.remove('charging');
  const p = fp.power;
  startCast(p, p >= 0.70 && p <= 0.86);
}

function startCast(power, perfect){
  if(fp.state !== 'idle' || busyUI()) return;
  /* v3.0：消耗 1 份已装备饵料（无库存自动回落空钩） */
  const bait = (typeof consumeBait === 'function') ? consumeBait() : { id:'none', name:'空钩', icon:'🪝', bite:1, luck:0, hidden:1, giant:1, value:1, struggle:1 };
  fp.bait = bait;
  fp.hookPerfect = false;
  fp.state = 'casting'; fp.t = 0;
  fp.power = power; fp.perfect = !!perfect;
  fp.charge = 0; fp.tension = 0;
  castBtn.disabled = true; castBtn.textContent = '抛竿中…'; castBtn.className = '';

  const spread = 0.7 + power*2.2;
  F.bobTarget.set((Math.random()-0.5)*spread + 0.1, 0.06, -2.8 - power*8.2);
  if(F.ready){
    F.flying = true; F.flyT = 0;
    F.flyFrom.copy(F.bobPos);
  }
  fp.biteTimer = clamp((1.3 + Math.random()*2.0) * (0.82 + power*0.35) * (perfect?0.75:1) * tideOfDay(S.day).bite * (bait.bite || 1), 0.5, 4.2);

  if(perfect) $('#fishHint').innerHTML = '🎯 <b style="color:#ffd257">完美抛竿！</b>鱼道正中，品质与隐藏鱼概率大幅提升';
  else if(power > 0.66) $('#fishHint').innerHTML = '🌊 远投深水区，大鱼概率提升';
  else if(power < 0.26) $('#fishHint').innerHTML = '🍃 近岸轻抛，咬钩快但鱼偏小';
  else $('#fishHint').innerHTML = '🎣 标准抛投，落点适中';
  if(bait.id !== 'none') $('#fishHint').innerHTML += ` · 已挂 <b style="color:#9ad8ff">${bait.icon} ${bait.name}</b>`;
}

function startBite(){
  const bait = fp.bait || baitById('none');
  const tide = tideOfDay(S.day);
  const hiddenChance = 0.055 * wx().hidden * tide.hidden * (1 + fp.power*0.5) * (fp.perfect ? 1.6 : 1) * (bait.hidden || 1);
  const hidden = Math.random() < hiddenChance;
  const giant = Math.random() < Math.min(0.65, 0.05 * (1 + S.map*0.12) * tide.giant * (bait.giant || 1));
  const fish = makeFish({
    hidden, giant,
    luck: (fp.perfect ? 0.15 : 0) + (bait.luck || 0),
    perfect: fp.perfect,
    valueMult: (fp.perfect ? 1.18 : 1) * (1 + fp.power*0.22) * tide.value,
    struggleMult: giant ? 1.4 : 1,
  });
  /* 饵料对成鱼的直接修正 */
  if(bait.value && bait.value !== 1) fish.value = Math.max(1, Math.round(fish.value * bait.value));
  if(bait.struggle && bait.struggle !== 1) fish.struggle = +(fish.struggle * bait.struggle).toFixed(1);
  if(bait.id !== 'none') fish.baitName = bait.name;
  fp.fish = fish;

  const atk = rodAtk();
  const ratio = fish.struggle / atk;
  fp.reel = clamp(2.3 * Math.pow(Math.max(ratio, 0.06), 0.45), 0.55, 7.5);
  fp.tRate = clamp((0.10 + 0.30*ratio) * tideOfDay(S.day).tension, 0.075, 0.9);
  fp.tension = 0; fp.charge = 0; fp.overt = 0; fp.started = 0;
  fp.surgeT = 0.9 + Math.random()*1.1;
  $('#chargeWrap').classList.add('on');
  $('#tensionWrap').classList.add('on');
  $('#tensionWrap').classList.remove('surge');
  updateTensionUI();
  fp.state = 'biting'; fp.t = 0;
  $('#centerHoldHint').classList.add('on');
  castBtn.textContent = '收线中…';
  /* v3.0：黄金提竿窗口（0.95s 内轻点/空格；不点会自动普通提竿，不惩罚） */
  fp.hookOpen = true; fp.hookT = 0; fp.hookPos = 0; fp.hookDur = 0.95; fp.hookPerfect = false;
  const hw = $('#hookWrap'); if(hw) hw.classList.add('on');
  const hm = $('#hookMarker'); if(hm) hm.style.left = '0%';
  const hMain = $('#holdMain'), hSub = $('#holdSub');
  if(hMain) hMain.textContent = '⚡ 轻点提竿！';
  if(hSub) hSub.textContent = '看准金色区间 · 完美提竿收线更快、售价 +10%';

  const q = QUALITIES[fish.qi];
  const hintEl = $('#fishHint');
  hintEl.textContent = '';
  if(fish.big){
    hintEl.appendChild(document.createTextNode('🚨 '));
    const bTag = document.createElement('b');
    bTag.className = 'g';
    bTag.textContent = '巨物上钩！';
    hintEl.appendChild(bTag);
    hintEl.appendChild(document.createTextNode(' '));
  }else{
    hintEl.appendChild(document.createTextNode('有鱼上钩！'));
  }
  const nTag = document.createElement('b');
  nTag.style.color = q.color;
  nTag.textContent = fish.hidden ? '？？？' : String(fish.name);
  hintEl.appendChild(nTag);
  if(fish.big){
    hintEl.appendChild(document.createTextNode(' · 挣扎 '));
    hintEl.appendChild(document.createTextNode(String(fish.struggle)));
    hintEl.appendChild(document.createTextNode(' / 你的力量 '));
    hintEl.appendChild(document.createTextNode(String(atk)));
  }else{
    hintEl.appendChild(document.createTextNode('（挣扎 '));
    hintEl.appendChild(document.createTextNode(String(fish.struggle)));
    hintEl.appendChild(document.createTextNode(' / 力量 '));
    hintEl.appendChild(document.createTextNode(String(atk)));
    hintEl.appendChild(document.createTextNode('）'));
  }
  hintEl.appendChild(document.createTextNode(' · '));
  const hTag = document.createElement('b');
  hTag.style.color = '#ffd257';
  hTag.textContent = '在金色区轻点提竿！';
  hintEl.appendChild(hTag);

  if(F.ready){ addRipple(F.bobPos.x, F.bobPos.z, 0.7); }
  hookFx(fish);
}

/* v3.0 黄金提竿：玩家在窗口内轻点（画面 / 空格）→ 判定是否落在金色区间 */
function hookInput(){
  if(fp.state !== 'biting' || !fp.hookOpen) return false;
  const inZone = fp.hookPos >= fp.hookZoneL && fp.hookPos <= fp.hookZoneR;
  resolveHook(inZone ? 1 : 0.5);
  return true;
}
function resolveHook(q){
  if(!fp.hookOpen) return;
  fp.hookOpen = false;
  const hw = $('#hookWrap'); if(hw) hw.classList.remove('on');
  const hMain = $('#holdMain'), hSub = $('#holdSub');
  if(hMain) hMain.textContent = '按住收线';
  if(hSub) hSub.textContent = '张力快满时松开缓释';
  if(q >= 1){
    fp.hookPerfect = true;
    if(fp.fish) fp.fish.hookPerfect = true;
    fp.charge = Math.min(1, fp.charge + 0.10);
    fp.tension = Math.max(0, fp.tension - 0.05);
    S.perfectHooks = (S.perfectHooks|0) + 1;
    banner('🎯 黄金提竿！', 'gold');
    toast('🎯 黄金提竿！收线 ×1.15 · 张力 −8% · 售价 +10%', '#ffd257');
    buzz([16, 28, 18]);
    addSplash(14, 1.1);
    edgeFlash('rgba(255,210,87,.55)', 360);
    $('#fishHint').innerHTML = '🎯 <b style="color:#ffd257">黄金提竿成功！</b> 按住画面收线，张力快满时松手缓释。';
    save();
  }else if(q > 0){
    toast('提竿稍偏，普通上鱼（看准金色区可触发黄金提竿）', '#8fb4e0');
    $('#fishHint').innerHTML = '🐟 已提竿。按住画面收线，张力快满时松手缓释；下次看准金色区轻点可触发黄金提竿。';
  }else{
    $('#fishHint').innerHTML = '🐟 自动提竿（错过提竿窗口，无加成）· 按住画面收线，张力快满时松手缓释。';
  }
}

/* 大鱼反馈：随鱼竿等级差距剧烈变化 */
function hookFx(fish){
  const ratio = fish.struggle / rodAtk();
  const hard = ratio > 1.2, fair = ratio > 0.72, easy = ratio > 0.28;

  if(ratio > 1.9){
    camShake(1.5, 1.2); addSplash(30, 1.7);
    edgeFlash('rgba(255,50,50,.9)', 520);
    banner('竿身发出痛苦的吱嘎声！', 'warn');
    $('#sceneWrap').classList.remove('shake2'); void $('#sceneWrap').offsetWidth;
    $('#sceneWrap').classList.add('shake2'); buzz([28,40,55]);
    setTimeout(()=> $('#sceneWrap').classList.remove('shake2'), 540);
  }else if(hard){
    camShake(1.0, 0.8); addSplash(20, 1.3);
    edgeFlash('rgba(255,90,60,.75)', 420);
    banner('巨物！线绷成了一条直线', 'warn');
    $('#sceneWrap').classList.remove('shake'); void $('#sceneWrap').offsetWidth;
    $('#sceneWrap').classList.add('shake'); buzz(24);
    setTimeout(()=> $('#sceneWrap').classList.remove('shake'), 320);
  }else if(fair){
    camShake(0.55, 0.5); addSplash(12, 1.0);
    edgeFlash('rgba(255,180,80,.45)', 300);
    if(fish.big) banner('大鱼上钩！', 'warn');
  }else if(easy){
    camShake(0.25, 0.3); addSplash(9, 0.8);
    if(fish.big) banner('稳稳吃住！', 'cool');
  }else{
    /* 碾压：鱼竿远强于鱼 */
    camShake(0.15, 0.25); addSplash(34, 2.2);
    edgeFlash('rgba(255,210,87,.65)', 420);
    banner('轰——水面炸开一道白浪！', 'gold');
    F.punch = 1;
  }
}

/* 张力光晕：绿->黄->橙->红 随张力渐变，标注长按区域临界 */
function tensionGlowColor(t){
  const stops=[[0,62,174,90],[0.30,130,200,90],[0.55,255,210,87],[0.70,255,160,50],[0.85,255,90,50],[1,255,59,59]];
  t=clamp(t,0,1);
  let a=stops[0], b=stops[stops.length-1];
  for(let i=0;i<stops.length-1;i++){
    if(t>=stops[i][0] && t<=stops[i+1][0]){ a=stops[i]; b=stops[i+1]; break; }
  }
  const k=(b[0]===a[0])?0:(t-a[0])/(b[0]-a[0]);
  return [ Math.round(a[1]+(b[1]-a[1])*k), Math.round(a[2]+(b[2]-a[2])*k), Math.round(a[3]+(b[3]-a[3])*k) ];
}
function updateTensionGlow(t){
  const el = $('#sceneWrap');
  if(!el) return;
  const c = tensionGlowColor(t);
  const col = 'rgb('+c[0]+','+c[1]+','+c[2]+')';
  const glow = Math.round(6 + t*22);
  el.classList.add('tension-glow');
  el.style.borderColor = col;
  el.style.boxShadow = '0 0 '+glow+'px '+col+', inset 0 0 '+Math.round(glow*0.45)+'px '+col;
}
function clearTensionGlow(){
  const el = $('#sceneWrap');
  if(el){
    el.classList.remove('tension-glow');
    el.style.borderColor = '';
    el.style.boxShadow = '';
  }
  const hint = $('#centerHoldHint');
  if(hint) hint.classList.remove('on');
}
function updateTensionUI(){
  updateTensionGlow(fp.tension);
  const pct = Math.round(fp.tension*100);
  $('#tensionFill').style.width = pct + '%';
  $('#tensionText').textContent = pct + '%';
  const st = $('#tensionState');
  if(fp.tension >= 0.82){ st.textContent = '⚠ 快断了！'; st.className = 'danger'; }
  else if(fp.tension >= 0.6){ st.textContent = '高风险 · 收线×1.6'; st.className = 'warn'; }
  else { st.textContent = '安全'; st.className = ''; }
}

function lineBreak(){
  const f = fp.fish;
  fp.fish = null; fp.state = 'done'; fp.holding = false; fp.hookPerfect = false;
  closeHookUI();
  clearTensionGlow();
  $('#chargeWrap').classList.remove('on');
  $('#tensionWrap').classList.remove('on','surge');
  S.combo = 0;
  toast(`💥 鱼线断了！「${f ? f.name : '大鱼'}」逃走…`, '#ff6b6b');
  camShake(1.2, 0.8);
  edgeFlash('rgba(255,40,40,.7)', 400);
  save(); updateTop();
  setTimeout(()=> fpIdle('tension'), 150);
}

function escapeFish(){
  const f = fp.fish;
  fp.fish = null; fp.state = 'done'; fp.holding = false; fp.hookPerfect = false;
  closeHookUI();
  clearTensionGlow();
  $('#chargeWrap').classList.remove('on');
  $('#tensionWrap').classList.remove('on','surge');
  S.combo = 0;
  toast(`🐟 收线太慢，「${f ? f.name : '大鱼'}」脱钩了…`, '#c94a4a');
  save(); updateTop();
  setTimeout(()=> fpIdle('bite'), 150);
}

function landFish(){
  const fish = fp.fish;
  fp.fish = null; fp.state = 'done'; fp.holding = false;
  closeHookUI();
  clearTensionGlow();
  $('#chargeWrap').classList.remove('on');
  $('#tensionWrap').classList.remove('on','surge');

  S.combo++;
  if(S.combo > S.maxCombo) S.maxCombo = S.combo;
  S.catches++;
  if(fish.giant) S.giants++;
  if(fp.perfect) S.perfects++;
  if(fish.hidden) S.hiddens++;

  const ratio = fish.struggle / rodAtk();
  if(ratio < 0.28){
    camShake(0.5, 0.5); addSplash(26, 2.0); F.punch = 1;
    edgeFlash('rgba(255,210,87,.55)', 460);
    banner('一竿到位！', 'gold');
  }else if(ratio > 1.2){
    camShake(0.9, 0.6); addSplash(16, 1.2);
    edgeFlash('rgba(120,255,180,.5)', 360); buzz(30);
    banner('险胜！差点被它拖下水', 'cool');
  }else{
    addSplash(10, 1.0);
  }

  toast(`上钩！连击 ×${S.combo}${fish.big ? '　🚨 巨物' : ''}`, '#5cd65c');
  if(F.ready) addRipple(F.bobPos.x, F.bobPos.z, 0.9);
  updateCommission({ qi:fish.qi, perfect:fp.perfect, combo:S.combo, giant:fish.giant });
  save(); updateTop();
  setTimeout(()=>{ showCatch(fish); }, 420);
}

function updateFP(dt){
  if(fp.charging){
    fp.t += dt;
    const period = Math.PI*2/1.75;
    if(fp.t >= period) fp.t -= period;
    fp.power = (Math.sin(fp.t*1.75 - Math.PI/2) + 1)/2;
    $('#powerFill').style.width = Math.round(fp.power*100) + '%';
    $('#powerText').textContent = Math.round(fp.power*100) + '%';
    return;
  }
  if(fp.state === 'casting'){
    fp.t += dt;
    if(fp.t > 0.62){
      fp.state = 'waiting'; fp.t = 0;
      castBtn.textContent = '等待咬钩…';
      $('#fishHint').innerHTML = '静静等待… 留意浮标的动静';
    }
    return;
  }
  if(fp.state === 'waiting'){
    fp.t += dt;
    if(fp.t >= fp.biteTimer) startBite();
    return;
  }
  if(fp.state === 'biting'){
    fp.t += dt;
    /* 提竿窗口：只推进提竿游标，不结算收线与张力 */
    if(fp.hookOpen){
      fp.hookT += dt;
      fp.hookPos = clamp(fp.hookT / fp.hookDur, 0, 1);
      const hm = $('#hookMarker'); if(hm) hm.style.left = (fp.hookPos * 100) + '%';
      if(fp.hookT >= fp.hookDur) resolveHook(0);
      return;
    }
    const risky = fp.tension >= 0.6;
    if(fp.holding){
      fp.charge = clamp(fp.charge + dt/fp.reel*(risky?1.6:1)*(fp.hookPerfect?1.15:1), 0, 1);
      fp.tension = clamp(fp.tension + dt*fp.tRate*(risky?0.96:1)*(fp.hookPerfect?0.92:1), 0, 1);
      fp.started = 1;
    }else{
      fp.charge = clamp(fp.charge - dt*0.12, 0, 1);
      fp.tension = clamp(fp.tension - dt*0.95, 0, 1);
    }
    $('#chargeFill').style.width = (fp.charge*100) + '%';
    updateTensionUI();

    fp.surgeT -= dt;
    if(fp.surgeT <= 0){
      const ratio = fp.fish ? fp.fish.struggle/rodAtk() : 0.5;
      fp.surgeT = 0.9 + Math.random()*1.6;
      fp.tension = clamp(fp.tension + 0.05 + 0.09*ratio, 0, 1);
      $('#tensionWrap').classList.add('surge');
      setTimeout(()=> $('#tensionWrap').classList.remove('surge'), 280);
      addRipple(F.bobPos.x, F.bobPos.z, 0.4);
    }
    if(fp.tension >= 0.985){
      fp.overt += dt;
      if(fp.overt > 0.4){ lineBreak(); return; }
    }else fp.overt = 0;

    if(fp.t > 11 && !fp.started){ escapeFish(); return; }
    if(fp.charge >= 1){ landFish(); return; }
  }
}
/* =====================================================================
   9. 上鱼弹窗
   ===================================================================== */
function comboBonus(){
  return 1 + Math.min(0.6, Math.floor(Math.max(0, S.combo-1)/3) * 0.12);
}
function fishGain(fish){
  /* 连击加成 × 黄金提竿加成（售价 +10%） */
  const hookMul = fish && fish.hookPerfect ? 1.10 : 1;
  return Math.max(1, Math.round(fish.value * comboBonus() * hookMul));
}

/* 找到可以收容该鱼的展缸：前 5 缸对应海域，第 6 缸收变异种 */
function tankForFish(fish){
  const idx = fish.hidden ? 5 : Math.min(4, fish.mapIdx);
  return idx;
}
function tankName(i){
  if(i < 5) return MAPS[i].name + ' 展缸';
  if(i === 5) return '变异池';
  return 'BOSS 陈列缸';
}

function showCatch(fish){
  catchOpen = true;
  const q = QUALITIES[fish.qi];
  const gain = fishGain(fish);

  $('#catchName').textContent = `${fish.hidden?'✦ ':''}${fish.name}${fish.hidden?' ✦':''}`;
  $('#catchName').style.color = q.color;
  $('#catchSub').textContent = `${fish.hidden ? '★ 变异隐藏种 ★ · ' : ''}${MAPS[fish.mapIdx].name}`;
  $('#catchRows').innerHTML = `
    <div class="dlg-row"><span>品质</span><b style="color:${q.color}">${q.name}${fish.giant?' · 🚨巨物':''}</b></div>
    <div class="dlg-row"><span>重量</span><b>${fish.weight.toFixed(2)} kg</b></div>
    <div class="dlg-row"><span>挣扎强度</span><b>${fish.struggle}</b></div>
    <div class="dlg-row"><span>连击加成</span><b style="color:#ffb036">×${comboBonus().toFixed(2)}（${S.combo} 连）</b></div>
    ${fish.hookPerfect ? `<div class="dlg-row"><span>🎯 黄金提竿</span><b style="color:#ffd257">售价 ×1.10</b></div>` : ''}
    ${fish.baitName ? `<div class="dlg-row"><span>🧪 饵料</span><b style="color:#9ad8ff">${fish.baitName}</b></div>` : ''}
    <div class="dlg-row"><span>售价</span><b style="color:#ffd257">${fmt(gain)} 💰</b></div>
  `;

  /* 图鉴记录 */
  recCodex(fish);

  const btn = $('#catchTake');
  btn.textContent = `卖出 · +${fmt(gain)} 💰`;
  btn.onclick = ()=>{
    S.coins += gain;
    S.totalEarned += gain;
    S.fame += fameFromFish(fish);
    toast(`卖出 ${fish.name} +${fmt(gain)} 💰`, '#ffd257');
    closeCatch();
  };

  /* 放入水族馆：容量随该缸的扩建等级提升（4 → 12） */
  const ti = tankForFish(fish);
  const tank = S.aqua[ti];
  const capT = tankCap(ti);
  const kb = $('#catchKeep');
  const full = tank.length >= capT;
  kb.textContent = full ? `${tankName(ti)} 已满（先去展缸取出或扩容）` : `放入 ${tankName(ti)}（${tank.length}/${capT}）`;
  kb.disabled = full;
  kb.onclick = ()=>{
    if(tank.length >= capT) return;
    tank.push(fish);
    S.fame += fameFromFish(fish);
    toast(`已放入 ${tankName(ti)}`, '#9ad8ff');
    closeCatch();
  };

  $('#catchOverlay').classList.remove('hidden');
  showCatchFish(fish, false);
  renderAqua();
}

function closeCatch(){
  catchOpen = false;
  $('#catchOverlay').classList.add('hidden');
  save();
  updateTop();
  renderUp();
  renderAqua();
  renderCodex();
  renderAch();
  fpIdle();
}

/* =====================================================================
   10. 黑杰克 BOSS 战
   ===================================================================== */
const SUITS = ['♠','♥','♦','♣'];
const RANKS = ['A','2','3','4','5','6','7','8','9','10','J','Q','K'];
function cardVal(c){ return c.r === 'A' ? 11 : (c.r === 'J' || c.r === 'Q' || c.r === 'K') ? 10 : +c.r; }
function isBJ(cards){ return cards.length === 2 && cards.some(c=>c.r==='A') && cards.some(c=>cardVal(c)===10 && c.r!=='A'); }

function handValue(cards, aMode){
  let total = 0, aces = 0;
  for(const c of cards){ total += cardVal(c); if(c.r === 'A') aces++; }
  while(total > 21 && aces > 0){ total -= 10; aces--; }
  if(!aces) return { total, soft:false };
  if(aMode === 'low') return { total: total - 10, soft:false };
  if(aMode === 'high') return { total, soft:true };
  return { total, soft:true };
}

const BJ = {
  on:false, mapIdx:0, bossIdx:0, boss:null, bossId:'', hp:0, hpMax:0,
  hearts:3, deck:[], dealer:[], hands:[], active:0, hole:true,
  phase:'idle', raised:false, seat:0, seenHigh:0, skill:{}, luckyHit:false,
  peekText:'', log:'', resultLines:[], gained:0,
};

function buildDeck(){
  const d = [];
  for(let k=0;k<6;k++) for(let s=0;s<4;s++) for(const r of RANKS) d.push({ r, s });
  for(let i=d.length-1;i>0;i--){
    const j = Math.floor(Math.random()*(i+1));
    const t = d[i]; d[i] = d[j]; d[j] = t;
  }
  return d;
}
function draw(){
  if(BJ.deck.length < 24) BJ.deck = buildDeck();
  const c = BJ.deck.pop();
  if(cardVal(c) === 10) BJ.seenHigh++;
  return c;
}

function currentBossIdx(){
  const mi = S.map;
  if(!S.bossDead[mi+'-0']) return 0;
  if(!S.bossDead[mi+'-1']) return 1;
  return -1;
}
/* 下一次神秘海域出现的天数 */
function nextSeaDay(){
  const d = S.day;
  return Math.ceil(d / SEA_EVERY) * SEA_EVERY;
}

function bjEnter(bossIdx){
  if(bossIdx < 0) return;
  const mi = S.map;
  const b = BOSSES[mi][bossIdx];
  const id = mi + '-' + bossIdx;
  BJ.on = true; BJ.mapIdx = mi; BJ.bossIdx = bossIdx; BJ.boss = b; BJ.bossId = id;
  BJ.hpMax = b.hp;
  /* 每次进入都是满血；顺带清掉旧版本可能残留的伤害记录 */
  S.bossDmg[id] = 0;
  BJ.hp = b.hp;
  BJ.hearts = 3; BJ.deck = buildDeck(); BJ.seenHigh = 0;
  /* 技能冷却时间 = 一局：整场 BOSS 战只发一次配额，离开海域后再进入才恢复 */
  BJ.skill = { peek:1, soft:1, predict:2, split:1, aFlip:2 };
  BJ.skillMax = { peek:1, soft:1, predict:2, split:1, aFlip:2 };
  BJ.log = ''; BJ.resultLines = []; BJ.gained = 0; BJ.seat = 0;
  S.seaVisits++;
  $('#bjOverlay').classList.remove('hidden');
  spawnClowns();
  ensureBossView();
  buildBossModel();
  bjStartRound();
}

function buildBossModel(){
  if(!BV.ready) return;
  while(BV.holder.children.length){
    const c = BV.holder.children[0];
    BV.holder.remove(c);
    disposeGroup(c);
  }
  const m = buildHorrorBoss(BJ.boss, BJ.mapIdx, BJ.mapIdx*2 + BJ.bossIdx);
  m.scale.setScalar(0.86);
  BV.holder.add(m);
  BV.cur = m;
  /* 依地图调整压迫感：越深的海域越贴近镜头 */
  BV.camera.position.z = 3.7 - BJ.mapIdx * 0.08;
  BV.camera.lookAt(0, 0.03, 0);
}

function bjStartRound(){
  if(BJ.hp <= 0 || BJ.hearts <= 0) return;
  BJ.phase = 'play';
  BJ.raised = false; BJ.hole = true; BJ.luckyHit = false;
  /* 技能配额整局有效，不随每手重置 */
  BJ.peekText = '';
  BJ.resultLines = [];
  BJ.gained = 0;

  let p = [draw(), draw()];
  const d = [draw(), draw()];

  /* 保底手牌 */
  if(hasSkill('floor12')){
    let guard = 0;
    while(handValue(p).total < 12 && guard++ < 12){
      p = [p[0], draw()];
    }
  }
  /* 幸运黑杰克 */
  if(hasSkill('luckyBJ') && Math.random() < 0.25){
    p = [{ r:'A', s: Math.floor(Math.random()*4) }, { r:'10', s: Math.floor(Math.random()*4) }];
    BJ.luckyHit = true;
    BJ.log = '🍀 幸运黑杰克触发！开局直接拿到 A + 10';
  }else{
    BJ.log = '你的手牌已发好，要牌还是停牌？';
  }

  BJ.hands = [{ cards:p, doubled:false, done:false, aMode:null, split:false }];
  BJ.dealer = d; BJ.active = 0;

  if(isBJ(p) || isBJ(d)){ bjResolve(); return; }
  renderBJ();
}

function bjActiveHand(){ return BJ.hands[BJ.active]; }

function bjHit(){
  if(BJ.phase !== 'play') return;
  const h = bjActiveHand();
  if(!h || h.done) return;
  h.cards.push(draw());
  const v = handValue(h.cards, h.aMode).total;
  if(v > 21){
    if(hasSkill('soft') && BJ.skill.soft > 0 && Math.random() < 0.15){
      BJ.skill.soft--;
      h.cards.pop();
      BJ.log = '🌀 缓手发动！这次爆牌被抵消，点数保留在 ' + handValue(h.cards, h.aMode).total;
    }else{
      h.done = true; h.bust = true;
      BJ.log = '💥 爆牌！' + v + ' 点，这一手输了';
      bjNextHand();
    }
  }else if(v === 21){
    h.done = true;
    BJ.log = '21 点！自动停牌';
    bjNextHand();
  }else{
    BJ.log = '要了一张，当前 ' + v + ' 点';
  }
  renderBJ();
}

function bjStand(){
  if(BJ.phase !== 'play') return;
  const h = bjActiveHand();
  if(!h || h.done) return;
  h.done = true;
  BJ.log = '停牌 · ' + handValue(h.cards, h.aMode).total + ' 点';
  bjNextHand();
  renderBJ();
}

function bjDouble(){
  if(BJ.phase !== 'play') return;
  const h = bjActiveHand();
  if(!h || h.done || h.cards.length !== 2) return;
  h.doubled = true;
  h.cards.push(draw());
  h.done = true;
  const v = handValue(h.cards, h.aMode).total;
  BJ.log = '加倍！再抽一张 → ' + v + ' 点' + (v > 21 ? '（爆牌）' : '') + '，本手伤害 ×2';
  bjNextHand();
  renderBJ();
}

function bjRaise(){
  if(BJ.phase !== 'play' || BJ.raised) return;
  if(BJ.hearts < 2){ toast('只剩一条心，无法加注', '#c94a4a'); return; }
  BJ.raised = true;
  BJ.log = '🔥 加注！本手伤害 ×2，但输了要扣 2 条心';
  renderBJ();
}

function bjNextHand(){
  BJ.active++;
  if(BJ.active >= BJ.hands.length){ bjResolve(); return; }
  const h = bjActiveHand();
  if(h.done){ bjNextHand(); }
}

function bjDealerPlay(){
  let guard = 0;
  const standAt = hasSkill('dealer18') ? 18 : 17;
  while(guard++ < 14){
    const t = handValue(BJ.dealer).total;
    if(t >= 21) break;
    if(t >= standAt) break;
    const c = draw();
    BJ.dealer.push(c);
    if(hasSkill('steady')){
      const t2 = handValue(BJ.dealer).total;
      if((t2 === 20 || t2 === 21) && Math.random() < 0.4){
        BJ.dealer.pop();
        BJ.dealer.push(draw());
      }
    }
  }
}

/* 伤害：鱼竿基础伤害 + 鱼竿基础伤害 × (21 − 赢的点数) × 0.1 */
function bjDamageOf(pv){
  const pt = Math.min(21, pv);
  return rodAtk() * (1 + 0.1 * (21 - pt));
}

function bjResolve(){
  BJ.hole = false;
  bjDealerPlay();
  const dv = handValue(BJ.dealer).total;
  const dBJ = isBJ(BJ.dealer);

  let totalDmg = 0, lostHearts = 0;
  const lines = [];

  for(const h of BJ.hands){
    const pv = handValue(h.cards, h.aMode).total;
    const bust = pv > 21;
    const pBJ = isBJ(h.cards);
    let res;
    if(bust) res = 'lose';
    else if(pBJ && !dBJ) res = 'win';
    else if(dBJ && !pBJ) res = 'lose';
    else if(dBJ && pBJ) res = 'push';
    else if(dv > 21) res = 'win';
    else if(pv > dv) res = 'win';
    else if(pv === dv) res = 'push';
    else res = 'lose';

    if(res === 'win'){
      let dmg = bjDamageOf(pv);
      if(h.doubled) dmg *= 2;
      if(BJ.raised) dmg *= 2;
      if(pBJ && hasSkill('luckyBJ') && !BJ.luckyHit) dmg *= 1.5;
      if(h.split) dmg *= 1.15;
      dmg = Math.max(1, Math.round(dmg));
      totalDmg += dmg;
      const mult = (1 + 0.1*(21 - Math.min(21, pv))).toFixed(1);
      lines.push(`<b style="color:#8ee36b">✔ 赢</b> 你 ${pv} · 庄家 ${dv} → 伤害 <b>${fmt(dmg)}</b> <span style="color:#6b7d96">(×${mult})</span>`);
    }else if(res === 'lose'){
      const lose = BJ.raised ? 2 : 1;
      lostHearts += lose;
      lines.push(`<b style="color:#ff6b6b">✘ 输</b> ${bust?'爆牌 ':''}你 ${pv} · 庄家 ${dv} → 扣 ${lose} 心`);
    }else{
      lines.push(`<b style="color:#ffd257">＝ 平</b> 你 ${pv} · 庄家 ${dv} → 不扣心`);
    }
  }

  BJ.resultLines = lines;
  if(totalDmg > 0){
    bjDamage(totalDmg);
    popDamage(totalDmg);
  }
  if(lostHearts > 0){
    BJ.hearts = Math.max(0, BJ.hearts - lostHearts);
    camShakeBoss();
  }

  if(BJ.hp <= 0){ bjEnd(true); return; }
  if(BJ.hearts <= 0){ bjEnd(false); return; }
  BJ.phase = 'result';
  renderBJ();
}

function BJ_bossMax(){ return BOSSES[BJ.mapIdx][BJ.bossIdx].hp; }
function bjDamage(n){
  BJ.hp = Math.max(0, BJ.hp - n);
  S.bossDmg[BJ.bossId] = Math.min(BJ_bossMax(), BJ.hpMax - BJ.hp);
  save();
}
function popDamage(n){
  buzz(35); shakeUI('.bj-wrap', 260);
  const el = document.createElement('div');
  el.className = 'dmg-pop';
  el.textContent = '-' + fmt(n);
  document.body.appendChild(el);
  setTimeout(()=> el.remove(), 950);
}
function camShakeBoss(){
  const w = document.querySelector('.bj-wrap');
  if(!w) return;
  w.animate([{transform:'translateX(0)'},{transform:'translateX(-6px)'},{transform:'translateX(6px)'},{transform:'translateX(0)'}], {duration:260});
  buzz([40,30,60]);
}

function bjEnd(win){
  BJ.phase = 'over';
  if(win){
    S.bossDead[BJ.bossId] = true;
    S.bossDmg[BJ.bossId] = BJ.hpMax;
    const b = BJ.boss;
    const reward = b.reward || Math.round(b.hp * 8);
    S.coins += reward;
    S.totalEarned += reward;
    S.fame += 60 + BJ.mapIdx * 40;
    BJ.gained = reward;

    /* BOSS 标本入缸 */
    const spec = {
      name: b.n, mapIdx: BJ.mapIdx, bossIdx: BJ.bossIdx,
      qi: 4, value: Math.round(Math.min(reward * 0.18, 260000)),
      codexSeed: hashStr(b.n + '|boss'), seed: hashStr(b.n + '|boss'),
      isBoss: true,
    };
    S.bossTank.push(spec);
    if(S.bossTank.length > tankCap(6)) S.bossTank.shift();

    if(BJ.bossIdx === 0){
      BJ.log = `☠ ${b.n} 被击溃！掠夺 <b>${fmt(reward)}</b> 💰<br><br>
        「<b style="color:#c8b8f0">海域变得平静了些许，但我总感到没那么简单</b>」<br>
        <span style="color:#ff8a5c">更深处的第二个 BOSS 已在这片海域苏醒…</span><br>
        <span style="color:#8ee36b">标本已送入 BOSS 陈列缸</span>`;
      banner('海域变得平静了些许…', 'cool');
      toast('海域变得平静了些许，但我总感到没那么简单', '#c06bf0');
    }else{
      BJ.log = `☠ ${b.n} 被击溃！掠夺 <b>${fmt(reward)}</b> 💰<br><br>
        <b style="color:#8ee36b">${MAPS[BJ.mapIdx].name} 的变异种已全部清除。</b><br>
        <span style="color:#8ee36b">标本已送入 BOSS 陈列缸</span>`;
      banner('海域彻底平静', 'gold');
    }
    edgeFlash('rgba(255,210,87,.8)', 900); buzz([60,40,60,40,90]); shakeUI('.bj-wrap', 520);
    save();
  }else{
    S.bossDmg[BJ.bossId] = 0;
    BJ.hp = BJ.hpMax;
    BJ.log = '💀 三条心全部耗尽，你被拖回了浅滩…<br><span style="color:#8fa2ba">BOSS 已满血恢复 —— 5 天后再来时，它将以完整状态迎接你。</span>';
    edgeFlash('rgba(255,40,40,.9)', 900); buzz([90,60,120]); shakeUI('.bj-wrap', 520);
    save();
  }
  renderBJ();
  updateTop(); renderUp(); renderAqua(); renderAch();
}

function bjLeave(){
  if(BJ.on && BJ.phase !== 'over' && BJ.bossId){
    S.bossDmg[BJ.bossId] = 0;
    BJ.hp = BJ.hpMax;
    toast('撤退 · BOSS 会满血恢复，下次从满血开始', '#8fb4e0');
  }
  $('#bjOverlay').classList.add('hidden');
  BJ.on = false;
  save(); updateTop(); renderUp(); renderAqua(); fpIdle();
}

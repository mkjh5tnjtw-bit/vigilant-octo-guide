/* =====================================================================
   写实场景层 — 每片海域独立写实场景（map-scenes.js · v2.3 精模 + 分形贴图）
   ---------------------------------------------------------------------
   按 5 张地图的名字 / 主题分别构建专属场景：
     0 晨曦小溪：鹅卵石浅滩 / 巨石 / 木栈桥 / 芦苇荡 / 野花 / 晨雾 / 金色尘埃
     1 迷雾湖泊：分形枯树（弯曲主干+根盘+多级分枝）/ 荷叶睡莲 / 旧木桩 / 层雾 / 水汽
     2 珊瑚浅滩：鹿角珊瑚（弯曲双段枝+枝尖）/ 脑纹珊瑚 / 海草 / 沙洲椰树 / 柔光柱 / 浮游微光
     3 深蓝海域：岩石暗礁群（3 种噪声侵蚀岩体）/ 闪灯浮标 / 货轮剪影 / 灯塔 / 海鸟 / 星点
     4 熔岩深渊：玄武岩柱（熔缝自发光）/ 流动熔岩池瀑 / 火山锥 / 火星与灰烬
   贴图全部为逐像素可无缝平铺的分形噪声（pixTex + 周期值噪声 + fBm），
   岩石 / 树皮 / 木头 / 珊瑚 / 沙 / 玄武岩均配 bumpMap 凹凸光照。
   非侵入：包装 applyLook（切图时重建）与 REAL.onScene（首次构建），
   每帧动画只注册一次；重建时彻底 dispose 旧对象；共享贴图走缓存。
   开关：REAL.setEnabled(false) 恢复原画面。
   ===================================================================== */
(function () {
  'use strict';
  if (!window.REAL || typeof THREE === 'undefined') return;

  var S_ = { F: null, scene: null, idx: -1, group: null, anims: [], frameHooked: false };

  /* ---------------- 每张地图的光照 / 天空 / 水体参数 ---------------- */
  var CFG = [
    { /* 0 晨曦小溪：清晨暖金，清透 */
      sun: 0xffd8a6, sunI: 1.35, hemiSky: 0xd6e9f6, hemiGnd: 0x6d7a4c, hemiI: 0.72,
      fog: 0xdfeae7, fogD: 0.008, top: 0x5fb2ea, bot: 0xfff0cd, sunCol: 0xffe0b0,
      shallow: 0x4db3ae, deep: 0x1a6288, wsun: 0xffdca0, wfogD: 0.0105, ground: 0x6b8f4e
    },
    { /* 1 迷雾湖泊：冷灰蓝，浓雾 */
      sun: 0xb7c6d6, sunI: 0.78, hemiSky: 0xa9bccd, hemiGnd: 0x35413c, hemiI: 0.68,
      fog: 0xc9d4dd, fogD: 0.030, top: 0x9fb0c2, bot: 0xe2e8ee, sunCol: 0xcdd6e0,
      shallow: 0x5a8296, deep: 0x1e3d4c, wsun: 0xc8d8e2, wfogD: 0.030, ground: 0x3f5244
    },
    { /* 2 珊瑚浅滩：热带明亮，青绿透明 */
      sun: 0xfff1cf, sunI: 1.45, hemiSky: 0xcdf1ff, hemiGnd: 0x7c8760, hemiI: 0.82,
      fog: 0xe0f4f0, fogD: 0.0085, top: 0x4fb8ef, bot: 0xfff8e2, sunCol: 0xfff6dc,
      shallow: 0x2cb9b4, deep: 0x0b6a80, wsun: 0xfff2c0, wfogD: 0.0095, ground: 0xe8d7b0
    },
    { /* 3 深蓝海域：黄昏远洋，暖橙地平线 */
      sun: 0xffc07c, sunI: 1.15, hemiSky: 0x7f9dc6, hemiGnd: 0x152232, hemiI: 0.74,
      fog: 0x8da6c2, fogD: 0.0078, top: 0x2d4f88, bot: 0xe8b48a, sunCol: 0xffc78a,
      shallow: 0x1f4f8f, deep: 0x0a2244, wsun: 0xffd0a0, wfogD: 0.0078, ground: 0x1c2c44
    },
    { /* 4 熔岩深渊：暗红火山，炽热 */
      sun: 0xff6a30, sunI: 1.50, hemiSky: 0x6a3220, hemiGnd: 0x180a08, hemiI: 0.80,
      fog: 0x3a1710, fogD: 0.012, top: 0x1c0f0e, bot: 0x8a2c12, sunCol: 0xff7a3a,
      shallow: 0xc94b1a, deep: 0x511004, wsun: 0xffa050, wfogD: 0.012, ground: 0x2a120c
    }
  ];

  /* ---------------- 通用工具 ---------------- */
  function anim(fn) { S_.anims.push(fn); }

  var _up = new THREE.Vector3(0, 1, 0), _v = new THREE.Vector3(), _q = new THREE.Quaternion();

  /* ---------------- 分形噪声 / 可平铺像素贴图 ---------------- */
  function hash(x, y, s) {
    var n = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453;
    return n - Math.floor(n);
  }
  function pnoise(x, y, px, py, s) {
    var xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    var u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    var x0 = ((xi % px) + px) % px, x1 = (x0 + 1) % px;
    var y0 = ((yi % py) + py) % py, y1 = (y0 + 1) % py;
    var a = hash(x0, y0, s), b = hash(x1, y0, s), c = hash(x0, y1, s), d = hash(x1, y1, s);
    var ab = a + (b - a) * u, cd = c + (d - c) * u;
    return ab + (cd - ab) * v;
  }
  function fbm(u, v, px, py, oct, s, gain) {
    var sum = 0, amp = 0.5, norm = 0;
    for (var i = 0; i < oct; i++) {
      sum += amp * pnoise(u * px, v * py, px, py, s + i * 13.1);
      norm += amp; amp *= (gain == null ? 0.5 : gain); px *= 2; py *= 2;
    }
    return sum / norm;
  }
  function clamp01(x) { return x < 0 ? 0 : (x > 1 ? 1 : x); }
  function sstep(a, b, x) { var t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); }
  function mixc(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }

  function pixTex(w, h, fn) {
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    var ctx = c.getContext('2d');
    var img = ctx.createImageData(w, h), d = img.data;
    for (var y = 0; y < h; y++) {
      for (var x = 0; x < w; x++) {
        var o = (y * w + x) * 4;
        var col = fn(x / w, y / h);
        d[o] = col[0] < 0 ? 0 : (col[0] > 255 ? 255 : col[0]);
        d[o + 1] = col[1] < 0 ? 0 : (col[1] > 255 ? 255 : col[1]);
        d[o + 2] = col[2] < 0 ? 0 : (col[2] > 255 ? 255 : col[2]);
        d[o + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    var t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
    return t;
  }

  /* 贴图缓存：重建场景时不重复生成、不随 dispose 释放 */
  var _texCache = {};
  function cachedTex(name, make) {
    if (!_texCache[name]) {
      var t = make();
      t.__shared = true;
      _texCache[name] = t;
    }
    return _texCache[name];
  }

  /* 岩石：多尺度 fBm 斑驳 + 脊状裂纹 + 细颗粒 + 冷暖矿物色差 */
  function rockTex() {
    return pixTex(160, 160, function (u, v) {
      var n = fbm(u, v, 4, 4, 5, 11);
      var ridge = 1 - Math.abs(fbm(u, v, 6, 6, 4, 23) * 2 - 1);
      var crack = Math.pow(clamp01(ridge), 7);
      var grain = (hash(Math.floor(u * 160), Math.floor(v * 160), 5) - 0.5) * 16;
      var warm = fbm(u, v, 3, 3, 3, 41) - 0.5;
      var l = 112 + n * 74 - crack * 58 + grain;
      return [l + warm * 16, l + warm * 6, l - warm * 10];
    });
  }

  /* 树皮：纵向沟壑 + 横向裂纹 + 苔藓斑 + 树节 */
  function barkTex() {
    return pixTex(96, 160, function (u, v) {
      var furrow = fbm(u, v, 7, 2, 5, 71);
      var ridge = 1 - Math.abs(fbm(u, v, 5, 1.5, 4, 83) * 2 - 1);
      var crack = Math.pow(clamp01(ridge), 5);
      var grain = (hash(Math.floor(u * 96), Math.floor(v * 160), 9) - 0.5) * 12;
      var l = 78 + furrow * 74 - crack * 46 + grain;
      var moss = sstep(0.55, 0.78, fbm(u, v, 4, 4, 4, 97));
      var col = [l * 0.92, l * 0.84, l * 0.76];
      return mixc(col, [l * 0.62, l * 0.78, l * 0.50], moss * 0.55);
    });
  }

  /* 木头：沿板长方向的细密木纹 + 年轮色带 */
  function woodTex() {
    return pixTex(128, 64, function (u, v) {
      var g = fbm(u, v, 2, 12, 5, 91);
      var ring = 0.5 + 0.5 * Math.sin((v * 9 + fbm(u, v, 3, 4, 3, 105) * 1.6) * 6.2832);
      var l = 62 + g * 58 + ring * 16;
      return [l * 1.10, l * 0.82, l * 0.58];
    });
  }

  /* 沙：细颗粒 + 风成波纹 */
  function sandTex() {
    return pixTex(128, 128, function (u, v) {
      var ripple = Math.sin((v * 7 + fbm(u, v, 3, 3, 3, 131) * 0.28) * 6.2832);
      var n = fbm(u, v, 6, 6, 4, 141);
      var grain = (hash(Math.floor(u * 128), Math.floor(v * 128), 17) - 0.5) * 18;
      var l = 196 + ripple * 12 + n * 26 + grain;
      return [l + 8, l, l - 28];
    });
  }

  /* 珊瑚：孔洞虫室 + 钙质纹理 */
  function coralTex() {
    return pixTex(128, 128, function (u, v) {
      var cells = fbm(u, v, 9, 9, 4, 153);
      var hole = sstep(0.56, 0.72, cells);
      var wall = sstep(0.42, 0.56, cells) * (1 - hole);
      var n = fbm(u, v, 4, 4, 4, 167);
      var l = 176 + wall * 52 - hole * 104 + n * 40;
      return [l + 10, l, l - 6];
    });
  }

  /* 玄武岩：暗色岩体 + 柱状节理裂纹 + 熔缝余烬 */
  function basaltTex() {
    return pixTex(128, 128, function (u, v) {
      var n = fbm(u, v, 4, 4, 5, 181);
      var crack = Math.pow(clamp01(1 - Math.abs(fbm(u, v, 3, 6, 4, 191) * 2 - 1)), 8);
      var grain = (hash(Math.floor(u * 128), Math.floor(v * 128), 19) - 0.5) * 14;
      var l = 88 + n * 52 - crack * 44 + grain;
      var seam = Math.pow(clamp01(1 - Math.abs(fbm(u, v, 4, 4, 3, 197) * 2 - 1)), 14);
      return [l + seam * 150, l + seam * 52 + 6, l + seam * 14];
    });
  }

  /* 熔岩：暗壳板块 + 发光裂隙（冷壳包裹炽热岩浆） */
  function lavaTex() {
    var t = pixTex(128, 128, function (u, v) {
      var warp = fbm(u, v, 3, 3, 3, 211) * 0.30;
      var cell = Math.abs(fbm(u + warp, v + warp, 4, 4, 4, 223) * 2 - 1);
      var vein = Math.pow(1 - cell, 3.0);
      var hot = Math.pow(1 - cell, 9);
      var crust = fbm(u, v, 8, 8, 3, 229);
      return [
        38 + crust * 30 + vein * 200 + hot * 140,
        12 + crust * 10 + vein * 92 + hot * 140,
        6 + vein * 24 + hot * 58
      ];
    });
    t.repeat.set(2, 2);
    return t;
  }

  /* ---------------- 通用材质 ---------------- */
  function stdMat(tex, color, rough, bump) {
    var m = new THREE.MeshStandardMaterial({
      map: tex, color: color == null ? 0xffffff : color,
      roughness: rough == null ? 0.85 : rough
    });
    if (bump) { m.bumpMap = tex; m.bumpScale = bump; }
    return m;
  }

  /* 粒子 / 海鸟共用软点贴图（共享，不随重建释放） */
  var _dot = null;
  function dotTex() {
    if (_dot) return _dot;
    _dot = new THREE.CanvasTexture((function () {
      var c = document.createElement('canvas'); c.width = c.height = 64;
      var ctx = c.getContext('2d'), s = 64;
      var g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.35, 'rgba(255,255,255,0.6)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, s, s);
      return c;
    })());
    _dot.__shared = true;
    return _dot;
  }

  function mistTex() {
    var c = document.createElement('canvas'); c.width = 256; c.height = 128;
    var x = c.getContext('2d');
    var g = x.createRadialGradient(128, 64, 0, 128, 64, 128);
    g.addColorStop(0, 'rgba(255,255,255,0.55)');
    g.addColorStop(0.55, 'rgba(255,255,255,0.22)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 256, 128);
    var t = new THREE.CanvasTexture(c); return t;
  }

  function shaftTex() {
    var c = document.createElement('canvas'); c.width = 96; c.height = 256;
    var x = c.getContext('2d');
    var g = x.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, 'rgba(255,246,204,0.42)');
    g.addColorStop(0.55, 'rgba(255,246,204,0.13)');
    g.addColorStop(1, 'rgba(255,246,204,0)');
    x.fillStyle = g; x.fillRect(0, 0, 96, 256);
    x.globalCompositeOperation = 'destination-in';
    var gh = x.createLinearGradient(0, 0, 96, 0);
    gh.addColorStop(0, 'rgba(0,0,0,0)');
    gh.addColorStop(0.30, 'rgba(0,0,0,0.55)');
    gh.addColorStop(0.5, 'rgba(0,0,0,1)');
    gh.addColorStop(0.70, 'rgba(0,0,0,0.55)');
    gh.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = gh; x.fillRect(0, 0, 96, 256);
    return new THREE.CanvasTexture(c);
  }

  /* ---------------- 实例化 / 粒子 / 几何助手 ---------------- */
  function imesh(geo, material, list) {
    var n = list.length;
    var im = new THREE.InstancedMesh(geo, material, n);
    var m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), sc = new THREE.Vector3();
    for (var i = 0; i < n; i++) {
      var o = list[i];
      if (o.q) q.copy(o.q);
      else { e.set(o.rx || 0, o.ry || 0, o.rz || 0); q.setFromEuler(e); }
      p.set(o.x || 0, o.y || 0, o.z || 0);
      sc.set(o.sx == null ? 1 : o.sx, o.sy == null ? 1 : o.sy, o.sz == null ? 1 : o.sz);
      m4.compose(p, q, sc); im.setMatrixAt(i, m4);
      if (o.c != null) im.setColorAt(i, new THREE.Color(o.c));
    }
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    return im;
  }

  /* 两点之间的锥形枝段（用于树干/树枝/珊瑚枝/芦苇） */
  function segPush(list, ax, ay, az, bx, by, bz, rad, c) {
    _v.set(bx - ax, by - ay, bz - az);
    var len = _v.length();
    if (len < 1e-4) return;
    _v.normalize();
    _q.setFromUnitVectors(_up, _v);
    var o = { x: (ax + bx) / 2, y: (ay + by) / 2, z: (az + bz) / 2, q: _q.clone(), sx: rad, sy: len, sz: rad };
    if (c != null) o.c = c;
    list.push(o);
  }

  /* 从基点沿方向伸出的锥尖（穗 / 枝尖） */
  function tipPush(list, x, y, z, dx, dy, dz, rad, len, c) {
    _v.set(dx, dy, dz).normalize();
    _q.setFromUnitVectors(_up, _v);
    var o = {
      x: x + _v.x * len * 0.5, y: y + _v.y * len * 0.5, z: z + _v.z * len * 0.5,
      q: _q.clone(), sx: rad, sy: len, sz: rad
    };
    if (c != null) o.c = c;
    list.push(o);
  }

  function particles(count, size, color, blending, opacity, place) {
    var pos = new Float32Array(count * 3);
    for (var i = 0; i < count; i++) {
      var p = place(i);
      pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z;
    }
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    var mat = new THREE.PointsMaterial({
      size: size, map: dotTex(), color: color, transparent: true, opacity: opacity,
      depthWrite: false, sizeAttenuation: true, blending: blending || THREE.AdditiveBlending
    });
    var pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    return { pts: pts, geo: geo };
  }

  /* 噪声侵蚀的岩石几何体（细分二十面体 + 多频正弦位移 + 平面法线 → 棱角分明的天然岩体） */
  function rockGeo(detail, seed, rough) {
    var g = new THREE.IcosahedronGeometry(1, detail);
    var p = g.attributes.position;
    var s1 = seed * 1.7, s2 = seed * 3.1, s3 = seed * 0.9;
    for (var i = 0; i < p.count; i++) {
      var x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      var n1 = Math.sin(x * 2.3 + s1) * Math.sin(y * 2.9 + s2) * Math.sin(z * 2.1 + s3);
      var n2 = Math.sin(x * 4.7 + s2) * Math.sin(y * 5.3 + s3) * Math.sin(z * 4.1 + s1);
      var n3 = Math.sin(x * 8.3 + s3) * Math.sin(y * 7.9 + s1 * 2) * Math.sin(z * 9.1 + s2);
      var f = 1 + n1 * rough + n2 * rough * 0.42 + n3 * rough * 0.18;
      p.setXYZ(i, x * f, y * f, z * f);
    }
    g.computeVertexNormals();
    return g;
  }

  /* =====================================================================
     地图 0 · 晨曦小溪 —— 鹅卵石浅滩 / 巨石 / 木栈桥 / 芦苇 / 野花 / 晨雾 / 金色尘埃
     ===================================================================== */
  function buildCreek(g, F) {
    var r = REAL.rng(1103);
    var rock = cachedTex('rock', rockTex);
    var wood = cachedTex('wood', woodTex);

    // 鹅卵石：高分段光滑球体 + 岩石分形贴图 + 凹凸
    var pebMat = stdMat(rock, 0xffffff, 0.86, 0.035);
    var pebbles = [];
    var pCols = [0xb4bcc4, 0xc9bfae, 0x9298a2, 0xd8cdb8, 0xa2b4b8, 0x8c8478, 0xbca890];
    for (var i = 0; i < 84; i++) {
      var s = 0.11 + r() * 0.36;
      pebbles.push({
        x: (r() - 0.5) * 32, y: 0.01 + s * 0.16, z: -0.8 - r() * 9.5,
        rx: (r() - 0.5) * 0.5, ry: r() * 6.28, rz: (r() - 0.5) * 0.5,
        sx: s * (0.9 + r() * 0.7), sy: s * (0.30 + r() * 0.24), sz: s * (0.75 + r() * 0.45),
        c: pCols[Math.floor(r() * pCols.length)]
      });
    }
    g.add(imesh(new THREE.SphereGeometry(1, 16, 11), pebMat, pebbles));

    // 岸边巨石：噪声侵蚀岩体（2 种形态）
    var boulderMat = stdMat(rock, 0xc4c2bc, 0.92, 0.06);
    var bGeos = [rockGeo(2, 5.3, 0.26), rockGeo(2, 9.1, 0.34)];
    var bBuckets = [[], []];
    for (var b = 0; b < 10; b++) {
      var bs = 0.55 + r() * 0.95;
      var sideB = b % 2 === 0 ? -1 : 1;
      bBuckets[b % 2].push({
        x: sideB * (3.6 + r() * 9) + (r() - 0.5) * 3, y: 0.04 + bs * 0.16, z: -2.2 - r() * 9.5,
        ry: r() * 6.28, rx: (r() - 0.5) * 0.3,
        sx: bs * (1.0 + r() * 0.4), sy: bs * (0.55 + r() * 0.22), sz: bs * (0.9 + r() * 0.4),
        c: [0x8f979e, 0xa3a7a4, 0x7e8890, 0xb0a898][Math.floor(r() * 4)]
      });
    }
    bGeos.forEach(function (geo, gi) { g.add(imesh(geo, boulderMat, bBuckets[gi])); });

    // 芦苇荡：两段弯曲茎（实例化锥形圆柱）+ 穗
    var stems = [], heads = [];
    for (var k = 0; k < 116; k++) {
      var side = (k % 2 === 0) ? -1 : 1;
      var x = side * (2.6 + r() * 14), z = -1.6 - r() * 12.5;
      var h = 0.6 + r() * 1.25, tilt = (r() - 0.5) * 0.26;
      var mx = x + Math.sin(tilt) * h * 0.5, my = 0.04 + h * 0.5, mz = z + (r() - 0.5) * 0.1;
      var c1 = r() > 0.5 ? 0x9fb45c : 0x8aa04e;
      segPush(stems, x, 0.04, z, mx, my, mz, 0.017, c1);
      var tx = mx + Math.sin(tilt) * h * 0.55, ty = 0.04 + h, tz = mz + (r() - 0.5) * 0.2;
      segPush(stems, mx, my, mz, tx, ty, tz, 0.011, 0xa9bc68);
      if (r() > 0.38) tipPush(heads, tx, ty, tz, tx - mx, ty - my, tz - mz, 0.038, 0.24, 0xcdbb8c);
    }
    g.add(imesh(new THREE.CylinderGeometry(0.6, 1, 1, 6), new THREE.MeshStandardMaterial({ roughness: 0.85 }), stems));
    g.add(imesh(new THREE.ConeGeometry(1, 1, 6), new THREE.MeshStandardMaterial({ roughness: 0.9 }), heads));

    // 木栈桥：带木纹与凹凸的木桩 + 略不规则的木板
    var woodMat = stdMat(wood, 0xc9a678, 0.8, 0.03);
    var pier = new THREE.Group();
    for (var p = 0; p < 5; p++) {
      var post = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.13, 1.05, 10), woodMat);
      post.position.set(-7.6 + p * 1.28, 0.44, -3.3 - p * 0.34);
      post.rotation.z = (r() - 0.5) * 0.06;
      pier.add(post);
    }
    for (var q2 = 0; q2 < 4; q2++) {
      var plank = new THREE.Mesh(new THREE.BoxGeometry(7.1 + (r() - 0.5) * 0.16, 0.065, 0.43), woodMat);
      plank.position.set(-5.2 + (r() - 0.5) * 0.08, 0.92, -3.55 - q2 * 0.52);
      plank.rotation.y = -0.11 + (r() - 0.5) * 0.03;
      pier.add(plank);
    }
    // 横梁
    for (var bm = 0; bm < 2; bm++) {
      var beam = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 2.3), woodMat);
      beam.position.set(-7.6 + bm * 4.8, 0.83, -4.2);
      beam.rotation.y = -0.11;
      pier.add(beam);
    }
    g.add(pier);

    // 岸边野花（花冠 + 短茎）
    var flowers = [];
    var fCols = [0xffd257, 0xff8fb6, 0xffffff, 0xffb04a, 0xb78cff];
    for (var f = 0; f < 90; f++) {
      var fs = 0.035 + r() * 0.035;
      var fx = (r() - 0.5) * 34, fz = -0.4 - r() * 5.2;
      flowers.push({ x: fx, y: 0.07 + r() * 0.06, z: fz, sx: fs, sy: fs * 0.72, sz: fs, c: fCols[Math.floor(r() * fCols.length)] });
    }
    g.add(imesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshStandardMaterial({ roughness: 0.7 }), flowers));

    // 水草（近岸浅水，细长锥叶）
    var weeds = [];
    for (var w = 0; w < 52; w++) {
      var wh = 0.25 + r() * 0.55;
      weeds.push({
        x: (r() - 0.5) * 30, y: 0.04 + wh * 0.4, z: -1.5 - r() * 7,
        rz: (r() - 0.5) * 0.45, ry: r() * 6, sx: 1, sy: wh, sz: 1,
        c: [0x5d8f5a, 0x6fa064, 0x4e7d52][Math.floor(r() * 3)]
      });
    }
    g.add(imesh(new THREE.ConeGeometry(0.055, 1, 5), new THREE.MeshStandardMaterial({ roughness: 0.8 }), weeds));

    // 晨雾（横向雾带，缓慢漂移）
    var mist = mistTex();
    for (var m = 0; m < 4; m++) {
      var mq = new THREE.Mesh(new THREE.PlaneGeometry(18 + m * 6, 3.4 + m * 0.7),
        new THREE.MeshBasicMaterial({ map: mist, transparent: true, opacity: 0.36 - m * 0.05, depthWrite: false }));
      mq.position.set((m % 2 ? -1 : 1) * (4 + m * 3.2), 0.9 + m * 0.35, -5.5 - m * 4.8);
      g.add(mq);
      (function (pl, ph, bx) {
        anim(function (dt, t) { pl.position.x = bx + Math.sin(t * 0.055 + ph) * 2.0; });
      })(mq, m * 1.7, mq.position.x);
    }

    // 金色尘埃（丁达尔光点）
    var dust = particles(100, 0.075, 0xffe9b8, THREE.AdditiveBlending, 0.7, function () {
      return { x: (r() - 0.5) * 28, y: 0.3 + r() * 4.6, z: -2 - r() * 26 };
    });
    g.add(dust.pts);
    anim(function (dt, t) {
      var pa = dust.geo.attributes.position;
      for (var i = 0; i < pa.count; i++) {
        var y = pa.getY(i) + dt * (0.10 + (i % 4) * 0.035);
        if (y > 5.4) y = 0.3;
        pa.setY(i, y);
        pa.setX(i, pa.getX(i) + Math.sin(t * 0.5 + i) * dt * 0.05);
      }
      pa.needsUpdate = true;
      dust.pts.material.opacity = 0.55 + Math.sin(t * 1.3) * 0.18;
    });
  }

  /* =====================================================================
     地图 1 · 迷雾湖泊 —— 分形枯树 / 睡莲荷叶 / 旧木桩 / 浓雾层 / 水汽
     ===================================================================== */
  function buildDeadTrees(g, r) {
    var bark = cachedTex('bark', barkTex);
    var segs = [], roots = [];
    var trees = [[-8.6, -6.4, 3.5], [-4.2, -11.2, 2.9], [6.9, -7.2, 3.9], [11.8, -13.2, 3.2], [-13.4, -12.6, 4.2], [3.4, -16.4, 2.7]];
    trees.forEach(function (t, ti) {
      var bx = t[0], bz = t[1], H = t[2];
      var r0 = 0.17 + H * 0.024;
      // 主干：5 段渐变弯曲
      var px = bx, py = 0.0, pz = bz;
      var dx = (r() - 0.5) * 0.20, dz = (r() - 0.5) * 0.16;
      var nSeg = 5, pts = [{ x: px, y: py, z: pz, rad: r0 }];
      for (var i = 1; i <= nSeg; i++) {
        var len = H / nSeg;
        dx += (r() - 0.5) * 0.18; dz += (r() - 0.5) * 0.16;
        var nx = px + dx * len, ny = py + len * (0.95 - i * 0.015), nz = pz + dz * len;
        var ra = r0 * (1 - (i - 1) / (nSeg + 0.8)), rb = r0 * (1 - i / (nSeg + 0.8));
        segPush(segs, px, py, pz, nx, ny, nz, (ra + rb) * 0.5, 0);
        px = nx; py = ny; pz = nz;
        pts.push({ x: px, y: py, z: pz, rad: rb });
      }
      // 根盘：外扩下扎的粗根
      var nr = 5 + (ti % 2);
      for (var k = 0; k < nr; k++) {
        var a = (k / nr) * 6.2832 + r() * 0.6;
        var ex = bx + Math.cos(a) * (r0 * 2.9 + 0.25), ez = bz + Math.sin(a) * (r0 * 2.9 + 0.25);
        segPush(roots, bx + Math.cos(a) * r0 * 0.4, 0.16 + r() * 0.12, bz + Math.sin(a) * r0 * 0.4, ex, 0.02 + r() * 0.05, ez, r0 * 0.42, 0);
      }
      // 主枝：从主干上部抽出，2~3 段弯折 + 末段分叉小枝
      var nb = 5 + Math.floor(r() * 3);
      for (var b = 0; b < nb; b++) {
        var at = pts[2 + Math.floor(r() * 3)];
        var ang = (b / nb) * 6.2832 + r() * 0.9;
        var outX = Math.cos(ang), outZ = Math.sin(ang);
        var bl = (0.85 + r() * 1.05) * (H / 3.6);
        var sx0 = at.x, sy0 = at.y, sz0 = at.z;
        var br0 = Math.max(0.045, at.rad * 0.58);
        var nseg = 2 + (r() > 0.45 ? 1 : 0);
        var ddx = outX * 0.9, ddy = 0.35 + r() * 0.45, ddz = outZ * 0.9;
        for (var s = 0; s < nseg; s++) {
          var l = bl * (s === 0 ? 0.58 : 0.42 / (nseg - 1));
          ddx += (r() - 0.5) * 0.5 + outX * 0.15;
          ddy += (r() - 0.15) * 0.32;
          ddz += (r() - 0.5) * 0.5 + outZ * 0.15;
          var dl = Math.sqrt(ddx * ddx + ddy * ddy + ddz * ddz) || 1;
          var exx = sx0 + ddx / dl * l, eyy = sy0 + ddy / dl * l, ezz = sz0 + ddz / dl * l;
          var rr = br0 * (1 - s * 0.32);
          segPush(segs, sx0, sy0, sz0, exx, eyy, ezz, rr, 0);
          sx0 = exx; sy0 = eyy; sz0 = ezz;
          if (s === nseg - 1) {
            for (var w = 0; w < 2; w++) {
              var wa = ang + (w ? 0.95 : -0.95) + (r() - 0.5) * 0.6;
              var tl = bl * (0.30 + r() * 0.25);
              var tx = sx0 + Math.cos(wa) * tl, ty = sy0 + tl * (0.55 + r() * 0.45), tz = sz0 + Math.sin(wa) * tl;
              segPush(segs, sx0, sy0, sz0, tx, ty, tz, rr * 0.48, 0);
            }
          }
        }
      }
    });
    // 全部枝干合并为一个实例化网格（1 次 draw call）
    var segGeo = new THREE.CylinderGeometry(0.62, 1, 1, 8, 1, true);
    var barkMat = stdMat(bark, 0xb9ab9e, 0.95, 0.035);
    g.add(imesh(segGeo, barkMat, segs));
    var rootGeo = new THREE.CylinderGeometry(0.42, 1, 1, 7, 1, true);
    g.add(imesh(rootGeo, barkMat, roots));
  }

  function buildLake(g, F) {
    var r = REAL.rng(2207);

    buildDeadTrees(g, r);

    // 旧木桩（倾斜残桩）
    var wood = cachedTex('wood', woodTex);
    var oldWood = stdMat(wood, 0x9d9a94, 0.95, 0.03);
    for (var p = 0; p < 6; p++) {
      var ph = 0.7 + r() * 0.9;
      var post = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.13, ph, 10), oldWood);
      post.position.set(-11 + p * 4.3 + r(), 0.18 + ph * 0.3, -2.2 - r() * 6);
      post.rotation.z = (r() - 0.5) * 0.4;
      post.rotation.x = (r() - 0.5) * 0.3;
      g.add(post);
    }

    // 荷叶（带缺口的圆叶）+ 睡莲花
    var pads = [], lotuses = [];
    for (var i = 0; i < 34; i++) {
      var ps = 0.22 + r() * 0.36;
      pads.push({
        x: (r() - 0.5) * 28, y: 0.085, z: -1.4 - r() * 11.5,
        rx: -Math.PI / 2, ry: r() * 6.28,
        sx: ps, sy: ps * 0.94, sz: ps, c: [0x4d8a55, 0x5f9a60, 0x3f7e4a, 0x6aa76a][Math.floor(r() * 4)]
      });
      if (r() > 0.5) {
        var lx = pads[pads.length - 1].x + (r() - 0.5) * 0.12, lz = pads[pads.length - 1].z + (r() - 0.5) * 0.12;
        lotuses.push({ x: lx, y: 0.14, z: lz, ry: r() * 6, sx: 0.06, sy: 0.075, sz: 0.06, c: r() > 0.5 ? 0xf6c1d8 : 0xfdf3f7 });
      }
    }
    // CircleGeometry(半径, 段数, 起始角, 张角)：张角略小于 2π 形成荷叶缺口
    g.add(imesh(new THREE.CircleGeometry(1, 20, 0.28, 5.72), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.72 }), pads));
    g.add(imesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshStandardMaterial({ roughness: 0.6 }), lotuses));

    // 层层雾团（缓慢漂移）
    var mist = mistTex();
    for (var m = 0; m < 5; m++) {
      var mq = new THREE.Mesh(new THREE.PlaneGeometry(22 + m * 7, 4.4 + m * 0.8),
        new THREE.MeshBasicMaterial({ map: mist, transparent: true, opacity: 0.46 - m * 0.05, depthWrite: false }));
      mq.position.set((m % 2 ? 1 : -1) * (3 + m * 2.4), 1.4 + m * 0.6, -7.5 - m * 5.6);
      g.add(mq);
      (function (pl, ph, bx) {
        anim(function (dt, t) { pl.position.x = bx + Math.sin(t * 0.07 + ph) * 3.2; });
      })(mq, m * 2.3, mq.position.x);
    }

    // 水汽粒子（缓慢上浮）
    var vapor = particles(70, 0.11, 0xdfe8ee, THREE.NormalBlending, 0.42, function () {
      return { x: (r() - 0.5) * 30, y: 0.15 + r() * 3.4, z: -2 - r() * 24 };
    });
    g.add(vapor.pts);
    anim(function (dt, t) {
      var pa = vapor.geo.attributes.position;
      for (var i = 0; i < pa.count; i++) {
        var y = pa.getY(i) + dt * 0.09;
        if (y > 3.8) y = 0.15;
        pa.setY(i, y);
        pa.setX(i, pa.getX(i) + Math.sin(t * 0.3 + i * 0.7) * dt * 0.08);
      }
      pa.needsUpdate = true;
    });
  }

  /* =====================================================================
     地图 2 · 珊瑚浅滩 —— 鹿角珊瑚 / 脑纹珊瑚 / 海草 / 沙洲椰树 / 阳光光柱
     ===================================================================== */
  function palmTree(g, x, z, s, r) {
    var trunkMat = new THREE.MeshStandardMaterial({ color: 0x8a6a48, roughness: 0.9 });
    var tH = 3.2 * s;
    for (var i = 0; i < 5; i++) {
      var seg = new THREE.Mesh(new THREE.CylinderGeometry(0.075 * s * (1 - i * 0.08), 0.115 * s * (1 - i * 0.07), tH / 5 + 0.06, 8), trunkMat);
      seg.position.set(x + Math.sin(i * 0.36) * 0.24 * s, 0.3 + i * (tH / 5), z);
      seg.rotation.z = -0.10 - i * 0.055;
      g.add(seg);
    }
    var leafMat = new THREE.MeshStandardMaterial({ color: 0x3f9e55, roughness: 0.72, side: THREE.DoubleSide });
    for (var k = 0; k < 7; k++) {
      var a = (k / 7) * 6.2832;
      var leaf = new THREE.Mesh(new THREE.ConeGeometry(0.15 * s, 1.9 * s, 5), leafMat);
      leaf.position.set(x + Math.sin(0.5) * 0.2 * s + Math.cos(a) * 0.55 * s, 0.3 + tH + 0.12 * s, z + Math.sin(a) * 0.55 * s);
      leaf.rotation.set(Math.sin(a) * 1.32, 0, -Math.cos(a) * 1.32);
      g.add(leaf);
    }
  }

  function buildCoral(g, F) {
    var r = REAL.rng(3301);
    var coral = cachedTex('coral', coralTex);
    var rock = cachedTex('rock', rockTex);
    var sand = cachedTex('sand', sandTex);

    // 鹿角珊瑚群：弯曲双段枝 + 锥形枝尖（实例化）
    var clusters = [[-6.6, -3.4], [-3.1, -7.0], [6.4, -4.0], [10.2, -8.8], [-10.8, -9.6], [2.9, -11.6], [14.0, -13.4], [-14.4, -13.8], [0.2, -16.2], [-8.2, -15.6]];
    var cols = [0xff9a8c, 0xffb36b, 0xd58cff, 0x67d8e8, 0xffd166, 0xff7f9e];
    var segs = [], tips = [];
    clusters.forEach(function (cp, ci) {
      var col = cols[ci % cols.length];
      var n = 8 + Math.floor(r() * 3);
      for (var i = 0; i < n; i++) {
        var ang = (i / n) * 6.2832 + r() * 0.8;
        var lean = 0.5 + r() * 0.7;
        var h1 = 0.30 + r() * 0.40, h2 = 0.24 + r() * 0.34;
        var bx = cp[0] + (r() - 0.5) * 0.55, bz = cp[1] + (r() - 0.5) * 0.55;
        var mx = bx + Math.cos(ang) * lean * h1, my = 0.04 + h1, mz = bz + Math.sin(ang) * lean * h1;
        segPush(segs, bx, 0.04, bz, mx, my, mz, 0.052 + r() * 0.022, col);
        var ang2 = ang + (r() - 0.5) * 0.9;
        var tx = mx + Math.cos(ang2) * lean * 0.45 * h2, ty = my + h2 * (0.85 + r() * 0.3), tz = mz + Math.sin(ang2) * lean * 0.45 * h2;
        segPush(segs, mx, my, mz, tx, ty, tz, 0.036 + r() * 0.012, col);
        tipPush(tips, tx, ty, tz, tx - mx, ty - my, tz - mz, 0.050, 0.16, col);
      }
    });
    g.add(imesh(new THREE.CylinderGeometry(0.6, 1, 1, 7), new THREE.MeshStandardMaterial({ roughness: 0.74 }), segs));
    g.add(imesh(new THREE.ConeGeometry(1, 1, 7), new THREE.MeshStandardMaterial({ roughness: 0.74 }), tips));

    // 脑纹珊瑚：高分段扁球 + 孔洞分形贴图 + 凹凸
    var cnMat = stdMat(coral, 0xffffff, 0.82, 0.04);
    var brains = [];
    for (var i = 0; i < 26; i++) {
      var s = 0.16 + r() * 0.26;
      brains.push({
        x: (r() - 0.5) * 30, y: 0.06 + s * 0.26, z: -1.8 - r() * 11,
        sx: s * (1 + r() * 0.45), sy: s * (0.52 + r() * 0.26), sz: s,
        ry: r() * 6, c: [0xffc2b0, 0xf7c892, 0xdcb4ea, 0xa9dfe0, 0xffe0a8][Math.floor(r() * 5)]
      });
    }
    g.add(imesh(new THREE.SphereGeometry(1, 18, 12), cnMat, brains));

    // 海草
    var weeds = [];
    for (var w = 0; w < 116; w++) {
      var wh = 0.35 + r() * 1.05;
      weeds.push({
        x: (r() - 0.5) * 32, y: 0.05 + wh * 0.4, z: -1.3 - r() * 12,
        rz: (r() - 0.5) * 0.5, ry: r() * 6, sx: 1, sy: wh, sz: 1,
        c: [0x3fa86a, 0x2f8f62, 0x4fb87a][Math.floor(r() * 3)]
      });
    }
    g.add(imesh(new THREE.ConeGeometry(0.065, 1, 5), new THREE.MeshStandardMaterial({ roughness: 0.8 }), weeds));

    // 白沙洲（旋转体沙丘）+ 洲上碎石与椰树
    var sandMat = stdMat(sand, 0xffffff, 0.95, 0.03);
    var rockMat = stdMat(rock, 0xb9b2a4, 0.9, 0.05);
    var isles = [[-13.5, -21, 5.4], [13.5, -27, 4.4]];
    var isleRocks = [];
    isles.forEach(function (it, ii) {
      var R = it[2], prof = [];
      for (var sI = 0; sI <= 8; sI++) {
        var k = sI / 8;
        prof.push(new THREE.Vector2(Math.max(0.03, R * k), Math.pow(1 - k, 1.55) * 1.12));
      }
      var isle = new THREE.Mesh(new THREE.LatheGeometry(prof, 28), sandMat);
      isle.position.set(it[0], 0.02, it[1]);
      g.add(isle);
      for (var rk = 0; rk < 4; rk++) {
        var rs = 0.3 + r() * 0.4;
        isleRocks.push({
          x: it[0] + (r() - 0.5) * R * 1.1, y: 0.25 + r() * 0.25, z: it[1] + (r() - 0.5) * R * 0.7,
          ry: r() * 6, sx: rs, sy: rs * 0.7, sz: rs * 0.85,
          c: [0x9c948a, 0xb0a79a, 0x888076][Math.floor(r() * 3)]
        });
      }
      palmTree(g, it[0] - 0.6, it[1] + 0.4, 0.9, r);
      palmTree(g, it[0] + 1.2, it[1] - 0.5, 0.72, r);
    });
    g.add(imesh(rockGeo(1, 4.4, 0.22), rockMat, isleRocks));

    // 阳光光柱（体积感淡光束，边缘柔化）
    var shaft = shaftTex();
    for (var k2 = 0; k2 < 4; k2++) {
      var mat = new THREE.MeshBasicMaterial({ map: shaft, transparent: true, opacity: 0.18, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
      var sh = new THREE.Mesh(new THREE.PlaneGeometry(2.6 + k2 * 0.7, 10.5), mat);
      sh.position.set(-6.5 + k2 * 4.4, 4.9, -9 - k2 * 3.2);
      sh.rotation.z = 0.22; sh.rotation.y = 0.12 * k2;
      g.add(sh);
      (function (mesh, ph) {
        anim(function (dt, t) { mesh.material.opacity = 0.15 + Math.sin(t * 0.6 + ph) * 0.05; });
      })(sh, k2 * 1.3);
    }

    // 浮游微光
    var plank = particles(90, 0.075, 0xbff7ff, THREE.AdditiveBlending, 0.6, function () {
      return { x: (r() - 0.5) * 30, y: 0.2 + r() * 2.6, z: -2 - r() * 22 };
    });
    g.add(plank.pts);
    anim(function (dt, t) {
      var pa = plank.geo.attributes.position;
      for (var i = 0; i < pa.count; i++) {
        pa.setY(i, pa.getY(i) + Math.sin(t * 0.9 + i * 1.1) * dt * 0.12);
        pa.setX(i, pa.getX(i) + Math.cos(t * 0.4 + i) * dt * 0.08);
      }
      pa.needsUpdate = true;
      plank.pts.material.opacity = 0.45 + Math.sin(t * 1.1) * 0.16;
    });
  }

  /* =====================================================================
     地图 3 · 深蓝海域 —— 黄昏暗礁 / 浮标闪灯 / 货轮剪影 / 灯塔 / 海鸟 / 星点
     ===================================================================== */
  function buildDeep(g, F) {
    var r = REAL.rng(4409);
    var rock = cachedTex('rock', rockTex);

    // 暗礁群：3 种噪声侵蚀岩体 × 各 9 块
    var reefMat = stdMat(rock, 0xc0cadb, 0.88, 0.06);
    var rGeos = [rockGeo(2, 3.1, 0.30), rockGeo(2, 7.7, 0.36), rockGeo(2, 12.3, 0.26)];
    var colSets = [[0x586d88, 0x667c96, 0x495d76], [0x5f738b, 0x6f839b, 0x4c6079], [0x516680, 0x5d728b, 0x445870]];
    var buckets = [[], [], []];
    for (var i = 0; i < 27; i++) {
      var s = 0.32 + r() * 1.6;
      buckets[i % 3].push({
        x: (r() - 0.5) * 42, y: 0.02 + s * 0.14, z: -1.4 - r() * 10.5,
        rx: (r() - 0.5) * 0.4, ry: r() * 6.28, rz: (r() - 0.5) * 0.4,
        sx: s * (0.95 + r() * 0.45), sy: s * (0.5 + r() * 0.28), sz: s * (0.9 + r() * 0.45),
        c: colSets[i % 3][Math.floor(r() * 3)]
      });
    }
    rGeos.forEach(function (geo, gi) { g.add(imesh(geo, reefMat, buckets[gi])); });

    // 红白浮标 + 闪烁灯
    var lamps = [];
    function buoy(x, z) {
      var gp = new THREE.Group();
      var body = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.34, 0.85, 14), new THREE.MeshStandardMaterial({ color: 0xc7282a, roughness: 0.55 }));
      body.position.y = 0.42; gp.add(body);
      var band = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.295, 0.16, 14), new THREE.MeshStandardMaterial({ color: 0xf0f0f0, roughness: 0.5 }));
      band.position.y = 0.58; gp.add(band);
      var pole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.6, 6), new THREE.MeshStandardMaterial({ color: 0xdddddd }));
      pole.position.y = 1.12; gp.add(pole);
      var lampMat = new THREE.MeshBasicMaterial({ color: 0xffd980 });
      var lamp = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), lampMat);
      lamp.position.y = 1.44; gp.add(lamp);
      gp.position.set(x, 0.02, z);
      g.add(gp);
      lamps.push({ mat: lampMat, ph: r() * 6 });
    }
    buoy(-5.4, -5.6); buoy(8.6, -9.4); buoy(0.6, -15.5);
    anim(function (dt, t) {
      for (var i = 0; i < lamps.length; i++) {
        var v = 0.45 + 0.55 * Math.max(0, Math.sin(t * 2.0 + lamps[i].ph));
        lamps[i].mat.color.setRGB(1.0 * v, 0.80 * v, 0.38 * v);
      }
    });

    // 远洋货轮剪影
    var shipMat = new THREE.MeshBasicMaterial({ color: 0x0c1a2c });
    var ship = new THREE.Group();
    var hull = new THREE.Mesh(new THREE.BoxGeometry(18, 2.2, 3.8), shipMat); hull.position.y = 0.8; ship.add(hull);
    var bow = new THREE.Mesh(new THREE.ConeGeometry(1.9, 3.6, 4), shipMat);
    bow.rotation.z = -Math.PI / 2; bow.rotation.y = Math.PI / 4; bow.position.set(10.0, 0.8, 0); ship.add(bow);
    var cabin = new THREE.Mesh(new THREE.BoxGeometry(4.2, 3.0, 3.0), shipMat); cabin.position.set(-4.2, 3.2, 0); ship.add(cabin);
    var funnel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 1.6, 10), shipMat); funnel.position.set(-4.9, 5.3, 0); ship.add(funnel);
    ship.position.set(-42, 0.15, -78);
    g.add(ship);

    // 灯塔（远岛 + 塔身 + 塔灯）
    var island = new THREE.Mesh(new THREE.CylinderGeometry(9.5, 13, 2.4, 18), new THREE.MeshBasicMaterial({ color: 0x14212f }));
    island.position.set(28, 0.4, -68); g.add(island);
    var twr = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.75, 13, 14), new THREE.MeshBasicMaterial({ color: 0xcfd6dd }));
    twr.position.set(28, 8.4, -68); g.add(twr);
    var band2 = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.32, 2.4, 14), new THREE.MeshBasicMaterial({ color: 0xc23a34 }));
    band2.position.set(28, 5.6, -68); g.add(band2);
    var lampTop = new THREE.Mesh(new THREE.SphereGeometry(0.95, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffe6a0 }));
    lampTop.position.set(28, 15.4, -68); g.add(lampTop);
    anim(function (dt, t) {
      var v = 0.55 + 0.45 * Math.sin(t * 1.4);
      lampTop.material.color.setRGB(1.0 * v, 0.88 * v, 0.55 * v);
    });

    // 海鸟群（V 形精灵）
    var birdCv = document.createElement('canvas'); birdCv.width = birdCv.height = 64;
    var bx2 = birdCv.getContext('2d');
    bx2.strokeStyle = 'rgba(240,244,250,0.95)'; bx2.lineWidth = 5; bx2.lineCap = 'round';
    bx2.beginPath(); bx2.moveTo(8, 42); bx2.quadraticCurveTo(24, 26, 32, 39); bx2.quadraticCurveTo(40, 26, 56, 42); bx2.stroke();
    var birdTex = new THREE.CanvasTexture(birdCv);
    var birds = [];
    for (var b = 0; b < 8; b++) {
      birds.push({ x: -24 + r() * 48, y: 7 + r() * 9, z: -28 - r() * 26, sp: 0.5 + r() * 0.5, ph: r() * 6 });
    }
    var bGeo = new THREE.BufferGeometry();
    var bPos = new Float32Array(birds.length * 3);
    for (var bi = 0; bi < birds.length; bi++) { bPos[bi * 3] = birds[bi].x; bPos[bi * 3 + 1] = birds[bi].y; bPos[bi * 3 + 2] = birds[bi].z; }
    bGeo.setAttribute('position', new THREE.BufferAttribute(bPos, 3));
    var bPts = new THREE.Points(bGeo, new THREE.PointsMaterial({ size: 1.5, map: birdTex, transparent: true, opacity: 0.9, depthWrite: false, sizeAttenuation: true }));
    bPts.frustumCulled = false;
    g.add(bPts);
    anim(function (dt, t) {
      var pa = bGeo.attributes.position;
      for (var i = 0; i < birds.length; i++) {
        var x = pa.getX(i) + dt * birds[i].sp;
        if (x > 30) x = -30;
        pa.setX(i, x);
        pa.setY(i, birds[i].y + Math.sin(t * 0.7 + birds[i].ph) * 0.6);
      }
      pa.needsUpdate = true;
    });

    // 高空星点（黄昏微光）
    var stars = particles(170, 0.85, 0xeaf2ff, THREE.AdditiveBlending, 0.85, function () {
      var a = r() * 6.2832, rr = 130 + r() * 70;
      return { x: Math.cos(a) * rr, y: 22 + r() * 90, z: Math.sin(a) * rr };
    });
    g.add(stars.pts);
    anim(function (dt, t) { stars.pts.material.opacity = 0.62 + Math.sin(t * 1.6) * 0.2; });

    // 海雾薄光粒子
    var spray = particles(50, 0.1, 0xbfd4ea, THREE.NormalBlending, 0.35, function () {
      return { x: (r() - 0.5) * 34, y: 0.15 + r() * 1.5, z: -1 - r() * 16 };
    });
    g.add(spray.pts);
  }

  /* =====================================================================
     地图 4 · 熔岩深渊 —— 六棱玄武岩柱 / 熔岩池与熔岩瀑 / 火山锥 / 火星灰烬
     ===================================================================== */
  function buildLava(g, F) {
    var r = REAL.rng(5501);
    var bas = cachedTex('basalt', basaltTex);
    var rock = cachedTex('rock', rockTex);

    // 玄武岩柱群：六棱柱（2 段高度细分）+ 节理纹理 + 熔缝自发光
    var basMat = new THREE.MeshStandardMaterial({
      map: bas, bumpMap: bas, bumpScale: 0.06, roughness: 0.82, metalness: 0.04,
      color: 0xffffff, emissive: 0xff7a2a, emissiveMap: bas, emissiveIntensity: 0.20
    });
    var cols = [];
    for (var i = 0; i < 70; i++) {
      var x = (r() - 0.5) * 40, z = -1.4 - r() * 18.5;
      var h = 0.65 + r() * 3.6;
      cols.push({
        x: x, y: h * 0.42 - 0.15, z: z, ry: r() * 6,
        rx: (r() - 0.5) * 0.07, rz: (r() - 0.5) * 0.07,
        sx: 0.8 + r() * 0.75, sy: h, sz: 0.8 + r() * 0.7,
        c: [0xcdbcb0, 0xdcbca8, 0xb9aca6, 0xe6c4a8][Math.floor(r() * 4)]
      });
    }
    g.add(imesh(new THREE.CylinderGeometry(0.55, 0.70, 1, 6, 2), basMat, cols));

    // 火山岩块（噪声侵蚀，暗红受光）
    var volcRockMat = stdMat(rock, 0x9a6a5c, 0.92, 0.06);
    var vrGeo = rockGeo(2, 8.8, 0.32);
    var volcRocks = [];
    for (var v = 0; v < 14; v++) {
      var vs = 0.5 + r() * 1.3;
      volcRocks.push({
        x: (r() - 0.5) * 36, y: 0.04 + vs * 0.14, z: -2 - r() * 15,
        ry: r() * 6, rx: (r() - 0.5) * 0.3,
        sx: vs * (1 + r() * 0.4), sy: vs * (0.55 + r() * 0.25), sz: vs,
        c: [0x8a5448, 0x9c5e50, 0x7a4a44][Math.floor(r() * 3)]
      });
    }
    g.add(imesh(vrGeo, volcRockMat, volcRocks));

    // 熔岩池 + 熔岩瀑（冷壳裂隙流动纹理）
    var lava = cachedTex('lava', lavaTex);
    var pools = [[-5.6, -3.3, 1.5], [6.3, -5.1, 1.9], [-2.9, -8.8, 2.3], [10.8, -10.2, 1.7], [-11.5, -12.5, 2.0]];
    pools.forEach(function (p) {
      var mat = new THREE.MeshBasicMaterial({ map: lava, transparent: true, opacity: 0.97, side: THREE.DoubleSide });
      var mesh = new THREE.Mesh(new THREE.CircleGeometry(p[2], 28), mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(p[0], 0.075, p[1]);
      g.add(mesh);
    });
    var fallMat = new THREE.MeshBasicMaterial({ map: lava, transparent: true, opacity: 0.9, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
    var fall = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 5.6), fallMat);
    fall.position.set(-11.6, 2.9, -14.2); fall.rotation.y = 0.38;
    g.add(fall);
    anim(function (dt, t) { lava.offset.y -= dt * 0.022; lava.offset.x += dt * 0.006; });

    // 火山锥 + 火山口红光
    var volc = new THREE.Mesh(new THREE.ConeGeometry(48, 30, 12), new THREE.MeshStandardMaterial({ map: rock, color: 0x5a3c34, roughness: 0.92 }));
    volc.position.set(-10, 13, -98); g.add(volc);
    var crater = new THREE.Mesh(new THREE.SphereGeometry(4.2, 12, 10), new THREE.MeshBasicMaterial({ color: 0xff6a20, transparent: true, opacity: 0.85 }));
    crater.position.set(-10, 28.4, -98); crater.scale.y = 0.4; g.add(crater);
    anim(function (dt, t) {
      var v2 = 0.7 + 0.3 * Math.sin(t * 1.8);
      crater.material.opacity = 0.55 + 0.3 * v2;
    });

    // 火星（上升）+ 灰烬（飘散）
    var sparks = particles(150, 0.13, 0xff8a3c, THREE.AdditiveBlending, 0.9, function () {
      return { x: (r() - 0.5) * 34, y: 0.1 + r() * 7.5, z: -2 - r() * 20 };
    });
    g.add(sparks.pts);
    anim(function (dt, t) {
      var pa = sparks.geo.attributes.position;
      for (var i = 0; i < pa.count; i++) {
        var y = pa.getY(i) + dt * (0.55 + (i % 5) * 0.22);
        if (y > 8.5) y = 0.1;
        pa.setY(i, y);
        pa.setX(i, pa.getX(i) + Math.sin(t * 1.3 + i) * dt * 0.22);
      }
      pa.needsUpdate = true;
      sparks.pts.material.opacity = 0.68 + Math.sin(t * 2.4) * 0.22;
    });
    var ash = particles(80, 0.09, 0x8a7a70, THREE.NormalBlending, 0.5, function () {
      return { x: (r() - 0.5) * 36, y: 0.3 + r() * 6, z: -3 - r() * 22 };
    });
    g.add(ash.pts);
    anim(function (dt, t) {
      var pa = ash.geo.attributes.position;
      for (var i = 0; i < pa.count; i++) {
        pa.setX(i, pa.getX(i) + dt * 0.35);
        if (pa.getX(i) > 19) pa.setX(i, -19);
        pa.setY(i, pa.getY(i) + Math.sin(t * 0.5 + i) * dt * 0.08);
      }
      pa.needsUpdate = true;
    });
  }

  var BUILDERS = [buildCreek, buildLake, buildCoral, buildDeep, buildLava];

  /* ---------------- 资源释放 ---------------- */
  function disposeGroup(g) {
    if (!g) return;
    g.traverse(function (o) {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        var list = Array.isArray(o.material) ? o.material : [o.material];
        list.forEach(function (m) {
          if (m.map && !m.map.__shared) m.map.dispose();
          if (m.bumpMap && m.bumpMap !== m.map && !m.bumpMap.__shared) m.bumpMap.dispose();
          if (m.emissiveMap && m.emissiveMap !== m.map && !m.emissiveMap.__shared) m.emissiveMap.dispose();
          m.dispose();
        });
      }
    });
  }

  /* ---------------- 应用光照 / 天空 / 水面配色 ---------------- */
  function applyLight(F, cfg) {
    if (!F || !cfg) return;
    if (F.sun) { F.sun.color.set(cfg.sun); F.sun.intensity = cfg.sunI; }
    if (F.hemi) { F.hemi.color.set(cfg.hemiSky); F.hemi.groundColor.set(cfg.hemiGnd); F.hemi.intensity = cfg.hemiI; }
    if (F.scene && F.scene.fog) {
      F.scene.fog.color.set(cfg.fog);
      if (F.scene.fog.density !== undefined) F.scene.fog.density = cfg.fogD;
    }
    if (F.skyU) {
      if (F.skyU.uTop) F.skyU.uTop.value.set(cfg.top);
      if (F.skyU.uBot) F.skyU.uBot.value.set(cfg.bot);
      if (F.skyU.uSunCol) F.skyU.uSunCol.value.set(cfg.sunCol);
    }
    if (F.waterU) {
      if (F.waterU.uShallow) F.waterU.uShallow.value.set(cfg.shallow);
      if (F.waterU.uDeep) F.waterU.uDeep.value.set(cfg.deep);
      if (F.waterU.uSun) F.waterU.uSun.value.set(cfg.wsun);
      if (F.waterU.uFog) F.waterU.uFog.value.set(cfg.fog);
      if (F.waterU.uFogD) F.waterU.uFogD.value = cfg.wfogD;
      if (F.waterU.uSkyTop) F.waterU.uSkyTop.value.set(cfg.top);
      if (F.waterU.uSkyHorizon) F.waterU.uSkyHorizon.value.set(cfg.bot);
    }
    if (F.bank && F.bank.material && F.bank.material.color) F.bank.material.color.set(cfg.ground);
  }

  /* ---------------- 重建某张地图的场景 ---------------- */
  function rebuild(idx, F) {
    if (!F || !F.scene) return;
    idx = (idx | 0);
    if (idx < 0 || idx >= BUILDERS.length) idx = 0;
    if (S_.group && S_.group.parent) S_.group.parent.remove(S_.group);
    disposeGroup(S_.group);
    S_.anims = [];
    S_.idx = idx;
    S_.F = F;

    var g = new THREE.Group();
    g.name = 'mapRealScene';
    F.scene.add(g);
    S_.group = g;

    try { BUILDERS[idx](g, F); }
    catch (e) { console.warn('[REAL.map] 构建失败 map=' + idx, e); }

    applyLight(F, CFG[idx]);
    if (F.props) F.props.visible = false;   // 隐藏原始简易布景，由写实场景层接管
    if (F.clouds) F.clouds.visible = false; // 隐藏低模扁球云，云层由写实天空着色器绘制
    console.info('[REAL.map] 已构建写实场景：' + ['晨曦小溪', '迷雾湖泊', '珊瑚浅滩', '深蓝海域', '熔岩深渊'][idx]);
  }

  /* ---------------- 每帧动画（只注册一次） ---------------- */
  function ensureFrame() {
    if (S_.frameHooked) return;
    S_.frameHooked = true;
    REAL.onFrame(function (dt, t) {
      for (var i = 0; i < S_.anims.length; i++) {
        try { S_.anims[i](dt, t); } catch (e) {}
      }
    });
  }

  /* ---------------- 挂载：onScene 首次构建，applyLook 切图重建 ---------------- */
  REAL.onScene(function (F, scene) {
    if (!REAL.enabled) return;
    S_.F = F; S_.scene = scene;
    ensureFrame();
    var cur = (typeof S !== 'undefined' && S.map != null) ? S.map : 0;
    if (!S_.group || S_.group.parent !== scene || S_.idx !== cur) rebuild(cur, F);
    else { applyLight(F, CFG[cur]); if (F.props) F.props.visible = false; if (F.clouds) F.clouds.visible = false; }
  });

  var _applyLook = window.applyLook;
  if (typeof _applyLook === 'function') {
    window.applyLook = function (idx, force) {
      var r = _applyLook.apply(this, arguments);
      if (REAL.enabled && S_.F) rebuild(idx, S_.F);
      else if (S_.F) { if (S_.F.props) S_.F.props.visible = true; if (S_.F.clouds) S_.F.clouds.visible = true; }
      return r;
    };
  }

  REAL.mapScene = {
    current: function () { return S_.idx; },
    rebuild: function (idx) { rebuild(idx == null ? S_.idx : idx, S_.F); },
    names: ['晨曦小溪', '迷雾湖泊', '珊瑚浅滩', '深蓝海域', '熔岩深渊']
  };

  console.info('[REAL.map] 写实场景层已加载（5 张地图独立场景 · 精模 + 分形贴图）');
})();

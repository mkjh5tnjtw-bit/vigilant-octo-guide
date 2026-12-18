/* =====================================================================
   写实鱼体 — 用真实鳞片纹理替换科幻荧光贴图，材质去虹彩、增湿润高光
   非侵入：在 buildFishModel 之后重绘 bodyMat.map 的 canvas，
   并把 MeshPhong 升级为带 clearcoat 的 MeshPhysicalMaterial。
   保留每尾鱼由 seed 决定的独一无二配色。
   ===================================================================== */
(function () {
  'use strict';
  if (!window.REAL) return;

  function hexToRgb(hex) {
    var n = parseInt(hex.replace('#', ''), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function rgba(rgb, a) { return 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',' + a + ')'; }

  /* 在原始贴图上重绘：写实鳞片 + 自然渐变，覆盖科幻荧光脉络 */
  function repaintSkin(tex, pal, kind, seed) {
    if (!tex || !tex.image || !tex.image.getContext) return;
    var cv = tex.image, c = cv.getContext('2d');
    var W = cv.width, H = cv.height;
    var r = REAL.rng((seed ^ 0x5f3a1c) >>> 0);
    var dark = pal.dark, mid = pal.mid, belly = pal.belly;

    // 1) 自然背部→腹部渐变（反遮蔽：背深腹浅）
    c.clearRect(0, 0, W, H);
    var grd = c.createLinearGradient(0, 0, 0, H);
    grd.addColorStop(0, dark);
    grd.addColorStop(0.40, mid);
    grd.addColorStop(0.78, belly);
    grd.addColorStop(1, '#f2eee4');
    c.fillStyle = grd; c.fillRect(0, 0, W, H);

    // 2) 细密重叠鳞片：交错圆弧，每片带高光弧 + 根部阴影，密度随 kind 变化
    var step = kind === 0 ? 7 : kind === 1 ? 9 : 8;
    var rad = step * 0.62;
    for (var y = -step; y < H + step; y += step * 0.72) {
      var row = Math.round(y / (step * 0.72));
      for (var x = -step; x < W + step; x += step) {
        var ox = x + (row % 2) * (step / 2);
        var jit = (r() - 0.5) * 0.6;
        // 鳞片高光弧（上半）
        c.beginPath();
        c.arc(ox + jit, y, rad, Math.PI * 1.06, Math.PI * 1.94);
        c.strokeStyle = 'rgba(255,255,255,' + (0.07 + r() * 0.10).toFixed(3) + ')';
        c.lineWidth = 1.1; c.stroke();
        // 鳞片根部阴影（下半），制造叠压立体感
        c.beginPath();
        c.arc(ox + jit, y - 0.5, rad, Math.PI * 0.10, Math.PI * 0.90);
        c.strokeStyle = 'rgba(0,0,0,' + (0.05 + r() * 0.07).toFixed(3) + ')';
        c.lineWidth = 0.9; c.stroke();
      }
    }

    // 3) 自然斑纹（保留品种特征，但压低饱和度，不用发光色）
    var stripeRgb = hexToRgb(pal.mid);
    if (kind === 0) {
      for (var i = 0; i < 9; i++) {
        var sx = i * 19 + r() * 8;
        c.fillStyle = rgba(stripeRgb, 0.10 + r() * 0.14);
        c.fillRect(sx, 0, 2 + r() * 4, H);
      }
    } else if (kind === 1) {
      for (var j = 0; j < 34; j++) {
        c.beginPath(); c.arc(r() * W, r() * H, 1.2 + r() * 4.5, 0, 7);
        c.fillStyle = 'rgba(20,25,30,' + (0.05 + r() * 0.14).toFixed(3) + ')'; c.fill();
      }
    } else if (kind === 3) {
      for (var k2 = 0; k2 < 22; k2++) {
        var px = r() * W, py = r() * H, pr = 4 + r() * 16;
        var g2 = c.createRadialGradient(px, py, 0, px, py, pr);
        g2.addColorStop(0, 'rgba(255,255,255,' + (0.05 + r() * 0.10).toFixed(3) + ')');
        g2.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = g2; c.beginPath(); c.arc(px, py, pr, 0, 7); c.fill();
      }
    }

    // 4) 真实侧线：一条细的浅色带，微弱、不发光
    c.beginPath();
    c.moveTo(0, H * 0.54);
    for (var lx = 0; lx <= W; lx += 6) c.lineTo(lx, H * 0.54 + Math.sin(lx * 0.07) * 1.6);
    c.strokeStyle = 'rgba(255,255,255,0.13)'; c.lineWidth = 1.2; c.stroke();

    // 5) 腹部高光
    var g3 = c.createLinearGradient(0, H * 0.62, 0, H);
    g3.addColorStop(0, 'rgba(255,255,255,0)');
    g3.addColorStop(1, 'rgba(255,255,255,0.14)');
    c.fillStyle = g3; c.fillRect(0, H * 0.62, W, H * 0.38);

    tex.needsUpdate = true;
  }

  function toPhysical(old, kind) {
    if (!old || !old.isMeshPhongMaterial) return old;
    var m = new THREE.MeshPhysicalMaterial({
      color: old.color ? old.color.clone() : new THREE.Color(0xffffff),
      map: old.map || null,
      side: old.side,
      transparent: old.transparent,
      opacity: old.opacity,
      depthWrite: old.depthWrite,
      roughness: kind === 'fin' ? 0.34 : 0.30,
      metalness: 0.0,
      clearcoat: kind === 'fin' ? 0.55 : 0.85,
      clearcoatRoughness: kind === 'fin' ? 0.22 : 0.16
    });
    // 写实：去掉科幻虹彩与荧光自发光
    if (m.iridescence !== undefined) m.iridescence = 0.0;
    if (m.sheen !== undefined) m.sheen = kind === 'fin' ? 0.25 : 0.15;
    m.emissive = new THREE.Color(0x000000);
    m.emissiveIntensity = 0;
    m.emissiveMap = null;
    return m;
  }

  REAL.onFish(function (g, fish, opts) {
    if (!g || !g.userData) return;
    var u = g.userData;
    var seed = fish.seed || fish.codexSeed || 4242;
    var kind = (seed % 6);

    // 重绘皮肤贴图
    if (u.bodyMat && u.bodyMat.map && u.pal) {
      repaintSkin(u.bodyMat.map, u.pal, kind, seed);
      u.bodyMat.map.needsUpdate = true;
    }

    // 材质升级
    if (u.bodyMat) u.bodyMat = toPhysical(u.bodyMat, 'body');
    if (u.finMat) u.finMat = toPhysical(u.finMat, 'fin');
    g.traverse(function (o) {
      if (o.isMesh && o.material) {
        if (Array.isArray(o.material)) {
          o.material = o.material.map(function (m) { return toPhysical(m, 'part'); });
        } else if (o.material.isMeshPhongMaterial) {
          o.material = toPhysical(o.material, 'part');
        }
      }
    });
  });

  console.info('[REAL] 写实鱼体已挂载（鳞片纹理 + Physical 材质）');
})();

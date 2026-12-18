/* =====================================================================
   深渊低语 · 科幻美术增强 — 鱼体部件
   为每条鱼增加科幻细节：
     · 发光眼环（虹膜外圈的能量环）
     · 生物荧光斑点（沿身体的发光粒子）
     · 数据流光环（隐藏/变异鱼更明显）
   ===================================================================== */
(function () {
  'use strict';
  if (!window.ARTFX) return;

  ARTFX.onFish(function (g, fish, opts) {
    if (!g || !g.userData || !g.userData.pal) return;
    var pal = g.userData.pal;
    var glowC = pal.glowC || new THREE.Color(0x66ddff);
    var hidden = !!(fish && fish.hidden);
    var boss = !!(opts && opts.boss);
    var rng = ARTFX.rng(((fish && fish.seed) || 12345) >>> 0);

    // 1) 生物荧光斑点：沿鱼身分布的小发光球
    var dotGeo = new THREE.SphereGeometry(0.012, 6, 5);
    var dotMat = new THREE.MeshBasicMaterial({
      color: glowC, transparent: true, opacity: hidden ? 0.95 : 0.7,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    var dots = new THREE.Group();
    var count = hidden ? 22 : 12;
    for (var i = 0; i < count; i++) {
      var d = new THREE.Mesh(dotGeo, dotMat);
      var u = 0.15 + rng() * 0.7;           // 沿身体长度
      var ang = rng() * Math.PI * 2;
      var rr = 0.28 * (0.7 + rng() * 0.3);
      d.position.set(
        (u - 0.5) * 1.6,
        Math.sin(ang) * rr * 0.45,
        Math.cos(ang) * rr
      );
      d.scale.setScalar(0.6 + rng() * 0.9);
      d.userData.phase = rng() * Math.PI * 2;
      dots.add(d);
    }
    dots.userData.bioDots = true;
    g.add(dots);

    // 2) 数据流光环：隐藏/Boss 鱼周围旋转的能量环
    if (hidden || boss) {
      var ringMat = new THREE.MeshBasicMaterial({
        color: glowC, transparent: true, opacity: boss ? 0.5 : 0.35,
        side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false
      });
      for (var k = 0; k < 2; k++) {
        var ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.78 + k * 0.18, 0.006, 6, 48),
          ringMat
        );
        ring.rotation.x = Math.PI / 2 + (k ? 0.3 : -0.2);
        ring.userData.spinRing = (k ? -1 : 1) * (0.4 + k * 0.2);
        g.add(ring);
      }
    }

    // 动画：荧光呼吸 + 光环旋转
    ARTFX.onFrame(function (dt, t) {
      if (!g.parent) return; // 已移除则跳过
      dots.children.forEach(function (d) {
        var s = 0.6 + 0.5 * (0.5 + 0.5 * Math.sin(t * 3 + d.userData.phase));
        d.scale.setScalar(s);
      });
      g.children.forEach(function (o) {
        if (o.userData.spinRing) o.rotation.z += o.userData.spinRing * dt;
      });
    });
  });

  console.info('[ARTFX] 鱼体科幻部件增强已挂载');
})();

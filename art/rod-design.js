/* =====================================================================
   深渊低语 · 科幻美术增强 — 科幻鱼竿
   在鱼竿组（F.rodGroup）中加入：
     · 竿身能量导光条
     · 竿尖发光节点（与抛竿蓄力联动）
   ===================================================================== */
(function () {
  'use strict';
  if (!window.ARTFX) return;

  ARTFX.onScene(function (F, scene) {
    if (!F.rodGroup) return;
    var rng = ARTFX.rng(31415);
    // 竿身能量条：沿竿方向布置一串发光节点
    var strip = new THREE.Group();
    var nodeGeo = new THREE.SphereGeometry(0.012, 6, 5);
    var nodeMat = new THREE.MeshBasicMaterial({
      color: 0x66e0ff, transparent: true, opacity: 0.8,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    for (var i = 0; i < 16; i++) {
      var n = new THREE.Mesh(nodeGeo, nodeMat);
      // 沿竿身大致方向（本地 Y 轴）分布
      n.position.set(0, -0.9 + i * 0.12, 0.02);
      n.scale.setScalar(0.5 + rng() * 0.5);
      strip.add(n);
    }
    F.rodGroup.add(strip);
    F.artRodStrip = { group: strip, mat: nodeMat };

    ARTFX.onFrame(function (dt, t) {
      if (!F.artRodStrip) return;
      // 蓄力时导光条增亮
      var charge = 0;
      try { if (typeof fp !== 'undefined' && fp.charging) charge = fp.power || 0.5; } catch (e) {}
      var glow = 0.5 + 0.3 * Math.sin(t * 3) + charge * 0.5;
      F.artRodStrip.mat.opacity = Math.min(1, Math.max(0.2, glow));
      F.artRodStrip.mat.color.setHex(charge > 0.01 ? 0xffd257 : 0x66e0ff);
    });
  });

  console.info('[ARTFX] 科幻鱼竿增强已挂载');
})();

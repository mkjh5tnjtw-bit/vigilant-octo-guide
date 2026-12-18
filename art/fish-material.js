/* =====================================================================
   深渊低语 · 科幻美术增强 — 鱼体材质
   把鱼体/鱼鳍的 MeshPhongMaterial 升级为具备虹彩(iridescence)、
   清漆层(clearcoat) 的 MeshPhysicalMaterial，营造湿润、拟真、
   带金属光泽的科幻生物质感。Three.js r149 支持这两个特性。
   非侵入：在鱼模型钩子中替换材质，保留原贴图与发光色。
   ===================================================================== */
(function () {
  'use strict';
  if (!window.ARTFX) return;

  function upgradeMat(old, kind) {
    if (!old || !old.isMeshPhongMaterial) return old;
    var p = {
      color: old.color.clone(),
      map: old.map || null,
      emissive: old.emissive ? old.emissive.clone() : new THREE.Color(0x000000),
      emissiveMap: old.emissiveMap || null,
      emissiveIntensity: old.emissiveIntensity || 1,
      side: old.side,
      transparent: old.transparent,
      opacity: old.opacity,
      depthWrite: old.depthWrite
    };
    var m = new THREE.MeshPhysicalMaterial(p);
    // 湿润清漆层：模拟粘液/鳞片反光
    m.clearcoat = kind === 'fin' ? 0.55 : 0.9;
    m.clearcoatRoughness = kind === 'fin' ? 0.28 : 0.18;
    // 虹彩：随视角变化的薄膜干涉色，是"科幻生物"的关键
    m.iridescence = kind === 'fin' ? 0.5 : 0.85;
    m.iridescenceIOR = 1.35;
    if (m.iridescenceThicknessRange) m.iridescenceThicknessRange = [120, 480];
    m.roughness = kind === 'fin' ? 0.35 : 0.42;
    m.metalness = 0.12;
    m.sheen = 0.4;
    if (m.sheenColor) m.sheenColor = (old.color ? old.color.clone() : new THREE.Color(0x88bbff));
    return m;
  }

  ARTFX.onFish(function (g, fish, opts) {
    if (!g || !g.userData) return;
    if (g.userData.bodyMat) {
      var nb = upgradeMat(g.userData.bodyMat, 'body');
      g.userData.bodyMat = nb;
    }
    if (g.userData.finMat) {
      var nf = upgradeMat(g.userData.finMat, 'fin');
      g.userData.finMat = nf;
    }
    // 遍历所有 Mesh，替换仍为 Phong 的材质
    g.traverse(function (o) {
      if (o.isMesh && o.material && o.material.isMeshPhongMaterial) {
        o.material = upgradeMat(o.material, 'part');
      }
    });
  });

  console.info('[ARTFX] 鱼体物理材质增强已挂载');
})();

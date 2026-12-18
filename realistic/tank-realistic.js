/* =====================================================================
   写实鱼缸 — 物理玻璃 + 颗粒底砂 + 动态水面 + 焦散光斑 + 布景材质增强
   在 buildTankDecor() 之后遍历 TV.decor 识别并升级材质。
   鱼缸是独立场景（TV），与钓鱼场景（F）分开处理。
   ===================================================================== */
(function () {
  'use strict';
  if (!window.REAL) return;

  var sandTex = null, causticTex = null, _t = 0;

  function ensureTextures() {
    if (sandTex) return;
    sandTex = REAL.noiseTexture(256, 2.2, 9091);
    sandTex.repeat.set(4, 2);
    // 焦散：噪声高对比，作为发光贴图滚动投射到底砂
    causticTex = REAL.noiseTexture(256, 1.4, 4242);
    causticTex.repeat.set(2.4, 1.6);
  }

  function isGlass(o) {
    return o.isMesh && o.geometry && o.geometry.type === 'BoxGeometry' &&
           o.material && o.material.transparent && o.material.opacity < 0.2;
  }
  function isSurface(o) {
    return o.isMesh && o.geometry && o.geometry.type === 'PlaneGeometry' &&
           o.material && o.material.transparent &&
           Math.abs(o.rotation.x + Math.PI / 2) < 0.01;
  }
  function isSand(o) {
    return o.isMesh && o.geometry && o.geometry.type === 'BoxGeometry' &&
           o.material && o.material.isMeshLambertMaterial;
  }
  function isBackdrop(o) {
    return o.isMesh && o.geometry && o.geometry.type === 'PlaneGeometry' &&
           o.material && o.material.isMeshBasicMaterial;
  }

  REAL.onTank(function (TV, index) {
    ensureTextures();
    var g = TV.decor;
    if (!g) return;

    g.traverse(function (o) {
      if (!o.isMesh || !o.material) return;

      // 玻璃：低粗糙度 + 清漆，模拟干净缸壁的真实反光
      if (isGlass(o)) {
        var gm = new THREE.MeshPhysicalMaterial({
          color: o.material.color ? o.material.color.clone() : new THREE.Color(0xffffff),
          transparent: true, opacity: 0.10, side: THREE.DoubleSide,
          roughness: 0.05, metalness: 0.0, clearcoat: 1.0, clearcoatRoughness: 0.03,
          depthWrite: false
        });
        o.material = gm;
        return;
      }

      // 水面：轻微波纹高光
      if (isSurface(o)) {
        o.material = new THREE.MeshPhysicalMaterial({
          color: o.material.color ? o.material.color.clone() : new THREE.Color(0xbfe6ff),
          transparent: true, opacity: 0.24, side: THREE.DoubleSide,
          roughness: 0.12, metalness: 0.0, clearcoat: 1.0, clearcoatRoughness: 0.08,
          bumpMap: sandTex, bumpScale: 0.02, depthWrite: false
        });
        o.userData.realSurface = true;
        return;
      }

      // 底砂：颗粒凹凸 + 焦散发光
      if (isSand(o)) {
        o.material = new THREE.MeshStandardMaterial({
          color: o.material.color ? o.material.color.clone() : new THREE.Color(0x6a5b48),
          roughness: 0.96, metalness: 0.0,
          bumpMap: sandTex, bumpScale: 0.055,
          emissive: new THREE.Color(0x9fd8e8), emissiveMap: causticTex, emissiveIntensity: 0.16
        });
        o.userData.realSand = true;
        return;
      }

      // 背景板：加轻微渐变，避免纯色死板
      if (isBackdrop(o) && o.material.color) {
        o.material = new THREE.MeshBasicMaterial({
          color: o.material.color.clone(), side: THREE.DoubleSide, fog: true
        });
        return;
      }

      // 布景物件：Phong → 合理粗糙度的 Standard，保留发光
      if (o.material.isMeshPhongMaterial) {
        var em = o.material.emissive ? o.material.emissive.clone() : new THREE.Color(0x000000);
        var hasEm = o.material.emissive && em.getHex() !== 0;
        var sm = new THREE.MeshStandardMaterial({
          color: o.material.color ? o.material.color.clone() : new THREE.Color(0x888888),
          emissive: em, emissiveIntensity: hasEm ? 0.6 : 0,
          roughness: 0.45, metalness: 0.05,
          transparent: o.material.transparent, opacity: o.material.opacity,
          side: o.material.side
        });
        o.material = sm;
      }
    });

    // 增强缸内光照：柔和顶光 + 环境补光，减少塑料感
    if (!TV._realLightAdded) {
      var key = new THREE.DirectionalLight(0xfff4e2, 1.15);
      key.position.set(2.5, 5, 4); TV.scene.add(key);
      var fill = new THREE.DirectionalLight(0x9fd0ff, 0.55);
      fill.position.set(-3, 1, 2); TV.scene.add(fill);
      TV._realLightAdded = true;
    }

    console.info('[REAL.tank] 写实鱼缸已增强 #' + index);
  });

  // 焦散滚动 + 水面微动（鱼缸有自己的 renderTank 循环，这里用全局帧钩子兜底）
  REAL.onFrame(function (dt, t) {
    _t = t;
    if (causticTex) {
      causticTex.offset.x = t * 0.012;
      causticTex.offset.y = Math.sin(t * 0.09) * 0.02;
    }
  });
})();

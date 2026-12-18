/* =====================================================================
   深渊低语 · 科幻美术增强 — 场景光照与氛围
     · 增加两盏冷暖对撞的补光（科幻双色照明）
     · 天空顶部叠加极光带（通过 sky fragment 注入）
   非侵入：遍历查找天空 shader 材质，注入极光代码并声明所需 uniform。
   ===================================================================== */
(function () {
  'use strict';
  if (!window.ARTFX) return;

  ARTFX.onScene(function (F, scene) {
    // 科幻双色补光：青色轮廓光 + 紫色环境光
    var rim = new THREE.DirectionalLight(0x2fd8ff, 0.45);
    rim.position.set(20, 8, -18);
    scene.add(rim);
    var fill = new THREE.DirectionalLight(0x9a5cff, 0.28);
    fill.position.set(-18, 6, 12);
    scene.add(fill);
    F.artRim = rim; F.artFill = fill;

    // 遍历查找天空材质（含 uTop / uBot uniform 的 ShaderMaterial）
    var skyMat = null;
    scene.traverse(function (o) {
      if (o.isMesh && o.material && o.material.uniforms &&
          o.material.uniforms.uTop && o.material.uniforms.uBot && o.material.fragmentShader) {
        skyMat = o.material;
      }
    });

    if (skyMat && skyMat.fragmentShader.indexOf('uArtTime') < 0) {
      // 关键：先声明 uniform，再注入极光（注入点处 vW / h / c 均在作用域内）
      skyMat.uniforms.uArtTime = { value: 0 };
      skyMat.fragmentShader = 'uniform float uArtTime;\n' + skyMat.fragmentShader;
      var inject = [
        'float aur = sin(vW.x*8.0 + uArtTime*0.6)*0.5+0.5;',
        'float band = smoothstep(0.30,0.75,h) * (1.0-smoothstep(0.75,0.98,h));',
        'c += vec3(0.12,0.45,0.55) * aur * band * 0.35;',
        'c += vec3(0.35,0.10,0.45) * (1.0-aur) * band * 0.20;'
      ].join('\n');
      skyMat.fragmentShader = skyMat.fragmentShader.replace(
        'gl_FragColor = vec4(c,1.0);', inject + '\n gl_FragColor = vec4(c,1.0);');
      skyMat.needsUpdate = true;
      F.artSky = skyMat;
    }

    ARTFX.onFrame(function (dt, t) {
      if (F.artSky && F.artSky.uniforms.uArtTime) F.artSky.uniforms.uArtTime.value = t;
      if (F.artRim) F.artRim.intensity = 0.40 + 0.10 * Math.sin(t * 0.8);
    });
  });

  console.info('[ARTFX] 场景光照氛围增强已挂载');
})();

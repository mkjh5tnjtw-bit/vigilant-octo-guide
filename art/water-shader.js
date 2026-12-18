/* =====================================================================
   深渊低语 · 科幻美术增强 — 水面着色器
   在原水面 fragment 上注入：
     · 霓虹扫描线（能量波纹）
     · Depth 辉光边缘
   非侵入：直接修改 water 材质的 fragmentShader 字符串。
   ===================================================================== */
(function () {
  'use strict';
  if (!window.ARTFX) return;

  ARTFX.onScene(function (F, scene) {
    if (!F.waterU) return;
    // 找到水面 mesh：含 uShallow uniform 的 ShaderMaterial
    var water = null;
    scene.traverse(function (o) {
      if (o.isMesh && o.material && o.material.uniforms && o.material.uniforms.uShallow) water = o;
    });
    if (!water || !water.material.fragmentShader) return;
    var fs = water.material.fragmentShader;
    if (fs.indexOf('uArtTime') >= 0) return;

    water.material.uniforms.uArtTime = { value: 0 };
    var inject = `
      float scan = sin(vW.z*1.4 - uTime*3.0)*0.5+0.5;
      float neon = smoothstep(0.86,1.0,scan) * 0.16;
      col += vec3(0.15,0.75,1.0) * neon;
      float ring = sin(length(vW.xz-cameraPosition.xz)*0.5 - uTime*2.0);
      col += vec3(0.1,0.4,0.6) * smoothstep(0.9,1.0,ring*0.5+0.5) * 0.10;`;
    fs = fs.replace('gl_FragColor = vec4(col,0.96);', inject + '\n gl_FragColor = vec4(col,0.96);');
    water.material.fragmentShader = fs;
    water.material.needsUpdate = true;

    ARTFX.onFrame(function (dt, t) {
      if (water.material.uniforms.uArtTime) water.material.uniforms.uArtTime.value = t;
    });
    console.info('[ARTFX] 水面霓虹着色器增强已挂载');
  });
})();

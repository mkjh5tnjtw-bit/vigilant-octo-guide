/* =====================================================================
   写实天空 — 大气散射渐变 + 太阳光盘 + 柔和光晕 + 高空薄云
   替换原 scene.js 中简单两段线性渐变的天空。
   复用原 skyU 的 uTop/uBot（天气系统会更新它们）。
   ===================================================================== */
(function () {
  'use strict';
  if (!window.REAL) return;

  var VERT = [
    'varying vec3 vDir;',
    'void main(){',
    '  vDir = normalize(position);',
    '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);',
    '}'
  ].join('\n');

  var FRAG = [
    'uniform vec3 uTop, uBot, uSunDir, uSunCol;',
    'uniform float uTime;',
    'varying vec3 vDir;',
    'float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }',
    'float noise(vec2 p){',
    '  vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);',
    '  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y);',
    '}',
    'void main(){',
    '  vec3 dir = normalize(vDir);',
    '  float h = clamp(dir.y * 1.25 + 0.10, 0.0, 1.0);',
    '  // 大气散射：地平线暖白 → 天顶冷蓝（幂曲线更自然）',
    '  vec3 col = mix(uBot, uTop, pow(h, 0.62));',
    '  // 太阳光盘 + 光晕',
    '  float sd = max(dot(dir, normalize(uSunDir)), 0.0);',
    '  col += uSunCol * pow(sd, 2200.0) * 3.2;',  // 光盘
    '  col += uSunCol * pow(sd, 26.0) * 0.35;',    // 内层光晕
    '  col += uSunCol * pow(sd, 5.0) * 0.10;',     // 大范围散射
    '  // 高空薄云：仅上半天空，低对比、缓慢飘动',
    '  if(dir.y > 0.06){',
    '    vec2 uv = dir.xz / max(dir.y, 0.15) * 0.55;',
    '    float cl = noise(uv*1.6 + uTime*0.02)*0.6 + noise(uv*3.2 - uTime*0.015)*0.4;',
    '    float mask = smoothstep(0.58, 0.78, cl) * smoothstep(0.06, 0.30, dir.y);',
    '    col = mix(col, vec3(1.0), mask * 0.42);',
    '  }',
    '  gl_FragColor = vec4(col, 1.0);',
    '}'
  ].join('\n');

  REAL.onScene(function (F, scene) {
    var sky = null;
    scene.traverse(function (o) {
      if (o.isMesh && o.material && o.material.isShaderMaterial &&
          o.material.uniforms && o.material.uniforms.uTop && o.material.uniforms.uBot) sky = o;
    });
    if (!sky) { console.warn('[REAL.sky] 未找到天空'); return; }

    var u = sky.material.uniforms;
    u.uSunDir = { value: new THREE.Vector3(-16, 26, -30).normalize() };
    u.uSunCol = { value: new THREE.Color(0xfff2d6) };
    u.uTime = { value: 0 };
    if (F.sun && F.sun.position) {
      u.uSunDir.value.copy(F.sun.position).normalize();
      u.uSunCol.value.copy(F.sun.color);
    }
    sky.material.vertexShader = VERT;
    sky.material.fragmentShader = FRAG;
    sky.material.needsUpdate = true;

    // 驱动天空云层时间（复用 REAL 帧钩子，不依赖水面）
    REAL.onFrame(function (dt, t) { if (u.uTime) u.uTime.value = t; });
    F.skyRealU = u;
    console.info('[REAL.sky] 写实天空已注入（大气散射 + 太阳 + 薄云）');
  });
})();

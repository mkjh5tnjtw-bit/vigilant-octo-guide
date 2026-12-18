/* =====================================================================
   写实海面 — 多层 Gerstner 波 + 菲涅尔反射 + 天空/太阳反射 + 次表面散射
   替换原 scene.js 中单层 sin 波 + 幂函数高光的水面材质。
   复用原 waterU 的 uTime（renderScene 持续更新），并新增太阳/天空 uniform。
   ===================================================================== */
(function () {
  'use strict';
  if (!window.REAL) return;

  var VERT = [
    'uniform float uTime;',
    'varying vec3 vW;',
    'varying float vH;',
    'vec3 gerstner(vec2 p, vec2 dir, float steep, float wl, float speed, float t){',
    '  float k = 6.2831853 / wl;',
    '  float c = sqrt(9.8 / k);',
    '  vec2 d = normalize(dir);',
    '  float f = k * (dot(d, p) - c * speed * t);',
    '  float a = steep / k;',
    '  return vec3(d.x * a * cos(f), a * sin(f), d.y * a * cos(f));',
    '}',
    'void main(){',
    '  vec3 p = position;',
    '  vec2 xz = p.xz;',
    '  vec3 disp = vec3(0.0);',
    '  disp += gerstner(xz, vec2( 1.0, 0.25), 0.42, 17.0, 1.00, uTime);',
    '  disp += gerstner(xz, vec2(-0.70, 1.0), 0.30, 11.0, 1.15, uTime);',
    '  disp += gerstner(xz, vec2( 0.40,-1.0), 0.22,  6.5, 1.35, uTime);',
    '  disp += gerstner(xz, vec2( 1.0, 1.0), 0.14,  3.6, 1.60, uTime);',
    '  p += disp;',
    '  vH = disp.y;',
    '  vec4 wp = modelMatrix * vec4(p, 1.0);',
    '  vW = wp.xyz;',
    '  gl_Position = projectionMatrix * viewMatrix * wp;',
    '}'
  ].join('\n');

  var FRAG = [
    'uniform float uTime;',
    'uniform vec3 uShallow, uDeep, uSun, uFog, uSkyTop, uSkyHorizon, uSunDir;',
    'uniform float uFogD;',
    'varying vec3 vW;',
    'varying float vH;',
    'vec3 waveNormal(vec2 p, float t){',
    '  vec2 g = vec2(0.0);',
    '  float f;',
    '  f = dot(normalize(vec2( 1.0, 0.25)), p) * 0.370 + t * 1.45; g += 0.42 * 0.370 * normalize(vec2( 1.0, 0.25)) * cos(f);',
    '  f = dot(normalize(vec2(-0.70, 1.0)), p) * 0.571 + t * 1.72; g += 0.30 * 0.571 * normalize(vec2(-0.70, 1.0)) * cos(f);',
    '  f = dot(normalize(vec2( 0.40,-1.0)), p) * 0.967 + t * 2.05; g += 0.22 * 0.967 * normalize(vec2( 0.40,-1.0)) * cos(f);',
    '  f = dot(normalize(vec2( 1.0, 1.0)), p) * 1.745 + t * 2.60; g += 0.14 * 1.745 * normalize(vec2( 1.0, 1.0)) * cos(f);',
    '  // 高频毛细波细节',
    '  g += 0.020 * vec2(cos(p.x*3.1 + t*3.4), cos(p.y*2.7 - t*3.0));',
    '  return normalize(vec3(-g.x, 1.0, -g.y));',
    '}',
    'void main(){',
    '  vec3 N = waveNormal(vW.xz, uTime);',
    '  vec3 V = normalize(cameraPosition - vW);',
    '  vec3 L = normalize(uSunDir);',
    '  float ndv = max(dot(N, V), 0.0);',
    '  // Schlick 菲涅尔，水的 F0≈0.02',
    '  float fres = 0.02 + 0.98 * pow(1.0 - ndv, 5.0);',
    '  // 天空反射：按反射向量仰角采样天空渐变',
    '  vec3 R = reflect(-V, N);',
    '  float st = clamp(R.y * 0.5 + 0.5, 0.0, 1.0);',
    '  vec3 skyRefl = mix(uSkyHorizon, uSkyTop, pow(st, 0.65));',
    '  // 水体本色：近岸浅、远水深，波峰更亮',
    '  float heightMix = clamp(vH * 1.2 + 0.5, 0.0, 1.0);',
    '  vec3 body = mix(uDeep, uShallow, heightMix * 0.5 + 0.10);',
    '  // 菲涅尔合成：掠射角强反射天空，正视角看深水',
    '  vec3 col = mix(body, skyRefl, fres * 0.96);',
    '  // 太阳镜面：宽高光 + 锐利火花',
    '  vec3 H = normalize(L + V);',
    '  float nh = max(dot(N, H), 0.0);',
    '  col += uSun * (pow(nh, 90.0) * 0.9 + pow(nh, 1400.0) * 2.6);',
    '  // 次表面散射：波峰透光，呈现绿松石色',
    '  float sss = pow(max(vH, 0.0), 1.6) * (0.30 + 0.70 * ndv);',
    '  col += uShallow * sss * 0.30;',
    '  // 波峰泡沫：仅极高波峰，克制使用',
    '  float foam = smoothstep(0.46, 0.62, vH);',
    '  col = mix(col, vec3(0.94, 0.97, 1.0), foam * 0.16);',
    '  // 距离雾',
    '  float d = length(vW.xz - cameraPosition.xz);',
    '  float fogF = 1.0 - exp(-pow(d * uFogD, 2.0));',
    '  col = mix(col, uFog, clamp(fogF, 0.0, 0.94));',
    '  gl_FragColor = vec4(col, 0.99);',
    '}'
  ].join('\n');

  REAL.onScene(function (F, scene) {
    var water = null;
    scene.traverse(function (o) {
      if (o.isMesh && o.material && o.material.isShaderMaterial &&
          o.material.uniforms && o.material.uniforms.uShallow) water = o;
    });
    if (!water) { console.warn('[REAL.water] 未找到水面'); return; }

    var u = water.material.uniforms;
    // 保留原 uTime 引用；补充写实所需 uniform
    u.uSkyTop = { value: new THREE.Color(0x3b7fc4) };
    u.uSkyHorizon = { value: new THREE.Color(0xdfeaf2) };
    u.uSunDir = { value: new THREE.Vector3(-16, 26, -30).normalize() };
    if (F.sun && F.sun.position) u.uSunDir.value.copy(F.sun.position).normalize();

    water.material.vertexShader = VERT;
    water.material.fragmentShader = FRAG;
    water.material.transparent = true;
    water.material.needsUpdate = true;
    F.waterRealU = u;
    console.info('[REAL.water] 写实海面已注入（Gerstner + 菲涅尔 + SSS）');
  });
})();

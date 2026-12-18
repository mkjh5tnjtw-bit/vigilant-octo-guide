/* =====================================================================
   写实海面 — 低幅 Gerstner 波 + 时变波向/相位 + 细碎涟漪 + 菲涅尔反射 + 胶片色调映射
   ---------------------------------------------------------------------
   v2.2 修正：
   · 波幅降低到真实浅海/湖泊量级（0.3m 级，不再是 1m+ 的大土包）
   · 每列波的方向、初相位、振幅随时间缓慢漂移 —— 每一秒浪形都不同，杜绝机械重复
   · 法线由顶点位移差分得到，与顶点波形严格一致（修复法线错配）
   · 叠加双层噪声涟漪法线，水皮细碎、有颗粒感
   · 镜面高光收窄减弱 + ACES 近似色调映射，去掉中心一大团死白
   ===================================================================== */
(function () {
  'use strict';
  if (!window.REAL) return;

  var VERT = [
    'uniform float uTime;',
    'varying vec3 vW;',
    'varying vec3 vN;',
    'varying float vH;',
    'const float PI = 3.14159265;',
    'vec3 gerstner(vec2 p, float ang, float steep, float wl, float speed, float ph, float t){',
    '  float k = 2.0 * PI / wl;',
    '  float c = sqrt(9.81 / k);',
    '  vec2 d = vec2(cos(ang), sin(ang));',
    '  float f = k * (dot(d, p) - c * speed * t) + ph;',
    '  float a = steep / k;',
    '  return vec3(d.x * a * cos(f), a * sin(f), d.y * a * cos(f));',
    '}',
    '// 时变波场：方向缓慢旋转、相位慢慢漂移，使每次浪形都不重复',
    'vec3 waveDisp(vec2 p, float t){',
    '  vec3 s = vec3(0.0);',
    '  s += gerstner(p, 0.35 + 0.46 * sin(t * 0.11),       0.060, 15.0, 0.85, 0.7 * sin(t * 0.23), t);',
    '  s += gerstner(p, 1.90 + 0.58 * sin(t * 0.09 + 1.3), 0.048,  9.1, 1.05, 1.7 + 0.9 * sin(t * 0.19 + 0.4), t);',
    '  s += gerstner(p, -0.70 + 0.68 * sin(t * 0.13 + 2.1),0.050,  5.3, 1.25, 3.1 + 1.1 * sin(t * 0.27 + 1.9), t);',
    '  s += gerstner(p, 2.45 + 0.82 * sin(t * 0.16 + 4.0), 0.045,  2.9, 1.55, 0.6 + 1.3 * sin(t * 0.31 + 2.6), t);',
    '  s += gerstner(p, 0.95 + 0.92 * sin(t * 0.21 + 5.2), 0.040,  1.65, 1.85, 2.2 + 1.5 * sin(t * 0.37 + 0.9), t);',
    '  return s;',
    '}',
    'void main(){',
    '  vec3 pos = position;',
    '  vec2 p = pos.xz;',
    '  float tw = uTime * 0.42;   // 水波流速：放慢到真实缓流观感',
    '  vec3 disp = waveDisp(p, tw);',
    '  float e = 0.18;',
    '  vec3 dX = waveDisp(p + vec2(e, 0.0), tw);',
    '  vec3 dZ = waveDisp(p + vec2(0.0, e), tw);',
    '  vec3 wp0 = vec3(p.x + disp.x, pos.y + disp.y, p.y + disp.z);',
    '  // 法线：由同一波场差分得到（含水平位移压缩项）',
    '  float hx = (dX.y - disp.y) / e;',
    '  float hz = (dZ.y - disp.y) / e;',
    '  float ux = (dX.x - disp.x) / e;',
    '  float uz = (dZ.z - disp.z) / e;',
    '  vec3 n = normalize(vec3(-hx / (1.0 + ux), 1.0, -hz / (1.0 + uz)));',
    '  vec4 wp = modelMatrix * vec4(wp0, 1.0);',
    '  vN = normalize(mat3(modelMatrix) * n);',
    '  vH = disp.y;',
    '  vW = wp.xyz;',
    '  gl_Position = projectionMatrix * viewMatrix * wp;',
    '}'
  ].join('\n');

  var FRAG = [
    'uniform float uTime;',
    'uniform vec3 uShallow, uDeep, uSun, uFog, uSkyTop, uSkyHorizon, uSunDir;',
    'uniform float uFogD;',
    'varying vec3 vW;',
    'varying vec3 vN;',
    'varying float vH;',
    'float hash21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }',
    'float vnoise(vec2 p){',
    '  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);',
    '  return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x), mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y);',
    '}',
    '// 细碎涟漪：两层不同方向/速度的噪声梯度，打破规则正弦感',
    'vec2 ripple(vec2 p, float t){',
    '  vec2 g = vec2(0.0);',
    '  vec2 q1 = vec2(p.x * 0.95 + p.y * 0.38, p.y * 1.18 - p.x * 0.31) + vec2(t * 0.43, -t * 0.36);',
    '  vec2 q2 = vec2(p.x * 2.15 - p.y * 0.92, p.y * 1.72 + p.x * 0.84) + vec2(-t * 0.62, t * 0.54);',
    '  float e = 0.35;',
    '  float n0 = vnoise(q1), nx = vnoise(q1 + vec2(e, 0.0)), nz = vnoise(q1 + vec2(0.0, e));',
    '  g += vec2(nx - n0, nz - n0) / e * 0.085;',
    '  n0 = vnoise(q2); nx = vnoise(q2 + vec2(e, 0.0)); nz = vnoise(q2 + vec2(0.0, e));',
    '  g += vec2(nx - n0, nz - n0) / e * 0.038;',
    '  return g;',
    '}',
    'vec3 aces(vec3 x){',
    '  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);',
    '}',
    'void main(){',
    '  float tw = uTime * 0.42;',
    '  vec2 rg = ripple(vW.xz, tw);',
    '  vec3 N = normalize(vN + vec3(-rg.x, 0.0, -rg.y));',
    '  vec3 V = normalize(cameraPosition - vW);',
    '  vec3 L = normalize(uSunDir);',
    '  float ndv = max(dot(N, V), 0.0);',
    '  // Schlick 菲涅尔（水 F0≈0.02）',
    '  float fres = 0.02 + 0.98 * pow(1.0 - ndv, 5.0);',
    '  // 天空反射：按反射向量仰角采样天空渐变 + 太阳方向柔和散射',
    '  vec3 R = reflect(-V, N);',
    '  R.y = abs(R.y);',
    '  float st = clamp(R.y, 0.0, 1.0);',
    '  vec3 skyRefl = mix(uSkyHorizon, uSkyTop, pow(st, 0.55));',
    '  float sunRefl = pow(max(dot(R, L), 0.0), 8.0);',
    '  skyRefl += uSun * sunRefl * 0.16;',
    '  // 水体本色：视距越远越深，波峰微微透亮',
    '  float dist = length(vW - cameraPosition);',
    '  float depthMix = clamp(dist / 26.0, 0.0, 1.0);',
    '  vec3 body = mix(uShallow, uDeep, depthMix * 0.72 + 0.12);',
    '  body = mix(body, uShallow * 1.10, clamp(vH * 1.6, 0.0, 0.30));',
    '  vec3 col = mix(body, skyRefl, clamp(fres * 0.92, 0.0, 1.0));',
    '  // 太阳镜面：碎而窄，避免连成一大片死白',
    '  vec3 H = normalize(L + V);',
    '  float nh = max(dot(N, H), 0.0);',
    '  col += uSun * (pow(nh, 240.0) * 0.36 + pow(nh, 1200.0) * 0.72);',
    '  // 波峰次表面散射（克制）',
    '  float sss = pow(max(vH + 0.05, 0.0), 1.5) * (0.35 + 0.65 * ndv);',
    '  col += uShallow * sss * 1.05;',
    '  // 极轻的浪尖白沫：只在最高波峰且噪声成片处',
    '  float foamMask = smoothstep(0.19, 0.32, vH) * smoothstep(0.55, 0.85, vnoise(vW.xz * 2.6 + tw * 0.25));',
    '  col = mix(col, vec3(0.90, 0.94, 0.97), foamMask * 0.28);',
    '  // 胶片感色调映射：压高光、留层次（雾在映射后混合，保证与天空地平线衔接）',
    '  col = aces(col * 1.08);',
    '  float fogF = 1.0 - exp(-pow(dist * uFogD, 2.0));',
    '  col = mix(col, uFog, clamp(fogF, 0.0, 0.94));',
    '  gl_FragColor = vec4(col, 0.985);',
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
    console.info('[REAL.water] 写实海面已注入（低幅时变 Gerstner + 涟漪 + 菲涅尔 + ACES）');
  });
})();

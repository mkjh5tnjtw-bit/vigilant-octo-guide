/* =====================================================================
   写实海面 v3.1 — 大改：涌浪(顶点) + 双相位平流细浪(片元解析梯度噪声) + 云层倒影
   ---------------------------------------------------------------------
   针对「水流动得太假」重写：
   · 顶点：4 列波长 8.4~34m 长涌浪 Gerstner（真正缓慢推进，dispersion 相位速度），
            波向/相位/振幅随时间慢漂移；水面网格加密到 176×176，杜绝短波欠采样
   · 片元：4 层不同尺度/方向/流速的梯度噪声（Perlin 梯度解析导数），全部用
            「双相位 flow-map」做平流交叉淡入 —— 水纹永远流动但永不整体平移跳帧
   · 低频扭曲场让水纹自然弯折，彻底消除正弦条纹的“假”感
   · 天空反射采样真实天空色（每帧跟随天空/太阳同步）+ 轻微云影明暗 + 太阳方向亮斑
   · Schlick 菲涅尔、波纹受光面明暗、波峰透光/次表面散射、克制浪尖白沫、
     微毛细波高光碎闪、高光肩部压缩、距离雾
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
    '// Gerstner 波：返回 (水平位移x, 高度, 水平位移z)',
    'vec3 gerstner(vec2 p, float ang, float steep, float wl, float spd, float ph, float t){',
    '  float k = 2.0 * PI / wl;',
    '  vec2 d = vec2(cos(ang), sin(ang));',
    '  float f = k * (dot(d, p) - spd * t) + ph;',
    '  float a = steep / k;',
    '  return vec3(d.x * a * cos(f), a * sin(f), d.y * a * cos(f));',
    '}',
    '// 长涌浪场：4 列水波，波向与相位缓慢摆动，每一刻的浪形都不重复',
    'vec3 swell(vec2 p, float t){',
    '  vec3 s = vec3(0.0);',
    '  float gust = 0.86 + 0.14 * sin(t * 0.043);',
    '  s += gerstner(p, 0.42 + 0.30 * sin(t * 0.071),        0.036, 34.0, 1.18, 0.5 * sin(t * 0.13), t);',
    '  s += gerstner(p, -0.48 + 0.42 * sin(t * 0.053 + 1.7), 0.040, 21.0, 0.95, 2.1 + 0.7 * sin(t * 0.11 + 0.6), t);',
    '  s += gerstner(p, 1.15 + 0.55 * sin(t * 0.089 + 3.1),  0.038, 13.0, 0.74, 4.3 + 0.9 * sin(t * 0.15 + 2.2), t);',
    '  s += gerstner(p, -1.42 + 0.60 * sin(t * 0.067 + 4.4), 0.036, 8.4,  0.58, 1.2 + 1.1 * sin(t * 0.19 + 4.0), t);',
    '  return s * gust;',
    '}',
    'void main(){',
    '  vec4 w0 = modelMatrix * vec4(position, 1.0);',
    '  vec2 p = w0.xz;',
    '  float t = uTime;',
    '  vec3 disp = swell(p, t);',
    '  float e = 0.30;',
    '  vec3 dX = swell(p + vec2(e, 0.0), t);',
    '  vec3 dZ = swell(p + vec2(0.0, e), t);',
    '  // 法线由同一波场差分得到（含 Gerstner 水平位移压缩项）',
    '  float hx = (dX.y - disp.y) / e;',
    '  float hz = (dZ.y - disp.y) / e;',
    '  float ux = (dX.x - disp.x) / e;',
    '  float uz = (dZ.z - disp.z) / e;',
    '  vec3 n = normalize(vec3(-hx / (1.0 + ux), 1.0, -hz / (1.0 + uz)));',
    '  vec3 wp = vec3(w0.x + disp.x, w0.y + disp.y, w0.z + disp.z);',
    '  vN = normalize(mat3(modelMatrix) * n);',
    '  vH = disp.y;',
    '  vW = wp;',
    '  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);',
    '}'
  ].join('\n');

  var FRAG = [
    'uniform float uTime;',
    'uniform vec3 uShallow, uDeep, uSun, uFog, uSkyTop, uSkyHorizon, uSunDir;',
    'uniform float uFogD;',
    'varying vec3 vW;',
    'varying vec3 vN;',
    'varying float vH;',
    'float hash12(vec2 p){',
    '  vec3 p3 = fract(vec3(p.xyx) * 0.1031);',
    '  p3 += dot(p3, p3.yzx + 33.33);',
    '  return fract((p3.x + p3.y) * p3.z);',
    '}',
    'vec2 grad2(vec2 i){',
    '  float a = hash12(i) * 6.2831853;',
    '  return vec2(cos(a), sin(a));',
    '}',
    '// 梯度噪声：返回 (值, d/dx, d/dy)，五次插值二阶连续，法线无格子折痕',
    'vec3 gnoise(vec2 p){',
    '  vec2 i = floor(p), f = fract(p);',
    '  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);',
    '  vec2 du = 30.0 * f * f * (f * (f - 2.0) + 1.0);',
    '  vec2 ga = grad2(i), gb = grad2(i + vec2(1.0, 0.0)), gc = grad2(i + vec2(0.0, 1.0)), gd = grad2(i + vec2(1.0, 1.0));',
    '  float va = dot(ga, f), vb = dot(gb, f - vec2(1.0, 0.0)), vc = dot(gc, f - vec2(0.0, 1.0)), vd = dot(gd, f - vec2(1.0, 1.0));',
    '  float k4 = va - vb - vc + vd;',
    '  float v = va + u.x * (vb - va) + u.y * (vc - va) + u.x * u.y * k4;',
    '  vec2 d = ga + u.x * (gb - ga) + u.y * (gc - ga) + u.x * u.y * (ga - gb - gc + gd)',
    '         + du * (u.yx * k4 + vec2(vb - va, vc - va));',
    '  return vec3(v, d);',
    '}',
    '// 双相位 flow-map 平流：同一层噪声分两相错开流动并平滑交叉淡入，水纹永不重复、永不“整体平移”',
    '// 返回 (世界空间梯度x, 世界空间梯度y, 噪声值)',
    'vec3 flowLayer(vec2 p, vec2 vel, float t, float sc, float T, float seed){',
    '  float ph = fract(t / T + seed);',
    '  float w = ph * ph * (3.0 - 2.0 * ph);',
    '  float nrm = inversesqrt(w * w + (1.0 - w) * (1.0 - w));',
    '  vec2 o1 = (p - vel * (ph * T)) * sc + seed * 41.0;',
    '  vec2 o2 = (p - vel * ((ph - 1.0) * T)) * sc + seed * 41.0 + 19.7;',
    '  vec3 n1 = gnoise(o1), n2 = gnoise(o2);',
    '  return vec3(mix(n1.yz, n2.yz, w) * nrm * sc, mix(n1.x, n2.x, w) * nrm);',
    '}',
    '// 高光肩部压缩：0.75 以下保持原色饱和度（不泛白），超出部分平滑滚降',
    'vec3 roll(vec3 x){',
    '  x = max(x, vec3(0.0));',
    '  vec3 a = min(x, vec3(0.75));',
    '  vec3 o = max(x - 0.75, 0.0);',
    '  return a + o / (1.0 + o * 1.5);',
    '}',
    'void main(){',
    '  float t = uTime;',
    '  vec3 V = normalize(cameraPosition - vW);',
    '  float dist = length(vW - cameraPosition);',
    '  // 低频扭曲场：让水纹自然弯折、打破噪声格子的方向感',
    '  vec2 warp = vec2(gnoise(vW.xz * 0.045 + vec2(t * 0.035, 3.1)).y,',
    '                   gnoise(vW.xz * 0.045 + vec2(7.7, -t * 0.028)).y);',
    '  vec2 p = vW.xz + warp * 1.7;',
    '  // 四层细浪：尺度/方向/流速各不相同，远处高频自然衰减（抗闪烁）',
    '  float f1 = exp(-dist * 0.0035);',
    '  float f2 = exp(-dist * 0.010);',
    '  float f3 = exp(-dist * 0.024);',
    '  float f4 = exp(-dist * 0.065);',
    '  vec2 g = vec2(0.0);',
    '  // 四层流向刻意错开方位角（不再同向平行，杜绝横向条纹的“假”感）',
    '  g += flowLayer(p, vec2(0.52, 0.85) * 1.05, t, 0.19, 11.0, 0.17).xy * 0.340 * f1;',
    '  g += flowLayer(p, vec2(0.92, 0.39) * 0.72, t, 0.52, 8.0, 0.43).xy * 0.210 * f2;',
    '  g += flowLayer(p, vec2(-0.20, 0.98) * 0.50, t, 1.45, 6.0, 0.71).xy * 0.095 * f3;',
    '  vec2 g4 = flowLayer(p, vec2(-0.78, 0.62) * 0.36, t, 4.20, 4.6, 0.29).xy * 0.050 * f4;',
    '  g += g4;',
    '  vec3 N = normalize(vN + vec3(-g.x, 0.0, -g.y));',
    '  // 高光专用细脊法线：叠加微毛细波，让太阳倒影碎成一粒粒闪光',
    '  vec3 Ns = normalize(N + vec3(-g4.x * 3.2, 0.0, -g4.y * 3.2));',
    '  vec3 L = normalize(uSunDir);',
    '  float ndv = max(dot(N, V), 0.0);',
    '  // Schlick 菲涅尔（水 F0≈0.02，掠射角增强反射对比）',
    '  float fres = 0.025 + 0.975 * pow(1.0 - ndv, 4.0);',
    '  // 天空反射：地平线暖白 → 天顶蓝的陡峭过渡 + 云层倒影 + 太阳方向光晕',
    '  vec3 R = reflect(-V, N);',
    '  R.y = abs(R.y) + 0.012;',
    '  R = normalize(R);',
    '  float ry = clamp(R.y, 0.0, 1.0);',
    '  vec3 skyRefl = mix(uSkyHorizon * 0.90, uSkyTop, smoothstep(0.0, 0.42, ry));',
    '  skyRefl = mix(skyRefl, uSkyTop * 1.06, smoothstep(0.42, 0.9, ry) * 0.6);',
    '  // 云层倒影：只做轻微的明暗起伏（块状云影会被细浪打碎，无需真实云图）',
    '  float ryf = max(R.y, 0.02);',
    '  vec2 cp = (R.xz / (ryf + 0.20)) * 0.85 + vec2(t * 0.006, t * 0.002);',
    '  float cn = gnoise(cp).x * 0.62 + gnoise(cp * 2.07 + 4.1).x * 0.38;',
    '  float cm = smoothstep(0.05, 0.55, cn) * smoothstep(0.02, 0.18, R.y);',
    '  skyRefl *= 1.0 + cm * 0.14;',
    '  skyRefl += uSun * pow(max(dot(R, L), 0.0), 6.0) * 0.10;',
    '  // 水体本色：近浅远深并整体压暗；波峰透光 + 朝向太阳的次表面散射',
    '  float depthMix = clamp(0.52 + dist / 30.0, 0.0, 1.0);',
    '  vec3 body = mix(uShallow, uDeep, smoothstep(0.0, 1.0, depthMix)) * 0.88;',
    '  // 波纹受光面明暗（朝阳波面亮、背阳波面暗），让细浪在近处也有立体层次',
    '  body *= clamp(0.62 + 0.62 * dot(N, L), 0.46, 1.24);',
    '  float crest = clamp(vH * 2.4 + 0.15, 0.0, 1.0);',
    '  float toward = pow(max(dot(V, -L) * 0.5 + 0.5, 0.0), 2.0);',
    '  body = mix(body, body * 1.32 + uShallow * 0.10, crest * 0.30);',
    '  body += uShallow * toward * crest * 0.14;',
    '  vec3 col = mix(body, skyRefl, clamp(fres, 0.0, 1.0));',
    '  // 太阳镜面：宽窄四层叠加，随细浪碎成闪光带',
    '  vec3 H = normalize(L + V);',
    '  float nh = max(dot(Ns, H), 0.0);',
    '  float spec = pow(nh, 2600.0) * 4.2 + pow(nh, 720.0) * 0.75 + pow(nh, 190.0) * 0.14;',
    '  col += uSun * spec * max(L.y, 0.0);',
    '  // 浪尖白沫：只在最高波峰与细碎噪声条带重合处，稀疏克制',
    '  float fn = flowLayer(p, vec2(0.6, 0.8) * 0.9, t, 2.3, 7.0, 0.77).z;',
    '  float foam = smoothstep(0.25, 0.40, vH) * smoothstep(0.20, 0.55, fn);',
    '  col = mix(col, vec3(0.90, 0.94, 0.96) * (0.62 + 0.38 * max(L.y, 0.0)), foam * 0.50);',
    '  // 高光肩部压缩 + 距离雾（雾色与天空地平线同源，保证衔接）',
    '  col = roll(col);',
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

    // 水面网格加密：330m 平面 176 段（约 1.88m/格），保证长涌浪采样平滑
    var oldGeo = water.geometry;
    var hi = new THREE.PlaneGeometry(330, 330, 176, 176);
    hi.rotateX(-Math.PI / 2);
    water.geometry = hi;
    if (oldGeo && oldGeo.dispose) oldGeo.dispose();

    var u = water.material.uniforms;
    u.uSkyTop = { value: new THREE.Color(0x3b7fc4) };
    u.uSkyHorizon = { value: new THREE.Color(0xdfeaf2) };
    u.uSunDir = { value: new THREE.Vector3(-16, 26, -30).normalize() };
    if (F.sun && F.sun.position) u.uSunDir.value.copy(F.sun.position).normalize();

    water.material.vertexShader = VERT;
    water.material.fragmentShader = FRAG;
    water.material.transparent = true;
    water.material.needsUpdate = true;
    F.waterRealU = u;
    console.info('[REAL.water] 写实海面 v3.1 已注入（长涌浪 + 四层 flow-map 细浪 + 云层倒影）');
  });

  // 每帧同步：反射用的天空色/太阳方向取自真实天空与太阳，天气切换时水面反射不割裂
  REAL.onFrame(function () {
    var u = F.waterRealU;
    if (!u) return;
    if (F.skyU && F.skyU.uTop) u.uSkyTop.value.copy(F.skyU.uTop.value);
    if (F.skyU && F.skyU.uBot) u.uSkyHorizon.value.copy(F.skyU.uBot.value);
    if (F.sun && F.sun.position) u.uSunDir.value.copy(F.sun.position).normalize();
  });
})();

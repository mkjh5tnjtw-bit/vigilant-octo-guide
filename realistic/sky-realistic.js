/* =====================================================================
   写实天空 — 大气散射渐变 + 柔和太阳 + 分形云层（fBm + 域扭曲）
   ---------------------------------------------------------------------
   v2.2 修正：旧版 2 层噪声云在地平线附近拉成规则椭圆色块，假感明显；
   现改为 5 层 fBm + 域扭曲 + 细节层，云体有受光面/灰底/厚薄层次，
   并加入地平线雾带与柔和肩部压缩（防止高光过曝死白）。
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
    'float fbm(vec2 p){',
    '  float v=0.0, a=0.5;',
    '  mat2 m = mat2(1.62, 1.18, -1.18, 1.62);',
    '  for(int i=0;i<5;i++){ v += a * noise(p); p = m * p + vec2(11.3, 7.9); a *= 0.5; }',
    '  return v;',
    '}',
    'void main(){',
    '  vec3 dir = normalize(vDir);',
    '  vec3 L = normalize(uSunDir);',
    '  float h = clamp(dir.y * 1.25 + 0.10, 0.0, 1.0);',
    '  // 大气散射：地平线暖白 → 天顶冷蓝',
    '  vec3 col = mix(uBot, uTop, pow(h, 0.62));',
    '  // 地平线雾带：让天空与海面衔接更柔和',
    '  col = mix(col, uBot, exp(-max(dir.y, 0.0) * 9.0) * 0.35);',
    '  // 太阳：宽散射 + 内光晕 + 小光盘（柔和过渡，不刺眼）',
    '  float sd = max(dot(dir, L), 0.0);',
    '  col += uSunCol * (pow(sd, 14.0) * 0.16 + pow(sd, 110.0) * 0.34 + pow(sd, 1800.0) * 1.6);',
    '  // 自然云层：横向拉伸的分形层云 + 域扭曲，避免规则椭圆色块',
    '  if(dir.y > 0.004){',
    '    float k = 1.0 / (dir.y + 0.16);',
    '    vec2 uv = dir.xz * k * 0.42;',
    '    vec2 cuv = vec2(uv.x * 0.42, uv.y * 1.25);',
    '    vec2 drift = vec2(uTime * 0.006, uTime * 0.003);',
    '    float warp = fbm(cuv * 0.65 + drift + vec2(3.7, 1.9));',
    '    float c1 = fbm(vec2(cuv.x * 0.9 + warp * 1.9, cuv.y * 2.3 + warp * 0.7) + drift * 1.4);',
    '    float c2 = fbm(cuv * 2.9 + vec2(warp * 2.2, -warp * 0.9) - drift * 1.2);',
    '    float cov = c1 * 0.70 + c2 * 0.30;',
    '    // 柔和长过渡 + 边缘被细节噪声打碎，形成丝缕感',
    '    float mask = smoothstep(0.48, 0.80, cov + (c2 - 0.5) * 0.20);',
    '    mask *= smoothstep(0.008, 0.16, dir.y);',
    '    // 云体明暗：受光侧暖亮、厚处偏灰，低对比融入天光',
    '    float lit = pow(max(dot(dir, L), 0.0), 4.0);',
    '    vec3 cloudCol = mix(mix(uBot, uTop, 0.28), vec3(1.0, 0.975, 0.94), 0.40 + 0.34 * lit);',
    '    float thick = smoothstep(0.56, 0.88, c1);',
    '    cloudCol = mix(cloudCol, cloudCol * vec3(0.84, 0.86, 0.92), thick * 0.50);',
    '    col = mix(col, cloudCol, clamp(mask * 0.62, 0.0, 0.62));',
    '  }',
    '  // 柔和肩部：保留层次又不过曝',
    '  col = col * 1.08 / (1.0 + col * 0.20);',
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

    // 驱动云层时间：只挂一次，避免重复构建时帧钩子累积
    if (!REAL._skyTicked) {
      REAL._skyTicked = true;
      REAL.onFrame(function (dt, t) {
        if (F.skyRealU && F.skyRealU.uTime) F.skyRealU.uTime.value = t;
      });
    }
    F.skyRealU = u;
    console.info('[REAL.sky] 写实天空已注入（大气散射 + 柔和太阳 + fBm 云层）');
  });
})();

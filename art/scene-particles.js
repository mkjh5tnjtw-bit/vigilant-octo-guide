/* =====================================================================
   深渊低语 · 科幻美术增强 — 场景粒子
   在主场景加入：
     · 浮游生物光点（悬浮、缓慢漂移）
     · 水面能量流（上升的气泡状光粒）
   使用 Points + 着色器，开销低、观感科幻。
   ===================================================================== */
(function () {
  'use strict';
  if (!window.ARTFX) return;

  ARTFX.onScene(function (F, scene) {
    var rng = ARTFX.rng(20261218);

    // 1) 浮游生物光点
    var N = 220;
    var pos = new Float32Array(N * 3);
    var phase = new Float32Array(N);
    for (var i = 0; i < N; i++) {
      pos[i * 3]     = (rng() - 0.5) * 90;
      pos[i * 3 + 1] = rng() * 16 - 2;
      pos[i * 3 + 2] = -rng() * 90 + 8;
      phase[i] = rng() * Math.PI * 2;
    }
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
    var tex = ARTFX.glowTexture('rgba(200,245,255,1)', 'rgba(40,120,200,0)');
    var m = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uMap: { value: tex }, uColor: { value: new THREE.Color(0x8fd8ff) } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader:
        'attribute float aPhase; uniform float uTime; varying float vA;' +
        'void main(){ vec3 p = position; p.y += sin(uTime*0.5 + aPhase)*0.6;' +
        ' p.x += cos(uTime*0.3 + aPhase)*0.4;' +
        ' vA = 0.4 + 0.6*(0.5+0.5*sin(uTime*1.6+aPhase*3.0));' +
        ' vec4 mv = modelViewMatrix*vec4(p,1.0);' +
        ' gl_PointSize = (22.0/ -mv.z) * (0.6+vA);' +
        ' gl_Position = projectionMatrix*mv; }',
      fragmentShader:
        'uniform sampler2D uMap; uniform vec3 uColor; varying float vA;' +
        'void main(){ vec4 t = texture2D(uMap, gl_PointCoord);' +
        ' gl_FragColor = vec4(uColor, t.a*vA*0.7); }'
    });
    var pts = new THREE.Points(g, m);
    pts.frustumCulled = false;
    scene.add(pts);
    F.artPlankton = { points: pts, mat: m };

    // 2) 上升能量气泡（集中在水面附近）
    var M = 90;
    var pos2 = new Float32Array(M * 3);
    var ph2 = new Float32Array(M);
    for (var j = 0; j < M; j++) {
      pos2[j * 3]     = (rng() - 0.5) * 40;
      pos2[j * 3 + 1] = rng() * 6;
      pos2[j * 3 + 2] = -rng() * 45;
      ph2[j] = rng() * 6;
    }
    var g2 = new THREE.BufferGeometry();
    g2.setAttribute('position', new THREE.BufferAttribute(pos2, 3));
    g2.setAttribute('aPhase', new THREE.BufferAttribute(ph2, 1));
    var m2 = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uMap: { value: tex }, uColor: { value: new THREE.Color(0x7fe8ff) } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader:
        'attribute float aPhase; uniform float uTime; varying float vA;' +
        'void main(){ vec3 p = position; p.y = mod(p.y + uTime*0.6 + aPhase, 6.0);' +
        ' p.x += sin(uTime + aPhase)*0.3; vA = 0.5+0.5*sin(uTime*2.0+aPhase);' +
        ' vec4 mv = modelViewMatrix*vec4(p,1.0);' +
        ' gl_PointSize = (16.0/ -mv.z)*(0.5+vA); gl_Position = projectionMatrix*mv; }',
      fragmentShader:
        'uniform sampler2D uMap; uniform vec3 uColor; varying float vA;' +
        'void main(){ vec4 t = texture2D(uMap, gl_PointCoord);' +
        ' gl_FragColor = vec4(uColor, t.a*vA*0.55); }'
    });
    var pts2 = new THREE.Points(g2, m2);
    pts2.frustumCulled = false;
    scene.add(pts2);
    F.artBubbles = { points: pts2, mat: m2 };

    ARTFX.onFrame(function (dt, t) {
      if (F.artPlankton) F.artPlankton.mat.uniforms.uTime.value = t;
      if (F.artBubbles) F.artBubbles.mat.uniforms.uTime.value = t;
    });
  });

  console.info('[ARTFX] 场景粒子增强已挂载');
})();

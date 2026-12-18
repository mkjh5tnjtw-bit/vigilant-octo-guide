/* =====================================================================
   深渊低语 · 科幻美术增强 — BOSS 能量场
   为黑杰克 BOSS 3D 小窗（BV）加入：
     · 底部旋转能量法阵
     · 上升的暗红能量粒子
   ===================================================================== */
(function () {
  'use strict';
  if (!window.ARTFX) return;

  ARTFX.onScene(function (F, scene) {
    // BV 场景在 boss3d.js 中懒创建，这里包装 buildBossModel 时机不合适；
    // 改用帧钩子：一旦 BV.scene 就绪且未增强，则注入一次。
    ARTFX.onFrame(function (dt, t) {
      try {
        if (typeof BV === 'undefined' || !BV.scene || BV.artDone) return;
        BV.artDone = true;
        var color = 0xff3355;
        // 能量法阵
        var runes = new THREE.Group();
        for (var i = 0; i < 3; i++) {
          var r = new THREE.Mesh(
            new THREE.TorusGeometry(1.1 + i * 0.35, 0.012, 6, 64),
            new THREE.MeshBasicMaterial({
              color: color, transparent: true, opacity: 0.5 - i * 0.1,
              blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
            })
          );
          r.rotation.x = Math.PI / 2;
          r.userData.spin = (i % 2 ? -1 : 1) * (0.3 + i * 0.15);
          runes.add(r);
        }
        runes.position.y = -1.2;
        BV.scene.add(runes);
        BV.artRunes = runes;

        // 上升能量粒子
        var N = 60, pos = new Float32Array(N * 3), ph = new Float32Array(N);
        var rng = ARTFX.rng(777);
        for (var j = 0; j < N; j++) {
          pos[j * 3] = (rng() - 0.5) * 4;
          pos[j * 3 + 1] = rng() * 5 - 2;
          pos[j * 3 + 2] = (rng() - 0.5) * 3;
          ph[j] = rng() * 6;
        }
        var g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        g.setAttribute('aPhase', new THREE.BufferAttribute(ph, 1));
        var tex = ARTFX.glowTexture('rgba(255,120,120,1)', 'rgba(120,0,20,0)');
        var m = new THREE.ShaderMaterial({
          uniforms: { uTime: { value: 0 }, uMap: { value: tex } },
          transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
          vertexShader:
            'attribute float aPhase; uniform float uTime; varying float vA;' +
            'void main(){ vec3 p=position; p.y=mod(p.y+uTime*0.4+aPhase,5.0)-2.0;' +
            ' vA=0.4+0.6*sin(uTime*2.0+aPhase);' +
            ' vec4 mv=modelViewMatrix*vec4(p,1.0); gl_PointSize=(14.0/-mv.z)*(0.5+vA);' +
            ' gl_Position=projectionMatrix*mv; }',
          fragmentShader:
            'uniform sampler2D uMap; varying float vA;' +
            'void main(){ vec4 t=texture2D(uMap,gl_PointCoord);' +
            ' gl_FragColor=vec4(1.0,0.25,0.3,t.a*vA*0.6); }'
        });
        var pts = new THREE.Points(g, m);
        pts.frustumCulled = false;
        BV.scene.add(pts);
        BV.artParticles = { points: pts, mat: m };
      } catch (e) {}
    });

    ARTFX.onFrame(function (dt, t) {
      try {
        if (typeof BV === 'undefined' || !BV.artRunes) return;
        BV.artRunes.children.forEach(function (r) { r.rotation.z += (r.userData.spin || 0) * dt; });
        if (BV.artParticles) BV.artParticles.mat.uniforms.uTime.value = t;
      } catch (e) {}
    });
  });

  console.info('[ARTFX] BOSS 能量场增强已挂载');
})();

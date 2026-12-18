/* =====================================================================
   深渊低语 · 科幻美术增强 — 科幻地平线
   在水面远处加入：
     · 发光网格地平线（全息网格向远方延伸）
     · 双环传送门光柱（科幻地标点）
   随海域(map)切换颜色，保持与场景主题一致。
   ===================================================================== */
(function () {
  'use strict';
  if (!window.ARTFX) return;

  var HUES = [0x39d0ff, 0x54ffc4, 0x8f7dff, 0xff9a5c, 0xff4d6d, 0x22e0ff, 0xb14dff];

  ARTFX.onScene(function (F, scene) {
    // 1) 全息网格：ShaderMaterial 绘制发光网格线，向外淡出
    var gridU = { uTime: { value: 0 }, uColor: { value: new THREE.Color(0x39d0ff) } };
    var grid = new THREE.Mesh(
      new THREE.PlaneGeometry(300, 220, 1, 1),
      new THREE.ShaderMaterial({
        uniforms: gridU, transparent: true, depthWrite: false,
        blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
        vertexShader:
          'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
        fragmentShader:
          'uniform float uTime; uniform vec3 uColor; varying vec2 vUv;' +
          'void main(){' +
          ' vec2 g = vUv*vec2(30.0,22.0);' +
          ' vec2 f = abs(fract(g)-0.5);' +
          ' float line = 1.0 - smoothstep(0.0,0.03,min(f.x,f.y));' +
          ' float scroll = fract(g.y - uTime*0.25);' +
          ' float pulse = 0.6+0.4*sin(uTime*1.5 - vUv.y*12.0);' +
          ' float fade = pow(1.0-vUv.y,1.5)*smoothstep(0.0,0.12,vUv.y);' +
          ' gl_FragColor = vec4(uColor, line*pulse*fade*0.22); }'
      })
    );
    grid.rotation.x = -Math.PI / 2;
    grid.position.set(0, 0.05, -95);
    grid.frustumCulled = false;
    scene.add(grid);
    F.artGrid = { mesh: grid, u: gridU };

    // 2) 传送门光环：远处竖立的两个同心圆环 + 光柱
    var portal = new THREE.Group();
    var ringMat = new THREE.MeshBasicMaterial({
      color: 0x39d0ff, transparent: true, opacity: 0.45,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false
    });
    var r1 = new THREE.Mesh(new THREE.TorusGeometry(9, 0.12, 8, 64), ringMat);
    var r2 = new THREE.Mesh(new THREE.TorusGeometry(6.6, 0.07, 8, 64), ringMat.clone());
    r2.material.opacity = 0.3;
    portal.add(r1, r2);
    // 中心光幕
    var disc = new THREE.Mesh(
      new THREE.CircleGeometry(6.5, 48),
      new THREE.ShaderMaterial({
        uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color(0x39d0ff) } },
        transparent: true, depthWrite: false, side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        vertexShader: 'varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
        fragmentShader:
          'uniform float uTime; uniform vec3 uColor; varying vec2 vUv;' +
          'void main(){ vec2 p=vUv-0.5; float r=length(p);' +
          ' float swirl=sin(atan(p.y,p.x)*6.0 + uTime*1.2 - r*14.0);' +
          ' float a = smoothstep(0.5,0.1,r)*(0.10+0.06*swirl);' +
          ' gl_FragColor=vec4(uColor,a); }'
      })
    );
    portal.add(disc);
    portal.position.set(28, 11, -78);
    scene.add(portal);
    F.artPortal = { group: portal, disc: disc, rings: [r1, r2] };

    ARTFX.onFrame(function (dt, t) {
      if (F.artGrid) F.artGrid.u.uTime.value = t;
      if (F.artPortal) {
        F.artPortal.disc.material.uniforms.uTime.value = t;
        F.artPortal.rings[0].rotation.z += dt * 0.12;
        F.artPortal.rings[1].rotation.z -= dt * 0.18;
      }
      // 跟随海域换色
      try {
        if (typeof S !== 'undefined' && F.artGrid) {
          var c = HUES[(S.map || 0) % HUES.length];
          F.artGrid.u.uColor.value.setHex(c);
          F.artPortal.disc.material.uniforms.uColor.value.setHex(c);
        }
      } catch (e) {}
    });
  });

  console.info('[ARTFX] 科幻地平线增强已挂载');
})();

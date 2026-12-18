/* =====================================================================
   深渊低语 · 写实渲染层 — 核心编排器 REAL
   ---------------------------------------------------------------------
   目标：把"科幻霓虹"画面替换为物理写实画面。
   非侵入：通过包装 buildScene / buildFishModel / renderScene / buildTankDecor
   等函数，在原始逻辑执行后挂载增强，不改动任何游戏逻辑。
   关闭：REAL.setEnabled(false) 或直接移除 realistic/* 脚本。
   ===================================================================== */
(function () {
  'use strict';

  var REAL = {
    version: 'v1.0-realistic',
    enabled: true,
    sceneHooks: [],   // fn(F, scene)
    fishHooks: [],    // fn(group, fish, opts)
    frameHooks: [],   // fn(dt, t)
    tankHooks: [],    // fn(TV, index)  鱼缸布景增强
    t: 0,

    onScene: function (fn) { this.sceneHooks.push(fn); },
    onFish: function (fn) { this.fishHooks.push(fn); },
    onFrame: function (fn) { this.frameHooks.push(fn); },
    onTank: function (fn) { this.tankHooks.push(fn); },

    applyScene: function (F, scene) {
      if (!this.enabled || !F || !scene) return;
      this.sceneHooks.forEach(function (fn) {
        try { fn(F, scene); } catch (e) { console.warn('[REAL.scene]', e); }
      });
    },
    applyFish: function (g, fish, opts) {
      if (!this.enabled || !g) return g;
      this.fishHooks.forEach(function (fn) {
        try { fn(g, fish, opts || {}); } catch (e) { console.warn('[REAL.fish]', e); }
      });
      return g;
    },
    applyFrame: function (dt) {
      if (!this.enabled) return;
      this.t += dt;
      this.frameHooks.forEach(function (fn) {
        try { fn(dt, REAL.t); } catch (e) { console.warn('[REAL.frame]', e); }
      });
    },
    applyTank: function (TV, index) {
      if (!this.enabled || !TV) return;
      this.tankHooks.forEach(function (fn) {
        try { fn(TV, index); } catch (e) { console.warn('[REAL.tank]', e); }
      });
    },

    // 确定性随机
    rng: function (seed) {
      var s = seed >>> 0;
      return function () {
        s = (s * 1664525 + 1013904223) >>> 0;
        return s / 4294967296;
      };
    },

    // 生成一张程序化噪声贴图（用于法线/粗糙度/焦散）
    noiseTexture: function (size, scale, seed) {
      size = size || 256;
      var cv = document.createElement('canvas');
      cv.width = cv.height = size;
      var c = cv.getContext('2d');
      var img = c.createImageData(size, size);
      var r = this.rng(seed || 12345);
      // 生成低频噪声场
      var grid = 16;
      var g = new Float32Array(grid * grid);
      for (var i = 0; i < g.length; i++) g[i] = r();
      function sample(x, y) {
        var fx = x / size * grid, fy = y / size * grid;
        var x0 = Math.floor(fx) % grid, y0 = Math.floor(fy) % grid;
        var x1 = (x0 + 1) % grid, y1 = (y0 + 1) % grid;
        var tx = fx - Math.floor(fx), ty = fy - Math.floor(fy);
        tx = tx * tx * (3 - 2 * tx); ty = ty * ty * (3 - 2 * ty);
        var a = g[y0 * grid + x0] * (1 - tx) + g[y0 * grid + x1] * tx;
        var b = g[y1 * grid + x0] * (1 - tx) + g[y1 * grid + x1] * tx;
        return a * (1 - ty) + b * ty;
      }
      for (var y = 0; y < size; y++) {
        for (var x = 0; x < size; x++) {
          var v = 0, amp = 0.5, freq = 1;
          for (var o = 0; o < 4; o++) {
            v += sample(x * freq / (scale || 1), y * freq / (scale || 1)) * amp;
            amp *= 0.5; freq *= 2;
          }
          var val = Math.max(0, Math.min(255, v * 255));
          var idx = (y * size + x) * 4;
          img.data[idx] = img.data[idx + 1] = img.data[idx + 2] = val;
          img.data[idx + 3] = 255;
        }
      }
      c.putImageData(img, 0, 0);
      var tex = new THREE.CanvasTexture(cv);
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.needsUpdate = true;
      return tex;
    }
  };

  window.REAL = REAL;

  /* 包装函数声明（均为 window 属性，经典脚本共享全局词法绑定 F / TV） */
  var _buildScene = window.buildScene;
  if (typeof _buildScene === 'function') {
    window.buildScene = function () {
      _buildScene.apply(this, arguments);
      try { if (typeof F !== 'undefined' && F.scene) REAL.applyScene(F, F.scene); }
      catch (e) { console.warn('[REAL.scene]', e); }
    };
  }

  var _buildFishModel = window.buildFishModel;
  if (typeof _buildFishModel === 'function') {
    window.buildFishModel = function () {
      var g = _buildFishModel.apply(this, arguments);
      return REAL.applyFish(g, arguments[0], arguments[1]);
    };
  }

  var _renderScene = window.renderScene;
  if (typeof _renderScene === 'function') {
    window.renderScene = function (dt) {
      REAL.applyFrame(dt);
      return _renderScene.apply(this, arguments);
    };
  }

  var _buildTankDecor = window.buildTankDecor;
  if (typeof _buildTankDecor === 'function') {
    window.buildTankDecor = function (i) {
      _buildTankDecor.apply(this, arguments);
      try { if (typeof TV !== 'undefined' && TV.ready) REAL.applyTank(TV, i); }
      catch (e) { console.warn('[REAL.tank]', e); }
    };
  }

  /* 同时关闭科幻层（若已被加载），避免两套增强叠加 */
  if (window.ARTFX && ARTFX.setEnabled) ARTFX.setEnabled(false);

  console.info('[REAL] 写实渲染层已加载 ' + REAL.version);
})();

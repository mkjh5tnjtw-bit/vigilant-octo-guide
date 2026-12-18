/* =====================================================================
   深渊低语 · 科幻美术增强层 — 核心编排器
   ---------------------------------------------------------------------
   设计：非侵入式包装。所有增强模块通过 ARTFX.register() 注册钩子，
   在 buildScene() 之后、鱼模型生成时、渲染循环中被调用。
   关闭增强：不加载 art/* 脚本即可，游戏回到原始画面。
   ===================================================================== */
(function () {
  'use strict';

  var ARTFX = {
    version: 'v1.0',
    enabled: true,
    sceneHooks: [],   // fn(F, scene)
    fishHooks: [],    // fn(group, fish, opts)
    frameHooks: [],   // fn(dt, t)
    t: 0,
    _frameCount: 0,

    onScene: function (fn) { this.sceneHooks.push(fn); },
    onFish: function (fn) { this.fishHooks.push(fn); },
    onFrame: function (fn) { this.frameHooks.push(fn); },

    applyScene: function (F, scene) {
      if (!this.enabled || !F || !scene) return;
      this.sceneHooks.forEach(function (fn) {
        try { fn(F, scene); } catch (e) { console.warn('[ARTFX.scene]', e); }
      });
    },
    applyFish: function (g, fish, opts) {
      if (!this.enabled || !g) return g;
      this.fishHooks.forEach(function (fn) {
        try { fn(g, fish, opts || {}); } catch (e) { console.warn('[ARTFX.fish]', e); }
      });
      return g;
    },
    applyFrame: function (dt) {
      if (!this.enabled) return;
      this.t += dt;
      this._frameCount++;
      this.frameHooks.forEach(function (fn) {
        try { fn(dt, ARTFX.t); } catch (e) { console.warn('[ARTFX.frame]', e); }
      });
    },

    // 通用工具：生成径向渐变发光贴图
    glowTexture: function (inner, outer, size) {
      size = size || 128;
      var cv = document.createElement('canvas');
      cv.width = cv.height = size;
      var c = cv.getContext('2d');
      var g = c.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
      g.addColorStop(0, inner || 'rgba(255,255,255,1)');
      g.addColorStop(0.35, 'rgba(160,220,255,0.5)');
      g.addColorStop(1, outer || 'rgba(0,20,40,0)');
      c.fillStyle = g;
      c.fillRect(0, 0, size, size);
      var tex = new THREE.CanvasTexture(cv);
      tex.needsUpdate = true;
      return tex;
    },

    // 通用工具：确定性伪随机
    rng: function (seed) {
      var s = seed >>> 0;
      return function () {
        s = (s * 1664525 + 1013904223) >>> 0;
        return s / 4294967296;
      };
    }
  };

  window.ARTFX = ARTFX;

  /* 说明：buildScene/buildFishModel/renderScene 为函数声明，是 window 属性；
     F 为 const 全局词法绑定，用裸标识符访问（经典脚本间共享）。 */

  /* --- 包装 buildScene：场景建好后应用场景钩子 --- */
  var _buildScene = window.buildScene;
  if (typeof _buildScene === 'function') {
    window.buildScene = function () {
      _buildScene.apply(this, arguments);
      try { if (typeof F !== 'undefined' && F.scene) ARTFX.applyScene(F, F.scene); }
      catch (e) { console.warn('[ARTFX.scene]', e); }
    };
  }

  /* --- 包装 buildFishModel：鱼模型建好后应用鱼钩子 --- */
  var _buildFishModel = window.buildFishModel;
  if (typeof _buildFishModel === 'function') {
    window.buildFishModel = function (fish, opts) {
      var g = _buildFishModel.apply(this, arguments);
      return ARTFX.applyFish(g, fish, opts);
    };
  }

  /* --- 包装 renderScene：驱动帧钩子 --- */
  var _renderScene = window.renderScene;
  if (typeof _renderScene === 'function') {
    window.renderScene = function (dt) {
      ARTFX.applyFrame(dt);
      return _renderScene.apply(this, arguments);
    };
  }

  console.info('[ARTFX] 科幻美术增强层已加载 ' + ARTFX.version);
})();

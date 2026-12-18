/* =====================================================================
   深渊低语 · 性能自适应引擎
   职责：
     1. 动态 DPR —— 根据实时帧率在 [minDPR, maxDPR] 间升降，低端机自动降分辨率
     2. 帧率统计 —— 滑动窗口 FPS，暴露给调试面板
     3. 后台节能 —— 页面隐藏时冻结渲染节流
   接入方式：scene.js 的 DPR() 读取 window.__PERF__.dpr()
   ===================================================================== */
(function () {
  'use strict';

  var nativeDPR = window.devicePixelRatio || 1;
  var state = {
    minDPR: 0.75,
    maxDPR: Math.min(2, nativeDPR),
    current: Math.min(2, nativeDPR),
    target: Math.min(2, nativeDPR),
    fps: 60,
    samples: [],
    hidden: document.hidden,
    enabled: true,
    frames: 0,
    lastSample: performance.now()
  };

  function dpr() { return state.enabled ? state.current : Math.min(2, nativeDPR); }

  function evaluate(now) {
    var dt = now - state.lastSample;
    if (dt >= 1000) {
      state.fps = Math.round(state.frames * 1000 / dt);
      state.frames = 0;
      state.lastSample = now;

      // 滞后区间避免抖动：低于 45 降档，高于 57 升档
      if (state.fps < 45 && state.target > state.minDPR) {
        state.target = Math.max(state.minDPR, +(state.target - 0.25).toFixed(2));
      } else if (state.fps > 57 && state.target < state.maxDPR) {
        state.target = Math.min(state.maxDPR, +(state.target + 0.25).toFixed(2));
      }
      if (!state.hidden) applyDPR();
    }
  }

  function applyDPR() {
    if (state.current === state.target) return;
    state.current = state.target;
    // 通知所有已创建的渲染器更新像素比（scene.js 中会注册）
    window.__PERF__.listeners.forEach(function (fn) {
      try { fn(state.current); } catch (e) {}
    });
  }

  var api = {
    state: state,
    dpr: dpr,
    listeners: [],
    onDPRChange: function (fn) { this.listeners.push(fn); },
    setEnabled: function (v) { state.enabled = !!v; if (!v) applyDPR(); },
    stats: function () {
      return { fps: state.fps, dpr: state.current, target: state.target,
               hidden: state.hidden, renderer: (window.__WEBGL_INFO__ || {}).renderer };
    }
  };
  window.__PERF__ = api;

  // 独立的采样循环，不侵入游戏的 loop
  function tick(now) {
    if (!state.hidden) state.frames++;
    evaluate(now);
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);

  document.addEventListener('visibilitychange', function () {
    state.hidden = document.hidden;
    if (!state.hidden) state.lastSample = performance.now();
  });

  console.info('[PERF] 自适应引擎已启动, 初始 DPR=' + state.current);
})();

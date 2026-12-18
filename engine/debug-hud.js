/* =====================================================================
   深渊低语 · 调试 HUD（按 F3 切换）
   显示实时 FPS / 动态 DPR / WebGL 版本，用于验证性能优化效果。
   默认关闭，不影响正常游戏。
   ===================================================================== */
(function () {
  'use strict';
  var el = null, visible = false, timer = null;

  function ensure() {
    if (el) return;
    el = document.createElement('div');
    el.id = 'ggDebugHud';
    el.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:9998;pointer-events:none;' +
      'background:rgba(10,13,20,.82);border:1px solid #2e3a52;color:#8ee36b;' +
      'font:11px/1.5 Consolas,monospace;padding:6px 9px;border-radius:4px;white-space:pre';
    document.body.appendChild(el);
  }

  function refresh() {
    if (!el || !visible) return;
    var p = (window.__PERF__ && window.__PERF__.stats()) || {};
    var w = window.__WEBGL_INFO__ || {};
    el.textContent =
      'FPS  : ' + (p.fps || '-') + '\n' +
      'DPR  : ' + (p.dpr || '-') + ' → ' + (p.target || '-') + '\n' +
      'WebGL: ' + (w.version || '-') + (w.renderer ? ' (' + String(w.renderer).slice(0, 26) + ')' : '') + '\n' +
      'F3 关闭调试面板';
  }

  function toggle() {
    visible = !visible;
    ensure();
    if (visible) {
      el.style.display = 'block';
      refresh();
      timer = setInterval(refresh, 400);
    } else {
      el.style.display = 'none';
      clearInterval(timer);
    }
  }

  document.addEventListener('keydown', function (e) {
    if (e.code === 'F3') { e.preventDefault(); toggle(); }
  });
})();

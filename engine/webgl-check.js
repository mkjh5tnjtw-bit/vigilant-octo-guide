/* =====================================================================
   深渊低语 · WebGL 能力检测（在 Three.js 之前加载）
   职责：检测 WebGL 可用性，能力不足时给出友好降级提示，而不是白屏。
   ===================================================================== */
(function () {
  'use strict';

  function detect() {
    try {
      var c = document.createElement('canvas');
      var gl = null;
      try { gl = c.getContext('webgl2'); } catch (e) {}
      if (!gl) { try { gl = c.getContext('webgl') || c.getContext('experimental-webgl'); } catch (e) {} }
      if (!gl) return { ok: false, version: 0, reason: '浏览器未提供 WebGL 上下文' };

      var version = (typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext) ? 2 : 1;
      var dbg = gl.getExtension('WEBGL_debug_renderer_info');
      var renderer = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
      var maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE);

      // 主动释放探测上下文，避免占用浏览器 WebGL 上下文名额（移动端通常上限 8~16）
      var lose = gl.getExtension('WEBGL_lose_context');
      if (lose) lose.loseContext();

      return { ok: true, version: version, renderer: renderer || 'unknown', maxTex: maxTex };
    } catch (e) {
      return { ok: false, version: 0, reason: (e && e.message) || '未知错误' };
    }
  }

  var info = detect();
  window.__WEBGL_INFO__ = info;

  function showFallback(reason) {
    if (document.getElementById('webglFallback')) return;
    var box = document.createElement('div');
    box.id = 'webglFallback';
    box.style.cssText = 'position:fixed;inset:0;z-index:9999;display:flex;align-items:center;' +
      'justify-content:center;background:#0a0d14;color:#e8eef7;font-family:system-ui,sans-serif;padding:24px;text-align:center';
    box.innerHTML =
      '<div style="max-width:460px">' +
      '<div style="font-size:42px">🎣</div>' +
      '<h2 style="margin:12px 0 8px">无法启动 3D 场景</h2>' +
      '<p style="color:#9fb0c8;line-height:1.7">《深渊低语》需要浏览器支持 WebGL 才能渲染钓鱼场景。' +
      '请尝试更新浏览器，或在设置中开启硬件加速后重试。</p>' +
      '<pre style="color:#6b7d96;font-size:11px;white-space:pre-wrap">' + String(reason || '') + '</pre>' +
      '</div>';
    (document.body || document.documentElement).appendChild(box);
  }

  if (!info.ok) {
    // DOM 可能尚未就绪，等待后再显示提示
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', function () { showFallback(info.reason); });
    } else {
      showFallback(info.reason);
    }
  }

  console.info('[WebGL] 能力检测:', info);
})();

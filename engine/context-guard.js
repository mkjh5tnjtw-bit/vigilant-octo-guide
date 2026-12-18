/* =====================================================================
   深渊低语 · WebGL 上下文守护
   职责：监听 webglcontextlost / restored，避免上下文丢失导致白屏崩溃；
   恢复时提示用户刷新，保证体验可控。
   ===================================================================== */
(function () {
  'use strict';
  var warned = false;

  function onLost(e) {
    e.preventDefault(); // 允许浏览器尝试恢复上下文
    if (warned) return;
    warned = true;
    console.warn('[WebGL] 上下文丢失，尝试恢复…');
    var tip = document.createElement('div');
    tip.id = 'ggContextTip';
    tip.style.cssText = 'position:fixed;left:50%;top:16px;transform:translateX(-50%);z-index:9997;' +
      'background:#3b2a12;border:2px solid #8a5e08;color:#ffd257;padding:8px 14px;' +
      'font:12px system-ui;border-radius:6px';
    tip.textContent = '图形上下文暂时中断，正在恢复…若长时间未恢复请刷新页面';
    document.body.appendChild(tip);
  }

  function onRestored() {
    console.info('[WebGL] 上下文已恢复');
    var tip = document.getElementById('ggContextTip');
    if (tip) tip.remove();
    warned = false;
  }

  document.addEventListener('webglcontextlost', onLost, false);
  document.addEventListener('webglcontextrestored', onRestored, false);
})();

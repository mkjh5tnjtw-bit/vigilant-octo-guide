/* =====================================================================
   深渊低语 · 科幻美术增强 — 总开关
   集中控制增强层的启用/禁用，并提供运行时 API。
   在浏览器控制台可执行：
     ARTFX.setEnabled(false)  —— 关闭增强，回到原始画面
     ARTFX.setEnabled(true)   —— 重新开启
   ===================================================================== */
(function () {
  'use strict';
  if (!window.ARTFX) return;

  ARTFX.setEnabled = function (v) {
    this.enabled = !!v;
    console.info('[ARTFX] 增强层已' + (this.enabled ? '开启' : '关闭'));
    return this.enabled;
  };

  ARTFX.modules = [
    'fish-texture', 'fish-material', 'fish-parts',
    'scene-particles', 'scene-grid', 'scene-atmosphere',
    'water-shader', 'boss-aura', 'rod-design'
  ];

  console.info('[ARTFX] 科幻美术增强层就绪 · 模块: ' + ARTFX.modules.join(', '));
})();

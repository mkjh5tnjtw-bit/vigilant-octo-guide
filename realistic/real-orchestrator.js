/* =====================================================================
   写实渲染层 — 总开关与运行时 API
   控制台可执行：
     REAL.setEnabled(false)  关闭写实层，回到原始画面
     REAL.setEnabled(true)   重新开启（需刷新以重建场景）
     REAL.version            当前版本
   ===================================================================== */
(function () {
  'use strict';
  if (!window.REAL) return;

  REAL.setEnabled = function (v) {
    this.enabled = !!v;
    console.info('[REAL] 写实渲染层已' + (this.enabled ? '开启' : '关闭'));
    return this.enabled;
  };

  REAL.modules = [
    'water-realistic', 'sky-realistic', 'fish-realistic',
    'tank-realistic', 'lighting-realistic', 'map-scenes'
  ];

  console.info('[REAL] 写实渲染层就绪 · 模块: ' + REAL.modules.join(', '));
})();

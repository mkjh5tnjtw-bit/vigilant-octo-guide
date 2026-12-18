/* =====================================================================
   写实光照 — 更真实的日照色温、柔和环境光、天空反射补光
   调整主场景（F）的光照与雾，让水面与鱼体获得自然明暗层次。
   ===================================================================== */
(function () {
  'use strict';
  if (!window.REAL) return;

  REAL.onScene(function (F, scene) {
    // 半球光：天空冷蓝 / 地面暖灰，降低过曝
    if (F.hemi) {
      F.hemi.color.set(0xbcd8f0);
      F.hemi.groundColor.set(0x4a4638);
      F.hemi.intensity = 0.72;
    }
    // 太阳：暖白，稍强，投影方向保持
    if (F.sun) {
      F.sun.color.set(0xfff0d2);
      F.sun.intensity = 1.25;
    }
    // 薄雾：与天空地平线一致，远处柔和过渡
    if (scene.fog) {
      scene.fog.color.set(0xcfdde8);
      if (scene.fog.density !== undefined) scene.fog.density = 0.0075;
    }
    console.info('[REAL.light] 写实光照已调整');
  });
})();

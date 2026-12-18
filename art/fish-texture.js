/* =====================================================================
   深渊低语 · 科幻美术增强 — 鱼皮纹理
   在原始 skinTexture() 生成的 CanvasTexture 上叠加：
     · 生物荧光鳞片网格（更写实的鳞片排布）
     · 发光侧线（fish lateral line）
     · 科幻能量脉络
   非侵入：包装 skinTexture() 返回的贴图，在其 canvas 上二次绘制。
   ===================================================================== */
(function () {
  'use strict';
  if (!window.ARTFX) return;

  function enhanceTexture(tex, seed, pal, kind) {
    if (!tex || !tex.image || !tex.image.getContext) return tex;
    var cv = tex.image, c = cv.getContext('2d');
    var W = cv.width, H = cv.height;
    var rng = ARTFX.rng((seed ^ 0xA5A5A5A5) >>> 0);
    var glow = pal.glow || '120,220,255';

    // 1) 写实鳞片：交错半圆高光，随 kind 密度变化
    var step = kind === 2 ? 8 : 11;
    c.save();
    for (var y = 0; y < H; y += step) {
      var row = Math.round(y / step);
      for (var x = -step; x < W + step; x += step) {
        var ox = x + (row % 2) * (step / 2);
        var a = 0.05 + rng() * 0.10;
        // 鳞片下缘高光
        c.beginPath();
        c.arc(ox, y, step * 0.52, Math.PI * 0.08, Math.PI * 0.92);
        c.strokeStyle = 'rgba(255,255,255,' + a.toFixed(3) + ')';
        c.lineWidth = 0.9;
        c.stroke();
        // 鳞片根部阴影，制造立体叠压
        c.beginPath();
        c.arc(ox, y - 1, step * 0.52, Math.PI * 0.05, Math.PI * 0.95);
        c.strokeStyle = 'rgba(0,0,0,' + (a * 0.7).toFixed(3) + ')';
        c.lineWidth = 0.7;
        c.stroke();
      }
    }
    c.restore();

    // 2) 发光侧线：沿身体中轴的一条生物荧光带
    c.save();
    c.beginPath();
    c.moveTo(0, H * 0.52);
    for (var lx = 0; lx <= W; lx += 8) {
      c.lineTo(lx, H * 0.52 + Math.sin(lx * 0.09) * 2.2);
    }
    c.strokeStyle = 'rgba(' + glow + ',0.55)';
    c.lineWidth = 1.6;
    c.shadowBlur = 8;
    c.shadowColor = 'rgba(' + glow + ',0.9)';
    c.stroke();
    c.restore();

    // 3) 科幻能量脉络：分叉的细亮线
    c.save();
    c.lineWidth = 0.8;
    c.strokeStyle = 'rgba(' + glow + ',0.32)';
    for (var v = 0; v < 5; v++) {
      var vx = rng() * W, vy = rng() * H * 0.8;
      c.beginPath(); c.moveTo(vx, vy);
      for (var k = 0; k < 5; k++) {
        vx += 6 + rng() * 10;
        vy += (rng() - 0.5) * 14;
        c.lineTo(vx, vy);
      }
      c.stroke();
    }
    c.restore();

    // 4) 高光油膜：顶部细微珠光，提升"逼真"质感
    var oil = c.createLinearGradient(0, 0, 0, H * 0.45);
    oil.addColorStop(0, 'rgba(180,240,255,0.10)');
    oil.addColorStop(1, 'rgba(180,240,255,0)');
    c.fillStyle = oil;
    c.fillRect(0, 0, W, H * 0.45);

    tex.needsUpdate = true;
    return tex;
  }

  var _skinTexture = window.skinTexture;
  if (typeof _skinTexture === 'function') {
    window.skinTexture = function (seed, pal, kind) {
      var tex = _skinTexture.apply(this, arguments);
      try { return enhanceTexture(tex, seed, pal, kind); }
      catch (e) { return tex; }
    };
    console.info('[ARTFX] 鱼皮纹理增强已挂载');
  } else {
    console.warn('[ARTFX] 未找到 skinTexture，纹理增强跳过');
  }
})();

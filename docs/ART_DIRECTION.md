# 科幻美术方向说明

《深渊低语》科幻化美术升级采用**非侵入式增强层**（`art/`），在不改动原始游戏逻辑的前提下，为场景与鱼模型注入拟真 + 科幻质感。

## 设计原则

1. **零侵入**：增强层通过包装 `buildScene()` / `buildFishModel()` / `renderScene()` 挂载，原始代码保持不动。
2. **可开关**：浏览器控制台执行 `ARTFX.setEnabled(false)` 即可回到原始画面。
3. **可验证**：每个模块独立语法检查 + 无头浏览器冒烟测试。

## 鱼模型升级（更逼真）

| 模块 | 效果 |
|------|------|
| `fish-texture.js` | 在鱼皮 canvas 纹理上叠加写实鳞片排布（高光+阴影叠压）、发光侧线、能量脉络、珠光油膜 |
| `fish-material.js` | MeshPhong → **MeshPhysicalMaterial**，加入 clearcoat（湿润清漆）、iridescence（虹彩薄膜干涉）、sheen，呈现湿润金属光泽 |
| `fish-parts.js` | 生物荧光斑点（呼吸动画）、隐藏/BOSS 鱼的数据流旋转光环 |

## 场景升级（更科幻）

| 模块 | 效果 |
|------|------|
| `scene-particles.js` | 220 粒浮游生物光点 + 90 粒上升能量气泡（Points + 自定义 shader，加法混合） |
| `scene-grid.js` | 全息网格地平线、旋转传送门光环 + 漩涡光幕，颜色随海域切换 |
| `scene-atmosphere.js` | 青/紫双色补光、天空极光带（shader 注入） |
| `water-shader.js` | 水面霓虹扫描线 + 能量波纹 |
| `boss-aura.js` | BOSS 旋转能量法阵 + 上升暗红粒子 |
| `rod-design.js` | 鱼竿导光条，蓄力时变金色增亮 |

## 运行验证结果

无头 Chrome 加载并启动游戏后：

- 零 JS 错误（`errors: []`）
- 场景对象 21 个，全部增强对象就绪（粒子/网格/传送门/补光/极光/鱼竿）
- 鱼模型生成 31 个子对象，其中 20 个为 Physical 材质，荧光斑点生效
- 8 个帧钩子驱动动画

## 性能

- 所有新增粒子使用单个 `THREE.Points` + shader，draw call 开销极低；
- 帧钩子内均有 `if (!obj.parent) return` 等保护，对象移除后不再更新；
- 与 `engine/perf.js` 的动态 DPR 协同，低端设备自动降分辨率。

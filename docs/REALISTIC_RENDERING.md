# 写实渲染层说明（v2.1）

`realistic/` 是一套**非侵入式写实渲染层**，把游戏的"科幻霓虹"画面替换为物理写实风格。
它通过包装 `buildScene` / `buildFishModel` / `renderScene` / `buildTankDecor` 等函数，
在原始逻辑执行后挂载增强，**不修改任何游戏逻辑源码**。

## 模块清单

| 文件 | 职责 |
|------|------|
| `real-core.js` | 编排器 `REAL`：钩子注册、帧驱动、噪声贴图工具；加载时关闭科幻层 `ARTFX` |
| `water-realistic.js` | 写实海面：多层 Gerstner 波 + 解析法线 + 菲涅尔 + 天空/太阳反射 + 次表面散射 + 泡沫 |
| `sky-realistic.js` | 写实天空：大气散射渐变 + 太阳光盘/光晕 + 高空薄云噪声 |
| `fish-realistic.js` | 写实鱼体：细密重叠鳞片贴图 + MeshPhysical 湿润清漆材质（虹彩归零、去荧光） |
| `tank-realistic.js` | 写实鱼缸：物理玻璃 + 颗粒凹凸底砂 + 动态焦散 + 水面波纹 + 柔和顶光 |
| `lighting-realistic.js` | 写实光照：冷天光/暖地面半球光、暖白日照、地平线薄雾 |
| `real-orchestrator.js` | 总开关与运行时 API |

## 开关

浏览器控制台：

```js
REAL.setEnabled(false)   // 关闭写实层（需刷新以重建场景）
REAL.setEnabled(true)    // 重新开启
REAL.version             // 版本
REAL.modules             // 模块清单
```

## 渲染要点

- **海面**：顶点着色器叠加 4 层 Gerstner 波做真实位移；片元着色器用同样的波函数解析求法线，
  再叠加高频毛细波；Schlick 菲涅尔（F0≈0.02）按视角混合水体本色与天空反射；
  Blinn-Phong 宽高光 + 锐利火花模拟太阳；波峰处次表面散射透出浅海色。
- **鱼体**：在每条鱼原有 `seed` 配色基础上重绘鳞片（交错圆弧高光 + 根部阴影），
  反遮蔽渐变（背深腹浅），保留品种斑纹但压低饱和度；材质用 `MeshPhysicalMaterial`
  的 clearcoat 模拟湿润黏液层，`iridescence=0`、去除荧光自发光。
- **鱼缸**：玻璃用低粗糙度清漆材质；底砂用程序化噪声 bumpMap + 焦散发光贴图（滚动偏移）；
  布景 Phong 材质统一升级为合理粗糙度的 Standard 材质。

## 兼容性

- Three.js r149，`ShaderMaterial` 使用 GLSL ES 1.0 语法（`gl_FragColor` / `varying`），与工程一致。
- 保留原 `uTime` / `uTop` / `uBot` 等 uniform 引用，天气系统与帧循环照常工作。
- 无头 Chrome（SwiftShader 软件渲染）实测：零 JS 错误，海面/天空 shader 注入成功，
  鱼体 20 个 Physical 材质、虹彩归零，钩子全部挂载。

# T-62 · v2.1 写实资产审计（只读）

> 审计人：art-director（林绘澄） · Phase 6 · 评审强度 lean
> 性质：**只读审计 + 报告**。本轮未修改任何源码、着色器、贴图或装配；未执行 git add / commit。
> 边界：只审写实资产本身（一致性、科幻痕迹残留、美术方向符合度、改进建议）；**不写性能指标结论**（T-61 归 engineering-lead）；不把本任务转为可访问性改版（T-31 已定 UI 层边界：Gerstner 波、大气散射、鳞片、焦散、写实光照、鱼体游动保持不变）。
> 实际读取：`realistic/` 全 7 文件（651 行）、`index.html`、`scene/scene.js`/`tankdecor.js`/`storage.js`、`core/constants.js`、`game/daily.js`、`art/art-core.js`、`docs/REALISTIC_RENDERING.md`、`docs/ART_DIRECTION.md`、`docs/CHANGELOG.md`、`docs/ARCHITECTURE.md`、`docs/architecture/adr/ADR-002`、`ADR-003`。

## 0. 资产清单与预算（审计口径）

**仓库内无任何图片/模型文件**（`*.png/jpg/webp/glb/hdr/...` 全库零命中，Glob 实测）：写实资产 **100% 为程序化生成**——GLSL 着色器源码 + CanvasTexture。因此传统资产审计的「命名规范 / 文件格式 / 外部资源尺寸」项不适用，本次审计对象为 **shader 源码、材质参数、CanvasTexture 尺寸与钩子装配**。

| 资产 | 类型 | 尺寸 / 数量预算 | 出处 |
|---|---|---|---|
| 鱼皮 `skinTexture` | CanvasTexture | **160×88**（写实层在此画布上重绘） | `scene/scene.js:692-693,756` |
| 底砂噪声 / 焦散 | CanvasTexture ×2 | 256×256，4 octave value noise | `real-core.js:63-102`、`tank-realistic.js:14-18` |
| 写实层模块 | JS 源码 | 7 文件 651 行；`REAL.modules` 5 个 | `real-orchestrator.js:18-21` |
| 钩子 | 注册制 | **3 scene + 1 fish + 1 tank + 2 frame** | 见 §5 断言 |
| `art/`（排除项） | 历史归档 | 11 文件 760 行，**未装配** | ADR-003、`index.html` |

> CHANGELOG 声称「封面已换成写实海面」，封面托管于 VibeHub 外部链接，**本地仓库无封面文件**，本轮只能记录声明、无法审计其像素内容。

## 1. 逐项审计表

| 项 | 实现文件 | 写实度 | 已知不足（摘要） | 优先级 |
|---|---|---|---|---|
| 海面 | `water-realistic.js` | **高** | 顶点位移与解析法线参数不同源；天空反射色固定不随天气 | **P0** |
| 天空 | `sky-realistic.js` | 中高 | 太阳色为一次性快照，早于光照设定且天气切换后不更新 | P1 |
| 鱼体 | `fish-realistic.js` | 中高 | 无环境反射源；贴图 160×88 限制鳞片精度；userData 材质引用脱钩 | P1 |
| 鱼缸 | `tank-realistic.js` | 中 | 焦散时间驱动在展缸视图冻结；「物理玻璃」无折射/环境反射；识别器脆弱 | P1 |
| 光照 | `lighting-realistic.js` | 中低 | 一次性设定被 `applyLook()` 覆盖，天气/换海域后回退 v2.0 配色；三套太阳色 | **P0** |

**优先级口径**：P0 = 直接削弱写实质感 / 破坏多子系统一致性，且需改 `realistic/` 源码，构成 PASS 阻塞项；P1 = 明确的一致性或功能缺口，建议排期；P2 = 观察项、文档与命名、脆弱性。

### 1.1 海面 · `realistic/water-realistic.js`

- **实现要点**：4 层 Gerstner 波顶点位移（`k=2π/wl`、`c=sqrt(9.8/k)` 深水色散关系，:14-21, :26-29）；片元解析波法线 + 高频毛细波（:44-54）；Schlick 菲涅尔 F0=0.02（:60-61）；反射向量仰角采样天空渐变（:62-65）；水体本色按波高混合浅/深（:66-68）；Blinn-Phong 宽高光 `pow(nh,90)` + 锐利火花 `pow(nh,1400)`（:71-74）；波峰次表面散射（:75-77）；波峰泡沫（:78-80）；距离雾（:81-84）；注入时保留原 `uTime`、补充 `uSkyTop/uSkyHorizon/uSunDir`（:89-110）。
- **写实度评价：高**。物理依据最完整的一段，且复用 `F.waterU` 的 `uShallow/uDeep/uSun/uFog/uFogD`，与 `applyLook()` 的天气/海域配色联动（`scene/scene.js:251-255`）。这是项目回答「画面不够真实」的核心资产。
- **已知不足**：
  - **P0｜解析法线与顶点位移不同源（技术美术关键发现）**。`vert` 中 `f = k*(d·p − c*speed*t)`、`a = steep/k`，故真实高度梯度 `∂h/∂p = steep·d·cos(f)`，角频率 `ω = k·c·speed`。而 `FRAG waveNormal()`（:47-50）用 `steep*k` 作梯度系数、`+t*ω_frag`，且 ω 值不匹配：

    | 波 | k | 真实 ω（顶点） | 法线 ω | 梯度系数比(法线/真实)=k |
    |---|---|---|---|---|
    | 1 | 0.370 | 1.903 | 1.45 | 0.370 |
    | 2 | 0.571 | 2.721 | 1.72 | 0.571 |
    | 3 | 0.967 | 4.155 | 2.05 | 0.967 |
    | 4 | 1.745 | 6.617 | 2.60 | 1.745 |

    即前三层法线被低估 1.1–2.7 倍、第四层被高估 1.7 倍，且时间项符号相反（`−` vs `+`）→ 波传播方向相反、法线与实际波峰错位，直接削弱菲涅尔、太阳火花与天空反射的对位真实感。**这是与用户「画面不够真实」诉求最直接相关的可修缺陷。**
  - **P1｜天空反射色写死**。`uSkyTop=0x3b7fc4`、`uSkyHorizon=0xdfeaf2`（:99-100）为常量，而天空用 `applyLook()` 动态写入的 `uTop/uBot`（`scene/scene.js:248-249`，含 aurora `#101a38/#3c2a66`、rain 压暗、fog 灰化）→ 雨/雾/极光/深海地图上，水面反射仍是固定晴空蓝，与头顶天空割裂；同时 `uFog` 动态取 `skyBot` 而 `uSkyHorizon` 固定，反射地平线与雾色不一致。
  - **P2｜无真实反射探针**：天空反射为解析渐变而非 envMap/RTT；SSS、泡沫、火花均为经验函数，非物理积分。属可接受的 WebGL 简化。

### 1.2 天空 · `realistic/sky-realistic.js`

- **实现要点**：方向球 VERT（:10-16）；大气散射幂曲线 `mix(uBot,uTop,pow(h,0.62))`（:29-31）；太阳光盘 `pow(sd,2200)` + 内层光晕 `pow(sd,26)` + 大范围散射 `pow(sd,5)`（:32-36）；value noise 双层高空薄云、低对比、缓慢飘动（:22-26, :37-43）；`uTime` 由 `REAL.onFrame` 驱动（:69）；复用原 `uTop/uBot`（:48-72）。
- **写实度评价：中高**。较原两段线性渐变（`scene/scene.js:50-52`）明显升级，三层太阳散射与薄云方向正确，且继承天气联动。
- **已知不足**：
  - **P1｜太阳色为一次性快照且与光照不同源**。`u.uSunCol.value.copy(F.sun.color)`（:61-63）在 `onScene` 时执行一次；钩子注册顺序按加载序为 water→sky→lighting（`index.html:304-309`），故天空取值**早于** `lighting-realistic.js:18` 把太阳设为 `0xfff0d2`。`buildScene()` 尾部已先调 `applyLook(S.map,true)`（`scene/scene.js:181`）把 `F.sun.color` 设为 `idx>=3 ? m.accent : 0xfff3d0`（:469）→ 深蓝海域快照为 `#bfe0ff`、熔岩深渊为 `#ff9a3c`，而直射光恒为暖白 `0xfff0d2`、水面高光 `uSun` 为 `m.accent`（`scene/scene.js:253`），**三套太阳色并存**。
  - **P1｜天气/换日后不更新**：`applyLook()` 在 `advanceDay()`（`game/daily.js:45`）与海域切换（`scene/boss3d.js:158`）被重调，`F.sun.color` 会刷新，但 `uSunCol` 是 `THREE.Color` 拷贝值、不会跟随。
  - **P2**：薄云为 2D value noise，无体积感/日照边缘；无 Rayleigh/Mie 真实散射，仅经验渐变 + 高次幂光盘。

### 1.3 鱼体 · `realistic/fish-realistic.js`

- **实现要点**：`repaintSkin()` 先 `clearRect` 全量覆盖原科幻荧光脉络，再画反遮蔽背深腹浅渐变（:25-32）、交错圆弧鳞片高光弧 + 根部阴影（:34-53）、三种压低饱和度的自然斑纹（:55-76）、微弱不发光侧线（:78-82）、腹部高光（:84-88）；`toPhysical()` 把 `MeshPhongMaterial` 升为 `MeshPhysicalMaterial`（roughness 0.30/0.34、metalness 0、clearcoat 0.85/0.55、clearcoatRoughness 0.16/0.22），并显式 `iridescence=0`、`emissive=黑`、`emissiveIntensity=0`、`emissiveMap=null`（:93-114）；`REAL.onFish` 重绘贴图 + 遍历升级所有 Phong 网格（:116-140）。
- **写实度评价：中高**。方向正确且执行彻底：`clearRect` 与 `emissiveMap=null` 共同消灭 v2.0 荧光脉络；保留 `seed` 配色（`u.pal`，`scene/scene.js:1060`）使品种仍可辨识；鳞片叠压与侧线符合生物观察。
- **已知不足**：
  - **P1｜缺环境反射源**：全库无 `envMap`/PMREM/CubeTexture（`realistic/` 与 `scene/` 均无命中）→ `clearcoat` 只能反射直接光，湿润黏液层的环境反射缺失，「湿润清漆」上限受限；与 T-61 的性能剖析需协同评估，但本轮不下性能结论。
  - **P1｜贴图尺寸预算成为写实度天花板**：`skinTexture` 画布仅 **160×88**（`scene/scene.js:693`），而鳞片步长 7–9px（:35）→ 约 20 列 × 15 行 ≈ 300 片，拉伸到鱼体后细密鳞片必然糊/锯齿。该尺寸是 v1.0 卡通风遗留预算，写实层只重绘未升分辨率。
  - **P1｜`userData` 材质引用脱钩（孤立引用风险）**：`u.bodyMat`/`u.finMat` 被替换为新 Physical 对象（:129-130），但网格实际挂载的材质由 `g.traverse` **另行**创建（:131-139），两者不是同一对象。当前下游无读取 `userData.bodyMat` 的代码（仅 `scene/scene.js:1058-1059` 赋值），故为潜伏风险；一旦后续逻辑通过 `userData` 改色/改状态，将不生效。
  - **P2**：`kind = seed % 6`（:120）与原始 `skinTexture(..., Math.floor(r()*6))`（`scene/scene.js:805`）的斑纹种类来源不同，鳞片密度/斑纹与体型架构 `arch` 不严格对应；6 种 kind 仅 3 个斑纹分支（:57-76）；`sheen` 0.15/0.25 属织物向参数，对湿润黏液层略偏。

### 1.4 鱼缸 · `realistic/tank-realistic.js`

- **实现要点**：几何/材质启发式识别器（:21-37）；玻璃 `MeshPhysicalMaterial` opacity 0.10、roughness 0.05、clearcoat 1.0、depthWrite:false（:47-57）；水面 clearcoat 1.0 + sandTex bumpMap（:59-69）；底砂 `MeshStandardMaterial` roughness 0.96 + bumpScale 0.055 + `emissiveMap: causticTex`、emissiveIntensity 0.16（:71-81）；背景板 Basic 克隆 + fog（:83-89）；布景 Phong→Standard、保留 emissive（:91-103）；柔和顶光 1.15 + 冷色补光 0.55（:106-113）；焦散 offset 滚动（:118-125）。
- **写实度评价：中**。改造覆盖面最广，但名实有落差：所谓「物理玻璃」只是低不透明度清漆片，**无 `transmission`/`ior`/`thickness`/`envMap`**（全库零命中）→ 无折射、无真实菲涅尔边界反射；「动态焦散」用 4-octave value noise 作 emissiveMap 滚动（`real-core.js:63-102`），形态非网状干涉光斑。
- **已知不足**：
  - **P1｜焦散在展缸视图实际冻结**。焦散 `offset` 由 `REAL.onFrame` 驱动（:119-125），而 `REAL.applyFrame()` 只在被包装的 `renderScene()` 内调用（`real-core.js:125-131`），主循环仅在 `currentTab === 'fish'` 时才调 `renderScene(dt)`（`core/storage.js:55`）；从水族馆页打开展缸时 `renderTank(dt)` 独立运行但 `REAL.t` 不递增。代码注释 :118 声称「用全局帧钩子兜底」，但该全局钩子自身依赖 `renderScene`，**兜底不成立**。属资产自身功能缺陷，与 T-31 的 UI 动效边界无关。
  - **P1｜玻璃/清漆缺环境与折射**（同上）。
  - **P2｜识别器脆弱**：`isGlass/isSurface/isSand/isBackdrop` 依赖 `geometry.type`、`isMeshLambertMaterial`、`opacity<0.2`、`rotation.x≈-π/2`（:21-37），布景结构一变即静默失效（无 warn 日志）。
  - **P2｜注释与实现不符**：:83 注释「加轻微渐变，避免纯色死板」，代码仅克隆颜色 + `fog:true`，未实现渐变。
  - **P2｜刻意保留发光布景**：:91-97 对原有 emissive 布景以 `emissiveIntensity 0.6` 保留，而基础布景含紫色发光水晶 `0xa86aff/emissive 0x6a30d0`、荧光珊瑚 `0xff6b9a…`（`scene/tankdecor.js:44,70`）→ 与鱼体「去荧光」方向构成轻微张力（见 §2）。

### 1.5 光照 · `realistic/lighting-realistic.js`

- **实现要点**：半球光冷天光 `0xbcd8f0` / 暖地面 `0x4a4638`、强度 0.72（:10-15）；太阳暖白 `0xfff0d2`、强度 1.25（:16-20）；雾 `0xcfdde8`、density 0.0075（:21-25）；仅在 `REAL.onScene` 执行一次（:9）。
- **写实度评价：中低**。色温方向正确（冷天光/暖地面/暖白日照/地平线薄雾），但实现只有 3 组常量赋值，无阴影、无色温曲线、无 IBL；且是 5 项中**最不持久**的一项。
- **已知不足**：
  - **P0｜写实光照设定被 L1 覆盖、随天数/海域回退**。`buildScene()` 尾部先 `applyLook(S.map,true)`（`scene/scene.js:181`），随后 `REAL.applyScene` 执行；但 `advanceDay()`（`game/daily.js:45`）与海域切换（`scene/boss3d.js:158`）会再次 `applyLook`，重设 `F.sun.color`（`scene/scene.js:469`）、`F.hemi.color/groundColor`（:470）、`F.scene.fog.color/density`（:258-259）为 v2.0/地图配色 → **写实光照常量在第一次换天后即失效**（仅 `hemi.intensity 0.72` / `sun.intensity 1.25` 因 `applyLook` 不触及而保留）。
  - **P0｜三套太阳色 + 反射/雾不同源**（与 §1.2/§1.1 联动）：`sky.uSunCol` 快照、`F.sun.color`、水面 `uSun=m.accent` 互不联动；水 shader 自带距离雾 `uFog/uFogD`（衰减数组 `[0.0105,0.020,0.011,0.0075,0.013]`，`scene/scene.js:255`）与 `scene.fog`（`FogExp2`，`[0.009,0.017,0.009,0.007,0.012]`，:259）**两套不同衰减率**；`uFog=skyBot` 而 `lighting` 把 `scene.fog.color` 设为固定 `0xcfdde8`，直到下次 `applyLook` 才重新对齐。
  - **P2**：无阴影贴图/接触阴影，鱼体与水面缺少接地感。

---

## 2. 一致性结论

### 2.1 写实质感整体统一度：**结构高度统一，参数统一度不足**

**统一的部分**（方向正确、无互相打架的架构）：
- 7 文件单一编排器 `REAL`，非侵入包装 `buildScene`/`buildFishModel`/`renderScene`/`buildTankDecor`（`real-core.js:107-140`），`typeof F !== 'undefined'` / `typeof TV !== 'undefined'` 守卫正确（:112, :137），不写 `S`/`fp`/`BJ`；钩子计数 3+1+1+2 与历史浏览器验证一致。
- 物理语言统一：水 F0=0.02 + Gerstner 色散（水）、幂曲线散射 + 太阳三层散射（天空）、clearcoat + 反遮蔽 + 去虹彩去荧光（鱼体）、清漆 + bump + 焦散（鱼缸）、冷天光/暖日照（光照）——**五项共享同一套"物理写实"词汇**，无一项退回卡通/霓虹渲染路径。
- 天气系统 `uTop/uBot/uShallow/uDeep/uSun/uFog/uFogD` 被写实层复用而非绕过，保留了跨子系统联动的入口。

**不统一的部分**（本报告的核心结论）：**同一时刻、多个子系统对同一物理量取值不一致**——
1. 太阳色温有 3 个来源（天空快照 / 直射光 / 水面高光）；
2. 天空渐变动态、水面天空反射色固定；
3. 顶点位移与法线不同源（海面内部不自洽）；
4. 两套雾（shader 距离雾 / `FogExp2`）衰减率不同；
5. 写实光照常量可被 L1 `applyLook` 覆盖回退。

这类"参数不同源"恰恰是写实渲染最容易被肉眼读成"假"的原因，也最贴近用户连续三轮的「画面不够真实」诉求；相比继续堆特效，统一参数是更高性价比的方向。

### 2.2 v2.0 科幻霓虹痕迹残留：**运行时无残留；文档与基础资产有残留**

| 层面 | 结论 | 依据 |
|---|---|---|
| **运行时装配 / 代码** | **无残留** | `index.html:304-310` 只装配 7 个 `realistic/*`；全库无 `art/*` 引用；`window.ARTFX` 未定义；`real-core.js:143` 的 `if (window.ARTFX && ARTFX.setEnabled) ARTFX.setEnabled(false)` 为**空分支**（防御性）；鱼体以 `clearRect` + `emissiveMap=null` 彻底覆盖原荧光脉络（:26, :112）。 |
| **文档 / 注释** | **有残留（陈旧）** | `index.html:302` 仍写「科幻美术增强层：在游戏逻辑之后加载…」但下方无对应 script（ADR-003:33、architecture TD-03 已认定）；`docs/ART_DIRECTION.md:1` 仍以「科幻美术方向说明」为标题、用现在时描述 `art/` 生效与 `ARTFX.setEnabled(false)`；`docs/CHANGELOG.md:5,22` 仍用作「深渊低语 · 科幻海域」；`docs/ARCHITECTURE.md:15-29` 加载顺序只列到 `main.js`，未写实层 7 行装配。 |
| **基础资产 / 世界观（非 `art/` 残留，但影响风格统一）** | **有并存元素，需用户拍板** | `WEATHERS.aurora 极光`（`core/constants.js:110`）、`F.embers 熔岩余烬`（`scene/scene.js:465,534`）、`MAPS[4] 熔岩深渊`、`DECORS.sign 霓虹招牌`（`core/constants.js:156`）、展缸紫色发光水晶/荧光珊瑚（`scene/tankdecor.js:44,70`，且 `tank-realistic.js:91-97` 刻意保留其 emissive）、UI 霓虹紫/蓝令牌 `#c06bf0/#9d8bff/#c8b8f0`（`assets/css/style.css`）。这些是 **L1 玩法资产与 UI**，写实层按非侵入原则**不应覆盖**；T-31 已划定"UI 层可访问性改造不动写实 3D"的边界，此处同样不动。结论是「写实 3D + 幻想/霓虹 UI 与布景」并列风格，属产品取舍而非缺陷。 |

### 2.3 写实层与 `art/` 的挂钩：**互斥、无冲突**（与 ADR-003 一致）

- 两层包装的是**同一批** `window` 函数（`art-core.js:79-104` vs `real-core.js:108-140`），若同时装配会形成嵌套包装链（ADR-002:65「包装链不可组合」）。当前 `index.html` **入口只装 `realistic/*`**，`art/` 11 文件 760 行不被请求/解析 → 天然不叠加、无嵌套、无双份钩子。
- `real-core.js:143` 是第二道保险，但 `ARTFX.setEnabled(false)` 只 gate `applyScene/applyFish/applyFrame`（`art-core.js:24-44`），**不解除包装、不回滚已注入对象**；当前因 `ARTFX` 未定义而完全空转，不构成冲突。若将来误把 `art/*` 加回入口，`realistic/` 先加载时会关闭其钩子，但包装链仍嵌套且旧层已注入对象不回滚 → 建议维持"入口唯一装配"并清理 `index.html:302` 注释（ADR-003 TD-03 已将 `art/` 明确列为 T-62 排除项，本报告遵循该排除）。
- `REAL.setEnabled(false)` 同样只 gate 后续钩子、不回滚 shader/材质；`docs/REALISTIC_RENDERING.md:24` 已注明「需刷新以重建场景」，文档与实现一致，无冲突。

---

## 3. 质量判定：**CONCERNS**

**不是 PASS**：存在 2 个 P0 阻塞项（见下），写实参数统一度未达标，且鱼缸焦散驱动存在实际功能缺陷。
**不是 FAIL**：装配正确、互斥无冲突、无运行时科幻残留、零 JS 错误（历史浏览器验证）；5 大类资产全部完成写实化，核心写实锚点（Gerstner / 大气散射 / 鳞片 / 玻璃与焦散 / 写实光照）齐备；架构与美术方向符合 ADR-003 与 `docs/REALISTIC_RENDERING.md` 的声明。

**具体阻塞项（升入 PASS 前必须处理，均需改 `realistic/` 源码 → 须审批）**

| # | 阻塞项 | 依据 | 影响 |
|---|---|---|---|
| **B-1** | 海面 `waveNormal()` 与顶点 Gerstner 的梯度系数、角频率、相位符号不同源 | `water-realistic.js:26-29` vs `:47-50`（数值见 §1.1 表） | 法线与真实波峰错位 → 菲涅尔/太阳火花/天空反射对位不准，直接削弱真实感 |
| **B-2** | 写实光照为一次性 `onScene` 设定，被 `applyLook()` 覆盖；且太阳色温、天空反射色、雾参数多源不同步 | `lighting-realistic.js:9-25`；`scene/scene.js:181,248-259,469-470`；`game/daily.js:45`；`sky-realistic.js:61-63`；`water-realistic.js:99-100` | 换天/换海域后写实光照回退 v2.0 配色，三套太阳色并存、反射与头顶天空割裂 |

其余 P1（焦散冻结、环境反射缺失、160×88 贴图、材质引用脱钩）为**排期项**，不单独阻塞 PASS 判定，但建议与 B-1/B-2 一并纳入同一次写实层修订窗口。

---

## 4. 改进清单

### A 类 · 仅建议、**不需改 `realistic/` 源码**（流程 / 文档 / 验收 / 产品取舍）

1. 清理 `index.html:302` 陈旧科幻层注释（ADR-003 TD-03 已列）；`docs/ART_DIRECTION.md` 顶部加「v2.0 历史 / 已停用」标注；`docs/CHANGELOG.md:5` 的 v2.1 段作品名不应沿用「科幻海域」；`docs/ARCHITECTURE.md:15-29` 补写实层 7 行装配顺序。**属文档/入口注释清理，非 `realistic/` 源码；仍需主理人排期，本轮不实施。**
2. 在 ADR-003 或 README 明确 `art/` 为「历史归档、禁止再装配」，与本报告 §2.3 及 T-62 排除项对齐。
3. 把 §5 的 6 条断言纳入 T-60 回归清单，建立写实视觉基线（晴/雨/雾/极光 × 5 海域的截图或材质快照），避免后续改动无对照。
4. **给用户拍板项**：§2.2「基础资产/UI 并列风格」是否属预期（极光天气、熔岩余烬、霓虹招牌、紫色发光布景、UI 霓虹紫蓝）。若用户要求彻底写实化，需另立 L1 + UI 改版任务，并回到 T-31 的 UI 层可访问性边界协调，**不是本轮、也不是 `realistic/` 层的活**。
5. CHANGELOG 声明的外部封面无法本地审计，建议在 T-60 补一次线上封面视觉核对（波浪起伏 / 菲涅尔反射 / 太阳光斑 / 天空薄云）。

### B 类 · **需改 `realistic/` 源码**，必须经主理人与用户审批后另立任务实施（本轮一律未实施）

| 序 | 措施 | 对应不足 | 优先级 |
|---|---|---|---|
| B-1 | 让 `waveNormal()` 与 VERT 共用同一组波参数（共享常量数组 / 传 uniform / 由同一函数生成两端源码），统一 `steep` 梯度、`ω=k·c·speed`、相位符号 | §1.1 P0 | **P0** |
| B-2 | 建立**单一太阳色温源**并让写实光照在 `applyLook()` 后重设（新增 `REAL.onFrame` 轻量同步或包装 `applyLook`），同步 `sky.uSunCol`、`water.uSun`、水面 `uSkyTop/uSkyHorizon` ← `F.skyU.uTop/uBot`、雾色/衰减同源 | §1.2/§1.5 P0、§1.1 P1 | **P0** |
| B-3 | 焦散/云层时间改为不依赖 `renderScene` 的驱动（在 `renderTank` 包装或 `requestAnimationFrame` 侧更新 `REAL.t`），兑现 :118 注释的「兜底」语义 | §1.4 P1 | P1 |
| B-4 | 鱼体在 `fish-realistic.js` 内新建高分辨率 CanvasTexture（如 512×284）替换 `o.material.map`，突破 160×88 预算；不改 `scene/scene.js` | §1.3 P1 | P1 |
| B-5 | 环境反射/折射方案：为清漆与玻璃补 envMap（或程序化环境探针）、评估 `transmission/ior`；**需与 T-61 性能剖析协调，本轮不下性能结论** | §1.3/§1.4 P1 | P1 |
| B-6 | `REAL.onFish` 中把 `u.bodyMat`/`u.finMat` 回填为网格实际挂载的材质对象；`kind` 与 `skinTexture` 的 `arch/seed` 来源统一 | §1.3 P1/P2 | P1 |
| B-7 | 鱼缸识别器改为显式 `userData` 标记或多重兜底 + 未命中时 `console.warn`；背景板注释与实现对齐（真做渐变或改注释） | §1.4 P2 | P2 |

> **T-31 边界复核**：B 类全部作用于 `realistic/` 的 shader / 材质 / 钩子，不触碰 Gerstner 波、大气散射、鳞片、焦散、写实光照与鱼体游动这六项**写实资产的存在性**（只校参数与持久性），因此不违反可访问性分级中「高对比度/减少动效只作用 UI 层」的强制约束。

---

## 5. 给 T-60 的回归验收点（可复查的视觉/材质断言）

1. **装配与互斥**：`index.html` 尾部只含 7 个 `realistic/*` `<script>`（:304-310），`grep -n "art/" index.html` 无命中；运行时 `window.ARTFX === undefined`、`REAL.version === 'v1.0-realistic'`、`REAL.modules.length === 5`（且含 `water-realistic`/`sky-realistic`/`fish-realistic`/`tank-realistic`/`lighting-realistic`）。
2. **钩子装配**：`REAL.sceneHooks.length === 3`、`fishHooks === 1`、`tankHooks === 1`、`frameHooks === 2`；并额外断言**从水族馆页打开展缸时 `REAL.t` 仍递增**（当前预期失败，作为 B-3 的回归哨兵）。
3. **零错误与注入日志**：控制台出现 `[REAL.water] 写实海面已注入（Gerstner + 菲涅尔 + SSS）`、`[REAL.sky] 写实天空已注入（大气散射 + 太阳 + 薄云）`、`[REAL.tank] 写实鱼缸已增强 #N`、`[REAL.light] 写实光照已调整`、`[REAL] 写实鱼体已挂载（鳞片纹理 + Physical 材质）`；无 `[REAL.*]` 级 `console.warn`（尤其「未找到水面/天空」）、零 JS 错误。
4. **海面 shader 关键串**：`F.waterRealU` 非空且含 `uSkyTop`/`uSkyHorizon`/`uSunDir`；`fragmentShader` 含 `0.02 + 0.98 * pow(1.0 - ndv, 5.0)`、`waveNormal`、`uFogD`、`pow(nh, 1400.0)`；`vertexShader` 含 **4 次** `disp += gerstner(`；`uTime` 每帧递增。
5. **鱼体材质断言**：鱼模型出现 **20 个 `MeshPhysicalMaterial`**；逐个断言 `iridescence === 0`、`emissive.getHex() === 0`、`emissiveIntensity === 0`、`emissiveMap === null`、`metalness === 0`；body `clearcoat === 0.85`、fin `clearcoat === 0.55`；`bodyMat.map` 为 `THREE.CanvasTexture` 且已 `needsUpdate`，肉眼检查无荧光脉络/发光侧线、鳞片交错可见。
6. **跨天气/海域一致性哨兵**（覆盖 B-2）：调用 `applyLook(i,true)` 与 `advanceDay()` 后，断言 `F.skyU.uTop/uBot` 与 `F.waterRealU.uSkyTop/uSkyHorizon` 语义一致、`F.sun.color` / `sky.uSunCol` / `F.waterU.uSun` 同源、`scene.fog.color` 与 `uFog` 同源，且 `F.hemi.color === 0xbcd8f0`、`F.sun.color === 0xfff0d2` 保持不被回退。**当前实现下此条预期失败**，修复 B-2 后转为必过断言。

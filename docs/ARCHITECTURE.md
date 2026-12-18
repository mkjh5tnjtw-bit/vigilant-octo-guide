# 架构说明

## 从单体到模块化

原始《深渊低语》是一个约 5.6 万行的单文件 `index.html`，内含三部分：

| 部分 | 原始行区间 | 拆分后位置 |
|------|-----------|-----------|
| 样式表 | 7–422 | `assets/css/style.css` |
| Three.js r149 引擎 | 692–51296 | `vendor/three.min.js` |
| 游戏逻辑 | 51299–55826 | `core/`、`game/`、`scene/`、`ui/`、`main.js` |

拆分由 `tools/split.py` 依据段落注释标记精确完成，不做语义改动。

## 加载顺序

`index.html` 按以下顺序同步加载脚本，保证依赖关系（全局作用域共享）正确：

1. `engine/*` —— 增强层（能力检测、上下文守护、性能引擎、调试面板）
2. `vendor/three.min.js` —— 提供全局 `THREE`
3. `core/constants.js` → `core/state.js` → `core/utils.js` → `core/derived.js`
4. `game/fishgen.js`
5. `scene/scene.js` → `scene/render.js` → `scene/clowns.js` → `scene/boss3d.js` → `scene/tank3d.js` → `scene/tankdecor.js` → `scene/interact.js` → `scene/interact-boss.js`
6. `game/calendar.js` → `game/daily.js`
7. `ui/bubbles.js` → `ui/settings.js`
8. `core/autosave.js` → `core/storage.js`
9. `main.js` —— 定义 `init()` / `bootGame()` 并注册 `DOMContentLoaded`

> 顺序与原始单文件逻辑段落顺序一致；因游戏逻辑大量依赖顶层 `const`/`function` 与闭包共享状态，故采用经典脚本而非 ES Module，保持行为一致。

## 全局对象

| 对象 | 职责 |
|------|------|
| `S` | 玩家存档状态（金币、名声、天数、展缸、图鉴等） |
| `F` | 主钓鱼 3D 场景（renderer / scene / camera / 鱼线 / 浮标） |
| `BV` | 黑杰克 BOSS 3D 小窗 |
| `CV` | 上鱼展示 3D 弹窗 |
| `TV` | 水族馆展缸 3D |
| `BJ` | 黑杰克对战状态 |
| `fp` | 钓鱼流程状态机（idle / charging / biting / reeling） |

## 增强层解耦点

- `scene.js` 中的 `DPR()` 读取 `window.__PERF__.dpr()`，性能引擎缺席时回退原始实现；
- `engine/*` 全部为自执行函数，通过 `window.__PERF__` / `window.__WEBGL_INFO__` 暴露只读接口；
- 关闭优化：不加载 `engine/` 下的脚本即可，游戏逻辑无需改动。

# 更新日志

## v2.0 · 科幻美术升级（2026-12-18）

> **VibeHub 已发布**：https://gamesvibe.app/play/UcOKhnG7X2yD8QsQXb77h （作品「深渊低语 · 科幻海域」，slug `abyss-whisper`）
> 部署包：桌面 `ai游戏/深渊低语-VibeHub部署包`（40 文件，1.6MB，含科幻场景封面）


新增非侵入式科幻美术增强层 `art/`，场景渲染与鱼模型全面升级：

- 鱼皮写实鳞片、发光侧线、虹彩清漆材质、生物荧光斑点
- 全息网格地平线、传送门光环、极光天空、霓虹水面
- 浮游粒子、能量气泡、BOSS 能量法阵、鱼竿导光条
- 全部可开关（`ARTFX.setEnabled(false)`），零 JS 错误，性能友好

## v1.0 · WebGL 工程化（2026-12-18）

- 单体 HTML 拆分为模块化工程（core / game / scene / ui / engine）
- 新增 WebGL 能力检测、上下文守护、动态 DPR 性能引擎、F3 调试面板
- 原始单文件归档至 `legacy/`
- 34 次增量提交，浏览器验证重构前后行为一致

## 更早

原始版本为两个单体 HTML（基础版 / 增强版），内联 Three.js r149。

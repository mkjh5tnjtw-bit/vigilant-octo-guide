# 深渊低语 · v2.1 发布清单、补丁说明与回滚方案

> 编制：路远行（release-ops-lead）｜任务 T-70（团队任务 #8）｜评审强度 lean
> 发布时间：2026-12-18T12:24:13.865Z（平台 version 3 createdAt）
> 结论：**CONDITIONAL GO（有条件放行），已执行**。本轮为「展示层口径同步」发布，游戏内容零变更。

---

## 0. 版本标识（本次 release）

| 项 | 值 |
|---|---|
| 产品版本 | **v2.1「写实海域」**（写实渲染） |
| VibeHub 平台 version | **3**（版本条目 ID `4hZU6fq7f3P5Cy2xVG-4R`；`createdAt=2026-12-18T12:24:13.865Z`） |
| VibeHub release ID | **`q1XjeqjZkNz7LzKUHI_nF`** |
| 当前 playUrl | `https://p-abyss-whisper-94qp41k6.gamesvibe.app/_releases/q1XjeqjZkNz7LzKUHI_nF/` |
| 上一 release ID | `6FJpJ2CDp_ZgJZO-uyZsW`（version 2，仍可访问） |
| 作品名（发布后） | 深渊低语 · 写实海域 |
| 作品 ID / slug | `UcOKhnG7X2yD8QsQXb77h` / `abyss-whisper` |
| 账号 / 平台 | 珊瑚海（2228482096@qq.com） / gamesvibe.app |
| 部署目录 | `C:/Users/18531/Desktop/ai游戏/深渊低语-VibeHub部署包`（36 文件 / 1,869,212 字节） |
| 本次上传/删除文件数 | **上传 0 / 删除 0**（36 个文件全部未变化，跳过；预压缩 32 个资源 1.5 MB → 337 KB） |
| 包体（play 页 SSR `packageBytes`） | 662,267 字节（发布前后一致） |

**发布性质**：本次 `update` 未改动任何游戏资源文件，仅同步了作品名、作品描述、版本更新说明与封面映射，并由平台生成新的 release 标识。所谓「前几次一直没传上」的根因是**展示层口径未同步**（此前 update 只传 `--note` 与 `--cover`，未传 `--name` / `--description`），而非资源上传失败。

---

## 1. 发布清单（跨部门可勾选）

### 1.1 代码 / 内容（程基岩 · 发布规格）
- [x] 部署包扫描：36 文件，`vibehub audit --json` 无 warnings，最大文件 `vendor/three.min.js` 1,271,294 字节
- [x] 部署包与仓库源码逐文件 SHA-256 比对：34 个同名文件**内容差异 0**
- [x] 仅部署包持有 2 个发布期产物：`manifest.webmanifest`、`media/cover.png`（仓库不持有，属预期，非缺件）
- [x] `index.html` 装配 7 个 `realistic/*` 脚本，`art/` 出现 0 次（写实层生效、科幻层下线）
- [x] 玩法、存档、经济数值本轮**零改动**，无需回归玩法用例

### 1.2 美术 / 本地化资产（阮和鸣、林绘澄 · 协调交付）
- [x] 封面 `media/cover.png`（314,430 字节）写实海面场景，随 `--cover media/cover.png` 提交
- [x] 作品描述去除 v2.0 科幻口径（虹彩清漆鱼体 / 生物荧光 / 全息网格地平线 / 极光天空 / 霓虹水面）
- [x] 补丁说明与作品名为简体中文单一语种；**本作未做多语种本地化，无字符串表/译文/VO/RTL 交付项**
- [ ] 若后续拓展多语种：需补字符串抽取、覆盖率报告、文化敏感性评审与字符串冻结流程（当前不适用）

### 1.3 QA / 发布门控（严守真 · 门控规格）
- [x] 无头 Chrome 历史冒烟结果：零 JS 错误、写实 shader 注入成功、20 个 Physical 鱼体材质、虹彩归零、写实钩子挂载（见桌面更新说明「验证」段）
- [x] 线上资源 HTTP 全 200 且字节数与部署包一致（证据表见 `sync-report.md`）
- [ ] **B-01 无 CI / 自动化测试门禁** —— 未修复，已知风险（见 §5）
- [ ] **B-02 加载顺序契约无机器校验** —— 未修复，已知风险（见 §5）
- [ ] **PB-02 钩子累积** —— 未修复，已知风险（见 §5）
- [ ] **B-1 海面法线不同源** —— 未修复，已知风险（见 §5）
- [ ] **B-2 写实光照被 applyLook 覆盖** —— 未修复，已知风险（见 §5）
- [x] 五项风险已在对外更新说明（note）中如实标注为「已知限制」，**未宣称已修复**

### 1.4 商店 / 展示层（本轮主战场）
- [x] `--name "深渊低语 · 写实海域"` 生效（play 页与 works 页 SSR、CLI `list` 三处一致）
- [x] `--description` v2.1 写实口径生效（works 页 SSR `work.description` 已替换）
- [x] `--note` v2.1 玩家向说明生效（works 页 `versions[0]` version=3）
- [x] `--cover media/cover.png` 随包提交
- [x] `--slug abyss-whisper` 使用项目 slug（非 `/works/` 作品 ID），未产生重复作品
- [x] play 页 SSR `work.playUrl` 已指向新 release，且无 `apps.gamesvibe.app` 误判

### 1.5 法务 / 合规 / 安全
- [x] 零外部素材、无第三方运行时依赖（Three.js r149 随包内置）
- [x] 未新增用户数据采集、账号、支付或在线服务；存档维持浏览器本地
- [x] 创意工坊：已关闭（CLI 返回）；无新增第三方内容入口
- [x] 本轮未改 `index.html` 的 `robots`/权限声明

### 1.6 社区 / 沟通
- [x] 补丁说明使用玩家语言、有温度，说明「玩法与存档不变」「打开即玩」
- [x] 如实写明已知限制与 `REAL.setEnabled(false)` 回看原始画面的应急开关
- [ ] 发布后 24h 社区反馈巡检（待主理人/用户安排，非本轮交付）
- [ ] GitHub 侧 README / CHANGELOG / docs 与本次展示层口径的最终一致性复核（GitHub 提交本轮暂缓）

### 1.7 构建 / 部署 / 审计
- [x] 登录态确认：`vibehub whoami` → 珊瑚海 / https://gamesvibe.app
- [x] 项目定位确认：`vibehub list` → slug `abyss-whisper`，作品 ID `UcOKhnG7X2yD8QsQXb77h`
- [x] 部署审计：`audit --json` → 36 文件 / 1,869,212 字节 / warnings `[]`
- [x] CLI `update` 返回「✅ 部署成功！」，访问地址 `https://gamesvibe.app/play/UcOKhnG7X2yD8QsQXb77h`
- [x] 部署后 SSR 与资源 URL 复验完成（证据见 `sync-report.md`）
- [x] 回滚预案已编制（§4），上一 release 仍 HTTP 200

---

## 2. v2.1 补丁说明（玩家语言 · 对外口径，与线上 note 完全一致）

> **v2.1「写实海域」：这一次，我们把海做成了真的海。**

钓鱼场景换成多层 Gerstner 波起伏，配上解析波法线、菲涅尔反射、太阳高光、波峰泡沫与距离雾，波光会随视角和日照变化；天空改为大气散射渐变，加了太阳光盘、光晕和缓慢飘动的薄云。鱼身重绘了细密重叠鳞片（背深腹浅、交错高光），材质升级为湿润 Physical 清漆，虹彩荧光归零，但每尾鱼依旧独一无二。水族馆展缸换成物理玻璃、颗粒底砂、动态焦散光斑、水面波纹与柔和顶光，光照统一为冷天光与暖白日照。整体告别 v2.0 的科幻霓虹口径，封面也换成了写实海面场景。

玩法与存档不变，非侵入式写实层通过钩子替换渲染，零外部素材、打开即玩；想回看原始画面可在控制台执行 `REAL.setEnabled(false)` 后刷新。

**已知限制**：本轮写实层尚无 CI 与加载顺序机器校验，海面法线与写实光照存在已知的口径差异，详见同步报告。

---

## 3. 上线检查项与 go / no-go 判定

### 3.1 门控项逐条判定

| 门控 | 判定 | 依据 |
|---|---|---|
| 构建产物完整、审计无 warnings | **PASS** | `audit --json` warnings `[]`，36 文件 |
| 部署包与源码一致 | **PASS** | 34/34 同名文件 SHA-256 一致，2 个发布期产物仅存在于包内 |
| 线上资源可达且字节数一致 | **PASS** | 6 个抽样 URL 全 HTTP 200，字节数与部署包一致 |
| 展示层元数据与写实口径一致 | **PASS** | SSR `title` / `description` / `versions[0].note` / `playUrl` 全部更新 |
| 无新增 Blocker | **PASS** | 内容零变更，本轮不引入新代码路径 |
| 已知风险清零 | **FAIL（已知未修复，登记放行）** | B-01 / B-02 / PB-02 / B-1 / B-2 均需改源码或新增 CI，尚未审批 |

### 3.2 判定：**CONDITIONAL GO（有条件放行）**

按发布门控原则，Blocker 未清不发布；但本轮的特殊性在于：

1. **内容零变更**：上传 0 / 删除 0 文件，部署包与仓库源码哈希一致，线上 `packageBytes` 未变。这不是一次新的渲染层上线，而是一次**展示层元数据修复**；上述 5 项风险是 v2.1 内容层**既有的、已在 version 2 之前就随内容上线**的未修复项，本轮既未加重也未宣称修复。
2. **用户明确授权**：用户反馈「前几次 VibeHub 一直没传上」并要求同步上传，主理人已授权 VibeHub 发布更新动作。
3. **风险已披露**：对外 note 中写明「已知限制」，`sync-report.md` 逐项登记状态、影响与缓解。

**放行条件**（须持续满足，否则转 NO-GO 并启动 §4 回滚）：
- 线上 6 个抽样资源 URL 保持 HTTP 200、字节数不变；
- 展示层三处（play SSR、works SSR、CLI `list`）名称口径不回退；
- 24h 内无「打不开 / 白屏 / 画面回退到科幻版」类玩家反馈升级为 Blocker；
- 五项风险在进入修复窗口前**不得**被描述为「已修复」。

---

## 4. 回滚方案

### 4.0 触发条件
出现以下任一情况，经**用户/主理人人工审批**后执行回滚（高影响动作，不自动执行）：
- 作品名、描述、更新说明出现乱码、错版或合规问题；
- 新 release 资源大面积非 200、白屏、写实层失效；
- 平台侧展示数据异常导致玩家无法进入试玩页。

### 4.1 L0 · 内容层回滚（**本次不需要，也不应执行**）
本次未上传/删除任何文件，`playUrl` 指向的新 release 与上一 release 的资源内容**完全相同**（抽样字节数一致、`index.html` 同为 14,829 字节且装配相同 7 个 `realistic/*`）。因此不存在可回滚的内容差异；如误以为「传错了内容」而重新上传旧包，只会再生成一个新 release，扩大变更面。

### 4.2 L1 · 展示层回滚（首选可行路径）
CLI `update` 支持 `--name` / `--name-file`、`--description` / `--description-file`、`--note` / `--note-file`，可用同一命令把展示层改回上一口径，并生成一条新的版本条目留痕：

```
"C:/Users/18531/AppData/Local/VibeHub/bin/vibehub-windows-x64.exe" update \
  --slug abyss-whisper \
  --dir "C:/Users/18531/Desktop/ai游戏/深渊低语-VibeHub部署包" \
  --name "深渊低语 · 科幻海域" \
  --description-file "<v2.0 描述文件>" \
  --note-file "<回滚说明文件：说明因何回滚、回退到哪个版本口径>" \
  --cover media/cover.png
```
注意：
- 中文长文本建议用 `-file`（UTF-8）而非命令行内联，避免编码风险；
- **不要改用 `deploy`**：`deploy` 会创建作品，可能产生重复作品；`update --slug` 是幂等的项目内更新；
- 回滚会**新增** version 4 条目，而不是删除 version 3，审计链完整保留；
- 执行后必须复验 `play` / `works` SSR 与 CLI `list` 三处口径。

### 4.3 L2 · 应急直达入口（分钟级缓解，无需平台写操作）
上一 release 仍完整可访问（已验证）：

```
https://p-abyss-whisper-94qp41k6.gamesvibe.app/_releases/6FJpJ2CDp_ZgJZO-uyZsW/
```
`index.html` 200 / 14,829 B、`realistic/water-realistic.js` 200 / 5,068 B、`vendor/three.min.js` 200 / 1,271,294 B。

若仅是新 release 的路由/边缘缓存异常，可临时把该 URL 作为应急试玩入口对外分发，**同时**通知平台侧排查；这不改变作品页口径，属临时缓解而非正式回滚。

### 4.4 L3 · 精确回指旧 release（需平台侧操作）
CLI 帮助中没有 `rollback` / `--release` 之类可指定 `work.playUrl` 到某一历史 release 的参数。若要求作品页 `playUrl` 精确回到 `6FJpJ2CDp_ZgJZO-uyZsW`，**不能**通过现有 CLI 完成，须走平台侧操作或联系平台支持；执行前须人工审批并在 `sync-report.md` 补记证据。此项列为能力缺口，不承诺可自动完成。

### 4.5 源码层回滚（与线上回滚解耦）
- 仓库当前 HEAD `75eabf2`（`feat(real): 写实渲染升级 v2.1`），如需回退源码用 `git revert` 而非 `reset --hard`（保留审计）；
- 源码回滚**不会**自动改变 VibeHub 线上内容，仍需按 L1/L3 单独处理；
- 本轮按主理人指令**未执行任何 `git add` / `commit` / `push`**。

### 4.6 回滚后动作
1. 复验证据表全部 URL（HTTP 码 + 字节数）与 SSR `title` / `description` / `playUrl` / `versions[0]`；
2. 更新 `sync-report.md` 版本标识与结论；
3. 对外发一条简短说明（玩家语言），说明发生了什么、现在能玩什么、数据是否受影响；
4. 在主理人处复盘，确认五项已知风险的修复窗口是否提前。

---

## 5. 待用户 / 主理人审批项（本轮未执行）

| # | 事项 | 状态 |
|---|---|---|
| A-01 | B-01 最小 CI（`.github/` + 冒烟脚本） | 待审批，未创建 |
| A-02 | B-02 扩展 `tools/verify.py` 加载顺序断言 | 待审批，未修改 |
| A-03 | PB-02 钩子累积修复（`sky-realistic.js` 帧钩子注册位置） | 待审批，未修改 |
| A-04 | B-1 海面法线与顶点 Gerstner 参数同源 | 待审批，未修改 |
| A-05 | B-2 单一太阳色温源 + `applyLook()` 后重设写实光照 | 待审批，未修改 |
| A-06 | GitHub 提交（58 次提交 + 未跟踪 `design/`、`docs/architecture/`、`production/`、`tests/`） | **本轮暂缓**，等 T-60 收齐后由主理人单独下发指令 |
| A-07 | 平台侧精确回指历史 release（L3）能力缺口 | 仅在触发回滚时提请 |

> 上述 5 项工程风险均为**未修复的已知风险**，本轮只做登记与披露，不做任何源码改动，也不宣称已修复。

---

## 6. 变更日志（内部 · 结构化）

### version 3 — 2026-12-18T12:24:13.865Z（本轮，release `q1XjeqjZkNz7LzKUHI_nF`）
- **类型**：展示层口径同步 / 元数据修复（非内容发布）
- `work.title`：`深渊低语 · 科幻海域` → `深渊低语 · 写实海域`
- `work.description`：v2.0 科幻美术口径 → v2.1 写实渲染口径（Gerstner 波真实海面 / 大气散射天空 / 写实鳞片鱼体 / 物理玻璃鱼缸+焦散，去科幻霓虹，打开即玩）
- `versions[0].note`：替换为玩家向 v2.1 补丁说明，含「已知限制」披露段
- `work.playUrl`：`_releases/6FJpJ2CDp_ZgJZO-uyZsW/` → `_releases/q1XjeqjZkNz7LzKUHI_nF/`
- 文件变更：**上传 0 / 删除 0 / 跳过 36**（内容无差异）
- 根因闭环：此前 update 仅传 `--note` 与 `--cover`，未传 `--name` / `--description`，造成「内容已 v2.1、作品名与说明仍 v2.0」的展示层错位

### version 2 — 2026-12-18T12:09:19.541Z（release `6FJpJ2CDp_ZgJZO-uyZsW`）
- v2.1 写实渲染内容上线：Gerstner 波海面、大气散射天空、写实鳞片鱼体、物理玻璃鱼缸与焦散、写实光照与薄雾、写实封面
- 开发者口径 note（非玩家语言）

### version 1 — 2026-12-18T11:51:13.782Z
- v2.0「科幻海域」：虹彩清漆鱼体、全息网格地平线、传送门光环、极光天空、霓虹水面、BOSS 能量法阵、鱼竿导光条；WebGL 工程化重构（模块化 + 动态 DPR + 能力检测）

---

## 7. 参考与证据

- 验证证据表、命令原始返回、两端同步状态：`production/sync-report.md`
- 桌面更新说明（已同步为 v2.1 写实口径）：`C:/Users/18531/Desktop/ai游戏/深渊低语-VibeHub更新说明.md`
- 风险原始依据：`docs/architecture/architecture-review.md`（B-01/B-02）、`tests/perf-profile.md`（PB-02）、`tests/art-asset-audit.md`（B-1/B-2）

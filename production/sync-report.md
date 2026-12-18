# 深渊低语 · v2.1 两端同步状态与验证报告

> 编制：路远行（release-ops-lead）｜任务 T-70（团队任务 #8）
> 采集时间：2026-12-18（本次 `update` 之后立即采集）
> 结论：**VibeHub 已完整同步并验证通过；GitHub 本轮按指令暂缓。**

---

## 1. 结论摘要

| 端 | 同步对象 | 状态 | 说明 |
|---|---|---|---|
| **VibeHub · 内容层** | 36 文件 / release `q1XjeqjZkNz7LzKUHI_nF` | ✅ **已同步（零差异）** | 上传 0 / 删除 0，与上一 release 内容完全相同；线上资源全 200 且字节数一致 |
| **VibeHub · 展示层** | 作品名 / 描述 / 更新说明 / 封面 / playUrl | ✅ **本轮修复完成** | 这是「一直没传上」的真实根因；三处口径（play SSR、works SSR、CLI `list`）已统一为写实版 |
| **VibeHub · 版本条目** | version 3 `4hZU6fq7f3P5Cy2xVG-4R` | ✅ 已生成 | `createdAt=2026-12-18T12:24:13.865Z`，note 为玩家向 v2.1 补丁说明 |
| **GitHub** | `mkjh5tnjtw-bit/vigilant-octo-guide`（58 次提交） | ⏸ **本轮暂缓（按指令）** | 未执行任何 `git add` / `commit` / `push`；等 T-60 收齐后由主理人单独下发指令 |

**根因闭环**：此前 update 只传 `--note` 与 `--cover`，未传 `--name` / `--description`，导致线上资源早已是 v2.1 写实版，但作品名仍是「深渊低语 · 科幻海域」、描述仍是 v2.0 科幻口径。用户从作品页看到的是旧口径，误判为「没传上」。本轮补齐 `--name` / `--description` 后，展示层与内容层口径一致。

---

## 2. 实际执行的命令与返回

### 2.1 前置检查

| 命令 | 返回要点 |
|---|---|
| `vibehub whoami` | `珊瑚海 (2228482096@qq.com)` / `VibeHub: https://gamesvibe.app` |
| `vibehub list` | 项目 `abyss-whisper`、作品 ID `UcOKhnG7X2yD8QsQXb77h`、试玩地址 `https://gamesvibe.app/play/UcOKhnG7X2yD8QsQXb77h`；共 2 个项目，无重复作品 |
| `vibehub update --help` | 回显 `❌ 需要 --slug 参数`（该 CLI 无子命令级 help，参数清单以根 `--help` 为准） |
| `vibehub --help` | **确认支持 `--name` / `--name-file`、`--description` / `--description-file`、`--note` / `--note-file`、`--cover <部署目录内相对路径>`**；`update` 语法为 `update --slug <项目slug> [--dir <目录>] [--no-audit] [--no-compress] [资料参数]` |
| `vibehub audit --dir <部署包> --json` | `totalFiles:36`、`totalBytes:1869212`、`initialPayloadBytes:1554389`、`estimated4gSeconds:0.6`、`warnings:[]`；最大文件 `vendor/three.min.js` 1,271,294 B |

### 2.2 主命令（已执行，一次成功）

```
"C:/Users/18531/AppData/Local/VibeHub/bin/vibehub-windows-x64.exe" update \
  --slug abyss-whisper \
  --dir "C:/Users/18531/Desktop/ai游戏/深渊低语-VibeHub部署包" \
  --name "深渊低语 · 写实海域" \
  --description "一款钓鱼 / 水族箱 / 黑杰克 BOSS 战网页游戏。基于 Three.js WebGL 渲染，v2.1 全面升级写实渲染：多层 Gerstner 波真实海面与菲涅尔天空反射、太阳镜面高光与波峰泡沫；大气散射天空、太阳光盘与高空薄云；细密重叠鳞片的写实鱼体与湿润 Physical 材质，告别虹彩荧光；物理玻璃鱼缸、颗粒底砂、动态焦散光斑与柔和顶光。去掉科幻霓虹，零外部素材、打开即玩。" \
  --note "v2.1「写实海域」：这一次，我们把海做成了真的海。……（完整玩家向说明见 release-checklist.md §2）……已知限制：本轮写实层尚无 CI 与加载顺序机器校验，海面法线与写实光照存在已知的口径差异，详见同步报告。" \
  --cover media/cover.png --json
```

**CLI 原始返回（摘要）**：

```
📂 扫描文件...
🔎 查找项目: abyss-whisper
🚀 VibeHub 更新
  Slug: abyss-whisper
  目录: C:/Users/18531/Desktop/ai游戏/深渊低语-VibeHub部署包
  找到 36 个文件
  🗜️  已预压缩 32 个可压缩资源（1.5 MB → 337 KB）
🔑 获取上传凭证...
  ⏭️  跳过 36 个未变化的文件
  需要上传 0 个文件
📤 上传文件...
⚡ 触发部署...
✅ 部署成功！
  访问地址: https://gamesvibe.app/play/UcOKhnG7X2yD8QsQXb77h
  创意工坊: 已关闭
🧭 已维护项目映射：\\?\C:\Users\18531\WorkBuddy\2026-12-18-19-16-18\.vibehub\project.json
```

**如实说明两点**：
1. CLI 支持 `--name` / `--description`，主命令**无需改用** `-file` 或 `deploy` 的替代路径；中文内联参数经 UTF-8 argv 传入后，SSR 回读无乱码（见 §3 字段表）。
2. 追加的 `--json` **被 CLI 忽略**，返回仍为人类可读文本，未输出 JSON 对象；该参数不影响更新执行与结果验证，也未报错。所有定量结论均来自平台 SSR 回读与 HTTP 复验，而非 CLI 的 JSON 输出。

### 2.3 发布规模

| 指标 | 值 |
|---|---|
| 扫描文件 | 36 |
| 预压缩资源 | 32 个（1.5 MB → 337 KB） |
| 跳过（未变化） | **36** |
| **需上传 / 需删除** | **0 / 0** |
| 触发部署 | 成功，生成 release `q1XjeqjZkNz7LzKUHI_nF` |
| 是否产生重复作品 | 否（`update --slug` 为项目内更新，`vibehub list` 仍为 2 个项目） |

---

## 3. SSR 字段对比（发布前 → 发布后）

采集方式：`curl -sSL https://gamesvibe.app/play/UcOKhnG7X2yD8QsQXb77h` 与 `/works/UcOKhnG7X2yD8QsQXb77h`，解析 Next.js RSC flight payload 中转义的 `work.*` 字段。

| 字段 | 发布前 | 发布后 | 结论 |
|---|---|---|---|
| `work.title`（play SSR） | 深渊低语 · 科幻海域 | **深渊低语 · 写实海域** | ✅ 已更新 |
| `work.playUrl`（play SSR） | `…/_releases/6FJpJ2CDp_ZgJZO-uyZsW/` | **`…/_releases/q1XjeqjZkNz7LzKUHI_nF/`** | ✅ 已更新，仍为独立运行域 `p-abyss-whisper-94qp41k6.gamesvibe.app`，无 `apps.gamesvibe.app` 误判 |
| `packageBytes`（play SSR） | 662,267 | 662,267 | ✅ 内容无变化 |
| `work.description`（works SSR） | 一款钓鱼 / 水族馆 / 黑杰克 BOSS 战网页游戏。基于 Three.js WebGL 渲染，v2.0 全面升级科幻美术——虹彩清漆鱼体、生物荧光、全息网格地平线、极光天空与霓虹水面，零外部素材、打开即玩。 | **一款钓鱼 / 水族箱 / 黑杰克 BOSS 战网页游戏。基于 Three.js WebGL 渲染，v2.1 全面升级写实渲染：多层 Gerstner 波真实海面与菲涅尔天空反射、太阳镜面高光与波峰泡沫；大气散射天空、太阳光盘与高空薄云；细密重叠鳞片的写实鱼体与湿润 Physical 材质，告别虹彩荧光；物理玻璃鱼缸、颗粒底砂、动态焦散光斑与柔和顶光。去掉科幻霓虹，零外部素材、打开即玩。** | ✅ 已更新，科幻口径清零 |
| `versions[0]`（works SSR） | version 2 / `lOKt_yJb4Cncl1kkhUi-d` / 开发者口径 note | **version 3 / `4hZU6fq7f3P5Cy2xVG-4R` / 玩家向 v2.1 note** | ✅ 已新增，含「已知限制」披露 |
| `<title>`、`og:title`、`twitter:title` | 深渊低语 · 科幻海域 \| VibeHub | 深渊低语 · 写实海域 \| VibeHub | ✅ SEO/分享元数据同步 |
| `vibehub list` 项目名 | 深渊低语 · 科幻海域 | **深渊低语 · 写实海域** | ✅ CLI 侧一致 |

**标题是否生效的判断**：**已生效，非平台缓存延迟、非命令不支持**。证据为发布后首次抓取的 play SSR 与 works SSR 同时返回新标题，且 CLI `list` 亦同步；三处独立来源一致，可排除 CDN 缓存滞后。

---

## 4. 验证证据表（URL / HTTP 码 / 字节数 / 结论）

### 4.1 页面与展示层

| URL | HTTP | 字节数 | 结论 |
|---|---|---|---|
| `https://gamesvibe.app/play/UcOKhnG7X2yD8QsQXb77h`（发布前） | 200 | 71,256 | 基线：title 科幻海域 / playUrl 旧 release |
| `https://gamesvibe.app/play/UcOKhnG7X2yD8QsQXb77h`（发布后） | **200** | **71,256** | ✅ SSR `title` 写实海域、`playUrl` 新 release、`packageBytes` 662,267 |
| `https://gamesvibe.app/works/UcOKhnG7X2yD8QsQXb77h`（发布前） | 200 | 114,083 | 基线：v2.0 描述 |
| `https://gamesvibe.app/works/UcOKhnG7X2yD8QsQXb77h`（发布后） | **200** | **118,105** | ✅ 描述写实化 + version 3 条目，体积增长与新增 note 相符 |

### 4.2 新 release 资源（`…/_releases/q1XjeqjZkNz7LzKUHI_nF/`）

| 相对路径 | HTTP | 字节数 | 与部署包一致 | 结论 |
|---|---|---|---|---|
| `index.html` | 200 | 14,829 | ✅ | 装配 7 个 `realistic/*`（fish / lighting / real-core / real-orchestrator / sky / tank / water）；`art/` 出现 **0 次** |
| `realistic/water-realistic.js` | 200 | 5,068 | ✅ | Gerstner 波海面在线 |
| `realistic/fish-realistic.js` | 200 | 5,720 | ✅ | 写实鳞片鱼体在线 |
| `realistic/real-orchestrator.js` | 200 | 857 | ✅ | 总开关与运行时 API 在线 |
| `vendor/three.min.js` | 200 | 1,271,294 | ✅ | 最大资源可达，与 audit 记录一致 |
| `media/cover.png` | 200 | 314,430 | ✅ | 写实封面在线 |

### 4.3 上一 release 资源（回滚候选，`…/_releases/6FJpJ2CDp_ZgJZO-uyZsW/`）

| 相对路径 | HTTP | 字节数 | 结论 |
|---|---|---|---|
| `index.html`（发布前） | 200 | 14,829 | 基线写实装配（7 个 `realistic/*`，`art/` 0 次） |
| `realistic/water-realistic.js`（发布前） | 200 | 5,068 | 基线 |
| `realistic/real-orchestrator.js`（发布前） | 200 | 857 | 基线 |
| `vendor/three.min.js`（发布前） | 200 | 1,271,294 | 基线 |
| `media/cover.png`（发布前） | 200 | 314,430 | 基线 |
| `index.html`（发布后复验） | **200** | **14,829** | ✅ 旧 release 仍完整可访问 → L2 应急入口可用 |
| `realistic/water-realistic.js`（发布后复验） | **200** | **5,068** | ✅ 同上 |
| `vendor/three.min.js`（发布后复验） | **200** | **1,271,294** | ✅ 同上 |

### 4.4 本地一致性（补充证据）

| 检查 | 结果 |
|---|---|
| 部署包 vs 仓库源码 SHA-256 逐文件比对 | 34 个同名文件，**内容差异 0** |
| 仅部署包持有 | `manifest.webmanifest`、`media/cover.png`（发布期产物，预期内） |
| `git status --short` | `?? design/`、`?? docs/architecture/`、`?? production/`、`?? tests/`（**未 add / commit / push**） |
| `git log --oneline` HEAD | `75eabf2 feat(real): 写实渲染升级 v2.1（API 通道已同步远端）`，共 58 次提交 |

---

## 5. 已知风险与缓解（**均为未修复的已知风险**）

> 本轮只做登记与对外披露，**未修复任何一项**，发布说明中不得宣称已修复。以下 5 项来自工作室本轮评审累积的待审批项。

| # | 风险 | 来源 | 严重度 | 状态 | 对本次发布的影响 | 缓解与监控 | 待审批动作 |
|---|---|---|---|---|---|---|---|
| **B-01** | 无 CI 与自动化测试门禁；`tools/verify.py` 未被流水线调用，58 次提交无回归拦截 | `docs/architecture/architecture-review.md` §B-01 | 高 | **未修复** | 任何装配/顺序改动的错误会直达用户；本次为展示层更新，未触发新代码路径 | 发布前后人工复验 SSR + 资源 URL 证据表（§4）；回归拦截仍依赖人工，故新增源码改动须走审批 | A-01：新增最小 CI（`.github/` + 无头 Chrome 冒烟），保持零 npm 依赖 |
| **B-02** | 加载顺序契约完全隐式；`verify.py` 不校验顺序、不校验顶层 `function` 重名、不校验包装链完整性 | `docs/architecture/architecture-review.md` §B-02、`docs/architecture/architecture.md` §2.3、ADR-001/002 | 高 | **未修复** | `realistic/*` 顺序错误会静默让写实层失效，而校验仍报「通过」；本次未改 `index.html` | 发布时以线上 `index.html` 的 7 个 `realistic/*` 装配 + `art/` 0 次作为人工哨兵；后续任何 `index.html` 改动视为高风险 | A-02：扩展 `verify.py` 顺序断言并纳入 CI |
| **PB-02** | 帧钩子累积：`hookGrowth.grew:true`（`3 → 4`），`sky-realistic.js:69` 在 `onScene` 内注册，`buildScene` 包装每次调用都 `applyScene` | `tests/perf-profile.md` §PB-02、§5 断言 5 | 中高 | **未修复** | 玩家反复切档后每帧钩子数线性增长，长时段游玩可能掉帧；本次未加重 | 建议在 24h 社区巡检中关注「越玩越卡」类反馈；`REAL.frameHooks.length` 切档前后不变应作为已知失败项登记 | A-03：调整帧钩子注册位置，`refreshAll()` 路径加不累积回归断言 |
| **B-1** | 海面 `waveNormal()` 与顶点 Gerstner 的梯度系数、角频率、相位符号不同源 | `tests/art-asset-audit.md` §B-1（`water-realistic.js:26-29` vs `:47-50`） | P0（写实度） | **未修复** | 法线与真实波峰错位 → 菲涅尔/太阳火花/天空反射对位不准，削弱「逼真」目标 | 属视觉保真度缺陷，不影响可玩性与可用性；对外 note 已写「海面法线…存在已知的口径差异」 | A-04：让 `waveNormal()` 与 VERT 共用同一组波参数（共享常量 / uniform / 同源生成） |
| **B-2** | 写实光照为一次性 `onScene` 设定，被 `applyLook()` 覆盖；太阳色温、天空反射色、雾参数多源不同步 | `tests/art-asset-audit.md` §B-2（`lighting-realistic.js:9-25` 等） | P0（写实度） | **未修复** | 换天 / 换海域后写实光照回退 v2.0 配色，三套太阳色并存、反射与头顶天空割裂 | 对外 note 已写「写实光照存在已知的口径差异」；建议 24h 巡检关注「换个海域画面突然变回霓虹感」类反馈 | A-05：建立单一太阳色温源，在 `applyLook()` 后重设写实光照，雾色/衰减同源 |

### 5.1 其他发布风险（非源码缺陷）

| 风险 | 情况 | 缓解 |
|---|---|---|
| CLI `--json` 未生效 | 返回为文本而非 JSON，无法机器解析上传/删除数 | 结论改由 SSR 回读 + HTTP 复验取得；如需结构化数据，后续可询问平台是否支持其他子命令的 `--json` |
| 精确回指历史 release 无 CLI 能力 | 帮助中无 `rollback` / `--release` 参数 | 回滚分 L0–L3 四层；L3 需平台侧操作并人工审批，详见 `release-checklist.md` §4 |
| GitHub 提交未完成 | 4 个未跟踪目录含仍在写入的 QA 报告（T-60 in_progress） | 本轮不提交；主理人 T-60 收齐后单独下发第二条指令；remote 已配置 token 直连，历史上 `github.com` 主域名多次 502 而 `api.github.com` 可用，届时可备 Git Data API 通道 |
| 平台缓存 | 曾怀疑标题未变是缓存延迟 | 已排除：play SSR、works SSR、CLI `list` 三处同步返回新标题 |

---

## 6. 后续动作

1. **本轮已完成**：VibeHub 展示层 + 内容层同步、线上复验、`production/release-checklist.md` 与 `production/sync-report.md`、桌面更新说明口径对齐。
2. **等待主理人**：T-60 收齐后下发 GitHub 提交指令，再执行 `git add / commit / push` 并回填本报告 §1、§4.4。
3. **24h 巡检**：关注「打不开 / 白屏 / 画面回退到科幻版 / 越玩越卡 / 换海域霓虹感」类反馈；任一升级为 Blocker 则按 `release-checklist.md` §4 走人工审批回滚。
4. **修复窗口**：A-01 ~ A-05 五项待审批，进入修复窗口前不得对外宣称「已修复」。

---

## 7. 交付物索引

| 路径 | 内容 |
|---|---|
| `production/release-checklist.md` | 发布清单 / v2.1 补丁说明 / go-no-go 门控 / 四层回滚方案 / 变更日志 / 待审批项 |
| `production/sync-report.md` | 本文件：命令与返回、两端同步状态、SSR 字段对比、验证证据表、已知风险与缓解 |
| `C:/Users/18531/Desktop/ai游戏/深渊低语-VibeHub更新说明.md` | 桌面更新说明，已与本次实际发布口径对齐 |
| `C:/Users/18531/Desktop/ai游戏/VibeHub部署包/更新说明.md` | 桌面现有部署目录内的更新说明（本轮新增） |

---

# 追加章节 · 桌面目录根因与修复（最终一轮，2026-12-18）

> 说明：本报告 §1–§7 为上一轮快照（展示层口径同步，release `q1XjeqjZkNz7LzKUHI_nF` / version 3）。以下为最终一轮追加记录，**以本章节为当前状态**。

## 8. 真正根因：最新版本从未进入用户一直在看的桌面目录

用户原文要求「发到我桌面上现在vibeheb」「正在登陆的用户，更新现在的作品」。排查发现：

- 桌面 `C:/Users/18531/Desktop/ai游戏/VibeHub部署包` 仍是 **2026-12-06 的《璀璨宝石 Splendor 3D 人机对战》**内容：18 文件 / 1,699,577 字节，`index.html` 仅 4,596 字节，其 `meta name="description"` 明确为「璀璨宝石 Splendor 3D 人机对战 —— 浏览器直接开玩」。
- 最新版一直放在**旁边新建**的 `C:/Users/18531/Desktop/ai游戏/深渊低语-VibeHub部署包`（36 文件 / 1,869,212 字节），从未同步进用户熟悉、一直在看的那个 `VibeHub部署包`。
- 因此网页端虽早已是 v2.1 写实版（上一轮验证无误），用户从桌面目录看到的始终是旧游戏，形成「VibeHub 没传上没更新」的观感。

## 9. 动作 A · 桌面目录同步（已完成，旧内容未删除）

1. **完整备份**：`cp -r "…/VibeHub部署包" "…/VibeHub部署包-备份-璀璨宝石"`；逐文件 `diff -r` 无差异，备份 18 文件 / 1,699,577 字节，备份内 `index.html` 描述仍为「璀璨宝石 Splendor 3D 人机对战」。备份确认成功后才继续。
2. **同步**：`cp -r "…/深渊低语-VibeHub部署包/." "…/VibeHub部署包/"`，覆盖同名文件，**未删除**任何残留的璀璨宝石文件。

**验证证据（桌面目录）**

| 检查项 | 结果 |
|---|---|
| 目录根 `index.html` | **14,829 字节**，深渊低语 v2.1 写实版 |
| `realistic/*` 装配脚本数 | **7**（fish / lighting / real-core / real-orchestrator / sky / tank / water） |
| `art/` 出现次数 | **0**（科幻层未装配） |
| `realistic/water-realistic.js` | 5,068 B；`realistic/real-orchestrator.js` 857 B |
| `media/cover.png` / `manifest.webmanifest` | 314,430 B / 393 B |
| `vendor/three.min.js` | 1,271,294 B |
| `更新说明.md` | **存在，3,934 B**（写明 v2.1 写实版、发布日期、作品名、playUrl、本次同步内容、已知限制） |
| 入口引用完整性 | 33 个 `<script src>` / `<link href>` **全部存在，缺失 0** |
| 仓库 `python tools/verify.py` | 「校验通过: 33 个引用全部有效, 65 个顶层声明无冲突」 |
| 目录总文件数 | 53（36 个最新版 + 16 个璀璨宝石残留 + `更新说明.md`），3,567,492 B |
| `audit --json`（混合目录） | `totalFiles:53`、`totalBytes:3567492`、`initialPayloadBytes:1554389`、`warnings:[]` |

残留文件（`src/`、`icons/`、`styles.css`、`vendor/three.module.js` 等）按要求保留，不参与 `index.html` 装配；备份承担旧内容保留职责。

## 10. 动作 B · VibeHub 更新（**已误执行一次，随后被叫停**）

**如实记录**：在收到「立即中止动作 B」的纠正指令之前，已按上一条指令对**当前 CLI 登录账号「珊瑚海」**执行了一次 `update --slug abyss-whisper --dir "C:/Users/18531/Desktop/ai游戏/VibeHub部署包"`（不是 `deploy`，未新建作品、未 logout、未改任何账号配置）。收到纠正后**未再执行第二次**，也未做任何账号相关写操作。

用户随后指出「不是这个账号」——CLI 当前登录的「珊瑚海」并非目标账号，该次更新的账号前提有误。其产生的结果如下，供主理人判断是否需要在正确账号下重做或撤销：

- CLI 返回：找到 **53** 个文件；预压缩 45 个（2.9 MB → 661 KB）；**跳过 36 个未变化文件；需要上传 17 个文件**；17 个全部 `✅`（16 个璀璨宝石残留 + `更新说明.md`）；触发部署；**✅ 部署成功**；创意工坊 已关闭。删除文件数：**0**（CLI 无删除项）。
- 新 release ID：**`a3o6-4hqbs-a3LP8kLIF8`**，platform **version 4**（条目 ID `PYacglPbyCQKHVCHSkZ_7`，`createdAt=2026-12-18T12:29:46.977Z`）。
- play 页 SSR：`work.title` 仍为「深渊低语 · 写实海域」；`work.playUrl` → `…/_releases/a3o6-4hqbs-a3LP8kLIF8/`；**`packageBytes` 由 662,267 增至 1,161,163**（残留文件被一并打包的副作用，见 §12）。
- `vibehub list` 项目名仍为「深渊低语 · 写实海域」，共 2 个项目，无重复作品。

**VibeHub 目标账号确认前的状态**：不再执行任何 VibeHub 写操作；等主理人下发正确账号后再处理。

## 11. 最终验证证据表（VibeHub 侧，仅只读复验）

| URL / 字段 | HTTP | 字节数 | 结论 |
|---|---|---|---|
| `https://gamesvibe.app/play/UcOKhnG7X2yD8QsQXb77h` | 200 | 71,257 | SSR `work.title` = 深渊低语 · 写实海域；`playUrl` = 新 release；`packageBytes` = 1,161,163 |
| `https://gamesvibe.app/works/UcOKhnG7X2yD8QsQXb77h` | 200 | 121,745 | 描述仍为 v2.1 写实口径；`versions[0]` = version 4 桌面同步 note |
| `…/a3o6-4hqbs-a3LP8kLIF8/index.html` | **200** | **14,829** | 装配 7 个 `realistic/*`，`art/` 0 次 |
| `…/a3o6-4hqbs-a3LP8kLIF8/realistic/water-realistic.js` | **200** | **5,068** | Gerstner 波海面在线 |
| `…/a3o6-4hqbs-a3LP8kLIF8/realistic/real-orchestrator.js` | 200 | 857 | 总开关在线 |
| `…/a3o6-4hqbs-a3LP8kLIF8/vendor/three.min.js` | 200 | 1,271,294 | 与部署包一致 |
| `…/a3o6-4hqbs-a3LP8kLIF8/media/cover.png` | 200 | 314,430 | 写实封面在线 |
| `…/a3o6-4hqbs-a3LP8kLIF8/更新说明.md` | 200 | 3,934 | 桌面目录说明已随包上线 |
| `…/6FJpJ2CDp_ZgJZO-uyZsW/index.html`（回滚候选） | 200 | 14,829 | 上一可用 release 仍可访问 |
| `…/6FJpJ2CDp_ZgJZO-uyZsW/realistic/water-realistic.js` | 200 | 5,068 | 同上 |
| `vibehub list` 项目名 | — | — | 深渊低语 · 写实海域（2 个项目，无重复作品） |

## 12. 已知风险与缓解（**均为未修复的已知风险**）

工作室评审累积的 5 项待审批风险本轮**仍未修复**，对外 note 与本目录 `更新说明.md` 均如实标注，未宣称已修复：

| # | 风险 | 状态 | 缓解 |
|---|---|---|---|
| B-01 | 无 CI 与自动化测试门禁 | **未修复** | 本轮以 `tools/verify.py` + 33 项引用人工校验 + SSR/HTTP 复验替代；回归拦截仍依赖人工 |
| B-02 | 加载顺序契约无机器校验 | **未修复** | 以线上 `index.html` 的 7 个 `realistic/*` + `art/` 0 次作为人工哨兵；后续任何 `index.html` 改动视为高风险 |
| PB-02 | 帧钩子累积（`hookGrowth.grew:true` 3→4） | **未修复** | 24h 巡检关注「越玩越卡」；`REAL.frameHooks.length` 切档前后不变应登记为已知失败项 |
| B-1 | 海面 `waveNormal()` 与顶点 Gerstner 参数不同源 | **未修复** | 视觉保真度缺陷，不影响可玩性；对外已披露 |
| B-2 | 写实光照被 `applyLook()` 覆盖、色温多源不同步 | **未修复** | 24h 巡检关注「换海域画面回退霓虹感」；对外已披露 |

**本轮新增的发布风险（需主理人决策）**

| 风险 | 情况 | 缓解建议 |
|---|---|---|
| R-1 · 账号前提错误 | 动作 B 已在非目标账号「珊瑚海」下执行一次并生成 version 4 / release `a3o6-4hqbs-a3LP8kLIF8` | 等目标账号确认后由主理人决定重做或撤销；本轮不再做任何 VibeHub 写操作，不 logout、不改账号配置 |
| R-2 · 混合目录包体膨胀 | 按要求保留 16 个璀璨宝石残留文件，导致 release `packageBytes` 662,267 → 1,161,163；`audit` 的 `initialPayloadBytes` 仍为 1,554,389，说明入口相关首屏文件未变 | 残留文件不参与装配、不影响运行（引用校验全通过）；若需瘦身，须经用户审批清理残留后重新 update，本轮**未删除** |
| R-3 · 精确回指历史 release 无 CLI 能力 | 帮助中无 `rollback` / `--release` 参数 | 如要回到 `q1XjeqjZkNz7LzKUHI_nF` 或 `6FJpJ2CDp_ZgJZO-uyZsW`，需平台侧操作并人工审批，详见 `release-checklist.md` §4 |

## 13. CLI 账号身份线索（只读排查，未修改任何配置）

- `vibehub whoami` → `珊瑚海 (2228482096@qq.com)` / `VibeHub: https://gamesvibe.app`，为本机唯一登录态。
- 凭证文件 `C:/Users/18531/AppData/Roaming/VibeHub/config.json`（273 B，2026-12-11 00:05）键名仅 `baseUrl` / `token` / `tokenPrefix` / `user.email` / `user.id` / `user.name` —— **单用户结构，无多账号列表**；未读取也不打印凭证值。
- `C:/Users/18531/WorkBuddy/2026-12-18-19-16-18/.vibehub/project.json`（109 B）键名仅 `schema` / `baseUrl` / `projectSlug`，不含账号字段。
- 无 `VIBEHUB_*` 环境变量覆盖；`C:/Users/18531/.vibehub` 为空，未发现第二套配置目录或多账号线索。
- 结论：本机只配置了「珊瑚海」一套凭证；目标账号的凭证/登录方式需由用户或主理人提供。

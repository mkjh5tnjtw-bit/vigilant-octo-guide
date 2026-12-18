# 烟雾测试与回归清单（可直接执行版 · v1.0）

> 执行人：QA / 主理人 · 预计耗时：自动部分 ~3 分钟，人工部分 ~20 分钟
> 所有命令均在**项目根目录** `C:/Users/18531/WorkBuddy/2026-12-18-19-16-18/vigilant-octo-guide` 执行（Git Bash）。
> 探针：`tests/smoke-harness.html`（同源 iframe 写入 `index.html`，先注入错误捕获脚本，再用 `contentWindow.eval` 读全局词法绑定）。

---

## 0. 环境准备

```bash
cd "C:/Users/18531/WorkBuddy/2026-12-18-19-16-18/vigilant-octo-guide"
python --version                 # 期望 3.13.x
ls "C:/Program Files/Google/Chrome/Application/chrome.exe"
```

启动本地静态服务（**必须 HTTP**，不要用 `file://`）：

```bash
python -m http.server 8765 --bind 127.0.0.1
```

> 该命令常驻；另开一个终端执行后续步骤。验证：`curl -s -o /dev/null -w "%{http_code}" http://127.0.0.1:8765/tests/smoke-harness.html` 应返回 `200`。

---

## 1. L1 静态校验门（TC-01 / TC-02）

```bash
python tools/verify.py; echo "EXIT=$?"
```

**PASS 标准**：`EXIT=0` 且输出 `校验通过: 33 个引用全部有效, 65 个顶层声明无冲突`；无 `缺失引用文件` / `重复顶层声明` / `关键模块缺失`。
任一项失败 → 判 **Blocker**，立即停止后续步骤。

补充人工核对加载顺序（32 个脚本，见 `index.html:277-310`）：

```bash
python -c "import re,pathlib;s=pathlib.Path('index.html').read_text(encoding='utf-8');print('\n'.join(f'{i:2d}. {x}' for i,x in enumerate(re.findall(r'<script src=\"([^\"]+)\"',s),1)))"
```

顺序要点：`engine/*` → `vendor/three.min.js` → `core/constants,state,utils,derived` → `game/fishgen` → `scene/*` → `game/calendar,daily` → `ui/*` → `core/autosave,storage` → `main.js` → `realistic/real-core` → 5 个写实模块 → `real-orchestrator`。`real-core.js` 必须在 `main.js` 之后，否则 `window.buildScene` 等包装目标尚未定义。

- [ ] 引用完整性 PASS
- [ ] 顶层声明无冲突 PASS
- [ ] 加载顺序与上面一致

---

## 2. L2 正向冒烟门（TC-03/04/09~13/15/16/17）

```bash
"C:/Program Files/Google/Chrome/Application/chrome.exe" \
  --headless=new \
  --use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader \
  --no-sandbox --disable-dev-shm-usage --disable-gpu-sandbox \
  --virtual-time-budget=20000 \
  --dump-dom "http://127.0.0.1:8765/tests/smoke-harness.html" \
  > /tmp/smoke-dom.txt 2> /tmp/smoke-err.txt
echo "EXIT=$?"
```

解析（`--dump-dom` 会把 JSON 做 HTML 转义，必须 `html.unescape`；文件里出现两处 `SMOKE_RESULT=`，取 `<pre id="smoke-result">` 那一处）：

```bash
python -c "
import sys,re,json,html
s=sys.stdin.read()
m=re.findall(r'<pre id=\"smoke-result\">SMOKE_RESULT=(.*?)</pre>',s,re.S)
d=json.loads(html.unescape(m[-1]))
print('status=',d['status'],' errors=',d['errors'],' harnessErrors=',d['harnessErrors'])
print(json.dumps(d['checks'],ensure_ascii=False,indent=2))
" < /tmp/smoke-dom.txt
```

可选：留存证据 `cp /tmp/smoke-dom.txt tests/smoke-last.txt`（仅写入 `tests/`，不提交 git）。

### PASS 标准（逐条勾选）

| 断言 | 期望 | 关联 |
|---|---|---|
| `status` | `DONE` | — |
| `errors` / `harnessErrors` | `[]` / `[]` | 零 JS 错误 |
| `three` / `bootGame` | `object` / `function` | TC-01 |
| `webglInfo.ok` / `version` | `true` / `2` | TC-07 |
| `F.ready` / `F.renderer` / `F.waterRealU` / `F.skyRealU` | 全 `true` | TC-09/10/17 |
| `slotCount` | `3` | TC-03 |
| `shader.waterGerstner` / `waterFresnel` / `skyScatter` | 全 `true` | TC-09/10 |
| `shader.uTimeAdvanced` / `skyUTime` | `>0` 且两者一致 | TC-09/10 |
| `fish.physical` / `fish.phong` / `iridescenceNonZero` | `>=20` / `0` / `0` | TC-11 |
| `fish.bodyMatPhysical` / `mapIsCanvas` | `true` / `true` | TC-11 |
| `tank.ready` / `realLightAdded` / `sand` / `surface` | `true`/`true`/`1`/`1` | TC-12 |
| `save.slot2` / `slot2bak` / `meta2.coins` / `fallback` / `coinsAfterFallback` | `true`/`true`/`12345`/`true`/`12345` | TC-03/04 |
| `toggle.disabled` / `tFrozen` / `tResumed` / `enabledBack` | 全 `true` | TC-16 |
| `dprAdaptive.lowered` / `afterLowFpsTarget` / `dprFn` | `true` / `0.75` / `0.75` | TC-15 |
| `visibility.perfHiddenFlag` / `perfHiddenAfterRestore` | `true` / `false` | TC-14 |
| `real.version` / `sceneHooks` / `fishHooks` / `tankHooks` | `v1.0-realistic` / `3` / `1` / `1` | TC-16 |
| `hookGrowth.grew` | **`false`（当前实测 `true` → FAIL，BUG-001）** | TC-13 |

**2026-12-18 实测基线**：除 `hookGrowth.grew` 外全部通过；`errors=[]`、`harnessErrors=[]`、`real.t=0.73`、`fish.physical=22`、`tank.physical=2`、`perf.fps=60`、`canvas 800x200`。

> `fish.physical` 因 `makeFish()` 随机品种在 20~24 间浮动，属 `random-sensitive`：只设下界 `>=20`，不做等值断言；`real.t` / `uTime` 属 `timing-sensitive`，只断言 `>0` 与二者一致，不设固定值。

---

## 3. L2 负向冒烟门：WebGL 降级（TC-07）

```bash
"C:/Program Files/Google/Chrome/Application/chrome.exe" \
  --headless=new \
  --disable-webgl --disable-3d-apis --enable-unsafe-swiftshader \
  --no-sandbox --disable-dev-shm-usage \
  --virtual-time-budget=15000 \
  --dump-dom "http://127.0.0.1:8765/tests/smoke-harness.html" \
  > /tmp/smoke-nogl.txt 2> /tmp/smoke-nogl-err.txt

python -c "
import sys,re,json,html
s=sys.stdin.read(); r=json.loads(html.unescape(re.findall(r'<pre id=\"smoke-result\">SMOKE_RESULT=(.*?)</pre>',s,re.S)[-1])); d=r['checks']
print('webglInfo=',d['webglInfo']); print('fallbackShown=',d['fallbackShown']); print('F.ready=',d['F']['ready']); print('console.error count=',len(r['errors']))
" < /tmp/smoke-nogl.txt
```

**PASS 标准**：`webglInfo.ok=false`、`reason='浏览器未提供 WebGL 上下文'`、`fallbackShown=true`（中文全屏提示，非白屏）、`F.ready=false`。
**已知偏差（BUG-002，Minor）**：`errors` 中出现多条 `THREE.WebGLRenderer: A WebGL context could not be created`（`ensureTankView` / 重复 `buildScene` 等仍尝试建渲染器），不阻断降级但污染日志。

- [ ] 降级 UI 出现且非白屏
- [ ] `F.ready=false`、`#sceneLoading` 显示「3D 初始化失败」
- [ ] 已记录 `console.error` 数量作为回归基线

---

## 4. 人工冒烟清单（每次发布前，桌面浏览器）

按 `test-cases.md` 的 TC-ID 执行，逐项打勾：

- [ ] TC-05 手动存档 → 改变进度 → 手动读档 → 等 6 秒 → 回主界面槽位元数据正确
- [ ] TC-06 设置关掉「自动存档」「显示倒计时」→ 刷新 → 设置与顶栏表现一致
- [ ] TC-08 `WEBGL_lose_context` 丢失/恢复，`#ggContextTip` 出现一次并消失
- [ ] TC-14 切后台 >10 秒再回来：天数不偷偷推进、回来瞬间 FPS 不误判掉档；关页触发 `beforeunload` 存档
- [ ] TC-16 控制台 `REAL.setEnabled(false)` 后**刷新**，画面回到原始风格；再 `true` 刷新恢复写实风格
- [ ] TC-17 开始界面停留 >1 分钟不推进天数；切换存档位两次不重复绑定事件（`refreshAll()` 幂等）
- [ ] TC-18 F3 打开/关闭 HUD，数值与 `__PERF__.stats()` 一致
- [ ] 主路径连跑：新建存档 → 抛竿上鱼 → 放入展缸 → 打开展缸 3D → 顶栏手动存档/读档 → 回主界面，全程零控制台异常

---

## 5. 回归清单（已修 Bug 必须补测，禁止遗漏）

| Bug / 变更 | 必跑回归 | 通过条件 |
|---|---|---|
| BUG-001 帧钩子重复注册（`sky-realistic.js:69`） | 本文件 §2 的 `hookGrowth.grew` 断言；再连续 `buildScene()` 5 次 | `frameHooks` 恒为 3，`grew=false` |
| BUG-002 WebGL 不可用时的渲染器日志噪声 | 本文件 §3 负向命令 | `console.error` 数量为 0 或降至约定基线 |
| 任何 `index.html` 增删脚本 | §1 + §2 全量 | 引用数 / 声明数更新基线，顺序不变，零错误 |
| 任何 `realistic/*.js` 修改 | §2 的 shader / fish / tank / toggle 全部断言 | 全部保持 PASS |
| 任何 `core/state.js` / `core/storage.js` 修改 | §2 的 save 断言 + §4 的 TC-05/TC-03 人工切槽 | 三槽位隔离、双 key 回退均 PASS |
| 任何 `engine/perf.js` 修改 | §2 的 `dprAdaptive` + §4 的 TC-14/TC-18 | 升降档、后台恢复、F3 数值一致 |

**flaky 隔离规则**：连续执行 §2 三次，若 `fish.physical`（随机品种）、`real.t`（虚拟时间）、`perf.fps` 导致断言结果不一致，将该断言移入「观察项」，主门控只看布尔断言；隔离后须在 `qa-gate.md` 记录，不得静默删除。

---

## 6. 门控记录表（每次执行填写）

| 日期 | 执行人 | L1 | L2 正向 | L2 负向 | 人工冒烟 | 回归 | 判定 | 备注 |
|---|---|---|---|---|---|---|---|---|
| 2026-12-18 | quality-lead（无头自动化） | PASS | PASS（1 项 FAIL：hookGrowth） | PASS（含 BUG-002 噪声） | 未执行 | 未建立 | **CONCERNS** | 见 `qa-gate.md` |

**整体判定规则**
- **PASS**：§1、§2、§3 全 PASS，且 §4 人工冒烟全勾，且 §5 回归清单无未测项。
- **CONCERNS**：自动门通过但存在 Major 缺陷 / 人工项未做 / 回归缺口 / Playtest 未签收。
- **FAIL**：任一 Blocker/Critical；或 `errors` 非空；或 shader 注入/存档回退/降级 UI 任一失效。

**收尾**：停止本地服务（`Ctrl+C` 或关闭对应后台任务）。本清单不执行 `git add` / `git commit`。

#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
把归档的单体 HTML 拆分为规范的 WebGL 工程（输出到 build/）。
精确按行号切片，不修改任何游戏代码，保证行为一致。
当前工程已提升到仓库根目录，本脚本用于复现拆分过程。
"""
import os, re, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
# 源为归档的原始单文件；输出到临时 build/ 目录，避免覆盖已提升的工程根目录
SRC = ROOT / "legacy" / "index-v1-basic.html"
OUT = ROOT / "build"
lines = SRC.read_text(encoding="utf-8").splitlines(keepends=True)

def seg(a, b):
    """返回 [a, b) 行（1-based）"""
    return "".join(lines[a - 1:b - 1])

def find(pred, start=1, end=None):
    end = end or len(lines) + 1
    for i in range(start, end):
        if pred(lines[i - 1]):
            return i
    raise RuntimeError("marker not found")

def mk(path, content):
    p = OUT / path
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(content, encoding="utf-8")
    print(f"  {path:42s} {len(content):>8d} bytes")

# ---- 边界探测（基于精确标记，不硬编码行号）----
style_open = find(lambda l: l.strip() == "<style>")
style_close = find(lambda l: l.strip() == "</style>", style_open + 1)
body_open = find(lambda l: l.strip() == "<body>")
script1_open = find(lambda l: l.strip() == "<script>", body_open + 1)
script1_close = find(lambda l: l.strip() == "</script>", script1_open + 1)
script2_open = find(lambda l: l.strip() == "<script>", script1_close + 1)
script2_close = find(lambda l: l.strip() == "</script>", script2_open + 1)
head_close = find(lambda l: l.strip() == "</head>")
html_close = find(lambda l: l.strip() == "</html>")

print("boundaries:", dict(style=(style_open, style_close), body=body_open,
      s1=(script1_open, script1_close), s2=(script2_open, script2_close),
      head=head_close, html=html_close))

# ---- 1. 资源：CSS / Three.js ----
css = seg(style_open + 1, style_close)
mk("assets/css/style.css", "/* 深渊低语 · 样式（从单体 HTML 提取，未改动） */\n" + css)

three = seg(script1_open + 1, script1_close)
mk("vendor/three.min.js", "/* Three.js r149 (inlined) — 从单体 HTML 提取，未改动 */\n" + three)

# ---- 2. 游戏逻辑：按段落精确切片 ----
logic = lines[script2_open:script2_close - 1]  # 0-based 内容行

def lfind(substr, start=0):
    for i in range(start, len(logic)):
        if substr in logic[i]:
            return i
    raise RuntimeError("logic marker not found: " + substr)

# 段落起始标记（相对 logic 的 0-based 索引）
marks = {
    "constants": lfind("1. 常量"),
    "state":     lfind("2. 状态"),
    "utils":     lfind("3. 工具"),
    "derived":   lfind("4. 派生数值"),
    "fishgen":   lfind("5. 鱼生成"),
    "scene":     lfind("5. 3D 钓鱼场景"),
    "render":    lfind("渲染 ----------"),
    "clowns":    lfind("小丑背景 ----------"),
    "boss3d":    lfind("BOSS 小窗 3D ----------"),
    "tank3d":    lfind("展缸 3D：轨道相机"),
    "tankdecor": lfind("每个展缸的专属 3D 布景"),
    "calendar":  lfind("日历 ----------"),
    "daily":     lfind("每日委托 / 潮汐 ----------"),
    "interact1": lfind("3D 互动：钓鱼场景"),
    "interact2": lfind("3D 互动：BOSS / 展缸"),
    "bubbles":   lfind("顶部说明气泡"),
    "autosave":  lfind("存档保护：切后台"),
    "manualsave":lfind("手动存档 / 读档"),
    "settings":  lfind("设置面板 ----------"),
    "init":      lfind("初始化 ----------------"),
}
print("logic marks:", marks)

# 模块映射：模块名 -> (起始标记, 结束标记)
mods = [
    ("core/constants.js",  "constants",  "state"),
    ("core/state.js",      "state",      "utils"),
    ("core/utils.js",      "utils",      "derived"),
    ("core/derived.js",    "derived",    "fishgen"),
    ("game/fishgen.js",    "fishgen",    "scene"),
    ("scene/scene.js",     "scene",      "render"),
    ("scene/render.js",    "render",     "clowns"),
    ("scene/clowns.js",    "clowns",     "boss3d"),
    ("scene/boss3d.js",    "boss3d",     "tank3d"),
    ("scene/tank3d.js",    "tank3d",     "tankdecor"),
    ("scene/tankdecor.js", "tankdecor",  "calendar"),
    ("game/calendar.js",   "calendar",   "daily"),
    ("game/daily.js",      "daily",      "interact1"),
    ("scene/interact.js",  "interact1",  "interact2"),
    ("scene/interact-boss.js", "interact2", "bubbles"),
    ("ui/bubbles.js",      "bubbles",    "autosave"),
    ("core/autosave.js",   "autosave",   "manualsave"),
    ("core/storage.js",    "manualsave", "settings"),
    ("ui/settings.js",     "settings",   "init"),
    ("main.js",            "init",       None),
]
for path, a, b in mods:
    start = marks[a]
    end = marks[b] if b else len(logic)
    body = "".join(logic[start:end])
    mk(path, body.rstrip() + "\n")

# ---- 3. 入口 HTML：保留 DOM，外部引用资源 ----
head = seg(1, head_close + 1)  # <!DOCTYPE ... </head>
# 去掉原来的 <style>...</style> 块，替换为外链
head = re.sub(r"<style>.*?</style>", '<link rel="stylesheet" href="assets/css/style.css">',
              head, flags=re.S)
body = seg(body_open + 1, script1_open)  # <body> 内容（不含 <body> 与 <script>）

script_tags = [
    "vendor/three.min.js",
    "core/constants.js",
    "core/state.js",
    "core/utils.js",
    "core/derived.js",
    "game/fishgen.js",
    "scene/scene.js",
    "scene/render.js",
    "scene/clowns.js",
    "scene/boss3d.js",
    "scene/tank3d.js",
    "scene/tankdecor.js",
    "scene/interact.js",
    "scene/interact-boss.js",
    "game/calendar.js",
    "game/daily.js",
    "ui/bubbles.js",
    "ui/settings.js",
    "core/autosave.js",
    "core/storage.js",
    "main.js",
]
tags = "\n".join(f'<script src="{s}"></script>' for s in script_tags)
entry = head + "\n<body>\n" + body + tags + "\n</body>\n</html>\n"
mk("index.html", entry)

print("DONE")

#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""校验 WebGL 工程完整性：入口引用的资源都存在，JS 段落无重复顶层声明。"""
import pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
entry = (ROOT / "index.html").read_text(encoding="utf-8")

errors = []
# 1. 入口引用的脚本/样式都存在
refs = re.findall(r'(?:src|href)="([^"]+)"', entry)
for r in refs:
    if not (ROOT / r).exists():
        errors.append(f"缺失引用文件: {r}")

# 2. JS 顶层 const/let 无重复声明（跨模块共享全局作用域）
names = {}
for js in sorted(ROOT.rglob("*.js")):
    if "vendor" in js.parts or "tools" in js.parts:
        continue
    for m in re.finditer(r'^(?:const|let)\s+([A-Za-z_$][\w$]*)', js.read_text(encoding="utf-8"), re.M):
        name = m.group(1)
        if name in names:
            errors.append(f"重复顶层声明 '{name}': {names[name]} 与 {js.relative_to(ROOT)}")
        else:
            names[name] = str(js.relative_to(ROOT))

# 3. 关键模块存在
for required in ["vendor/three.min.js", "engine/perf.js", "engine/webgl-check.js",
                 "core/constants.js", "main.js", "assets/css/style.css"]:
    if not (ROOT / required).exists():
        errors.append(f"关键模块缺失: {required}")

if errors:
    print("校验失败:")
    for e in errors:
        print("  -", e)
    sys.exit(1)
print(f"校验通过: {len(refs)} 个引用全部有效, {len(names)} 个顶层声明无冲突")

#!/usr/bin/env python3
"""Writes the 「배치 복사」 (copy layout) JSON back into map.js — makes what the user dragged and resized on the map the source of truth (data).

Usage: python3 apply_layout.py <data-dir>/map.js <layout.json> [--dry]
  layout.json: exactly what the map's 「배치 복사」 (copy layout) button puts on the clipboard.
    { "nodes": { "<id>": [x, y, w, h] }, "edges": { "<id>": ["<path d>", lx, ly] } }
    (the old [x, y] format is also accepted — size is left as is)
  Changes only the values that differ. Box · edge objects must be blocks starting with `{ id:'…'` (template convention).
  When done, you must run build.py → check.py again — a label overlapping a node is caught there.
"""
import json, pathlib, re, sys

if len(sys.argv) < 3:
    sys.exit(__doc__)
src, lay = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
dry = '--dry' in sys.argv
js = src.read_text(encoding='utf-8')
L = json.loads(lay.read_text(encoding='utf-8'))

def fmt(v):
    return str(int(v)) if float(v).is_integer() else repr(float(v))

def block(text, nid):
    """From `{ id:'nid'` to the next `{ id:'` or the end of the array — changes happen only inside it."""
    m = re.search(r"\{\s*id:'" + re.escape(nid) + r"'", text)
    if not m:
        return None
    nxt = re.search(r"\n\s*\{\s*id:'|\n\];", text[m.end():])
    end = m.end() + (nxt.start() if nxt else len(text) - m.end())
    return m.start(), end

changed = []
def set_num(seg, key, val):
    # tell 'x:' apart from 'lx:' — the preceding char must not be a letter
    pat = re.compile(r"(?<![A-Za-z_])" + key + r":\s*(-?\d+(?:\.\d+)?)")
    m = pat.search(seg)
    if not m:
        return seg, False
    if m.group(1) == fmt(val):
        return seg, False
    return seg[:m.start(1)] + fmt(val) + seg[m.end(1):], True

for nid, p in (L.get('nodes') or {}).items():
    b = block(js, nid)
    if not b:
        print('not found (node):', nid); continue
    s, e = b; seg = js[s:e]
    keys = ['x', 'y', 'w', 'h'][:len(p)]
    for k, v in zip(keys, p):
        seg, c = set_num(seg, k, v)
        if c: changed.append(f'{nid}.{k}={fmt(v)}')
    js = js[:s] + seg + js[e:]

for eid, p in (L.get('edges') or {}).items():
    b = block(js, eid)
    if not b:
        print('not found (edge):', eid); continue
    s, e = b; seg = js[s:e]
    path, lx, ly = p[0], p[1], p[2]
    m = re.search(r"path:\s*'([^']*)'", seg)
    if m and m.group(1) != path:
        seg = seg[:m.start(1)] + path.replace("'", "\\'") + seg[m.end(1):]; changed.append(f'{eid}.path')
    for k, v in (('lx', lx), ('ly', ly)):
        seg, c = set_num(seg, k, v)
        if c: changed.append(f'{eid}.{k}={fmt(v)}')
    js = js[:s] + seg + js[e:]

print(('[dry] ' if dry else '') + f'{len(changed)} value(s) changed: ' + (', '.join(changed) if changed else 'none'))
if changed and not dry:
    src.write_text(js, encoding='utf-8'); print('wrote', src, '— now build.py → check.py')

#!/usr/bin/env python3
"""「배치 복사」 JSON 을 map.js 에 되적는다 — 사용자가 맵에서 끌어 옮기고 크기를 바꾼 결과를 정본(데이터)으로 만든다.

사용: python3 apply_layout.py <data-dir>/map.js <layout.json> [--dry]
  layout.json: 맵의 「배치 복사」 버튼이 클립보드에 넣는 그대로.
    { "nodes": { "<id>": [x, y, w, h] }, "edges": { "<id>": ["<path d>", lx, ly] } }
    (구 형식 [x, y] 도 받는다 — 크기는 그대로 둔다)
  바뀐 값만 고친다. 상자 · 간선 객체는 `{ id:'…'` 로 시작하는 블록이어야 한다(템플릿 관례).
  끝나면 반드시 build.py → check.py 를 다시 돌린다 — 라벨이 노드와 겹치면 거기서 잡힌다.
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
        print('없음(노드):', nid); continue
    s, e = b; seg = js[s:e]
    keys = ['x', 'y', 'w', 'h'][:len(p)]
    for k, v in zip(keys, p):
        seg, c = set_num(seg, k, v)
        if c: changed.append(f'{nid}.{k}={fmt(v)}')
    js = js[:s] + seg + js[e:]

for eid, p in (L.get('edges') or {}).items():
    b = block(js, eid)
    if not b:
        print('없음(간선):', eid); continue
    s, e = b; seg = js[s:e]
    path, lx, ly = p[0], p[1], p[2]
    m = re.search(r"path:\s*'([^']*)'", seg)
    if m and m.group(1) != path:
        seg = seg[:m.start(1)] + path.replace("'", "\\'") + seg[m.end(1):]; changed.append(f'{eid}.path')
    for k, v in (('lx', lx), ('ly', ly)):
        seg, c = set_num(seg, k, v)
        if c: changed.append(f'{eid}.{k}={fmt(v)}')
    js = js[:s] + seg + js[e:]

print(('[dry] ' if dry else '') + f'바뀐 값 {len(changed)}개: ' + (', '.join(changed) if changed else '없음'))
if changed and not dry:
    src.write_text(js, encoding='utf-8'); print('wrote', src, '— 이제 build.py → check.py')

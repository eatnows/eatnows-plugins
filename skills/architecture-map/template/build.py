#!/usr/bin/env python3
"""page.html + <data-dir>/ → HTML 한 장.

사용: python3 build.py <data-dir> <out.html>
  data-dir: title.txt · map.js(필수) · scenarios.js(필수) · inner.js · schema.js · links.js
  산출: <out>.html(게시용) · <out>.nofonts.html(검사용: 폰트 링크 제거 · 드로어 전환 제거) · <out>.script.js(node --check 용)
"""
import pathlib, re, subprocess, sys

T = pathlib.Path(__file__).resolve().parent
if len(sys.argv) != 3:
    sys.exit(__doc__)
data, out = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
out.parent.mkdir(parents=True, exist_ok=True)
DEFAULTS = {'DATA_INNER': 'const INNER = {};', 'DATA_SCHEMA': 'const SCHEMA = {};', 'DATA_LINKS': 'const LINKS = {};'}
FILES = [('DATA_MAP', 'map.js'), ('DATA_INNER', 'inner.js'), ('DATA_SCHEMA', 'schema.js'), ('DATA_SCENARIOS', 'scenarios.js'), ('DATA_LINKS', 'links.js')]

h = (T / 'page.html').read_text().replace('@@TITLE@@', (data / 'title.txt').read_text().strip())
for key, name in FILES:
    p = data / name
    if not p.exists() and key not in DEFAULTS:
        sys.exit(f'필수 데이터 파일이 없다: {p}')
    h = h.replace(f'/*@@{key}@@*/', (p.read_text() if p.exists() else DEFAULTS[key]).rstrip('\n'), 1)
leftover = [m for m in re.findall(r'/\*@@\w+@@\*/|@@TITLE@@', h)]
assert not leftover, f'채워지지 않은 마커: {leftover}'
out.write_text(h)

FONTS = '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;500;700&family=JetBrains+Mono:wght@400;500&display=swap">'
assert FONTS in h
nofonts = h.replace(FONTS, '').replace('</style>', '.drawer{transition:none !important}</style>', 1)
out.with_name(out.stem + '.nofonts.html').write_text(nofonts)
script = re.search(r'<script>(.*)</script>', h, re.S).group(1)
js = out.with_name(out.stem + '.script.js'); js.write_text(script)
r = subprocess.run(['node', '--check', str(js)], capture_output=True, text=True)
print(f'built {out} ({len(h):,} bytes) — ' + ('JS OK' if r.returncode == 0 else 'JS ERROR\n' + r.stderr))
sys.exit(r.returncode)

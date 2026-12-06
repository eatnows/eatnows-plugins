#!/usr/bin/env python3
"""게시된(또는 빌드된) HTML 에서 데이터 블록을 다시 꺼낸다 — 게시된 HTML 이 곧 정본이라 다음 세션은 이걸로 시작한다.

사용: python3 extract.py <page.html> <data-dir>
  게시된 HTML 을 넘기면 title.txt · map.js · inner.js · schema.js · scenarios.js · links.js 가 생긴다.
"""
import pathlib, re, sys

if len(sys.argv) != 3:
    sys.exit(__doc__)
src, data = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
h = src.read_text(); data.mkdir(parents=True, exist_ok=True)
(data / 'title.txt').write_text(re.search(r'<title>(.*?)</title>', h).group(1) + '\n')
NAMES = {'DATA_MAP': 'map.js', 'DATA_INNER': 'inner.js', 'DATA_SCHEMA': 'schema.js', 'DATA_SCENARIOS': 'scenarios.js', 'DATA_LINKS': 'links.js'}
for key, name in NAMES.items():
    m = re.search(rf'// @@begin {key}\n(.*?)\n// @@end {key}', h, re.S)
    if not m:
        print('없음:', key); continue
    (data / name).write_text(m.group(1).rstrip('\n') + '\n'); print('wrote', data / name, len(m.group(1)), 'bytes')

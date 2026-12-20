#!/usr/bin/env python3
"""Pulls the data blocks back out of a published (or built) HTML — the published HTML is the source of truth, so the next session starts from this.

Usage: python3 extract.py <page.html> <data-dir>
  Given the published HTML, it produces title.txt · map.js · inner.js · schema.js · scenarios.js · links.js.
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
        print('not found:', key); continue
    (data / name).write_text(m.group(1).rstrip('\n') + '\n'); print('wrote', data / name, len(m.group(1)), 'bytes')

#!/usr/bin/env python3
"""헤드리스 Chrome 으로 빌드 결과를 검사하고 상태별 스크린샷을 찍는다.

사용: python3 check.py <out.nofonts.html> [--shot <png> "<js>"]...
  검사(항상): 메인 노드 글자 넘침 · 간선 라벨이 노드와 겹침 · 모든 시나리오 전 단계(캡션 · 필터 · 켜진 노드/간선 · 칩/버튼이 덮이지 않음 · 패널 글자 넘침)
             · 모든 노드의 내부 다이어그램(글자 넘침 · 화살표가 상자를 가로지름) · 스키마 표 유무. 결과는 stdout, 마지막 줄 errs:[...] 가 비어야 통과.
  --shot:    페이지가 뜬 뒤 100ms 에 <js> 를 실행하고 찍는다. 예) --shot s5.png "selectScenario(4); await W(50); await showStep(1);"
             rAF 애니메이션은 가상 시간에서 끝나지 않으므로 중간 상태는 depart()/arrive()/mark()/cut() 로 직접 만든다.
환경: CHROME 환경변수(기본 macOS 경로). 각 실행은 perl alarm 으로 120초 제한.
"""
import os, pathlib, re, html as H, subprocess, sys

CHROME = os.environ.get('CHROME', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome')
CHECK = r"""
<pre id="chk" style="position:fixed;right:0;top:0;z-index:99;background:#fff;font-size:10px"></pre>
<script>
(async () => { const out = [], errs = [];
  try {
    const nodes = [...document.querySelectorAll('.node rect.body')].map(r => ({ id: r.parentNode.dataset.id, x: +r.getAttribute('x'), y: +r.getAttribute('y'), w: +r.getAttribute('width'), h: +r.getAttribute('height') }));
    out.push('nodes: ' + nodes.map(n => n.id).join(',') + ' | edges: ' + EDGES.length + ' | scenarios: ' + SCENARIOS.length);
    document.querySelectorAll('.node').forEach(g => { const r = g.querySelector('rect.body'), R = +r.getAttribute('x') + +r.getAttribute('width') - 10; g.querySelectorAll('text').forEach(tx => { const b = tx.getBBox(); if (b.x + b.width > R) errs.push(`node ${g.dataset.id} text overflow ${Math.round(b.x + b.width - R)}px: ${tx.textContent.slice(0, 30)}`); }); });
    document.querySelectorAll('.edge rect.lb').forEach(l => { const b = { x:+l.getAttribute('x'), y:+l.getAttribute('y'), w:+l.getAttribute('width'), h:+l.getAttribute('height') }; nodes.forEach(n => { if (b.x < n.x+n.w && b.x+b.w > n.x && b.y < n.y+n.h && b.y+b.h > n.y) errs.push(`label ${l.parentNode.dataset.id} overlaps node ${n.id}`); }); });
    // the real travel's dry-run branch — must finish immediately, outside the Promise
    DRY = true; const okDry = await Promise.race([travel(EDGES[0].id).then(() => true), new Promise(r => setTimeout(() => r(false), 300))]); DRY = false; if (!okDry) errs.push('travel DRY branch hangs');
    // from here on, an animation stub (rAF does not run in virtual time) — departure · arrival markers are still emitted
    travel = (id, o = {}) => { if (DRY) { dryRec.edges.add(id); return Promise.resolve(); } if (recordEdges) recordEdges.add(id); const E = EDGES.find(x => x.id === id); if (!E) throw new Error('no edge ' + id); depart(id, o.reverse ? E.to : E.from); return new Promise(r => setTimeout(() => { arrive(o.reverse ? E.from : E.to); r(); }, 5)); };
    for (let i = 0; i < SCENARIOS.length; i++) { selectScenario(i); await new Promise(r => setTimeout(r, 30)); const N = SCENARIOS[i].steps.length;
      for (let k = 0; k < N; k++) { try { await showStep(k); } catch (e) { errs.push(`S${i+1}/${k+1}: ${e.message}`); }
        if (!svg.classList.contains('filtered') || !cap.classList.contains('show') || !cap.textContent.includes(`${k+1} / ${N}`)) errs.push(`S${i+1}/${k+1}: filter/caption`);
        if (!document.querySelectorAll('.node.cur').length || !document.querySelectorAll('.edge.step').length) errs.push(`S${i+1}/${k+1}: nothing lit (no .cur/.step)`);
        const cur = slist.querySelector('.ssteps li.cur'); if (!cur || +cur.dataset.k !== k) errs.push(`S${i+1}/${k+1}: panel cur`);
        for (const sel of ['.chips button', '#play', '#snext']) { const r = document.querySelector(sel).getBoundingClientRect(); const top = document.elementFromPoint(r.left + 5, r.top + 5); if (!top || !top.closest(sel)) { errs.push(`S${i+1}/${k+1}: ${sel} covered by ${top && top.tagName}`); break; } } }
      const ov = [...slist.querySelectorAll('.scb *')].filter(x => x.scrollWidth > x.clientWidth + 2).length; if (ov) errs.push(`S${i+1}: panel text overflow ${ov}`);
      const dimmed = [...document.querySelectorAll('.node')].filter(n => parseFloat(getComputedStyle(n).opacity) < .2).map(n => n.dataset.id);
      out.push(`S${i+1} ${SCENARIOS[i].title} steps=${N} dimmed=[${dimmed.join(',')}]`); }
    await showStep(-1); if (svg.classList.contains('filtered')) errs.push('reset leaves filter');
    for (const n of NODES.filter(n => !n.box)) { open(n.id); const d = document.getElementById('dBody'); const ov = [], cross = [];
      d.querySelectorAll('svg.inner .icls').forEach(g => { const r = g.querySelector('rect'), R = +r.getAttribute('x') + +r.getAttribute('width') - 4; g.querySelectorAll('text').forEach(tx => { const b = tx.getBBox(); if (b.x + b.width > R + 1 && tx.getAttribute('text-anchor') !== 'end') ov.push(tx.textContent.slice(0, 24) + ':+' + Math.round(b.x + b.width - R)); }); });
      d.querySelectorAll('svg.inner').forEach(sv => { const boxes = [...sv.querySelectorAll('.icls')].map(g => { const r = g.querySelector('rect'); return { id: g.dataset.id, x:+r.getAttribute('x'), y:+r.getAttribute('y'), w:+r.getAttribute('width'), h:+r.getAttribute('height') }; });
        sv.querySelectorAll('.imsg').forEach(m => { const p = m.querySelector('path:not(.hit)'), L = p.getTotalLength(); for (let f = .04; f < 1; f += .04) { const q = p.getPointAtLength(L*f); const b = boxes.find(b => q.x > b.x+1 && q.x < b.x+b.w-1 && q.y > b.y+1 && q.y < b.y+b.h-1); if (b) { cross.push(m.dataset.n + '→' + b.id); break; } } }); });
      if (ov.length) errs.push(`${n.id} inner text overflow ${JSON.stringify(ov)}`); if (cross.length) errs.push(`${n.id} inner arrow crosses box ${JSON.stringify(cross)}`);
      out.push(`${n.id}: diagrams=${d.querySelectorAll('svg.inner').length} roles=${d.querySelectorAll('.iroles li').length} msgs=${d.querySelectorAll('.imsgs li').length} schemaTables=${d.querySelectorAll('.ischema table').length}`); close(); }
  } catch (e) { errs.push('fatal ' + e.message + ' ' + (e.stack || '').split('\n')[1]); }
  out.push('errs:' + JSON.stringify(errs)); document.getElementById('chk').textContent = out.join('\n'); })();
</script>"""

def run(args, budget, extra):
    cmd = ['perl', '-e', 'alarm 120; exec @ARGV', CHROME, '--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--no-default-browser-check', f'--user-data-dir=./chrome-{os.getpid()}-{len(extra)}', '--window-size=1400,1100', f'--virtual-time-budget={budget}', *args]
    return subprocess.run(cmd, capture_output=True, text=True).stdout

if len(sys.argv) < 2:
    sys.exit(__doc__)
src = pathlib.Path(sys.argv[1]); base = src.read_text()
harness = src.with_name(src.stem + '.check.html'); harness.write_text(base + CHECK)
dom = run(['--dump-dom', harness.resolve().as_uri()], 60000, '')
m = re.search(r'<pre id="chk"[^>]*>(.*?)</pre>', dom, re.S)
print(H.unescape(m.group(1)) if m and m.group(1).strip() else 'NO CHECK OUTPUT (script did not finish — look for a JS error)')
args = sys.argv[2:]
while args:
    assert args[0] == '--shot' and len(args) >= 3, '--shot <png> "<js>"'
    png, js = args[1], args[2]; args = args[3:]
    shot = src.with_name(src.stem + '.shot.html'); shot.write_text(base + f'<script>setTimeout(async () => {{ {js} }}, 100);</script>')
    run([f'--screenshot={png}', shot.resolve().as_uri()], 2500, png); print('shot', png)

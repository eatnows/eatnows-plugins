#!/usr/bin/env python3
"""Checks the build output with headless Chrome and takes per-state screenshots.

Usage: python3 check.py <out.nofonts.html> [--shot <png> "<js>"]...
  Checks (always): main node text overflow · edge labels overlapping nodes · every step of every scenario (caption · filter · lit nodes/edges · chips/buttons not covered · panel text overflow)
             · every node's internal diagram (text overflow · arrow crossing a box) · presence of schema tables. Results go to stdout; passes only if the last line errs:[...] is empty.
  --shot:    runs <js> 100ms after the page loads, then takes the shot. e.g. --shot s5.png "selectScenario(4); await W(50); await showStep(1);"
             rAF animations never finish in virtual time, so build mid-states directly with depart()/arrive()/mark()/cut().
Environment: CHROME environment variable (default: macOS path). Each run is limited to 120 seconds by perl alarm.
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

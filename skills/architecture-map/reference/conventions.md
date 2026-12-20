# Data model and authoring conventions

The contract between what `template/page.html` draws and the data files that `template/build.py` inserts.

## Canvas coordinates

- viewBox `1600 × 900`. The left column (x 50–270) is clients · external callers, the large box in the middle (`box:true`, e.g. x 360–1120) is the target system's process, the right column (x 1240–1560) is upstream · external systems.
- Inside the large box, top → bottom in layer order (layer keys the template supports: apps → domain → infra → common, external is ext. Use only these keys — see 「Screen rules」 below). With two or more boxes in the same row, a gap of 20–40.
- Box width is decided by whether the title (17px bold) and the secondary lines (12.5px) fit. One Latin character ≈ 7px (secondary) · 9.5px (title), one Hangul character ≈ 12.5px · 17px. Padding 16px. If it overflows, `check.py` catches it as `text overflow`.

## map.js — `LAYER` · `NODES` · `EDGES`

```js
const LAYER = { apps:'apps', domain:'domain', infra:'infra', common:'common', ext:'외부 시스템' }; // layer key → tag text under the box
const NODES = [
  { id:'fe', layer:'common', x:50, y:380, w:220, h:120, title:'…', sub:['한 줄', '한 줄'], tag:'D1', dashed:true,
    role:'드로어 머리글의 한 문장',
    sections:[ ['절 제목', ['항목(HTML 허용 · <code> · <strong>)', '…']], … ] },   // the 「모듈 메모 · 결정」 tab
  { id:'core', box:true, x:360, y:110, w:760, h:680, title:'…', sub:'한 문장', tag:'D2' },   // large box: not clickable · no drawer
];
const EDGES = [
  { id:'e_fe_apps', traffic:true, from:'fe', to:'apps', label:'…', path:'M270,420 C320,420 330,235 390,235', lx:280, ly:372, style:'solid',
    role:'…', sections:[…] },   // style: solid | dashed | dotted (follow-up · external)
];
```

- `id` is lowercase English. Edge ids are `e_<from>_<to>`. Scenarios · internal diagrams reference these ids.
- `layer` sets the color (`--apps` `--domain` `--infra` `--common` `--ext`). `dashed:true` means 「follow-up · optional」.
- `tag` is the design document's decision · question number (D1 · Q3). These numbers are used **only inside the map** — never put them in repo code · comments.
- `path` is an SVG d string. The arrowhead is added at the end point automatically. The label background rectangle is based on `lx, ly` with width `character count × 7.2 + 14`, so if it overlaps a node `check.py` catches it.
- `x · y · w · h` (nodes) and `path · lx · ly` (edges) are the same fields as the map's 「배치 복사」 (copy layout) JSON. A layout the user dragged around is written back with `apply_layout.py data/map.js layout.json` (SKILL.md § 4½). `path` must be written only as absolute coordinates joining `x,y` pairs with spaces (`M… C… L…`) for translation to work.
- Only edges with `traffic:true` run the background flow animation (the `흐름 끄기` (flow off) button).
- Do not put turn numbers (①②…) in edge labels — they clash with scenario numbers. A label states only what goes across.

## inner.js — `INNER[nodeId]` internal class diagram per box

```js
const INNER = {};
INNER.apps = { rows: [ [n, n], [n], [{…, col:0}] ],   // array of rows. 1 per row = full width, 2 = two columns. col pins the column
  roles: [ ['classId', '왜 있고 무엇을 책임지나 · 무엇은 하지 않나'], … ],
  msgs: [ { n:1, from:'a', to:'b', label:'의미가 먼저 — … <code>메서드()</code>', dashed:true, via:12, shift:14, list:true }, … ] };
INNER.domain = [ { title:'① …', rows, roles, msgs }, { title:'② …', … } ];   // an array when there are several diagrams
// n = { id, name:'ClassName (domain)', layer, kind:'new'|'existing'|'port'|'ext'|'later', notes:['한 줄', '한 줄'] }
```

- Draw **only classes that carry logic**. Leave out DTOs · entities · config classes. Classes from other modules use `kind:'ext'` and append their origin to the name, like `(domain)`.
- `kind` — new: solid line · existing: dashed line + 「재사용」 (reused) · port: rounded corners + «port» · ext: filled · later: 「후속」 (follow-up).
- `via:12` / `via:452` bend through the left · right lane to avoid other boxes (`shift` corrects y). `via:[[x,y],…]` is arbitrary bends. Arrows to a full-width box are aligned vertically by the renderer.
- `list:true` is a note written only in the list, without an arrow (rules · schema pointers).
- Labels are **meaning first**. The method name is appended after it in `<code>`.
- Canvas width 472, each of the two columns 196. Names are 10px mono, so ≈ 6px/char — above about 30 characters for two columns, or about 65 for a full-width box, the renderer tightens the letter spacing to fit.

## schema.js — `SCHEMA[nodeId]` schema tables at the bottom of the drawer's default tab

```js
const SCHEMA = {};
SCHEMA.db = `<h4 class="isub">스키마 — …</h4><p class="inote">…</p>` + schemaTable(['컬럼','타입','의미','쓰는 흐름'], [['id','bigint','내부 PK','—'], …]) + `<h5>제약 · 인덱스</h5><ul>…</ul>`;
```

`schemaTable(cols, rows)` is a template function. The first column is wrapped in `<code>`. Give long key names break points with `<wbr>`. In a narrow drawer only the table scrolls horizontally.

## scenarios.js — user scenarios and traffic

```js
const COMBO = () => all(sse('e_a_b'), ['e_c_d', { dur: 900, count: 4, gap: 230 }], sse('e_e_f'));   // give frequently used combinations a name
const SCENARIOS = [
  { g:'정상 흐름', title:'…', later:false,
    sum:'두세 문장 요약',
    steps:[ ['①', '단계 설명(HTML)', () => go('e_fe_apps', ['e_apps_domain', { dur: 400 }], rv('e_fe_apps'))], … ],
    handle:['어떻게 처리되나 — 한 줄씩'], end:'결과 한 줄' },
];
```

Helpers the template provides:

| Helper | Meaning |
|---|---|
| `go(...xs)` | In sequence. Elements are `'edgeId'` · `['edgeId', opts]` · a function |
| `all(...xs)` | Simultaneously |
| `rv(id, o)` | Response (reverse direction) · `er(id, o)` error response (red packet) · `sse(id, o)` stream (several purple packets) |
| `mark('dead'\|'fail'\|'ok', ...nodeIds)` | Box state marker (dead · failed · normal) — lights up immediately |
| `cut(...edgeIds)` | Broken connection (red dashed line) |
| `W(ms)` | Wait (0 in dry run) |

travel options: `reverse` · `dur` · `count` · `gap` · `sse` · `err`. When a packet departs, the sending box and the edge light up; when it arrives, the receiving box lights up and pulses once. They stay lit after the step ends.

- `mark` · `cut` · `er` double as failure markers — the pill on the canvas box · the ✕ on a broken edge · the scenario list badges (✕ down · ! failed · ⚡ disconnected · ↩ error response) and the step badges (✓ normal also appears here) come from these. If a failure scenario has no badge, that step is missing a `mark`/`cut`/`er`.
- Scenario groups (`g`) go in the order 정상 흐름 (normal flow) → 끊김·장애 (disconnect/outage) → 거절·충돌 (rejection/conflict) → 조작·조회 (operation/lookup) → 후속 (follow-up). `later:true` is the 「후속」 (follow-up) badge.
- Each step must have at least one traffic. A step with only a description is caught by `check.py` as `nothing lit`.
- A scenario's related elements are collected by dry-running (`DRY`) every step — only `travel` · `mark` · `cut` register elements, so do not put other DOM manipulation into a step function.
- A variant is not a new scenario but is attached as a final step 「변형 —」 ("variant —").

## links.js

```js
const LINKS = { order: { note: '정확한 구현 순서는 별도 문서 → ', href: 'https://example.com/구현-순서', label: '구현 순서' } };
```
Without `order`, the link paragraph in the drawer is omitted.

## Screen rules (the template already follows them · do not change)

- Light/dark color tokens (follow the OS setting), fonts only from Google Fonts (Noto Sans KR · JetBrains Mono), no external scripts.
- Below 900px the scenario panel collapses and opens from the header's 「☰ 시나리오」. Below 640px the drawer slides up from the bottom.
- The legend is drawn from `LAYER` (key → color · glyph ◧ apps · ◆ domain · ▤ infra · ○ common · ⬡ ext). The glyph is the second cue for people who cannot see color · for black-and-white printing — if you invent a new layer key, it has neither a color token nor a `GLYPH` and shows as `•`.
- The first `rect` of a node group must be `body` (`b` for internal diagrams) — `check.py` measures overflow · overlap with it. Decorative element classes are `bar` · `gl` · `pill` · `kp` · `ptail`.
- State class names: SVG `filtered` · `dim` · `flowing`, nodes `rel` `cur` `hit` `dead` `fail` `ok`, edges `rel` `step` `cut` `active`. Layout editing also uses `edit` · `dragging` (SVG), `active` · `near` · `sizing` (nodes), `hl` · `rev` (edges). **Never use names on the SVG that collide with panel classes (`scen` · `sc` · `sct` …)** — if they collide, chips and buttons end up under the map.

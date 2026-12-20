# Data model and authoring conventions

The contract between what `template/page.html` draws and the data files that `template/build.py` inserts.

## Canvas coordinates

- viewBox `1600 × 900`. The left column (x 50–270) is clients · external callers, the large box in the middle (`box:true`, e.g. x 360–1120) is the target system's process, the right column (x 1240–1560) is upstream · external systems.
- Inside the large box, top → bottom in layer order (layer keys the template supports: apps → domain → infra → common, external is ext. Use only these keys — see 「Screen rules」 below). With two or more boxes in the same row, a gap of 20–40.
- Box width is decided by whether the title (17px bold) and the secondary lines (12.5px) fit. One Latin character ≈ 7px (secondary) · 9.5px (title), one Hangul character ≈ 12.5px · 17px. Padding 16px. If it overflows, `check.py` catches it as `text overflow`.

## map.js — `LAYER` · `NODES` · `EDGES`

```js
const LAYER = { apps:'apps', domain:'domain', infra:'infra', common:'common', ext:'external system' }; // layer key → tag text under the box
const NODES = [
  { id:'fe', layer:'common', x:50, y:380, w:220, h:120, title:'…', sub:['one line', 'one line'], tag:'D1', dashed:true,
    role:'one sentence for the drawer header',
    sections:[ ['Section title', ['Item (HTML allowed · <code> · <strong>)', '…']], … ] },   // the 「Module memo · decisions」 tab
  { id:'core', box:true, x:360, y:110, w:760, h:680, title:'…', sub:'one sentence', tag:'D2' },   // large box: not clickable · no drawer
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
- `x · y · w · h` (nodes) and `path · lx · ly` (edges) are the same fields as the map's 「Copy layout」 JSON. A layout the user dragged around is written back with `apply_layout.py data/map.js layout.json` (SKILL.md § 4½). `path` must be written only as absolute coordinates joining `x,y` pairs with spaces (`M… C… L…`) for translation to work.
- Only edges with `traffic:true` run the background flow animation (the `Flow off` button).
- Do not put turn numbers (①②…) in edge labels — they clash with scenario numbers. A label states only what goes across.

## inner.js — `INNER[nodeId]` internal class diagram per box

```js
const INNER = {};
INNER.apps = { rows: [ [n, n], [n], [{…, col:0}] ],   // array of rows. 1 per row = full width, 2 = two columns. col pins the column
  roles: [ ['classId', 'why it exists and what it is responsible for · what it does not do'], … ],
  msgs: [ { n:1, from:'a', to:'b', label:'meaning first — … <code>method()</code>', dashed:true, via:12, shift:14, list:true }, … ] };
INNER.domain = [ { title:'① …', rows, roles, msgs }, { title:'② …', … } ];   // an array when there are several diagrams
// n = { id, name:'ClassName (domain)', layer, kind:'new'|'existing'|'port'|'ext'|'later', notes:['one line', 'one line'] }
```

- Draw **only classes that carry logic**. Leave out DTOs · entities · config classes. Classes from other modules use `kind:'ext'` and append their origin to the name, like `(domain)`.
- `kind` — new: solid line · existing: dashed line + 「reused」 · port: rounded corners + «port» · ext: filled · later: 「follow-up」.
- `via:12` / `via:452` bend through the left · right lane to avoid other boxes (`shift` corrects y). `via:[[x,y],…]` is arbitrary bends. Arrows to a full-width box are aligned vertically by the renderer.
- `list:true` is a note written only in the list, without an arrow (rules · schema pointers).
- Labels are **meaning first**. The method name is appended after it in `<code>`.
- Canvas width 472, each of the two columns 196. Names are 10px mono, so ≈ 6px/char — above about 30 characters for two columns, or about 65 for a full-width box, the renderer tightens the letter spacing to fit.

## schema.js — `SCHEMA[nodeId]` schema tables at the bottom of the drawer's default tab

```js
const SCHEMA = {};
SCHEMA.db = `<h4 class="isub">Schema — …</h4><p class="inote">…</p>` + schemaTable(['Column','Type','Meaning','Written by flow'], [['id','bigint','internal PK','—'], …]) + `<h5>Constraints · indexes</h5><ul>…</ul>`;
```

`schemaTable(cols, rows)` is a template function. The first column is wrapped in `<code>`. Give long key names break points with `<wbr>`. In a narrow drawer only the table scrolls horizontally.

## scenarios.js — user scenarios and traffic

```js
const COMBO = () => all(sse('e_a_b'), ['e_c_d', { dur: 900, count: 4, gap: 230 }], sse('e_e_f'));   // give frequently used combinations a name
const SCENARIOS = [
  { g:'Normal flow', title:'…', later:false,
    sum:'two- or three-sentence summary',
    steps:[ ['①', 'step description (HTML)', () => go('e_fe_apps', ['e_apps_domain', { dur: 400 }], rv('e_fe_apps'))], … ],
    handle:['how it is handled — one line each'], end:'one-line outcome' },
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
- Scenario groups (`g`) go in the order **`Normal flow`** → **`Disconnect · outage`** → **`Rejection · conflict`** → **`Operation · lookup`** → **`Follow-up`**. `later:true` is the 「follow-up」 badge.
- Each step must have at least one traffic. A step with only a description is caught by `check.py` as `nothing lit`.
- A scenario's related elements are collected by dry-running (`DRY`) every step — only `travel` · `mark` · `cut` register elements, so do not put other DOM manipulation into a step function.
- A variant is not a new scenario but is attached as a final step starting with **`Variant —`**.

## links.js

```js
const LINKS = { order: { note: 'The exact implementation order is in a separate document → ', href: 'https://example.com/implementation-order', label: 'Implementation order' } };
```
Without `order`, the link paragraph in the drawer is omitted.

## Screen rules (the template already follows them · do not change)

- Light/dark color tokens (follow the OS setting), fonts only from Google Fonts (Noto Sans KR · JetBrains Mono), no external scripts.
- Below 900px the scenario panel collapses and opens from the header's 「☰ Scenarios」. Below 640px the drawer slides up from the bottom.
- The legend is drawn from `LAYER` (key → color · glyph ◧ apps · ◆ domain · ▤ infra · ○ common · ⬡ ext). The glyph is the second cue for people who cannot see color · for black-and-white printing — if you invent a new layer key, it has neither a color token nor a `GLYPH` and shows as `•`.
- The first `rect` of a node group must be `body` (`b` for internal diagrams) — `check.py` measures overflow · overlap with it. Decorative element classes are `bar` · `gl` · `pill` · `kp` · `ptail`.
- State class names: SVG `filtered` · `dim` · `flowing`, nodes `rel` `cur` `hit` `dead` `fail` `ok`, edges `rel` `step` `cut` `active`. Layout editing also uses `edit` · `dragging` (SVG), `active` · `near` · `sizing` (nodes), `hl` · `rev` (edges). **Never use names on the SVG that collide with panel classes (`scen` · `sc` · `sct` …)** — if they collide, chips and buttons end up under the map.

---
name: architecture-map
description: >-
  Turns the result of a design ideation into an interactive HTML page (an architecture map) where
  **clicking a box = its internal classes and message flow, and the left-hand list = traffic replay per user scenario**.
  One page holds the large boxes (modules · external systems) and edges, a per-box internal diagram of logic classes only
  (roles · meaning-first messages · ‹ › step navigation), schema tables for storage boxes, a scenario list (normal · disconnect/outage ·
  rejection/conflict · operation/lookup · follow-up) and per-step traffic (unrelated elements are dimmed, elements a packet departs from or arrives at light up).
  It ships a template, build, headless check and extract scripts, so writing only the data files rebuilds it at the same quality. On the published map the user can drag boxes · group boxes · labels to move them and resize them from the corner (layout editing), and that 「Copy layout」 JSON is written back into the data with apply_layout.py.
  Use when the user says "make an architecture map", "make the module structure clickable", "show the traffic flow per scenario",
  "draw which classes exchange messages", "like that map last time", "add a scenario/table/box to the map", "let me move or resize boxes on the map", "apply the layout I moved", or
  when a new domain · integration design ideation has finished and the structure is to be shown to other people.
---

# Architecture Map — a design diagram that opens when clicked and flows when a scenario is picked

The deliverable is a single HTML page. The viewer reads it in three layers. ① the boxes and edges on the canvas (module boundaries), ② opening a box shows the logic classes inside it and their messages (who sends what to whom, and what it means), ③ picking a scenario on the left shows, for 「when the user does this」, where the traffic flows and how it is handled. The design document (decisions · questions) and the implementation-order document are kept as **separate documents** and linked from the map — once you start writing procedures into the map, both go stale.

Text in **`bold code`** is a fixed token: write it exactly as shown, never translate or reword it. Only the `<angle-bracket>` placeholders inside a token are filled in (a path, key, reason, time or number); the rest stays exact. Where several tokens are listed as alternatives separated by `|`, write exactly one of them. Code inside an ordinary bold sentence is not a token. Everything else said to the user or another session (questions, confirmations, reports) is a template: write it in the user's language.

The template owns all of the renderer · styles · step navigation · panels · checks. The only work in this skill is **writing the six data files** and **reading the check results and fixing them**. The data contract is `reference/conventions.md`.

## 0. Before you start

- Copy the template into the session's scratch directory. `cp -r <this skill's directory>/template <scratch>/map && mkdir <scratch>/map/data`.
- **If you are fixing an already-published map, the published HTML is the source of truth.** Download the published HTML and pull the data out with `python3 extract.py <that HTML> data/`. Do not rewrite it from memory or a summary — wording the user edited gets lost.

## 1. Gather the material from the code

The map must not draw guesses. Boxes (modules) · class names · paths · error codes · environment variables are written **only as confirmed in the repo**. New classes are named following that repo's conventions (package structure · naming rules and the like), and are marked in the drawer as 「New/Reused/Port/Follow-up」 (via `kind`).

What to gather:

| Material | Where from |
|---|---|
| Modules · layers and dependency direction | The repo's `CLAUDE.md` · build config (`build.gradle` · `package.json` etc.) |
| Existing classes to reuse (filters · authorization · locks · client bases) | Confirm the real names with `grep` |
| External systems' endpoints · events · identifiers | The other system's documentation — never copy secret values |
| Decision (D) · question (Q) numbers | Owned by the design document. The map only references them via `tag` |
| User scenarios | **Agree on the list** with the user first, then write the traffic (3 below) |

## 2. Write the data files — in order

1. `title.txt` — a name of 2–4 words. A 「name」, not a 「description」.
2. `map.js` — `LAYER` · `NODES` · `EDGES`. Canvas coordinates follow the rules in `reference/conventions.md`. Do not put turn numbers in edge labels (they clash with scenario numbers).
3. `inner.js` — `INNER[id]` for each box. **Logic classes only** (exclude DTOs · entities · config). Message labels put the meaning first, with the method name after it in `<code>`. If there are two flows, split into two diagrams. Write `roles` for each box — why it exists, what it is responsible for, and what it does not do.
4. `schema.js` — storage boxes only. Tables · columns · meaning · **the flow that writes it**, constraints · indexes, 「tables that deliberately do not exist」, cache key sets (key · type · TTL · writer/reader). Appended to the bottom of the default tab — if it is only in the memo tab, the user cannot find it.
5. `scenarios.js` — group order is **`Normal flow`** → **`Disconnect · outage`** → **`Rejection · conflict`** → **`Operation · lookup`** → **`Follow-up`**. Each scenario has `sum` · `steps` (at least one traffic per step) · `handle` (how it is handled) · `end` (outcome). A variant is not a new scenario but a final step starting with **`Variant —`**.
6. `links.js` — link to the implementation-order document. Leave it empty if there is none.

## 3. Agree on the scenario list first

When the user names candidate scenarios, **first list them back** and ask what to remove or add. Then write the traffic. Keeping this order finishes it in one pass; doing it the other way round means writing the scenarios twice.

## 4. Build → check → report → publish

```bash
python3 build.py data out/map.html          # includes node --check. Stop if it fails
# Replace the <…> below with real ids from the map. stepIdx=2 is only valid when the first scenario has 3 or more steps — otherwise lower the value.
python3 check.py out/map.nofonts.html \
  --shot out/s1.png "selectScenario(0); await new Promise(r=>setTimeout(r,50)); applyRel(await involved(SCEN)); stepIdx=2; cap.innerHTML=capFor(2); cap.classList.add('show'); syncPanel(); depart('<edgeId>','<senderNodeId>'); arrive('<receiverNodeId>');" \
  --shot out/drawer.png "open('<nodeId>'); drawer.classList.add('wide');"
```

- The last line of `check.py`, `errs:[]`, must be empty. Each item has a fixed cause — `text overflow` is the box width or the wording, `overlaps node` is the label's `lx/ly`, `nothing lit` is a step without traffic, `covered by` is an SVG state class name collision, `inner arrow crosses box` is the `via` lane, `panel text overflow` is a long token, `inner text overflow` is text overflowing in an internal diagram (`text overflow` is for main nodes). For any other item, look at the output message and the corresponding check in `check.py`.
- **You must look at the screenshots with your own eyes.** The check only catches overflow and overlap; it cannot catch 「is it readable」. At least three shots: a mid-scenario state (are the dimming · lighting visible) · drawer wide (diagram · roles · schema) · narrow width (below 900px the panel collapses — temporarily lower `--window-size` in `check.py` to take it).
- For publishing · delivery use `out/map.html` (font links kept · transition animations kept). `*.nofonts.html` is for checking. If there is no means of publishing, deliver this file as is and tell the user to open it in a browser. If the map was already published, upload it as a new version at the same address and leave one line describing this change.
- To the user, keep it short, in this order: what changed · check results · what you confirmed visually · remaining decisions. Do not mention the skill's output paths or internal names.

## 4½. Layout editing — the user drags to move and resize

It is built into the template. It is a round trip in which the user refines the layout directly on the published map and the result is brought back into the data.

- 「✥ Edit layout」 at the bottom is on by default. Nodes · group boxes (`box:true`, together with the nodes inside) · edge labels are dragged to move, and resized with the handle at the bottom-right corner. Movement is rounded to 10px units. Dragging empty space pans the view, and when it is turned off, even over a box it only pans.
- Edges are redrawn automatically — if only one end moves, of the two candidates (horizontal · vertical) the one that crosses fewer other nodes (`route`); if both ends move together (group box), the hand-drawn curve is translated as is. Labels are placed automatically, so if they overlap, just drag the label again.
- **The moved result is kept only in that browser's localStorage.** It is not there for other people · other devices · the next publish. To make it the source of truth, the user copies the JSON with 「Copy layout」 and hands it over, and you write it back on this side:

```bash
python3 apply_layout.py data/map.js layout.json      # changes only the values that differ · preview with --dry
python3 build.py data out/map.html && python3 check.py out/map.nofonts.html
```

  Always run the check after writing it back — if an automatic label overlaps a node, it is caught as `overlaps node`. 「Reset layout」 returns to the original published layout (deletes localStorage).
- The JSON shape is `{ nodes: { id: [x, y, w, h] }, edges: { id: [path, lx, ly] } }` — the same fields as in map.js. It is also compatible with the `extract.py` round trip.
- When talking to the user: say at least once, 「The moved layout stays only in your browser, so to make it the source of truth, send me the Copy layout JSON.」

## 5. Content discipline

- **Security**: do not put tokens · passwords · keys into documents · the map · examples. For internal PKs write only **`never leaves the system`** and never the values. Upstream identifiers (request ids etc.) only as **`internal column`**.
- **Numbers**: the design document's D · Q numbers are used only inside the map. Never put them in repo code · comments · commits.
- **No guessing**: classes · paths not confirmed in the code are written as **`proposed`**. Error code numbers too: **`number is proposed`**.
- **Meaning first**: message labels · scenario steps · roles write 「what it means」 first. Method names are appended after the label in `<code>`.
- If outsiders may see it, tell the user so before publishing.

## Pitfalls (already fixed in the template, but easy to step on again when modifying it)

- In headless virtual time, `requestAnimationFrame` animations never finish. The check stubs `travel`, and the mid-state for screenshots is built directly with `depart/arrive/mark/cut`. CSS transitions do not run either — `transition:none` only in the check copy.
- `--dump-dom` can be captured before the page script finishes. Results are gathered into `<pre id="chk">`; if it is empty, suspect a JS error first. An iframe harness hangs.
- The dry-run branch (`if (DRY) return Promise.resolve()`) must be **outside** the `new Promise`. If it is inside, the outer Promise never finishes and the step hangs.
- When docking the panel, the SVG is `calc(100% - panel width)`, not `width:auto`. An absolutely positioned replaced element grows to its intrinsic ratio when auto.
- If an SVG state class name and an HTML panel class name collide, the panel rules (z-index · width) attach to the SVG and the buttons end up under the map.
- An internal arrow to a full-width box can cross its own box with a horizontal branch — the renderer aligns it vertically when the centers overlap.
- Do not edit the output HTML directly. Edit the data files and rebuild. That is what keeps the `extract.py` round trip valid.
- When a node is moved in layout editing, the renderer recreates that node's `<g>` children (`drawNode`). When changing the node drawing code, keep the initial draw and the post-move draw going through the same function — if they split into two, the shape differs after moving.
- The automatic path's `route` samples the Bezier and counts crossings with other nodes. When nodes are very dense, both candidates cross and it picks one — then the user has to drag labels · nodes a bit more. A hand-drawn `path` survives only when both ends move together.
- Node text line spacing is title 28 · subtitle 48+16i · tag h−11. With two subtitle lines, height 90 is the minimum — any lower and it overlaps the tag (the resize handle's minimum height of 60 assumes a single subtitle).

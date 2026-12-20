# markdown

Writes `.md` files to a plain folder. Most markdown apps other than Obsidian can read them. `root` = the notes folder.

- Where to write: the path computed by `references/layout.md`.
- Frontmatter follows the `references/note.md` template exactly (apps that cannot read YAML just show it as text — no problem).
- Do not use wikilinks `[[...]]`. Turn the top link line · `related` · hub links into markdown links with a path relative to the current note, `[name](../name/name.md)` (spaces as `%20`). `related` in the frontmatter is a list of those relative-path strings.
- **Hub notes** follow the `references/note.md` template exactly, in the same locations (project hub `<category>/<name>/<name>.md` — `archives/<name>/<name>.md` once all are `done`; domain hub `<resources>/<domain>.md`). The hub's `## Records` has one note per line: `- done · [2026-12-13 title](2026-12-13-key.md) — one line` (path relative to the hub).
- Top link line: a path relative to **that note**, like `[worklog](../1-Projects/worklog/worklog.md) · [skills](../../3-Resources/skills.md)` (only for hubs that exist).
- **Updating links after completion handling** (the **link check** step of the `Procedure.` paragraph in `references/completion.md`, one note at a time). Fix **only the link target part `(…)`** (both in the body and in the relative-path strings of frontmatter `related`); do not touch link text · surrounding text.
  1. Links pointing to the moved file (note or hub): find links that use the file name across the vault (`grep -rn --include='*.md' '<filename>' <root>`) and fix them to paths relative to the new location — the hub's `## Records`, other notes' `related`, domain hubs.
  2. Links the moved file itself uses (top link line · `related` · body): recompute the number of `../` so they open from the new location, and fix them (e.g. a link to a hub in the same folder changes).
  3. After fixing, confirm that the changed links point to real files. If something cannot be fixed, report it.
- **Date-index link file** (only when `layout.dateIndex` exists, `references/date-index.md`): `<dateIndex.folder>/<YYYY>/<MM>/<DD>/<filename>.md`. The `source` · body links are paths relative to that file (`../../../../4-Archives/soom/2026-12-13-key.md`; for the hub, `../../../../1-Projects/soom/soom.md`). When the source note is moved to `archives`, the link check (procedure 1 above) also fixes this file's links.
- Tags go only in frontmatter `tags` (no `#` tags in the body).
- Update rules are exactly `references/safety.md` and `references/completion.md`.

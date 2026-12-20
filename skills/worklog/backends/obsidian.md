# obsidian

Writes markdown files directly into the vault folder. No plugins · CLI · external dependencies. `root` = the vault path.

- Where to write: the path computed by `references/layout.md`. Vault check: `<root>/.obsidian` exists.
- Frontmatter follows the `references/note.md` template exactly (Obsidian reads it as properties). `tags` without `#`, nesting with `/`.
- Links are wikilinks `[[note name]]` — the name is the file name without `.md` (hub notes are `[[<name>]]` · `[[<domain>]]`). Use them in the top line of the body and in `related`.
- Frontmatter is Obsidian properties: `domain` · `related` are lists, `related` items are quoted wikilinks (`"[[note]]"`), `category` · `name` are strings. Tags take the form `<tagPrefix>/<domain>`.
- `status` is a string property (`active` · `done`). Hubs also have `category` · `created` · `updated` (dates, `YYYY-MM-DD`).
- **Hub notes** (`references/note.md` template)
  - Project hub: `<category>/<name>/<name>.md` (`archives/<name>/<name>.md` once all are `done`). Properties `title` · `status` · `category` · `created` · `updated` · `tags: [<tagPrefix>/hub]`.
  - Domain hub: `<resources>/<domain>.md`. Properties `title` · `created` · `updated` · `tags`.
  - `## Records` has one note per line: `- done · [[2026-12-13-worklog-skill]] — one line`. Wikilinks use **only the file name** (no path) — so the link stays valid even when the note is moved to `archives`. As notes grow, a Bases · Dataview query may optionally be appended.
- **Date-index link file** (only when `layout.dateIndex` exists, `references/date-index.md`): `<dateIndex.folder>/<YYYY>/<MM>/<DD>/<filename>.md`. `source` is a quoted wikilink (`"[[2026-12-13-soom-track-rename]]"`) and the body link also uses only the name, so it stays valid when the source note moves to `archives`. Tag `<tagPrefix>/daily-index`.
- **Top link line**: right under the title, `[[worklog]] · [[skills]]` (only for hubs that exist).
- **Link uniqueness.** Wikilinks always use only the file name (never create new path-style ones), and they are safe only if the name is unique in the vault. So **before creating** a note · hub, check for the same name with `find <root> -name '<name>.md'`; if one exists, make the new file name unique per `references/safety.md` (No overwriting) (do not touch existing files · links). If a hub name collides with an existing file, do not create it; report it.
- **Completion-handling link check** (the **link check** step of the `Procedure.` paragraph in `references/completion.md`, one note at a time)
  1. Before moving (check): if the name of the file to move also exists elsewhere in the vault, stop.
  2. Incoming links: search the vault by the moved file's **name (stem)** (`grep -rnF --include='*.md' '<stem>' <root>`) and go through every reference. Name-only `[[stem]]` links stay as they are. For path-style wikilinks like `[[<folder>/<stem>]]` and markdown links `](…/<stem>.md)`, fix **only the target part** relative to the new location.
  3. Outgoing links: also recompute and fix the moved file's own `](…)` relative markdown links and path-style wikilinks, and relative-path strings in its frontmatter, so they open from the new location. Leave name-only `[[…]]` as they are.
  4. Report links that could not be fixed.

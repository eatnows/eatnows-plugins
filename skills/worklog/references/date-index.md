# Date index (optional)

Notes stay where the layout (`preset`) puts them (for PARA, `<category>/<name>/`), and on top of that one more **date folder that cuts across projects** is layered, so "where did I do what on that day" can be seen as folders. For each piece of work, put **one short link file** in the date folder. It operates **only when `layout.dateIndex` is in the config**; if absent, skip this whole section (existing behavior unchanged). Note location · completion handling · hub rules do not change.

**Location.** `root/folder/<dateIndex.folder>/{year}/{month}/{day}/<filename>.md` (e.g. `Daily/2026/12/14/soom-track-rename.md`). `{year}`=YYYY `{month}`=MM `{day}`=DD; the date is the source note's frontmatter `date`. The file name is `{name}-{key}`, but `{key}` if `key` already starts with `<name>-`, and `{key}` if there is no `name`. Source note file names start with the date (`{date}-{key}`) and these do not, so they do not collide. In the rare case of a collision (a different key produces the same name, or the same name exists elsewhere in the vault), follow `safety.md`'s duplicate-file-name rule (No overwriting); if it still collides, do not write; report it.

**Content.** Do not copy the source. Keep it short:

```markdown
---
kind: daily-index
title: "<note title>"
date: <YYYY-MM-DD>
name: "<name>"
status: <source's status>
source: "[[<source note>]]"
tags: ["<tagPrefix>/daily-index"]
---
# <title>
[[<name>]]
<one-line summary: first line of the source's `What · Why` section, or title if absent>
[[<source note>]]
```

`title` · `name` are quoted as in `note.md` (**Quoting**). The `<name>` hub link only **when the hub exists** (same rule as the `note.md` top link line; if absent, drop the line). Link · property formatting follows the backend. **Do not include `key` · `prs` fields, and add `kind: daily-index`**, so that the idempotency search that finds notes by `key:` · PR, hub scanning, and date-index recomputation do not mistake this file for a note (every scan skips `kind: daily-index` files). The only things in the link file that point to the source are `source` and the body link.

**Automatic creation.** Having it turned on is itself the user's confirmation, so create and update without asking. Create missing `<dateIndex.folder>` · year · month · day folders and report it (an exception to `layout.md` rule 5's confirmation). Otherwise follow `safety.md`'s write rules (temporary file · sensitive-information check · no overwriting) as is. For `daily` granularity, one link file per section (`source` is the date file, the summary is the section heading).

**When to update (idempotent).** Every time a note is newly written or updated, and every time its `status` changes or it is moved to `archives` (`completion.md`), recompute **that note's link file** from the source and bring it in line. If a link file for the same note already exists, do not create a new one (find it by file name and confirm by `source`). What gets fixed is only the `title` · `status` · `date` · `name` properties, the summary line, and the `source` link; anything else the user wrote is left untouched. **The source is authoritative**, so if the link file's `status` differs from the source (the user edited it by hand, or an update failed), fix it to match the source and report it. If the source has disappeared, or its `date` changed so it no longer matches the link file's date folder, do not delete or move the file; report it. The links are name-based wikilinks, so they stay valid when the note goes to `archives` (the markdown backend uses relative paths, so the backend document's link check also fixes this file). Even if an update fails, do not roll back the note; report it, and the next call corrects it.

**Initial fill · refill.** Notes that existed before it was turned on have no link files. When the user says "refill the date index", scan every note under `root/folder` whose frontmatter has `key` · `date` (including `archives`, excluding hubs · `kind: daily-index`), create missing link files, and bring existing ones in line by the rules above. Do not delete link files without a source (orphans); report them as a list. Unless it is this request, create link files only for newly written notes.

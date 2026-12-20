# Layout and save location

The classification · placement rules are **decided by the user.** PARA is just one of the presets.

| `preset` | `categories` default | `path` default |
|---|---|---|
| `para` | `projects:1-Projects` `areas:2-Areas` `resources:3-Resources` `archives:4-Archives` | `{category}/{name}/{date}-{key}.md` |
| `date` | none | `{year}/{month}/{date}-{key}.md` |
| `flat` | none | `{date}-{key}.md` |
| `custom` | User defines keys · folder names | User-defined (required) |

Preset values can be overridden with `categories` · `path` (renaming folders, etc.).

**What PARA means (`para` preset)**

| category | Meaning | Status (`status`) |
|---|---|---|
| `projects` | Goals · work **with an end** (a release, a migration, a feature finished in one go). Has in-progress notes | Yes |
| `areas` | Areas of responsibility **maintained without end** (operations, health, finances). Has in-progress notes | Yes |
| `resources` | Topics · reference material. Domain hubs live here | No |
| `archives` | Things finished or on hold. Finished (`done`) notes gather in `archives/<name>/` (`completion.md`) | `done` |

**Order for deciding the category** (earlier wins): ① the `category` the caller passed → ② `defaults.category` → ③ whichever of `projects` · `areas` already has a folder with the same `name` → ④ if none of the above, **ask.** If a folder or hub with the same `name` already exists on the side other than the decided category (`projects` ↔ `areas`), **ask before writing** (so the same name does not split across two places). An `archives/<name>/` folder appears as soon as a single note is finished, so it is not grounds for this decision.
When asking, suggest using the criterion "`projects` if the work has an end, `areas` if it is ongoing maintenance". Do not write a new record directly into `resources` · `archives` — only when the user has stated so explicitly (moves by completion handling are `completion.md`). Do not silently fill anything in by guessing.

**`path` variables:** `{date}` (YYYY-MM-DD) `{year}` `{month}` `{day}` `{key}` `{title}` `{category}` (the folder name corresponding to the input category key) `{name}` `{project}` `{area}` (both aliases of `{name}`) `{domain}` (the first domain) `{meta.<key>}` (input `meta`).

**Computation rules**
1. Note path = `root` / `folder` / `path`. Values that go into variables are sanitized first — remove `/ \ : * ? " < > | # ^ [ ]`, trim leading and trailing whitespace, collapse runs of whitespace into one (whitespace itself is kept); if only `.` · `..` remains, it is an error. Link target names (the graph section) follow the same rule.
2. **An unknown variable, or a variable whose value is empty, is an error.** Do not silently write it as an empty string. Stop and ask the user (fill it from `defaults` if possible). Also stop and ask if the input `category` is a key not in `categories` (the `para` preset also accepts singulars, like `project` → `projects`).
3. **Path-escape prevention.** If the computed path is absolute, contains a `..` segment, or its normalized result (with the nearest existing parent folder resolved to its real path through symlinks) is outside the real path of `root`, do not write; stop.
4. With `granularity: daily`, replace the last file name in `path` with `{date}.md`, and append the same day's records to the end of that note as `## [<key>] <title>` sections (inner headings are demoted one level). The idempotency key is the `[<key>]` in this section heading. `entry` (default) is one record = one note. **For `daily`, `status` is per section** (`completion.md`).
5. **Folder check.** If the computed folder **does not exist, do not create it.** Only `mkdir -p` after showing the path and getting user confirmation (to guard against typos). If `root` itself does not exist, do not create it; report it as a config error. For obsidian, also check `root/.obsidian` (if absent, it may not be a vault, so confirm that too).

**Path computation examples** (`root` = `~/Notes`, `folder` = `Worklog`, date 2026-12-13, key=`fix-tax`)

| Config · input | Result |
|---|---|
| `para`, category=`projects`, name=`Billing` | `~/Notes/Worklog/1-Projects/Billing/2026-12-13-fix-tax.md` |
| `date` | `~/Notes/Worklog/2026/12/2026-12-13-fix-tax.md` |
| `flat` (default) | `~/Notes/Worklog/2026-12-13-fix-tax.md` |
| `para`, `daily`, category=`areas`, name=`Health` | `~/Notes/Worklog/2-Areas/Health/2026-12-13.md` (section appended) |
| `dateIndex.folder`=`Daily`, name=`Billing`, key=`fix-tax`, the `para` note above | Link file `~/Notes/Worklog/Daily/2026/12/13/Billing-fix-tax.md` (the note stays at `1-Projects/Billing/…`) |
| `custom`, path=`{domain}/{meta.sprint}/{date}-{key}.md`, domain=`backend`, meta.sprint=`s12` | `~/Notes/Worklog/backend/s12/2026-12-13-fix-tax.md` |
| `para`, no name, no `defaults.name` | Error — the `{name}` value is empty; ask the user |
| `{foo}` in `path` | Error — unknown variable |
| `path` = `../x/{key}.md`, or a symlink pointing outside `root` | Stop — outside `root` |

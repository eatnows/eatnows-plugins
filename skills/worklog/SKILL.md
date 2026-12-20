---
name: worklog
description: Saves a record of finished work (what was done and why · result · changes (PR/commit/file) · verification · decisions and rejected options · open items · participating tools · date) as a note in the document app the user configured (obsidian · a plain markdown folder; other apps are supported by adding a file under backends/). Save location · file name · language · tags are set by a single per-user config file (~/.config/worklog/config.json). If there is no config, it writes nothing and first asks where to save. With a PARA layout, notes carry a status (active · done) and finished notes are moved to Archives. Use when the user says "leave a work record", "worklog", "write a retrospective note", or when another skill calls it at its work-completion step.
hooks:
  PostToolUse:
    - matcher: "Bash"
      hooks:
        - type: command
          command: 'for f in "${CLAUDE_PLUGIN_ROOT}/scripts/qmd-refresh.sh" "${CLAUDE_PLUGIN_ROOT}/skills/worklog/scripts/qmd-refresh.sh"; do [ -f "$f" ] && exec sh "$f"; done; exit 0'
          timeout: 10
---

# worklog — work record

Saves one piece of work as one note in a document app. It is a **local record for the user**, not external publishing. However, an external-service backend (Notion, etc.) is the same as publishing, so it needs user confirmation (`backends/CONTRACT.md`). It does not depend on any particular skill — the user calls it directly, or another skill calls it at its completion step (e.g. an orchestration skill calls it when a task is done).

Text in **`bold code`** is a fixed token: write it exactly as shown, never translate or reword it. Only the `<angle-bracket>` placeholders inside a token are filled in (a path, key, reason, time or number); the rest stays exact. Where several tokens are listed as alternatives separated by `|`, write exactly one of them. Code inside an ordinary bold sentence is not a token. Everything else said to the user or another session (questions, confirmations, reports) is a template: write it in the user's language. The note itself is separate: its section headings and other note text follow the config `language` (§4).

## 1. Reading the config

Location (earlier wins): environment variable `WORKLOG_CONFIG` → `$XDG_CONFIG_HOME/worklog/config.json` → `~/.config/worklog/config.json`.

```json
{
  "backend": "obsidian",
  "root": "~/Documents/MyVault",
  "folder": "Worklog",
  "language": "ko",
  "tagPrefix": "worklog",
  "layout": {
    "preset": "para",
    "categories": { "projects": "1-Projects", "areas": "2-Areas", "resources": "3-Resources", "archives": "4-Archives" },
    "path": "{category}/{name}/{date}-{key}.md",
    "granularity": "entry",
    "hubs": { "folder": null }
  },
  "defaults": { "category": "projects", "name": null, "domain": null }
}
```

| Key | Meaning | Default |
|---|---|---|
| `backend` | The name in `backends/<name>.md`. Currently `obsidian` · `markdown` | **Required** |
| `root` | Top-level folder for notes — for obsidian, the vault path | **Required** |
| `folder` | Subfolder inside `root`. Prefixed to `path` below (if absent, directly under `root`) | `""` |
| `language` | Note body language `ko` · `en` | `ko` |
| `tagPrefix` | Tag prefix (`worklog` → `worklog/done`). An empty string means no prefix | `worklog` |
| `layout` | Classification · placement rules (§3). If absent, `flat` + `entry` | flat · entry |
| `defaults` | Default values for `category` · `name` · `domain` when the caller does not pass them | none |
| `layout.dateIndex` | Turns on the date index: `{ "folder": "Daily" }` — leaves notes where they are and puts a link file per task in `<folder>/year/month/day/`, building a by-date view that cuts across projects (§4 Date index). Turning it on is itself the user's confirmation | off |

Only `backend` · `root` are required; everything else can be omitted (the defaults in the table apply). Minimal config:

```json
{ "backend": "markdown", "root": "~/Documents/Notes" }
```

- Paths expand only a leading `~` and `$VAR` · `${VAR}` (no other shell expansion). If the expanded result is not an absolute path, stop and ask.
- Do not put any specific person's paths in the code or this document. Paths always come only from the config.
- If there is no `backends/<name>.md` matching `backend`, do not write the record; report it.

## 2. First-time setup (when there is no config file)

Do not write the record. Ask the user ordinary questions: which document app (obsidian · markdown folder), `root`, subfolder, language, and **how to classify and store notes** (PARA · date folders · flat in one folder · custom definition; a date index can optionally be added to PARA). Show the default config for the chosen preset (§3), get confirmation, then create the config file (`mkdir -p` only the config file's parent folder). Use only values the user stated — do not decide defaults on their behalf or fill anything in by guessing.

**When another session calls on the user's behalf.** If the caller explicitly includes **`approvedBy: user`** and the values the user decided (a `firstSetup` object: `backend` · `root` · optional keys) in the input, write the config file with those values without asking, and state the written values verbatim in the report. Without that explicit input, ask the user directly. Approval covers only values the user actually stated — the caller must not fabricate user approval and pass it along.

## 3. Layout and save location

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
| `archives` | Things finished or on hold. Finished (`done`) notes gather in `archives/<name>/` (§5 Completion handling) | `done` |

**Order for deciding the category** (earlier wins): ① the `category` the caller passed → ② `defaults.category` → ③ whichever of `projects` · `areas` already has a folder with the same `name` → ④ if none of the above, **ask.** If a folder or hub with the same `name` already exists on the side other than the decided category (`projects` ↔ `areas`), **ask before writing** (so the same name does not split across two places). An `archives/<name>/` folder appears as soon as a single note is finished, so it is not grounds for this decision.
When asking, suggest using the criterion "`projects` if the work has an end, `areas` if it is ongoing maintenance". Do not write a new record directly into `resources` · `archives` — only when the user has stated so explicitly (moves by completion handling are §5). Do not silently fill anything in by guessing.

**`path` variables:** `{date}` (YYYY-MM-DD) `{year}` `{month}` `{day}` `{key}` `{title}` `{category}` (the folder name corresponding to the input category key) `{name}` `{project}` `{area}` (both aliases of `{name}`) `{domain}` (the first domain) `{meta.<key>}` (input `meta`).

**Computation rules**
1. Note path = `root` / `folder` / `path`. Values that go into variables are sanitized first — remove `/ \ : * ? " < > | # ^ [ ]`, trim leading and trailing whitespace, collapse runs of whitespace into one (whitespace itself is kept); if only `.` · `..` remains, it is an error. Link target names (the graph section) follow the same rule.
2. **An unknown variable, or a variable whose value is empty, is an error.** Do not silently write it as an empty string. Stop and ask the user (fill it from `defaults` if possible). Also stop and ask if the input `category` is a key not in `categories` (the `para` preset also accepts singulars, like `project` → `projects`).
3. **Path-escape prevention.** If the computed path is absolute, contains a `..` segment, or its normalized result (with the nearest existing parent folder resolved to its real path through symlinks) is outside the real path of `root`, do not write; stop.
4. With `granularity: daily`, replace the last file name in `path` with `{date}.md`, and append the same day's records to the end of that note as `## [<key>] <title>` sections (inner headings are demoted one level). The idempotency key is the `[<key>]` in this section heading. `entry` (default) is one record = one note. **For `daily`, `status` is per section** (§5 Completion handling).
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

## 4. Input contract

The caller (a skill or the user) passes these.

| Item | | Location in note |
|---|---|---|
| `title` title | Required | Title |
| `summary` what · why | Required | What · Why |
| `result` result | Required | Result |
| `changes` changes — PRs · commits · files | Optional | Changes |
| `verification` verification — what was run / what could not be run | Optional | Verification |
| `decisions` decisions and rejected options | Optional | Decisions · Rejected |
| `followups` open items · follow-ups | Optional | Open items · Follow-ups |
| `participants` summary of participants · tools | Optional | Participants · Tools |
| `reviews` code review or review results — array of items (below) | Optional | Review |
| `date` | Optional (default today) | frontmatter |
| `tags` | Optional | frontmatter (with `tagPrefix/` prepended) |
| `links` related links (external URLs) | Optional | Related links |
| `key` idempotency key | Optional (default: kebab-case made from `title`) | frontmatter |
| `category` a classification key defined by the layout | Optional | frontmatter, path |
| `name` the name within the classification (for PARA, the project · area name; may also be passed as `project` · `area`) | Optional | frontmatter, path, top link |
| `domain` domain · topic (multiple allowed) | Optional | frontmatter, top link, tags |
| `related` related notes (list of keys or note names) | Optional | frontmatter, body |
| `status` the status of this record (note) — `active` · `done` | Optional (default `active`) | frontmatter `status`, hub list |
| `meta` object of arbitrary fields | Optional | `path` variable `{meta.<key>}`, frontmatter |

`reviews` items: `round` (1, 2 …), `reviewer` (tool · model), `verdict` (`approve` · `changes` · `comment`), `findings` (summary of the main findings — each finding with its handling `fixed` · `deferred` · `rejected` and the reason), `notCovered` (what the review did not cover).

`status: done` is a **completion-handling call** (a signal that the work is finished and the record is being saved) — write the note as `done` and send it to `archives` (§5). **If `status` is omitted**, a new note is `active`, and **an existing note (same `key`) keeps its existing `status` and location as they are** (do not turn `done` back into `active`). If `done` arrives again for a note that is already `done` and in `archives`, do not move it; only update its content. Turning `done` back into `active` and taking it out of `archives` is done **only when the user has explicitly stated it was marked complete by mistake** (§5 Reverting). It is not done automatically; a request arriving without such an explicit statement is left unchanged and reported. **Different work** in the same project · domain is not a revert but a new note.

`prs` is a list of **full PR URLs**. The idempotency search greps by URL or PR number (`pull/<number>`).

If a required item is empty, ask the user once, or fill it by summarizing from the current conversation. **Do not dump the whole conversation.** If an optional item is absent, omit that section. If `category` · `name` · `domain` are not passed, use `defaults`; if `path` still needs them, ask as in §3-2.

Note template (language per `language`; headings shown with their en values from the table below):

```markdown
---
title: <title>
key: <key>
date: <YYYY-MM-DD>
status: <active|done>
category: <category>
name: <name>
domain: [<domain>, ...]
related: [<[[note]]>, ...]
prs: [<PR URL>]
tags: [<tagPrefix>/done, <tagPrefix>/<domain>]
---
# <title>
[[<name>]] · [[<domain>]] ...
## What · Why
## Result
## Changes
## Verification
## Review
## Decisions · Rejected
## Open items · Follow-ups
## Participants · Tools
## Related notes · Links
```

**Top link line** (`[[<name>]] · [[<domain>]]`) links only to hub notes that exist. If only some exist, link only those; if none exist, omit the line **entirely** (no links without a target).

Section headings and fixed note lines (per `language`). Every heading and fixed line worklog writes into a note — and later matches or recomputes — is the value from this table in the column chosen by `language` (for a ko note, the ko value is what is written and matched). Elsewhere in this document they are shown by their en value (e.g. the hub's `## Records`, the `Status:` line).

| ko | en |
|---|---|
| 무엇을 · 왜 | What · Why |
| 결과 | Result |
| 변경 | Changes |
| 검증 | Verification |
| 리뷰 (only when `reviews` is present; a subheading per round, or a table) | Review |
| 결정과 기각한 안 | Decisions · Rejected |
| 미결 · 후속 | Open items · Follow-ups |
| 참여자 · 도구 | Participants · Tools |
| 관련 노트 · 링크 | Related notes · Links |
| 개요 (hub heading, project · area hub) | Overview |
| 설명 (hub heading, domain hub) | Description |
| 기록 (hub heading, the hub's record list) | Records |
| 갱신 (`## 갱신 <date>`, an update appended to an existing note, §5) | Updated (`## Updated <date>`) |
| 상태: (`상태: active\|done`, the per-section status line of a `daily` note, §5) | Status: (`Status: active\|done`) |

Omit frontmatter fields and sections that have no value. Wikilink · property formatting follows `backends/<name>.md`.

### Graph connections · hub notes

Connections are independent of the layout. Insert the top link and frontmatter so that notes with the same name · domain gather under one hub.

**Hub types**

| Type | Location | Contains | `status` |
|---|---|---|---|
| Project · area hub | `<name>.md` inside the folder in `path` that contains `{name}` — for PARA, `<category>/<name>/<name>.md` (if there is no `{name}`, `root/folder/<name>.md`). A project hub moves to `archives/<name>/<name>.md` once all its notes are `done`, so **when looking for a hub, check both `<category>/<name>/` and `archives/<name>/`** | Overview · status · list of individual notes (status per note) | **Yes** |
| Domain hub | For PARA, `<resources>/<domain>.md`; otherwise `root/folder/<domain>.md` | Topic description · collection of this domain's records | No |

If `layout.hubs.folder` is given, both go to `root/<hubs.folder>/<name>.md`. If the folder where a hub goes does not exist, create it after confirmation as in §3-5 (e.g. a `3-Resources/` being used for the first time).

**Hub properties** (project · area hubs)

| Property | Value |
|---|---|
| `title` | Name |
| `status` | `active` (at least one in-progress note) · `done` (project hubs only: all notes are `done` — change to `category: archives` and move to `archives`, §5 Completion handling). An area hub is an endless responsibility, so it never goes to `done`. `active` when the hub is first created. Any other value (e.g. `archived` set by the user) is left untouched, that hub is not updated, and it is reported |
| `category` | The category key of the folder the hub is in (`archives` once moved to `archives`) |
| `created` · `updated` | `YYYY-MM-DD`. `updated` is set to today whenever this skill modifies the hub (status · list change) |
| `domain` | Optional, list |
| `tags` | `[<tagPrefix>/hub]` |

**An individual note's `status`** is `active` · `done`. **Existing notes · hubs without `status` are treated as `active`.** Domain hubs have no status — only `title` · `created` · `updated` · `tags`.

**Hub body template** (language per `language`; below is en — headings from the table above)

```markdown
# <name>
<one-line overview>
## Overview
<what project · area this is for, and the end condition (project) or maintenance criterion (area)>
## Records
- <status> · <note link> — <one line>
```

`## Records` is one line per note of this hub (`active` first, then `done`). Each time a note is written or its `status` changes, add · fix that one line (update `updated`). The hub `status` · record lines are **recomputed from the notes' actual statuses on every call** (`active` if a new `active` record arrives; `done` + archived if all are `done`) — even if a hub write fails, the next call corrects it. Write them so links still hold when notes · hubs are moved to `archives` (backend document). A domain hub's `## Records` holds only links, without status.

A domain hub uses `## Description` instead of `## Overview`, and the same `## Records`. When first creating one, write only this minimal template and fill the overview with just one line (if unknown, from the summary the caller passed).

**Top link line of an individual note.** One line right under the title (`# <title>`): `[[<name>]] · [[<domain>]]` (backend notation). Link **only hubs that exist**; if none exist, omit the line entirely. If there are multiple domains, join them with `·`.

**Rules**
- If a hub **does not exist, do not create it automatically.** Ask the user "No hub note exists — create one?" and create it only with the template above after confirmation. If declined, do not write that link; keep only the frontmatter value. Hubs also follow §5's sensitive-information check (temporary file first) and no-overwrite rule as is.
- Do not create links without a target, except through the hub confirmation procedure. For `related` too, look up existing notes by `key` · name and link only when they exist.
- **Do not revive an archived hub for new work.** A hub is used once per project (piece of work). When a new `active` note (different work) arrives for a project · domain whose hub is in `archives/<name>/`, do not take that hub out or change it to `active`. Write the new note fresh, and if a new hub is needed, suggest to the user creating a new one (confirmation procedure above; if the name collides, ask what to do). Only when the user has **explicitly stated it was marked complete by mistake** is it taken out via §5 Reverting.
- When creating a new hub, fill `## Records` by **scanning the actual folders** (all notes under `<category>/<name>/` and `archives/<name>/`; notes without `status` are `active`). Do not list only the new note. Even if a scanned note's `status` looks wrong, do not fix it; report it.
- After creating a new hub, if existing notes of that `name` · `domain` lack the top link line, add it **only to notes the user points to** (insert just one line under the title; do not touch the body). Do not modify them in bulk.

### Date index (optional)

Notes stay where the layout (`preset`) puts them (for PARA, `<category>/<name>/`), and on top of that one more **date folder that cuts across projects** is layered, so "where did I do what on that day" can be seen as folders. For each piece of work, put **one short link file** in the date folder. It operates **only when `layout.dateIndex` is in the config**; if absent, skip this whole section (existing behavior unchanged). Note location · completion handling · hub rules do not change.

**Location.** `root/folder/<dateIndex.folder>/{year}/{month}/{day}/<filename>.md` (e.g. `Daily/2026/12/14/soom-track-rename.md`). `{year}`=YYYY `{month}`=MM `{day}`=DD; the date is the source note's frontmatter `date`. The file name is `{name}-{key}`, but `{key}` if `key` already starts with `<name>-`, and `{key}` if there is no `name`. Source note file names start with the date (`{date}-{key}`) and these do not, so they do not collide. In the rare case of a collision (a different key produces the same name, or the same name exists elsewhere in the vault), follow §5's duplicate-file-name rule; if it still collides, do not write; report it.

**Content.** Do not copy the source. Keep it short:

```markdown
---
kind: daily-index
title: <note title>
date: <YYYY-MM-DD>
name: <name>
status: <source's status>
source: <source note link>
tags: [<tagPrefix>/daily-index]
---
# <title>
[[<name>]]
<one-line summary: first line of the source's `What · Why` section, or title if absent>
[[<source note>]]
```

The `<name>` hub link only **when the hub exists** (same rule as the §4 top link line; if absent, drop the line). Link · property formatting follows the backend. **Do not include `key` · `prs` fields, and add `kind: daily-index`**, so that the idempotency search that finds notes by `key:` · PR, hub scanning, and date-index recomputation do not mistake this file for a note (every scan skips `kind: daily-index` files). The only things in the link file that point to the source are `source` and the body link.

**Automatic creation.** Having it turned on is itself the user's confirmation, so create and update without asking. Create missing `<dateIndex.folder>` · year · month · day folders and report it (an exception to §3-5's confirmation). Otherwise follow §5's write rules (temporary file · sensitive-information check · no overwriting) as is. For `daily` granularity, one link file per section (`source` is the date file, the summary is the section heading).

**When to update (idempotent).** Every time a note is newly written or updated, and every time its `status` changes or it is moved to `archives` (§5 Completion handling), recompute **that note's link file** from the source and bring it in line. If a link file for the same note already exists, do not create a new one (find it by file name and confirm by `source`). What gets fixed is only the `title` · `status` · `date` · `name` properties, the summary line, and the `source` link; anything else the user wrote is left untouched. **The source is authoritative**, so if the link file's `status` differs from the source (the user edited it by hand, or an update failed), fix it to match the source and report it. If the source has disappeared, or its `date` changed so it no longer matches the link file's date folder, do not delete or move the file; report it. The links are name-based wikilinks, so they stay valid when the note goes to `archives` (the markdown backend uses relative paths, so the backend document's link check also fixes this file). Even if an update fails, do not roll back the note; report it, and the next call corrects it.

**Initial fill · refill.** Notes that existed before it was turned on have no link files. When the user says "refill the date index", scan every note under `root/folder` whose frontmatter has `key` · `date` (including `archives`, excluding hubs · `kind: daily-index`), create missing link files, and bring existing ones in line by the rules above. Do not delete link files without a source (orphans); report them as a list. Unless it is this request, create link files only for newly written notes.

## 5. Safety · quality

- **Idempotency.** Before writing, look for an existing note in `root/folder` by frontmatter `key:` or by the PR URL · number in `prs:` (e.g. `grep -rl --include='*.md' 'pull/12' <root/folder>`; quote the pattern to avoid zsh glob errors). If one exists, do not create a new file; update that note. **If the input `status` is omitted or equal to the existing one, preserve the found file's current location and `status`** (even if it is in `archives`, update it in place; do not recompute the path and write anew). For `active` → `done`, §5 Completion handling takes precedence. `kind: daily-index` files are not notes; skip them. If the found note is `done` but, in a **supported PARA path** (the §5 Completion handling applicability condition), is not in `archives`, continue with §5 Completion handling (if the same key is in two places, ask per §5 Completion handling's duplicate rule). For `daily`, look for the date file on the `archives` side too.
- **No overwriting.** Update an existing note section by section, or append at the end as `## Updated <date>` (heading per the table). Do not touch parts the user wrote. If file names collide but the keys differ, write under a different name. Even if not at the same path, **if the same file name (name without `.md`) already exists elsewhere in the vault (`root`)** (name-based links become ambiguous), (`entry`) append `-<name>` to the end of the new file name to make it unique; if it still collides, do not write; report it. For `daily`, the date file name is how records are found, so do not add a suffix; if it collides, do not write; report it.
- **Write rules (all writes of notes · hubs — new files, property edits to existing files, moves).** Do not edit files directly; proceed in the following order. Never overwrite an existing file that could be user data (including ones that look like temporary names).
  1. **Pre-write check** (before reading · copying): the target does not exist (`[ ! -e ] && [ ! -L ]` — including broken links). Both the target's nearest existing parent folder and the **source file being read** (if any) have a `realpath` inside `root`, and there are no symlinks in their parent paths. The source is `[ -f ] && [ ! -L ]` (a regular file, not a link — `[ -f ]` alone follows links). If any one of these fails, **write nothing**, report it, and stop (when editing an existing file in place, the target must exist, but must be a regular file with a `realpath` inside `root`).
  2. **Exclusive creation of a temporary file**: create it inside the target folder with `mktemp "<folder>/.<filename>.XXXXXX"` (do not use a predictable fixed name; do not follow existing paths · links; if it cannot be created, do not overwrite; stop). Write the **finished version** into it (for an existing file, the original content + the changed parts). Only this temporary file is deleted on failure.
  3. **Verification**: the frontmatter is valid, and everything outside the parts meant to change (body · user text) is identical to the original (`diff`). The sensitive-information check is also done here. Keep a hash of the content to be installed.
  4. **Install**: confirm again that the target still does not exist, and place it with `mv -n`. **Confirm**: the temporary path is gone, the target is a regular file, and its hash equals the kept value (`mv -n` exits 0 even on collision, so do not trust it). When editing an existing file in place, confirm right before replacing that the original is the same as at step 2, then replace it with the temporary version via `mv` (a rename within the same folder).
  5. **On failure**, leave the original untouched, delete only the temporary file I created, report the reason, and stop. Calling again with the same `key` resumes from the beginning.
- **Sensitive-information check.** First write the note to a temporary file in the system temporary folder, scan that file, and only after it passes, move or copy it to the destination (delete the temporary file when done). What to check — token · key patterns (`sk-`, `ghp_`, `AKIA`, `Bearer `, `password=`, long hex/base64), personal paths (`/Users/<name>`, `/home/<name>` → to `~` or a repo-relative path), credentials in URLs. If something is caught, remove it, check again, then move.
- **Report.** When done, one line to the caller (or the user): **`Logged: <note path>`** (**`new`** | **`updated`**).

### Completion handling (PARA)

Finished notes are kept separately in `archives`. A project hub is moved to `archives` along with them once all its notes are `done`. How to revert something marked complete by mistake is under **Reverting** below.

**Applicability.** Applies only to layouts whose `path` **starts with `{category}/{name}/`** (the PARA preset default, including ones that only rename folders). For any other `path` (`{category}` · `{name}` in a different position, or absent), do no note · hub moves and no folder-scanning hub `status` determination; change **only that note's `status`**.

**When.** On a completion-handling call (`status: done`), or when the user says "this task is done". Do it **without asking** and report the result.

**Script first.** When the call only marks an existing note done (a `key`, nothing new to write), run `node <this skill's folder>/scripts/complete.mjs <key>` first. Exit 0 prints **`Logged: <note path> (updated)`**: done, report that line. Any other exit (1: wrote nothing, 2: stopped partway) gives the reason on one line: follow this section by hand. It covers only `para` · `entry` · obsidian/markdown and stops on anything it is unsure of, so exit 1 is the normal fallback, not an error. Script calls on one vault take turns (lock: `<root>/.worklog-complete.lock`).

**Archive path** = the note path with its first segment, the category folder, replaced by `categories.archives` (`projects/Billing/2026/a.md` → `4-Archives/Billing/2026/a.md`). Subfolders and the file name stay as they are.

**Procedure.** Follow the **write rules** above: **install at the archive path** the source (a modified version with `status: done` · `category: archives`) (if `archives/<name>/` does not exist, create it and report). A new `done` note is likewise written directly to the archive path under the same rules. **After** confirming the install, confirm the source is the same as when it was read, and delete it (if deletion fails, report it). **If the install was confirmed directly in this call and the source is the same as when read, delete the source. If the same key was already in two places when the call started (e.g. a previous call was interrupted after installing and before deleting), automatically delete neither**: report the two files' locations and their difference (a `diff` summary) and ask the user which to keep (if the contents are identical, only suggest deleting the source, and delete after confirmation). Then update the **link check** (backend document; even if it fails, do not roll back the note; report the broken links), the **date index** (if `dateIndex` exists, §4: bring that note's link file `status` in line), and the **hub** (if it exists, recompute that line in `## Records` and the `status` from the notes' actual statuses — read all notes under `<category>/<name>/` and `archives/<name>/`. Without `status`, `active`; for `daily`, `active` if any section is `active` or has no status line).

**Hub archiving.** If, in the computation above, all notes of a **project hub** (`category: projects`) are `done`, change the hub too to `status: done` · `category: archives` and move it to `archives/<name>/<name>.md` — the same **write rules** as for notes (delete the source after confirming the install; if the same file already exists, do not delete automatically; report it), and do a hub link check too (backend document). Area hubs are not moved. A hub already in `archives` is not revived for new work (except by Reverting).

**Repeat calls.** Even if `done` arrives again for a `done` note already in `archives`, do not move it, but **do the link check and hub computation again** (also look for links pointing to the previous path = the old location obtained by reversing the archive path).

**Reverting (marked complete by mistake).** Do it only when the caller **explicitly states that the user said it was marked complete by mistake** (including when the user requests it directly). Never do it automatically. **Different work** arriving for the same project · domain is not a revert — leave existing notes · hubs untouched and write a new note (and a new hub if needed). The targets are the note and its project hub: change the note (hub) to `status: active` · `category: <original category>` and move it to `<original category>/<name>/…` (`projects` · `areas`; if the original is unknown, ask). The method is the same as archiving, in reverse: the **write rules** (delete the source after confirming the install; if the same file already exists, do not delete automatically; report it), link check, and recomputing the hub `## Records` · `status`. For `daily`, set that section's status line to `active` and also revert the file to `active` and take it out.

**Edit scope (protecting user text).** In the note frontmatter, change only the two lines `status` · `category`. However, the **target part of links** broken by the move is changed to the new path, whether in frontmatter (`related`, etc.) or in the body (relative paths inside markdown `](…)`, wikilinks that use paths, relative-path strings). Do not touch body sentences · link text. The `daily` status line is also an exception that gets changed.

**`daily` layout (per section).** One file has sections for multiple keys, so `status` is also kept per section: the line right under `## [<key>] <title>` is the status line `Status: active|done` (per `language`, from the table). **An existing section without a status line is `active`**, and the line is added when that section is completed or touched. Completion handling creates **a single modified version** with that section's line changed to `done` and installs it under the write rules (if it fails, the source's section · file status both stay as they were). The file frontmatter `status` is **`done` only when all sections are `done`**, and the file is moved only then. If a new `active` section arrives for a date file already moved to `archives`, do not write it; report it (taking it out happens only on an explicit request under **Reverting** below).

## 6. Using it from another skill

At the completion step, call the worklog skill and pass the material per the §4 input contract. If there is no config file or the skill is not installed, the calling side skips it (recording is an optional feature).

## 7. Adding a backend

Read `backends/CONTRACT.md` and create one `backends/<name>.md`. Do not modify this SKILL.md.

# Graph connections · hub notes

Connections are independent of the layout. Insert the top link and frontmatter so that notes with the same name · domain gather under one hub.

**Hub types**

| Type | Location | Contains | `status` |
|---|---|---|---|
| Project · area hub | `<name>.md` inside the folder in `path` that contains `{name}` — for PARA, `<category>/<name>/<name>.md` (if there is no `{name}`, `root/folder/<name>.md`). A project hub moves to `archives/<name>/<name>.md` once all its notes are `done`, so **when looking for a hub, check both `<category>/<name>/` and `archives/<name>/`** | Overview · status · list of individual notes (status per note) | **Yes** |
| Domain hub | For PARA, `<resources>/<domain>.md`; otherwise `root/folder/<domain>.md` | Topic description · collection of this domain's records | No |

If `layout.hubs.folder` is given, both go to `root/<hubs.folder>/<name>.md`. If the folder where a hub goes does not exist, create it after confirmation as in `layout.md` rule 5 (e.g. a `3-Resources/` being used for the first time).

**Hub properties** (project · area hubs)

| Property | Value |
|---|---|
| `title` | Name |
| `status` | `active` (at least one in-progress note) · `done` (project hubs only: all notes are `done` — change to `category: archives` and move to `archives`, `completion.md`). An area hub is an endless responsibility, so it never goes to `done`. `active` when the hub is first created. Any other value (e.g. `archived` set by the user) is left untouched, that hub is not updated, and it is reported |
| `category` | The category key of the folder the hub is in (`archives` once moved to `archives`) |
| `created` · `updated` | `YYYY-MM-DD`. `updated` is set to today whenever this skill modifies the hub (status · list change) |
| `domain` | Optional, list |
| `tags` | `[<tagPrefix>/hub]` |

**An individual note's `status`** is `active` · `done`. **Existing notes · hubs without `status` are treated as `active`.** Domain hubs have no status — only `title` · `created` · `updated` · `tags`.

**Hub body template** (language per `language`; below is en — headings from the table in `note.md`)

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
- If a hub **does not exist, do not create it automatically.** Ask the user "No hub note exists — create one?" and create it only with the template above after confirmation. If declined, do not write that link; keep only the frontmatter value. Ask about a missing **domain** hub only when the user named that domain in this request; for any other (decided by worklog, passed by a skill, from `defaults`), write the value and tag and ask nothing. Hubs also follow `safety.md`'s sensitive-information check (temporary file first) and no-overwrite rule as is.
- Do not create links without a target, except through the hub confirmation procedure. For `related` too, look up existing notes by `key` · name and link only when they exist.
- **Do not revive an archived hub for new work.** A hub is used once per project (piece of work). When a new `active` note (different work) arrives for a project · domain whose hub is in `archives/<name>/`, do not take that hub out or change it to `active`. Write the new note fresh, and if a new hub is needed, suggest to the user creating a new one (confirmation procedure above; if the name collides, ask what to do). Only when the user has **explicitly stated it was marked complete by mistake** is it taken out via `completion.md` Reverting.
- When creating a new hub, fill `## Records` by **scanning the actual folders** (all notes under `<category>/<name>/` and `archives/<name>/`; notes without `status` are `active`). Do not list only the new note. Even if a scanned note's `status` looks wrong, do not fix it; report it.
- After creating a new hub, if existing notes of that `name` · `domain` lack the top link line, add it **only to notes the user points to** (insert just one line under the title; do not touch the body). Do not modify them in bulk.

Hub `title` · `category` · `name` · `domain` values are quoted as in `note.md` (**Quoting**).

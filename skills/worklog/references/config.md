# Config

## Reading the config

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
| `layout` | Classification · placement rules (`layout.md`). If absent, `flat` + `entry` | flat · entry |
| `defaults` | Default values for `category` · `name` · `domain` when the caller does not pass them | none |
| `layout.dateIndex` | Turns on the date index: `{ "folder": "Daily" }` — leaves notes where they are and puts a link file per task in `<folder>/year/month/day/`, building a by-date view that cuts across projects (`date-index.md`). Turning it on is itself the user's confirmation | off |

Only `backend` · `root` are required; everything else can be omitted (the defaults in the table apply). Minimal config:

```json
{ "backend": "markdown", "root": "~/Documents/Notes" }
```

- Paths expand only a leading `~` and `$VAR` · `${VAR}` (no other shell expansion). If the expanded result is not an absolute path, stop and ask.
- Do not put any specific person's paths in the code or this document. Paths always come only from the config.
- If there is no `backends/<name>.md` matching `backend`, do not write the record; report it.

## First-time setup (when there is no config file)

Do not write the record. Ask the user ordinary questions: which document app (obsidian · markdown folder), `root`, subfolder, language, and **how to classify and store notes** (PARA · date folders · flat in one folder · custom definition; a date index can optionally be added to PARA). Show the default config for the chosen preset (`layout.md`), get confirmation, then create the config file (`mkdir -p` only the config file's parent folder). Use only values the user stated — do not decide defaults on their behalf or fill anything in by guessing.

**When another session calls on the user's behalf.** If the caller explicitly includes **`approvedBy: user`** and the values the user decided (a `firstSetup` object: `backend` · `root` · optional keys) in the input, write the config file with those values without asking, and state the written values verbatim in the report. Without that explicit input, ask the user directly. Approval covers only values the user actually stated — the caller must not fabricate user approval and pass it along.

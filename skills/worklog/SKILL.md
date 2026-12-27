---
name: worklog
description: Saves a record of finished work (what was done and why · result · outcome · changes (PR/commit/file) · verification · decisions and rejected options · open items · participating tools · date) as a note in the document app the user configured (obsidian · a plain markdown folder; other apps are supported by adding a file under backends/). Save location · file name · language · tags are set by a single per-user config file (~/.config/worklog/config.json). If there is no config, it writes nothing and first asks where to save. With a PARA layout, notes carry a status (active · done) and finished notes are moved to Archives. Use when the user says "leave a work record", "worklog", "write a retrospective note", or when another skill calls it at its work-completion step.
hooks:
  PostToolUse:
    - matcher: "Bash"
      hooks:
        - type: command
          command: 'for f in "${CLAUDE_PLUGIN_ROOT}/scripts/qmd-refresh.sh" "${CLAUDE_PLUGIN_ROOT}/skills/worklog/scripts/qmd-refresh.sh"; do [ -f "$f" ] && exec sh "$f"; done; exit 0'
          timeout: 10
---

# worklog — work record

Text in **`bold code`** is a fixed token: write it exactly as shown, never translate or reword it. Only the `<angle-bracket>` placeholders inside a token are filled in (a path, key, reason, time or number); the rest stays exact. Where several tokens are listed as alternatives separated by `|`, write exactly one of them. Code inside an ordinary bold sentence is not a token. Everything else said to the user or another session (questions, confirmations, reports) is a template: write it in the user's language. The note itself is separate: its section headings and other note text follow the config `language` (`references/note.md`).

## Marking a note done — do this first

When the call only marks an existing note done (a `key` and `status: done`, nothing new to write), run:

```bash
node "${CLAUDE_PLUGIN_ROOT}/skills/worklog/scripts/complete.mjs" <key>
```

If `CLAUDE_PLUGIN_ROOT` is unset or that file is missing (a copied skill, Codex, other agents), use `scripts/complete.mjs` in the folder that holds this SKILL.md. A `Cannot find module` error means the path was wrong, not exit 1: rerun with that path.

- **Exit 0** prints **`Logged: <note path> (updated)`**. Report that line and stop. Read nothing else.
- **Exit 1** (wrote nothing) or **exit 2** (stopped partway) prints the reason on one line. Finish by hand: read the first row of the table below plus `references/completion.md` (and `hubs.md` · `date-index.md` when their rows apply); for exit 2, calling with the same `key` recomputes from the notes. The script covers only `para` · `entry` · obsidian/markdown and stops on anything it is unsure of, so exit 1 is the normal fallback, not an error.
- Script calls on one vault take turns (lock: `<root>/.worklog-complete.lock`).

## Everything else

Saves one piece of work as one note in a document app. It is a **local record for the user**, not external publishing. However, an external-service backend (Notion, etc.) is the same as publishing, so it needs user confirmation (`backends/CONTRACT.md`). It does not depend on any particular skill — the user calls it directly, or another skill calls it at its completion step (e.g. an orchestration skill calls it when a task is done).

The rules live in `references/` (paths in them such as `backends/<name>.md` are relative to this skill's folder). Read only what the call needs:

| Call | Read |
|---|---|
| Any write (new note, update, completion by hand) | `references/config.md` (no config → its first-time setup, write nothing), `references/layout.md`, `references/note.md`, `references/safety.md`, and `backends/<backend>.md` |
| The note has a `name` or `domain` (top link line, hub `## Records`, creating a hub) | + `references/hubs.md` |
| `layout.dateIndex` is in the config, or "refill the date index" | + `references/date-index.md` |
| `status: done`, "this task is done", or reverting a mistaken completion | + `references/completion.md` |

## Using it from another skill

At the completion step, call the worklog skill and pass the material per the input contract (`references/note.md`). To mark a note done, pass only its `key` with `status: done`. If there is no config file or the skill is not installed, the calling side skips it (recording is an optional feature).

## Adding a backend

Read `backends/CONTRACT.md` and create one `backends/<name>.md`. Do not modify this SKILL.md or `references/`.

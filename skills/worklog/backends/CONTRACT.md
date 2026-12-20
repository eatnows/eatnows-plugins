# Backend contract

Add a new document app as a single file, `backends/<name>.md` (the config's `backend` value = the file name). No implementation code is needed — this file is the instructions given to the agent.

## Input received
The config (`root` · `folder` · `language` · `tagPrefix` · `layout` · `defaults`; app-specific values go in an `options` object), and the note data: the entire input contract in `references/note.md` (including `category` · `name` · `domain` · `related` · `meta`). The path is computed by `references/layout.md` and handed over, so the backend does not compute it — it only translates it for the app.

## What the file must contain
1. **Location rules** — where the note is created (path · database · parent page, etc.) and what `root` · `folder` mean.
2. **Format rules** — the app-specific representation of properties · tags · links · PR links.
2-1. **Layout · link representation** — how the path (folder hierarchy) decided by `references/layout.md` is represented in the app (folder · parent page · database property), and how `category` · `name` · `domain` · `related` and hub-note links are expressed with the app's link · relation features. If something cannot be expressed, write only the parts that can and state that fact.
2-2. **Completion handling** — how to confirm that links still hold after moving a finished note to `archives` (for name-based links, check for duplicate names; for path links, update them). An app that is not a file system translates "moving" into the app's own mechanism (changing the parent page · a property); if there is none, state that only `status` is changed.
3. **Finding** — how to find an existing note by key · PR number (the basis of idempotency).
4. **Writing · updating** — creating new / updating · appending sections of an existing note. No overwriting.
5. **Tools used for writing** — if not a file system, the names and call shapes of the MCP tools · CLIs the agent will use (if a tool is missing, do not write the record; report it).
6. **Returning the result** — the one line to put in the final report (path or URL).

## Must be followed
- **External services** (backends that go out over the network, such as Notion · Confluence · Google Docs) must show the target (workspace · page · visibility) and a summary of the content before writing, and get **user confirmation**. Only local-file backends write without confirmation.
- Do not put credentials in the config file (use the app's MCP · CLI login).
- Idempotency · no overwriting · sensitive-information check: `references/safety.md` applies to every backend.
- For apps with limited formatting, such as Apple Notes, write only the parts that can be written and state that fact in the file.

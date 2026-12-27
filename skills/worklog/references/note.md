# Input contract

The caller (a skill or the user) passes these.

| Item | | Location in note |
|---|---|---|
| `title` title | Required | Title |
| `summary` what · why | Required | What · Why |
| `result` result | Required | Result |
| `outcome` outcome — what got better, by kind | Optional (default: from the conversation, **Outcome** below) | Impact |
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
| `domain` product area(s) the work is in (multiple allowed) | Optional (default: worklog decides, **Domain** below) | frontmatter, top link, tags |
| `related` related notes (list of keys or note names) | Optional | frontmatter, body |
| `status` the status of this record (note) — `active` · `done` | Optional (default `active`) | frontmatter `status`, hub list |
| `meta` object of arbitrary fields | Optional | `path` variable `{meta.<key>}`, frontmatter |

`reviews` items: `round` (1, 2 …), `reviewer` (tool · model), `verdict` (`approve` · `changes` · `comment`), `findings` (summary of the main findings — each finding with its handling `fixed` · `deferred` · `rejected` and the reason), `notCovered` (what the review did not cover).

`status: done` is a **completion-handling call** (a signal that the work is finished and the record is being saved) — write the note as `done` and send it to `archives` (`completion.md`). **If `status` is omitted**, a new note is `active`, and **an existing note (same `key`) keeps its existing `status` and location as they are** (do not turn `done` back into `active`). If `done` arrives again for a note that is already `done` and in `archives`, do not move it; only update its content. Turning `done` back into `active` and taking it out of `archives` is done **only when the user has explicitly stated it was marked complete by mistake** (`completion.md` Reverting). It is not done automatically; a request arriving without such an explicit statement is left unchanged and reported. **Different work** in the same project · domain is not a revert but a new note.

**Outcome.** `result` is what was made; `outcome` is what got better because of it: one `- <kind>: before → after` line per gain (one sentence for knowledge or a decision with no before), in the note's `language`, biggest first, usually 1–4 lines. To find gains, ask who is better off. The kinds are examples, not a fixed list; reuse a name other notes use.
1. The user — behavior, data protection, convenience (steps), quality, support range (OS · languages · file formats), accessibility, guidance.
2. Safety over time — stability (failures), security · privacy, compatibility, recovery.
3. Developers · operators — speed, size, cost (money · tokens · time), structure, build/test time, mistake prevention, automation, diagnosis, fewer dependencies.
4. Decisions · knowledge — what was found out, what was saved by deciding not to do it, groundwork that enables the next task, business effect (add it to the note once measured). Research with no code counts too.

Write only what applies and never invent. Any number must be measured; speed, size and cost need before and after measured under the same conditions, saying briefly how. Otherwise no number, and an unmeasured effect is marked expected (ko `예상`). Structure is a checkable fact (places to edit 3 → 1), not "cleaner". If the caller passes none, fill it from the conversation; omit the section when there is nothing to say (a typo fix). An update that rewrites a note's content may add it; other notes are not backfilled.

`prs` is a list of **full PR URLs**. The idempotency search greps by URL or PR number (`pull/<number>`).

If a required item is empty, ask the user once, or fill it by summarizing from the current conversation. **Do not dump the whole conversation.** If an optional item is absent, omit that section. If `category` · `name` · `domain` are not passed, use `defaults`; if `path` still needs `category` · `name`, ask as in `layout.md` rule 2.

**Domain.** Every note gets a `domain`; when neither the caller nor `defaults` gives one, decide it from the work without asking.
- A domain is an area of the product (`studio`, `idea`, `ai`, `setting`), not a language or technology. With several, the main one goes first: `["studio", "ai"]`.
- Do not split names. If the user or project has set a list, pick from it. Otherwise reuse a domain that existing notes of the same `name` use (of all notes when there is no `name`), and coin a new one only when none fits (spelled as other notes spell it, if any do), saying so in the report. This also covers a domain another skill picked from the work (`settings` becomes the `setting` in use); one the user named stays as is.
- To see what is in use, read frontmatter only (file backends). This counts each `name` | `domain` pair:
  ```bash
  find <root/folder>/ -name '*.md' -exec awk 'FNR==1{fm=($0=="---");n=d="";l=0;next} !fm{next} $0=="---"{fm=0;if(d!="")print n" | "d;next} /^name:/{n=$0} /^domain:/{d=$0;l=1;next} l&&/^[ \t]*-/{d=d" "$0;next} {l=0}' {} + | sort | uniq -c
  ```
- When updating the content of a note that has no `domain`, add it and its tags. A note that has one keeps it unless the caller passes another (a `daily` file collects the domains of all its sections). A status-only completion does not touch it, and other notes are not backfilled.

Note template (language per `language`; headings shown with their en values from the table below):

```markdown
---
title: "<title>"
key: <key>
date: <YYYY-MM-DD>
status: <active|done>
category: "<category>"
name: "<name>"
domain: ["<domain>", ...]
related: ["[[<note>]]", ...]
prs: [<PR URL>]
tags: ["<tagPrefix>/done", "<tagPrefix>/<domain>"]
---
# <title>
[[<name>]] · [[<domain>]] ...
## What · Why
## Result
## Impact
## Changes
## Verification
## Review
## Decisions · Rejected
## Open items · Follow-ups
## Participants · Tools
## Related notes · Links
```

**Quoting.** Every frontmatter value that comes from user text (`title` · `category` · `name` · `domain`, and the `tags` entries built from them; hub `title` too) is written in double quotes, with `\` as `\\` and `"` as `\"`. Collapse newlines to a single line. An unquoted `title: a: b` is invalid YAML and breaks the properties. `date` · `status` · `key` (kebab-case) stay bare. Read existing notes in either form (quoted or bare); when worklog rewrites a `title` · `name`, it writes the quoted form.

**Top link line** (`[[<name>]] · [[<domain>]]`) links only to hub notes that exist. If only some exist, link only those; if none exist, omit the line **entirely** (no links without a target).

Section headings and fixed note lines (per `language`). Every heading and fixed line worklog writes into a note — and later matches or recomputes — is the value from this table in the column chosen by `language` (for a ko note, the ko value is what is written and matched). Elsewhere in these references they are shown by their en value (e.g. the hub's `## Records`, the `Status:` line).

| ko | en |
|---|---|
| 무엇을 · 왜 | What · Why |
| 결과 | Result |
| 성과 | Impact |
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
| 갱신 (`## 갱신 <date>`, an update appended to an existing note, `safety.md` No overwriting) | Updated (`## Updated <date>`) |
| 상태: (`상태: active\|done`, the per-section status line of a `daily` note, `completion.md`) | Status: (`Status: active\|done`) |

Omit frontmatter fields and sections that have no value. Wikilink · property formatting follows `backends/<name>.md`.

---
name: worklog
description: 끝난 작업의 기록(무엇을 왜 했나 · 결과 · 변경(PR/커밋/파일) · 검증 · 결정과 기각한 안 · 미결 · 참여 도구 · 날짜)을 사용자가 설정한 문서 앱(obsidian · 일반 markdown 폴더, 그 밖의 앱은 backends/ 에 파일을 추가해 확장)에 노트로 남긴다. 저장 위치 · 파일명 · 언어 · 태그는 사용자별 설정 파일 하나(~/.config/worklog/config.json)로 정한다. 설정이 없으면 기록하지 않고 먼저 어디에 남길지 묻는다. PARA 레이아웃이면 노트의 상태(active · done)를 두고 끝난 노트를 Archives 로 옮긴다. 사용자가 "작업 기록 남겨줘", "worklog", "회고 노트 써줘" 라고 하거나 다른 skill 이 작업 완료 단계에서 호출할 때 사용한다.
hooks:
  PostToolUse:
    - matcher: "Bash"
      hooks:
        - type: command
          command: 'for f in "${CLAUDE_PLUGIN_ROOT}/scripts/qmd-refresh.sh" "${CLAUDE_PLUGIN_ROOT}/skills/worklog/scripts/qmd-refresh.sh"; do [ -f "$f" ] && exec sh "$f"; done; exit 0'
          timeout: 10
---

# worklog — 작업 기록

작업 하나를 문서 앱에 노트 한 개로 남긴다. **사용자 로컬 기록**이지 외부 게시가 아니다. 단, 외부 서비스 백엔드(Notion 등)는 게시와 같으므로 사용자 확인이 필요하다(`backends/CONTRACT.md`). 특정 skill 에 의존하지 않는다 — 사용자가 직접 부르거나, 다른 skill 이 완료 단계에서 부른다(예: 오케스트레이션 skill 이 작업 완료 때 호출).

## 1. 설정 읽기

위치(앞이 우선): 환경변수 `WORKLOG_CONFIG` → `$XDG_CONFIG_HOME/worklog/config.json` → `~/.config/worklog/config.json`.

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

| 키 | 뜻 | 기본 |
|---|---|---|
| `backend` | `backends/<이름>.md` 의 이름. 지금은 `obsidian` · `markdown` | **필수** |
| `root` | 노트의 최상위 폴더 — obsidian 이면 볼트 경로 | **필수** |
| `folder` | `root` 안의 하위 폴더. 아래 `path` 의 앞에 붙는다(없으면 `root` 바로 아래) | `""` |
| `language` | 노트 본문 언어 `ko` · `en` | `ko` |
| `tagPrefix` | 태그 접두사(`worklog` → `worklog/done`). 빈 문자열이면 접두사 없음 | `worklog` |
| `layout` | 분류 · 배치 기준(§3). 없으면 `flat` + `entry` | flat · entry |
| `defaults` | 호출자가 안 넘긴 `category` · `name` · `domain` 의 기본값 | 없음 |
| `layout.dateIndex` | 날짜 인덱스를 켠다: `{ "folder": "Daily" }` — 노트는 그대로 두고, 작업마다 링크 파일을 `<folder>/연/월/일/` 에 둬 프로젝트를 가로지르는 날짜별 보기를 만든다(§4 날짜 인덱스). 켜는 것 자체가 사용자 확인이다 | 꺼짐 |

필수는 `backend` · `root` 둘뿐이고 나머지는 모두 생략할 수 있다(표의 기본값 적용). 최소 설정:

```json
{ "backend": "markdown", "root": "~/Documents/Notes" }
```

- 경로는 앞의 `~` 와 `$VAR` · `${VAR}` 만 펼친다(그 밖의 셸 확장 없음). 펼친 결과가 절대경로가 아니면 중단하고 묻는다.
- 코드와 이 문서에는 특정인의 경로를 두지 않는다. 경로는 항상 설정에서만 온다.
- `backend` 에 해당하는 `backends/<이름>.md` 가 없으면 기록하지 않고 알린다.

## 2. 첫 설정 (설정 파일이 없을 때)

기록을 쓰지 않는다. 사용자에게 일반 질문으로 묻는다: 어떤 문서 앱(obsidian · markdown 폴더)인지, `root`, 하위 폴더, 언어, 그리고 **어떻게 분류해서 저장할지**(PARA · 날짜 폴더 · 한 폴더에 평평하게 · 직접 정의; PARA 에는 날짜 인덱스를 선택으로 더할 수 있다). 고른 프리셋의 기본 설정(§3)을 보여 주고 확인받은 뒤 설정 파일을 만든다(설정 파일의 상위 폴더만 `mkdir -p`). 값은 사용자가 말한 것만 쓴다 — 기본값을 대신 정하거나 추측해서 채우지 않는다.

**다른 세션이 대신 호출한 경우.** 호출자가 입력에 `approvedBy: user` 와 사용자가 정한 값(`firstSetup` 객체: `backend` · `root` · 선택 키)을 명시하면 질문 없이 그 값으로 설정 파일을 쓰고, 쓴 값을 보고에 그대로 적는다. 명시가 없으면 사용자에게 직접 묻는다. 승인은 사용자가 실제로 말한 값만 — 호출자는 사용자 승인을 꾸며서 넘기면 안 된다.

## 3. 레이아웃과 저장 위치

분류 · 배치 기준은 **사용자가 정한다.** PARA 는 프리셋 중 하나일 뿐이다.

| `preset` | `categories` 기본 | `path` 기본 |
|---|---|---|
| `para` | `projects:1-Projects` `areas:2-Areas` `resources:3-Resources` `archives:4-Archives` | `{category}/{name}/{date}-{key}.md` |
| `date` | 없음 | `{year}/{month}/{date}-{key}.md` |
| `flat` | 없음 | `{date}-{key}.md` |
| `custom` | 사용자가 키 · 폴더 이름을 정의 | 사용자가 정의(필수) |

프리셋 값은 `categories` · `path` 로 덮어쓸 수 있다(폴더 이름 변경 등).

**PARA 의 뜻 (`para` 프리셋)**

| category | 뜻 | 상태(`status`) |
|---|---|---|
| `projects` | **끝이 있는** 목표 · 일(릴리스, 이전 작업, 한 번에 끝나는 기능). 진행 중인 노트가 있다 | 있다 |
| `areas` | **끝없이 유지하는** 책임 영역(운영, 건강, 재무). 진행 중인 노트가 있다 | 있다 |
| `resources` | 주제 · 참고 자료. 도메인 허브가 여기 산다 | 없다 |
| `archives` | 끝났거나 쉬는 것. 끝난(`done`) 노트가 `archives/<name>/` 에 모인다(§5 완료 처리) | `done` |

**category 를 정하는 순서** (앞이 우선): ① 호출자가 넘긴 `category` → ② `defaults.category` → ③ `projects` · `areas` 에 같은 `name` 의 폴더가 이미 있는 category → ④ 위가 다 없으면 **묻는다.** 정한 category 가 아닌 쪽(`projects` ↔ `areas`)에 같은 `name` 의 폴더나 허브가 이미 있으면 **쓰기 전에 묻는다**(같은 이름이 두 곳에 갈라지지 않게). `archives/<name>/` 폴더는 노트 하나만 끝나도 생기므로 이 판단의 근거가 아니다.
묻을 때는 "끝이 있는 일이면 `projects`, 계속 유지하는 일이면 `areas`" 를 기준으로 제안한다. 새 기록을 `resources` · `archives` 에 곧바로 쓰지 않는다 — 사용자가 명시했을 때만(완료 처리의 이동은 §5). 조용히 추측해서 채우지 않는다.

**`path` 변수:** `{date}`(YYYY-MM-DD) `{year}` `{month}` `{day}` `{key}` `{title}` `{category}`(입력 category 키에 대응하는 폴더 이름) `{name}` `{project}` `{area}`(둘 다 `{name}` 의 별칭) `{domain}`(첫 도메인) `{meta.<키>}`(입력 `meta`).

**계산 규칙**
1. 노트 경로 = `root` / `folder` / `path`. 변수에 들어가는 값은 먼저 정리한다 — `/ \ : * ? " < > | # ^ [ ]` 를 지우고, 앞뒤 공백을 자르고, 연속 공백을 하나로(공백은 유지), `.` · `..` 만 남으면 오류. 링크 대상 이름(그래프 절)도 같은 규칙이다.
2. **모르는 변수, 또는 값이 비어 있는 변수는 오류**다. 빈 문자열로 조용히 쓰지 않는다. 멈추고 사용자에게 묻는다(`defaults` 로 채울 수 있으면 채운다). 입력 `category` 가 `categories` 에 없는 키여도 멈추고 묻는다(`para` 프리셋은 `project` → `projects` 처럼 단수도 받는다).
3. **경로 이탈 방지.** 계산한 경로가 절대경로이거나 `..` 세그먼트를 포함하거나, 정규화한 결과(존재하는 가장 가까운 상위 폴더는 심볼릭 링크를 푼 실제 경로로)가 `root` 의 실제 경로 밖이면 쓰지 않고 중단한다.
4. `granularity: daily` 면 `path` 의 마지막 파일명을 `{date}.md` 로 바꾸고, 같은 날의 기록을 그 노트 끝에 `## [<key>] <title>` 섹션으로 덧붙인다(내부 제목은 한 단계 낮춘다). 멱등 키는 이 섹션 제목의 `[<key>]` 다. `entry`(기본)는 기록 하나 = 노트 하나. **`daily` 의 `status` 는 섹션 단위다**(§5 완료 처리).
5. **폴더 확인.** 계산한 폴더가 **없으면 만들지 않는다.** 경로를 보여 주고 사용자 확인(오타 방지)을 받은 뒤에만 `mkdir -p`. `root` 자체가 없으면 만들지 않고 설정 오류로 알린다. obsidian 이면 `root/.obsidian` 도 본다(없으면 볼트가 아닐 수 있으니 같이 확인).

**경로 계산 예시** (`root` = `~/Notes`, `folder` = `Worklog`, 날짜 2026-12-13, key=`fix-tax`)

| 설정 · 입력 | 결과 |
|---|---|
| `para`, category=`projects`, name=`Billing` | `~/Notes/Worklog/1-Projects/Billing/2026-12-13-fix-tax.md` |
| `date` | `~/Notes/Worklog/2026/12/2026-12-13-fix-tax.md` |
| `flat`(기본) | `~/Notes/Worklog/2026-12-13-fix-tax.md` |
| `para`, `daily`, category=`areas`, name=`Health` | `~/Notes/Worklog/2-Areas/Health/2026-12-13.md` (섹션 추가) |
| `dateIndex.folder`=`Daily`, name=`Billing`, key=`fix-tax`, 위 `para` 노트 | 링크 파일 `~/Notes/Worklog/Daily/2026/12/13/Billing-fix-tax.md` (노트는 그대로 `1-Projects/Billing/…`) |
| `custom`, path=`{domain}/{meta.sprint}/{date}-{key}.md`, domain=`backend`, meta.sprint=`s12` | `~/Notes/Worklog/backend/s12/2026-12-13-fix-tax.md` |
| `para`, name 없음, `defaults.name` 없음 | 오류 — `{name}` 값이 비어 있다, 사용자에게 묻는다 |
| `path` 에 `{foo}` | 오류 — 모르는 변수 |
| `path` = `../x/{key}.md` 또는 심볼릭 링크가 `root` 밖을 가리킴 | 중단 — `root` 밖 |

## 4. 입력 계약

호출자(skill 이든 사용자든)가 넘긴다.

| 항목 | | 노트 위치 |
|---|---|---|
| `title` 제목 | 필수 | 제목 |
| `summary` 무엇을 · 왜 | 필수 | 무엇을 · 왜 |
| `result` 결과 | 필수 | 결과 |
| `changes` 변경 — PR · 커밋 · 파일 | 선택 | 변경 |
| `verification` 검증 — 돌린 것 / 못 돌린 것 | 선택 | 검증 |
| `decisions` 결정과 기각한 안 | 선택 | 결정과 기각한 안 |
| `followups` 미결 · 후속 | 선택 | 미결 · 후속 |
| `participants` 참여자 · 도구 요약 | 선택 | 참여자 · 도구 |
| `reviews` 코드 리뷰나 검토 결과 — 항목 배열(아래) | 선택 | 리뷰 |
| `date` | 선택(기본 오늘) | frontmatter |
| `tags` | 선택 | frontmatter (`tagPrefix/` 붙임) |
| `links` 관련 링크(외부 URL) | 선택 | 관련 링크 |
| `key` 멱등 키 | 선택(기본 `title` 에서 만든 kebab-case) | frontmatter |
| `category` 레이아웃이 정의한 분류 키 | 선택 | frontmatter, 경로 |
| `name` 분류 안의 이름(PARA 면 프로젝트 · 영역 이름. `project` · `area` 로 넘겨도 됨) | 선택 | frontmatter, 경로, 상단 링크 |
| `domain` 도메인 · 주제(여럿 가능) | 선택 | frontmatter, 상단 링크, 태그 |
| `related` 관련 노트(key 또는 노트 이름 목록) | 선택 | frontmatter, 본문 |
| `status` 이 기록(노트)의 상태 — `active` · `done` | 선택(기본 `active`) | frontmatter `status`, 허브 목록 |
| `meta` 임의 필드 객체 | 선택 | `path` 변수 `{meta.<키>}`, frontmatter |

`reviews` 항목: `round`(1, 2 …), `reviewer`(도구 · 모델), `verdict`(`approve` · `changes` · `comment`), `findings`(주요 지적 요약 — 각 지적에 처리 `fixed` · `deferred` · `rejected` 와 이유), `notCovered`(검토가 다루지 못한 것).

`status: done` 은 **완료 처리 호출**(작업이 끝나 기록을 남긴다는 신호)이다 — 노트를 `done` 으로 쓰고 `archives` 로 보낸다(§5). **`status` 를 생략하면** 새 노트는 `active`, **이미 있는 노트(같은 `key`)는 기존 `status` 와 위치를 그대로 둔다**(`done` 을 `active` 로 되돌리지 않는다). 이미 `done` 이고 `archives` 에 있는 노트에 `done` 이 다시 오면 이동하지 않고 내용만 갱신한다. `done` → `active` 로 되돌리고 `archives` 에서 꺼내는 일은 **사용자가 잘못 완료 처리했다고 명시한 경우에만** 한다(§5 되돌리기). 자동으로는 하지 않고, 그런 명시 없이 온 요청은 바꾸지 않고 알린다. 같은 프로젝트 · 도메인의 **다른 작업**은 되돌리기가 아니라 새 노트다.

`prs` 는 PR **전체 URL** 목록이다. 멱등 검색은 URL 또는 PR 번호(`pull/<번호>`)로 grep 한다.

필수 항목이 비면 사용자에게 한 번 묻거나, 현재 대화에서 요약해 채운다. **대화 전체를 덤프하지 않는다.** 선택 항목이 없으면 그 섹션은 생략한다. `category` · `name` · `domain` 은 안 넘기면 `defaults` 를 쓰고, 그래도 `path` 에 필요하면 §3-2 대로 묻는다.

노트 틀(언어는 `language`):

```markdown
---
title: <title>
key: <key>
date: <YYYY-MM-DD>
status: <active|done>
category: <category>
name: <name>
domain: [<domain>, ...]
related: [<[[노트]]>, ...]
prs: [<PR URL>]
tags: [<tagPrefix>/done, <tagPrefix>/<domain>]
---
# <title>
[[<name>]] · [[<domain>]] ...
## 무엇을 · 왜
## 결과
## 변경
## 검증
## 리뷰
## 결정과 기각한 안
## 미결 · 후속
## 참여자 · 도구
## 관련 노트 · 링크
```

**상단 링크 줄**(`[[<name>]] · [[<domain>]]`)은 허브 노트가 있는 것만 링크한다. 일부만 있으면 있는 것만, 하나도 없으면 줄을 **통째로 생략**한다(대상 없는 링크 금지).

섹션 제목(`language` 에 따라):

| ko | en |
|---|---|
| 무엇을 · 왜 | What · Why |
| 결과 | Result |
| 변경 | Changes |
| 검증 | Verification |
| 리뷰 (`reviews` 가 있을 때만; 라운드별 소제목 또는 표) | Review |
| 결정과 기각한 안 | Decisions · Rejected |
| 미결 · 후속 | Open items · Follow-ups |
| 참여자 · 도구 | Participants · Tools |
| 관련 노트 · 링크 | Related notes · Links |

값이 없는 frontmatter 필드와 섹션은 생략한다. 위키링크 · 속성 서식은 `backends/<이름>.md` 를 따른다.

### 그래프 연결 · 허브 노트

연결은 레이아웃과 독립이다. 같은 이름 · 도메인의 노트가 한 허브로 모이게 상단 링크와 frontmatter 를 넣는다.

**허브 종류**

| 종류 | 위치 | 담는 것 | `status` |
|---|---|---|---|
| 프로젝트 · 영역 허브 | `path` 에서 `{name}` 이 든 폴더 안 `<이름>.md` — PARA 면 `<category>/<name>/<name>.md` (`{name}` 이 없으면 `root/folder/<이름>.md`). 프로젝트 허브는 노트가 모두 `done` 이 되면 `archives/<name>/<name>.md` 로 옮겨 가므로 **허브를 찾을 때는 `<category>/<name>/` 와 `archives/<name>/` 둘 다 본다** | 개요 · 상태 · 개별 노트 목록(노트별 상태) | **있다** |
| 도메인 허브 | PARA 면 `<resources>/<도메인>.md`, 그 밖에는 `root/folder/<도메인>.md` | 주제 설명 · 이 도메인의 기록 모음 | 없다 |

`layout.hubs.folder` 를 주면 둘 다 `root/<hubs.folder>/<이름>.md` 로 한다. 허브가 놓일 폴더가 없으면 §3-5 대로 확인 후 만든다(예: 처음 쓰는 `3-Resources/`).

**허브 속성** (프로젝트 · 영역 허브)

| 속성 | 값 |
|---|---|
| `title` | 이름 |
| `status` | `active`(진행 중 노트가 하나라도 있음) · `done`(프로젝트 허브만: 노트가 모두 `done` — `category: archives` 로 고치고 `archives` 로 옮긴다, §5 완료 처리). 영역 허브는 끝없는 책임이라 `done` 으로 가지 않는다. 허브가 처음 만들어질 때 `active`. 다른 값(예: 사용자가 단 `archived`)은 건드리지 않고 그 허브는 갱신하지 않으며 보고한다 |
| `category` | 허브가 있는 폴더의 category 키(`archives` 로 옮기면 `archives`) |
| `created` · `updated` | `YYYY-MM-DD`. `updated` 는 이 skill 이 허브를 고칠 때(상태 · 목록 변경) 오늘로 |
| `domain` | 선택, 목록 |
| `tags` | `[<tagPrefix>/hub]` |

**개별 노트의 `status`** 는 `active` · `done` 이다. **`status` 가 없는 기존 노트 · 허브는 `active` 로 본다.** 도메인 허브는 상태가 없다 — `title` · `created` · `updated` · `tags` 만.

**허브 본문 틀** (언어는 `language`, 아래는 ko)

```markdown
# <이름>
<한 줄 개요>
## 개요
<무엇을 위한 프로젝트 · 영역인지, 끝나는 조건(프로젝트) 또는 유지 기준(영역)>
## 기록
- <status> · <노트 링크> — <한 줄>
```

`## 기록` 은 이 허브의 노트마다 한 줄(`active` 먼저, 그다음 `done`)이다. 노트를 쓰거나 `status` 가 바뀔 때마다 그 한 줄을 추가 · 고친다(`updated` 갱신). 허브 `status` · 기록 줄은 **호출할 때마다 노트들의 실제 상태로 다시 계산**한다(새 `active` 기록이 오면 `active`, 모두 `done` 이면 `done` + 보관) — 허브 쓰기가 실패해도 다음 호출이 바로잡는다. 노트 · 허브가 `archives` 로 옮겨져도 링크가 유지되게 쓴다(백엔드 문서). 도메인 허브의 `## 기록` 은 상태 없이 링크만 둔다.

도메인 허브는 `## 개요` 대신 `## 설명`, 같은 `## 기록`. 처음 만들 때는 이 최소 틀만 쓰고 개요는 한 줄(모르면 호출자가 넘긴 요약에서)만 채운다.

**개별 노트 상단 링크줄.** 제목(`# <title>`) 바로 아래 한 줄 `[[<name>]] · [[<domain>]]`(백엔드 표기). 허브가 **있는 것만** 링크하고, 하나도 없으면 줄을 통째로 생략한다. 도메인이 여럿이면 `·` 로 이어 붙인다.

**규칙**
- 허브가 **없으면 자동으로 만들지 않는다.** "허브 노트가 없습니다, 만들까요?" 로 사용자 확인 후 위 틀로만 만든다. 거절하면 그 링크는 쓰지 않고 frontmatter 값만 둔다. 허브도 §5 의 민감정보 점검(임시 파일 먼저)과 덮어쓰기 금지를 그대로 따른다.
- 대상이 없는 링크는 허브 확인 절차 외에는 만들지 않는다. `related` 도 `key` · 이름으로 기존 노트를 찾아 있을 때만 링크한다.
- **보관된 허브는 새 작업으로 되살리지 않는다.** 허브는 프로젝트(일) 하나당 한 번 쓴다. `archives/<name>/` 에 허브가 있는 프로젝트 · 도메인에 새 `active` 노트(다른 작업)가 오면 그 허브를 꺼내거나 `active` 로 고치지 않는다. 새 노트를 새로 쓰고, 새 허브가 필요하면 새로 만들자고 사용자에게 안내한다(위 확인 절차; 이름이 겹치면 어떻게 할지 묻는다). 사용자가 **잘못 완료 처리했다고 명시한** 경우만 §5 되돌리기로 꺼낸다.
- 허브를 새로 만들 때 `## 기록` 은 **실제 폴더를 훑어** 채운다(`<category>/<name>/` 와 `archives/<name>/` 아래 모든 노트, `status` 없는 노트는 `active`). 새 노트만 적지 않는다. 훑은 노트의 `status` 가 틀려 보여도 고치지 않고 보고한다.
- 허브를 새로 만든 뒤, 그 `name` · `domain` 의 기존 노트에 상단 링크줄이 없으면 **사용자가 지목한 노트에만** 추가한다(제목 아래 한 줄만 넣고 본문은 건드리지 않는다). 일괄 수정하지 않는다.

### 날짜 인덱스 (선택)

노트는 레이아웃(`preset`)이 정한 곳(PARA 면 `<category>/<name>/`)에 그대로 두고, 그 위에 **프로젝트를 가로지르는 날짜 폴더**를 하나 더 얹어 "그날 어디서 무슨 일을 했나"를 폴더로 본다. 작업 하나마다 **짧은 링크 파일 하나**를 날짜 폴더에 둔다. **설정에 `layout.dateIndex` 가 있을 때만** 동작하고, 없으면 이 절은 전부 건너뛴다(기존 동작 그대로). 노트 위치 · 완료 처리 · 허브 규칙은 바뀌지 않는다.

**위치.** `root/folder/<dateIndex.folder>/{year}/{month}/{day}/<파일명>.md`(예 `Daily/2026/12/14/soom-track-rename.md`). `{year}`=YYYY `{month}`=MM `{day}`=DD, 날짜는 원본 노트 frontmatter `date`. 파일명은 `{name}-{key}` 이되 `key` 가 이미 `<name>-` 로 시작하면 `{key}`, `name` 이 없으면 `{key}`. 원본 노트 파일명은 날짜로 시작(`{date}-{key}`)하고 이쪽은 아니라서 겹치지 않는다. 겹치는 드문 경우(다른 key 가 같은 이름이 되거나 볼트 다른 곳에 같은 이름이 있음)는 §5 의 파일명 중복 규칙을 따르고, 그래도 겹치면 쓰지 않고 보고한다.

**내용.** 원본을 복사하지 않는다. 짧게만 둔다:

```markdown
---
kind: daily-index
title: <노트 title>
date: <YYYY-MM-DD>
name: <name>
status: <원본의 status>
source: <원본 노트 링크>
tags: [<tagPrefix>/daily-index]
---
# <title>
[[<name>]]
<한 줄 요약: 원본 `무엇을 · 왜` 의 첫 줄, 없으면 title>
[[<원본 노트>]]
```

`<name>` 허브 링크는 허브가 **있을 때만**(§4 상단 링크줄과 같은 규칙; 없으면 줄을 뺀다). 링크 · 속성 서식은 백엔드를 따른다. **`key` · `prs` 필드를 두지 않고 `kind: daily-index` 를 달아**, `key:` · PR 로 노트를 찾는 멱등 검색, 허브 훑기, 날짜 인덱스 재계산이 이 파일을 노트로 오인하지 않게 한다(모든 훑기는 `kind: daily-index` 파일을 건너뛴다). 링크 파일이 원본을 가리키는 것은 `source` 와 본문 링크뿐이다.

**자동 생성.** 켜 둔 것 자체가 사용자 확인이므로 묻지 않고 만들고 갱신한다. 없는 `<dateIndex.folder>` · 연 · 월 · 일 폴더는 만들고 보고한다(§3-5 의 확인 예외). 그 밖에는 §5 쓰기 규칙(임시 파일 · 민감정보 점검 · 덮어쓰기 금지)을 그대로 따른다. `daily` granularity 는 섹션마다 링크 파일 하나(`source` 는 날짜 파일, 요약은 섹션 제목).

**언제 갱신하나(멱등).** 노트를 새로 쓰거나 갱신할 때마다, `status` 가 바뀌거나 `archives` 로 옮길 때(§5 완료 처리)마다 **그 노트의 링크 파일**을 원본에서 다시 계산해 맞춘다. 같은 노트의 링크 파일이 이미 있으면 새로 만들지 않는다(파일명으로 찾고 `source` 로 확인). 고치는 것은 `title` · `status` · `date` · `name` 속성, 요약 줄, `source` 링크뿐이고 그 밖에 사용자가 쓴 글은 건드리지 않는다. **원본이 기준**이라 링크 파일의 `status` 가 원본과 다르면(사용자가 손으로 고쳤거나 갱신이 실패한 경우) 원본에 맞춰 고치고 보고한다. 원본이 사라졌거나 `date` 가 바뀌어 링크 파일의 날짜 폴더와 어긋나면 파일을 지우거나 옮기지 않고 보고한다. 링크는 이름 기반 위키링크라 노트가 `archives` 로 가도 유효하다(markdown 백엔드는 상대경로라 백엔드 문서의 링크 점검이 이 파일도 고친다). 갱신이 실패해도 노트는 되돌리지 않고 보고하며 다음 호출이 바로잡는다.

**처음 채우기 · 다시 채우기.** 켜기 전부터 있던 노트에는 링크 파일이 없다. 사용자가 "날짜 인덱스 다시 채워줘" 라고 하면 `root/folder` 아래 frontmatter 에 `key` · `date` 가 있는 모든 노트(`archives` 포함, 허브 · `kind: daily-index` 제외)를 훑어, 없는 링크 파일은 만들고 있는 것은 위 규칙으로 맞춘다. 원본 없는 링크 파일(고아)은 지우지 않고 목록으로 보고한다. 이 요청이 아니면 새로 쓰는 노트의 링크 파일만 만든다.

## 5. 안전 · 품질

- **멱등.** 쓰기 전에 `root/folder` 에서 frontmatter `key:` 또는 `prs:` 의 PR URL · 번호로 기존 노트를 찾는다(예: `grep -rl --include='*.md' 'pull/12' <root/folder>`; zsh 글롭 오류를 피하려 패턴은 따옴표로 감싼다). 있으면 새 파일을 만들지 않고 그 노트를 갱신한다. **입력 `status` 를 생략했거나 기존과 같으면 찾은 파일의 현재 위치와 `status` 를 보존**한다(`archives` 에 있어도 그 자리에서 갱신, 경로를 다시 계산해 새로 쓰지 않는다). `active` → `done` 은 §5 완료 처리가 우선한다. `kind: daily-index` 파일은 노트가 아니라 건너뛴다. 찾은 노트가 `done` 인데 **지원되는 PARA 경로**(§5 완료 처리 적용 조건)에서 `archives` 에 없으면 §5 완료 처리를 이어서 한다(같은 key 가 두 곳이면 §5 완료 처리의 중복 규칙대로 묻는다). `daily` 는 날짜 파일을 `archives` 쪽까지 찾는다.
- **덮어쓰기 금지.** 기존 노트는 섹션 단위로 갱신하거나 끝에 `## 갱신 <날짜>` 로 덧붙인다. 사용자가 쓴 부분은 건드리지 않는다. 파일명이 겹치는데 key 가 다르면 다른 이름으로 쓴다. 같은 경로가 아니어도 **볼트(`root`) 안 다른 곳에 같은 파일명(`.md` 뺀 이름)이 이미 있으면**(이름 기반 링크가 모호해진다) (`entry`) 새 파일명 끝에 `-<name>` 을 붙여 유일하게 만들고, 그래도 겹치면 쓰지 않고 보고한다. `daily` 는 날짜 파일명이 기록을 찾는 근거라 접미사를 붙이지 않고, 겹치면 쓰지 않고 보고한다.
- **쓰기 규칙 (노트 · 허브의 모든 쓰기 — 새 파일, 기존 파일 속성 수정, 이동).** 파일을 직접 고치지 않고 다음 순서로 한다. 사용자 데이터가 될 수 있는 기존 파일(임시 이름처럼 보이는 것 포함)은 절대 덮어쓰지 않는다.
  1. **쓰기 전 검사**(읽기 · 복사 전에): 대상이 없음(`[ ! -e ] && [ ! -L ]` — 끊어진 링크 포함). 대상의 존재하는 가장 가까운 상위 폴더와 **읽는 원본 파일**(있으면) 모두 `realpath` 가 `root` 안이고 상위 경로에 심볼릭 링크가 없다. 원본은 `[ -f ] && [ ! -L ]`(링크가 아닌 일반 파일 — `[ -f ]` 만으로는 링크를 따라간다). 하나라도 어긋나면 **아무것도 쓰지 않고** 보고하며 멈춘다(기존 파일을 제자리에서 고치는 경우는 대상이 있어야 하되 일반 파일이고 `realpath` 가 `root` 안).
  2. **임시 파일 독점 생성**: 대상 폴더 안에 `mktemp "<폴더>/.<파일명>.XXXXXX"` 로 만든다(예측 가능한 고정 이름을 쓰지 않는다. 기존 경로 · 링크를 따라가지 않고, 만들지 못하면 덮어쓰지 않고 멈춘다). 여기에 **완성본**을 쓴다(기존 파일이면 원본 내용 + 바뀐 부분). 이 임시 파일만 실패 시 지운다.
  3. **검증**: frontmatter 가 올바르고, 바꾸려던 부분 밖(본문 · 사용자 글)이 원본과 같다(`diff`). 민감정보 점검도 여기서 한다. 설치할 내용의 해시를 보관한다.
  4. **설치**: 대상이 아직 없음을 다시 확인하고 `mv -n` 으로 놓는다. **확인**: 임시 경로가 사라졌고, 대상이 일반 파일이며 해시가 보관한 값과 같다(`mv -n` 은 겹쳐도 종료 코드 0 이라 믿지 않는다). 기존 파일을 제자리에서 고칠 때는 교체 직전에 원본이 2 단계 때와 같은지 확인한 뒤 임시본을 `mv` 로 교체한다(같은 폴더 rename).
  5. **실패하면** 원본을 건드리지 않은 채 내가 만든 임시 파일만 지우고 이유를 보고하며 멈춘다. 같은 `key` 로 다시 호출하면 처음부터 이어서 한다.
- **민감정보 점검.** 노트를 먼저 시스템 임시 폴더의 임시 파일에 쓰고, 그 파일을 훑어 통과한 뒤에만 목적지로 옮기거나 복사한다(임시 파일은 끝나면 삭제). 점검 대상 — 토큰 · 키 패턴(`sk-`, `ghp_`, `AKIA`, `Bearer `, `password=`, 긴 hex/base64), 개인 경로(`/Users/<이름>`, `/home/<이름>` → `~` 나 레포 상대경로로), URL 의 자격 정보. 걸리면 지우고 다시 점검한 뒤 옮긴다.
- **보고.** 끝나면 호출자(또는 사용자)에게 한 줄: `기록: <노트 경로>` (새로 씀 | 갱신).

### 완료 처리 (PARA)

끝난 노트는 `archives` 로 따로 쌓는다. 프로젝트 허브는 그 노트가 모두 `done` 이 되면 함께 `archives` 로 옮긴다. 잘못 완료 처리한 것을 되돌리는 방법은 아래 **되돌리기**.

**적용 조건.** `path` 가 **`{category}/{name}/` 로 시작**하는 레이아웃(PARA 프리셋 기본값, 폴더 이름만 바꾼 것 포함)에만 한다. 그 밖의 `path`(`{category}` · `{name}` 이 다른 위치이거나 없음)는 노트 · 허브 이동도, 폴더를 훑는 허브 `status` 판정도 하지 않고 **그 노트의 `status` 만** 바꾼다.

**언제.** 완료 처리 호출(`status: done`) 또는 사용자가 "이 작업 끝". **묻지 않고** 하고 결과를 보고한다.

**보관 경로** = 노트 경로의 첫 구간 category 폴더를 `categories.archives` 로 바꾼 것(`projects/Billing/2026/a.md` → `4-Archives/Billing/2026/a.md`). 하위 폴더와 파일명은 그대로다.

**절차.** 위 **쓰기 규칙**으로 한다: 원본(`status: done` · `category: archives` 로 고친 수정본)을 **보관 경로에 설치**한다(`archives/<name>/` 가 없으면 만들고 보고). 새 `done` 노트도 같은 규칙으로 보관 경로에 바로 쓴다. 설치를 확인한 **뒤에**, 원본이 읽었을 때와 같은 것을 확인하고 지운다(삭제가 실패하면 보고). **이번 호출에서 설치를 직접 확인했고 원본이 읽을 때와 같으면 원본을 지운다. 호출을 시작할 때 이미 같은 key 가 두 곳에 있었으면(이전 호출이 설치 후 삭제 전에 중단된 경우 등) 어느 쪽도 자동으로 지우지 않는다**: 두 파일의 위치와 차이(`diff` 요약)를 보고하고 사용자에게 어느 쪽을 남길지 묻는다(내용이 같으면 원본 삭제를 제안만 하고, 확인 후 지운다). 그다음 **링크 점검**(백엔드 문서; 실패해도 노트는 되돌리지 않고 깨진 링크를 보고)과 **날짜 인덱스**(`dateIndex` 가 있으면 §4, 그 노트의 링크 파일 `status` 맞춤)와 **허브**(있으면 `## 기록` 의 그 줄과 `status` 를 노트들의 실제 상태로 다시 계산 — `<category>/<name>/` 와 `archives/<name>/` 아래 모든 노트를 읽는다. `status` 없으면 `active`, `daily` 는 섹션 중 하나라도 `active` 거나 `상태` 줄이 없으면 `active`)을 갱신한다. 

**허브 보관.** 위 계산에서 **프로젝트 허브**(`category: projects`)의 노트가 모두 `done` 이면 허브도 `status: done` · `category: archives` 로 고쳐 `archives/<name>/<name>.md` 에 옮긴다 — 노트와 같은 **쓰기 규칙**(설치 확인 뒤 원본 삭제, 이미 같은 파일이 있으면 자동으로 지우지 않고 보고)이고 허브 링크 점검도 한다(백엔드 문서). 영역 허브는 옮기지 않는다. 이미 `archives` 에 있는 허브는 새 작업으로 되살리지 않는다(되돌리기 제외).

**재호출.** 이미 `archives` 에 있는 `done` 노트에 `done` 이 다시 와도 이동은 하지 않지만 **링크 점검과 허브 계산은 다시 한다**(이전 경로 = 보관 경로를 거꾸로 만든 옛 위치를 가리키는 링크도 찾는다).

**되돌리기(잘못 완료 처리).** 호출자가 **사용자가 잘못 완료 처리했다고 말했음을 명시**한 경우(사용자가 직접 요청하는 경우 포함)에만 한다. 자동으로는 절대 하지 않는다. 같은 프로젝트 · 도메인의 **다른 작업**이 온 것은 되돌리기가 아니다 — 기존 노트 · 허브를 건드리지 않고 새 노트(필요하면 새 허브)를 쓴다. 대상은 노트와 그 프로젝트 허브이고, 노트(허브)를 `status: active` · `category: <원래 category>` 로 고쳐 `<원래 category>/<name>/…`(`projects` · `areas`; 원래를 모르면 묻는다)로 옮긴다. 방식은 보관과 거꾸로 같다: **쓰기 규칙**(설치 확인 뒤 원본 삭제, 이미 같은 파일이 있으면 자동으로 지우지 않고 보고), 링크 점검, 허브 `## 기록` · `status` 재계산. `daily` 는 그 섹션 `상태` 줄을 `active` 로 하고 파일도 `active` 로 되돌려 꺼낸다.

**수정 범위(사용자 글 보호).** 노트 frontmatter 는 `status` · `category` 두 줄만 고친다. 단 이동으로 깨지는 **링크의 대상 부분**은 frontmatter(`related` 등)든 본문이든 새 경로로 바꾼다(마크다운 `](…)` 안 상대경로, 경로를 쓴 위키링크, 상대경로 문자열). 본문 문장 · 링크 텍스트는 건드리지 않는다. `daily` 의 `상태` 줄도 예외로 고친다.

**`daily` 레이아웃(섹션 단위).** 한 파일에 여러 key 의 섹션이 있으므로 `status` 도 섹션마다 둔다: `## [<key>] <title>` 바로 아래 줄 `상태: active|done`(en 은 `Status:`). **`상태` 줄이 없는 기존 섹션은 `active`** 이고, 그 섹션을 완료하거나 건드릴 때 줄을 새로 단다. 완료 처리는 그 섹션 줄을 `done` 으로 바꾼 **하나의 수정본**을 만들어 쓰기 규칙으로 설치한다(실패해도 원본의 섹션 · 파일 상태가 함께 그대로다). 파일 frontmatter `status` 는 **모든 섹션이 `done` 일 때만 `done`** 이고, 파일 이동도 그때에만 한다. 이미 `archives` 로 간 날짜 파일에 새 `active` 섹션이 오면 쓰지 않고 알린다(꺼내는 일은 아래 **되돌리기** 의 명시 요청일 때만).

## 6. 다른 skill 에서 쓰려면

완료 단계에서 worklog skill 을 호출하고 §4 입력 계약대로 재료를 넘기면 된다. 설정 파일이 없거나 skill 이 설치돼 있지 않으면 호출하는 쪽이 건너뛴다(기록은 선택 기능).

## 7. 백엔드 추가

`backends/CONTRACT.md` 를 읽고 `backends/<이름>.md` 를 하나 만든다. 이 SKILL.md 는 고치지 않는다.

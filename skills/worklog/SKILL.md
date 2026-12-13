---
name: worklog
description: 끝난 작업의 기록(무엇을 왜 했나 · 결과 · 변경(PR/커밋/파일) · 검증 · 결정과 기각한 안 · 미결 · 참여 도구 · 날짜)을 사용자가 설정한 문서 앱(obsidian · 일반 markdown 폴더, 그 밖의 앱은 backends/ 에 파일을 추가해 확장)에 노트로 남긴다. 저장 위치 · 파일명 · 언어 · 태그는 사용자별 설정 파일 하나(~/.config/worklog/config.json)로 정한다. 설정이 없으면 기록하지 않고 먼저 어디에 남길지 묻는다. PARA 레이아웃이면 프로젝트 · 영역의 상태(active · done · archived)와 보관(Archives 로 이동)도 다룬다. 사용자가 "작업 기록 남겨줘", "worklog", "회고 노트 써줘", "이 프로젝트 끝났어/보관해줘" 라고 하거나 다른 skill 이 작업 완료 단계에서 호출할 때 사용한다.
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

필수는 `backend` · `root` 둘뿐이고 나머지는 모두 생략할 수 있다(표의 기본값 적용). 최소 설정:

```json
{ "backend": "markdown", "root": "~/Documents/Notes" }
```

- 경로는 앞의 `~` 와 `$VAR` · `${VAR}` 만 펼친다(그 밖의 셸 확장 없음). 펼친 결과가 절대경로가 아니면 중단하고 묻는다.
- 코드와 이 문서에는 특정인의 경로를 두지 않는다. 경로는 항상 설정에서만 온다.
- `backend` 에 해당하는 `backends/<이름>.md` 가 없으면 기록하지 않고 알린다.

## 2. 첫 설정 (설정 파일이 없을 때)

기록을 쓰지 않는다. 사용자에게 일반 질문으로 묻는다: 어떤 문서 앱(obsidian · markdown 폴더)인지, `root`, 하위 폴더, 언어, 그리고 **어떻게 분류해서 저장할지**(PARA · 날짜 폴더 · 한 폴더에 평평하게 · 직접 정의). 고른 프리셋의 기본 설정(§3)을 보여 주고 확인받은 뒤 설정 파일을 만든다(설정 파일의 상위 폴더만 `mkdir -p`). 값은 사용자가 말한 것만 쓴다 — 기본값을 대신 정하거나 추측해서 채우지 않는다.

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
| `archives` | 끝났거나 쉬는 것. 끝난(`done`) 노트와 보관된 프로젝트 · 영역이 `archives/<name>/` 에 모인다(§5 완료 · 보관) | `done` · `archived` |

**category 를 정하는 순서.** 같은 `name` 이 이미 어디 있는지 먼저 본다(**조회** = `projects` · `areas` 폴더의 `<name>/` 와 허브, §5). 보관됨의 근거는 폴더가 아니라 허브 `status` 다 — `archives/<name>/` 는 노트 하나만 끝나도 생긴다.
1. **조회 결과가 둘 이상**(`projects` 와 `areas` 에 같은 이름의 폴더 · 허브, 허브 `status` 가 서로 다름 등)이면 쓰지 않고 멈춰 보고한다.
2. 호출자가 `category` 를 넘겼다 → 조회 결과가 없거나 같은 category 면 그대로, **다르면 쓰기 전에 묻는다.**
3. 호출자가 안 넘겼다 → 조회 결과 category → 없으면 `defaults.category` → 없으면 **묻는다.**
4. 조회에 안 걸리고 `archives/<name>/` 만 있으면(허브 없음) 보관 여부를 알 수 없으니 **묻는다**(어느 category 에 쓸지).
묻을 때는 "끝이 있는 일이면 `projects`, 계속 유지하는 일이면 `areas`" 를 기준으로 제안한다. 새 기록을 `resources` · `archives` 에 곧바로 쓰지 않는다 — 사용자가 명시했거나 완료 처리(§5)일 때만. 조용히 추측해서 채우지 않는다.

**`path` 변수:** `{date}`(YYYY-MM-DD) `{year}` `{month}` `{day}` `{key}` `{title}` `{category}`(입력 category 키에 대응하는 폴더 이름) `{name}` `{project}` `{area}`(둘 다 `{name}` 의 별칭) `{domain}`(첫 도메인) `{meta.<키>}`(입력 `meta`).

**계산 규칙**
1. 노트 경로 = `root` / `folder` / `path`. 변수에 들어가는 값은 먼저 정리한다 — `/ \ : * ? " < > | # ^ [ ]` 를 지우고, 앞뒤 공백을 자르고, 연속 공백을 하나로(공백은 유지), `.` · `..` 만 남으면 오류. 링크 대상 이름(그래프 절)도 같은 규칙이다.
2. **모르는 변수, 또는 값이 비어 있는 변수는 오류**다. 빈 문자열로 조용히 쓰지 않는다. 멈추고 사용자에게 묻는다(`defaults` 로 채울 수 있으면 채운다). 입력 `category` 가 `categories` 에 없는 키여도 멈추고 묻는다(`para` 프리셋은 `project` → `projects` 처럼 단수도 받는다).
3. **경로 이탈 방지.** 계산한 경로가 절대경로이거나 `..` 세그먼트를 포함하거나, 정규화한 결과(존재하는 가장 가까운 상위 폴더는 심볼릭 링크를 푼 실제 경로로)가 `root` 의 실제 경로 밖이면 쓰지 않고 중단한다.
4. `granularity: daily` 면 `path` 의 마지막 파일명을 `{date}.md` 로 바꾸고, 같은 날의 기록을 그 노트 끝에 `## [<key>] <title>` 섹션으로 덧붙인다(내부 제목은 한 단계 낮춘다). 멱등 키는 이 섹션 제목의 `[<key>]` 다. `entry`(기본)는 기록 하나 = 노트 하나. **`daily` 의 `status` 는 섹션 단위다**(§5 완료 · 보관).
5. **폴더 확인.** 계산한 폴더가 **없으면 만들지 않는다.** 경로를 보여 주고 사용자 확인(오타 방지)을 받은 뒤에만 `mkdir -p`. `root` 자체가 없으면 만들지 않고 설정 오류로 알린다. obsidian 이면 `root/.obsidian` 도 본다(없으면 볼트가 아닐 수 있으니 같이 확인).

**경로 계산 예시** (`root` = `~/Notes`, `folder` = `Worklog`, 날짜 2026-12-13, key=`fix-tax`)

| 설정 · 입력 | 결과 |
|---|---|
| `para`, category=`projects`, name=`Billing` | `~/Notes/Worklog/1-Projects/Billing/2026-12-13-fix-tax.md` |
| `date` | `~/Notes/Worklog/2026/12/2026-12-13-fix-tax.md` |
| `flat`(기본) | `~/Notes/Worklog/2026-12-13-fix-tax.md` |
| `para`, `daily`, category=`areas`, name=`Health` | `~/Notes/Worklog/2-Areas/Health/2026-12-13.md` (섹션 추가) |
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

`status: done` 은 **완료 처리 호출**(작업이 끝나 기록을 남긴다는 신호)이다 — 노트를 `done` 으로 쓰고 `archives` 로 보낸다(§5). **`status` 를 생략하면** 새 노트는 `active`, **이미 있는 노트(같은 `key`)는 기존 `status` 와 위치를 그대로 둔다**(`done` 을 `active` 로 되돌리지 않는다). 이미 `done` 인 노트에 `done` 이 다시 오면 이동하지 않고 내용만 갱신한다. `done` → `active` 로 되돌리려면 `status: active` 를 명시해야 하고 그것은 §5 되돌리기(확인 필요)다. `archived` 는 입력으로 받지 않는다 — 프로젝트 · 영역 보관은 폴더 이동이라 §5 의 확인 절차로만 한다.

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
| 프로젝트 · 영역 허브 | `path` 에서 `{name}` 이 든 폴더 안 `<이름>.md` — PARA 면 `<category>/<name>/<name>.md` (`{name}` 이 없으면 `root/folder/<이름>.md`). 프로젝트가 보관되면 `archives/<name>/` 로 같이 간다 | 개요 · 상태 · 개별 노트 목록(노트별 상태) | **있다** |
| 도메인 허브 | PARA 면 `<resources>/<도메인>.md`, 그 밖에는 `root/folder/<도메인>.md` | 주제 설명 · 이 도메인의 기록 모음 | 없다 |

`layout.hubs.folder` 를 주면 둘 다 `root/<hubs.folder>/<이름>.md` 로 한다. 허브가 놓일 폴더가 없으면 §3-5 대로 확인 후 만든다(예: 처음 쓰는 `3-Resources/`).

**허브 속성** (프로젝트 · 영역 허브)

| 속성 | 값 |
|---|---|
| `title` | 이름 |
| `status` | `active`(진행 중 노트가 하나라도 있음) · `done`(노트가 모두 끝남, 아직 안 옮김) · `archived`(`archives` 로 옮김). 허브가 처음 만들어질 때 `active` |
| `category` | 지금 있는 폴더의 category 키(보관하면 `archives`) |
| `origin` | 보관된 동안만: 원래 category 키(`projects` · `areas`). 되돌리면 지운다. 노트에도 같다 |
| `created` · `updated` | `YYYY-MM-DD`. `updated` 는 이 skill 이 허브를 고칠 때(상태 변경 · 보관 · 목록 추가) 오늘로 |
| `domain` | 선택, 목록 |
| `tags` | `[<tagPrefix>/hub]` |

**개별 노트의 `status`** 는 `active` · `done` 이다(`archived` 는 허브 전용 — 노트는 끝나면 `done` 이고 `archives` 폴더에 있는 것으로 보관을 나타낸다). **`status` 가 없는 기존 노트 · 허브는 `active` 로 본다.** 도메인 허브는 상태가 없다 — `title` · `created` · `updated` · `tags` 만.

**허브 본문 틀** (언어는 `language`, 아래는 ko)

```markdown
# <이름>
<한 줄 개요>
## 개요
<무엇을 위한 프로젝트 · 영역인지, 끝나는 조건(프로젝트) 또는 유지 기준(영역)>
## 기록
- <status> · <노트 링크> — <한 줄>
```

`## 기록` 은 이 허브의 노트마다 한 줄(`active` 먼저, 그다음 `done`)이다. 노트를 쓰거나 `status` 가 바뀔 때마다 그 한 줄을 추가 · 고친다(`updated` 갱신). 노트가 `archives` 로 옮겨져도 링크가 유지되게 쓴다(백엔드 문서). 도메인 허브의 `## 기록` 은 상태 없이 링크만 둔다.

도메인 허브는 `## 개요` 대신 `## 설명`, 같은 `## 기록`. 처음 만들 때는 이 최소 틀만 쓰고 개요는 한 줄(모르면 호출자가 넘긴 요약에서)만 채운다.

**개별 노트 상단 링크줄.** 제목(`# <title>`) 바로 아래 한 줄 `[[<name>]] · [[<domain>]]`(백엔드 표기). 허브가 **있는 것만** 링크하고, 하나도 없으면 줄을 통째로 생략한다. 도메인이 여럿이면 `·` 로 이어 붙인다.

**규칙**
- 허브가 **없으면 자동으로 만들지 않는다.** "허브 노트가 없습니다, 만들까요?" 로 사용자 확인 후 위 틀로만 만든다. 거절하면 그 링크는 쓰지 않고 frontmatter 값만 둔다. 허브도 §5 의 민감정보 점검(임시 파일 먼저)과 덮어쓰기 금지를 그대로 따른다.
- 대상이 없는 링크는 허브 확인 절차 외에는 만들지 않는다. `related` 도 `key` · 이름으로 기존 노트를 찾아 있을 때만 링크한다.
- 허브를 새로 만들 때 `## 기록` 은 **실제 폴더를 훑어** 채운다(그 이름의 프로젝트 폴더와 `archives/<name>/` 아래 모든 노트, `status` 없는 노트는 `active`). 새 노트만 적지 않는다. 훑은 노트의 `status` 가 틀려 보여도 고치지 않고 보고한다.
- `layout.hubs.folder` 로 허브가 프로젝트 폴더 밖에 있으면 보관 때 허브 **파일은 옮기지 않는다**(설정이 위치를 정한다). `status` · `category` · `origin` 만 고친다(복원 때 `origin` 으로 category 를 알고 `origin` 을 지운다).
- 허브를 새로 만든 뒤, 그 `name` · `domain` 의 기존 노트에 상단 링크줄이 없으면 **사용자가 지목한 노트에만** 추가한다(제목 아래 한 줄만 넣고 본문은 건드리지 않는다). 일괄 수정하지 않는다.

## 5. 안전 · 품질

- **멱등.** 쓰기 전에 `root/folder` 에서 frontmatter `key:` 또는 `prs:` 의 PR URL · 번호로 기존 노트를 찾는다(예: `grep -rl --include='*.md' 'pull/12' <root/folder>`; zsh 글롭 오류를 피하려 패턴은 따옴표로 감싼다). 있으면 새 파일을 만들지 않고 그 노트를 갱신한다. **입력 `status` 를 생략했거나 기존과 같으면 찾은 파일의 현재 위치와 `status` 를 보존**한다(`archives` 에 있어도 그 자리에서 갱신, 경로를 다시 계산해 새로 쓰지 않는다). 기존과 다른 `status` 를 명시하면 §5 완료 · 보관의 ① · ③ 이 우선한다. `daily` 는 날짜 파일을 `archives` 쪽까지 찾는다.
- **덮어쓰기 금지.** 기존 노트는 섹션 단위로 갱신하거나 끝에 `## 갱신 <날짜>` 로 덧붙인다. 사용자가 쓴 부분은 건드리지 않는다. 파일명이 겹치는데 key 가 다르면 다른 이름으로 쓴다. 같은 경로가 아니어도 **볼트(`root`) 안 다른 곳에 같은 파일명(`.md` 뺀 이름)이 이미 있으면**(이름 기반 링크가 모호해진다) 새 파일명 끝에 `-<name>` 을 붙여 유일하게 만들고, 그래도 겹치면 쓰지 않고 보고한다.
- **민감정보 점검.** 노트를 먼저 시스템 임시 폴더의 임시 파일에 쓰고, 그 파일을 훑어 통과한 뒤에만 목적지로 옮기거나 복사한다(임시 파일은 끝나면 삭제). 점검 대상 — 토큰 · 키 패턴(`sk-`, `ghp_`, `AKIA`, `Bearer `, `password=`, 긴 hex/base64), 개인 경로(`/Users/<이름>`, `/home/<이름>` → `~` 나 레포 상대경로로), URL 의 자격 정보. 걸리면 지우고 다시 점검한 뒤 옮긴다.
- **보고.** 끝나면 호출자(또는 사용자)에게 한 줄: `기록: <노트 경로>` (새로 씀 | 갱신).

### 완료 · 보관 (PARA)

**원칙: 끝난 것은 `archives` 로 따로 쌓는다.** 노트 단위와 프로젝트 단위 두 단계다. 이 절은 `path` 에 `{category}` 가 있는 레이아웃(PARA)에만 적용한다 — `{category}` 가 없으면 이동 없이 `status` 만 바꾼다.

**적용 조건.** `path` 가 **`{category}/{name}/` 로 시작**하는 레이아웃(PARA 프리셋 기본값, 폴더 이름만 바꾼 것 포함)에만 이동을 한다. `{category}` · `{name}` 이 다른 위치에 있거나 없는 사용자 정의 `path` 는 이동 없이 `status` 만 바꾼다(조회 · 열거가 폴더 모양에 의존하므로 어려운 경우는 이동하지 않는 쪽으로 실패한다).

**용어**
- **조회**: `<categories.projects>/<name>/` · `<categories.areas>/<name>/` 폴더와 허브(`<category>/<name>/<name>.md`, `hubs.folder`)를 찾는다. 허브가 있으면 그 `status`(없으면 `active`)가 프로젝트 상태이고, **보관됨 = 허브 `status: archived`**. 폴더 유무로 보관을 판단하지 않는다.
- **프로젝트 완료 판정**은 허브 목록이 아니라 **실제 파일**로 한다. 범위는 `<projects 또는 areas>/<name>/` 와 `archives/<name>/` 아래 모든 `.md`(허브 제외). 노트(entry)는 frontmatter `status`(없으면 `active`), 일별(daily) 파일은 섹션 `상태` 중 하나라도 `active` 이거나 `상태` 줄이 없는 섹션이 있으면 `active`. `active` 가 하나도 없을 때만 끝난 것이다. `archives` 에는 `done` 만 있어야 한다(아래 새 기록 규칙).
- **보관 경로** = 노트 경로의 첫 구간 category 폴더를 `categories.archives` 로 바꾼 것(`projects/Billing/2026/a.md` → `4-Archives/Billing/2026/a.md`). 하위 폴더와 파일명은 그대로다. 옮긴 노트 · 허브(외부 허브 포함)에 **`origin: <원래 category 키>`** 를 달고 `category: archives` 로 고친다. 되돌릴 때 `origin` 폴더로 보내고 `origin` 줄을 지운다(없으면 묻는다).
- **허브 없는 프로젝트의 보관(②)은 하지 않는다** — 보관 상태를 남길 곳이 없어 나중에 보관됨을 알 수 없다. 허브를 먼저 만들자고 제안(§4 확인 절차)하고, 거절하면 ② 없이 노트 완료(①)만 한다.

| 단계 | 언제 | 하는 일 | 확인 |
|---|---|---|---|
| ① 노트 완료 | 완료 처리 호출(`status: done`), 또는 사용자가 "이 작업 끝" | 노트 `status: done` · `category: archives` · `origin` 으로 고치고 보관 경로로 이동(`archives/<name>/` 가 없으면 만든다). 새 노트면 처음부터 `done` 으로 거기에 쓴다. 허브 `## 기록` 의 그 줄을 `done` 으로 | **묻지 않고** 하고 보고 |
| ② 프로젝트 보관 | 완료 판정이 "active 없음"이면(허브가 있으면 `status` 를 `done` 으로 하고) "프로젝트도 끝났나요? 보관할까요?" 를 묻는다. 또는 사용자가 "프로젝트 끝났어 / 보관해줘" | 폴더 안 남은 파일을 보관 경로로 옮기고 허브 `status: archived` · `category` · `origin`(허브가 프로젝트 폴더 밖이면 파일은 그 자리) | **확인 필수** |
| ③ 되돌리기 | 사용자가 "다시 열자 / 보관 해제", 또는 `status: active` 명시 | `origin` 폴더로 이동 · `status: active` · `origin` 삭제 | **확인 필수** |

**이동 절차 (①②③ 공통)** — 파일 단위로 한다:
1. **계획.** 원본 범위를 열거한다: **일반 파일이 아닌 모든 항목**을 먼저 찾는다(`find <원본> ! -type f ! -type d` — 심볼릭 링크 · 소켓 등). 하나라도 있으면 중단한다(링크는 따라가지 않고 거부). 그다음 일반 파일(`find <원본> -type f`)과 대상 경로를 모두 계산하고, 하나라도 아래에 걸리면 **아무것도 옮기지 않고** 목록과 이유를 보고한 뒤 중단한다: 대상이 이미 있음(`[ -e ] || [ -L ]` — 끊어진 링크도 있는 것으로 봄), 대상의 실제 경로가 `root` 밖(§3-3, 대상의 존재하는 가장 가까운 상위 폴더 기준), 이름 정리(§3-1)에 걸리는 이름, 이동 대상 이름이 볼트 다른 곳에 이미 있음(obsidian). 덮어쓰기 · 합치기 금지.
2. **실행 — 파일 하나를 끝까지 마치고 다음으로.** 파일마다 ① `mv -n` ② **검증**(원본이 사라졌고 대상이 일반 파일 — `mv -n` 은 겹쳐도 종료 코드 0 이라 믿지 않는다) ③ 그 파일의 속성(`status` · `category` · `origin`)을 고침 ④ 그 파일의 링크 점검(백엔드 문서). 어느 단계든 실패하면 거기서 멈춘다.
3. **중단하면** 옮긴 것 · 못 옮긴 것 · 이유를 보고한다. 옮긴 파일은 ②~④ 를 이미 마쳤으므로 그 자체로 일관된 상태다(되돌리지 않는다). **허브는 바꾸지 않는다**(`archived` 표시는 폴더 보관의 모든 파일이 성공한 뒤에만). **재개**: 같은 요청을 다시 하면 열거는 원본에 남은 파일만 대상이 되므로 이어서 옮긴다(이미 옮긴 파일은 원본에 없어 충돌이 아니다). 원본과 대상에 모두 같은 이름이 있으면 충돌로 중단한다.
4. **정리.** 폴더 보관은 파일을 모두 옮긴 뒤 링크 점검을 **한 번 더** 한다(같이 옮긴 파일끼리의 링크는 파일마다 점검한 시점에 상대가 아직 제자리일 수 있다). 모두 성공하고 원래 폴더가 비었으면 지운다(비지 않으면 그대로 두고 보고). 같은 볼트를 동시에 쓰는 다른 작업은 가정하지 않는다(사이 경합은 2 의 검증이 잡는다).

**수정 범위(사용자 글 보호).** 노트 frontmatter 는 `status` · `category` · `origin` 세 줄만 고친다. 단 이동으로 깨지는 **링크의 대상 부분**은 frontmatter(`related` 등)든 본문이든 새 경로로 바꾼다(마크다운 `](…)` 안 상대경로, 경로를 쓴 위키링크, 상대경로 문자열). 본문 문장 · 링크 텍스트는 건드리지 않는다. `daily` 의 `상태` 줄도 예외로 고친다.

**`daily` 레이아웃(섹션 단위).** 한 파일에 여러 key 의 섹션이 있으므로 `status` 도 섹션마다 둔다: `## [<key>] <title>` 바로 아래 줄 `상태: active|done`(en 은 `Status:`). **`상태` 줄이 없는 기존 섹션은 `active`** 이고, 그 섹션을 완료하거나 건드릴 때 줄을 새로 단다. 완료 처리는 그 섹션 줄만 `done` 으로 바꾼다. 파일 frontmatter `status` 는 **모든 섹션이 `done` 일 때만 `done`**(아니면 `active`)이고 파일 이동도 그때에만 한다. 이미 `archives` 로 간 날짜 파일에 새 `active` 섹션을 쓰려면 쓰기 전에 묻는다(그 파일을 되살려(③) 쓴다 / 쓰지 않는다).

**보관된 프로젝트(허브 `status: archived`)에 새 기록 요청이 오면.** `archives` 에는 `done` 만 둔다. 완료 처리 호출(`status: done`)이면 별도 질문 없이 `archives` 에 `done` 으로 쓴다. `active` 기록이면 쓰기 전에 묻는다: "`<name>` 은 보관돼 있습니다. 되살려서(③) active 로 쓸까요?" — 아니라고 하거나 답이 없으면 쓰지 않는다. 허브 `status` 가 `done` 인 프로젝트에 `active` 기록이 오면 그대로 쓰되 허브를 `active` 로 되돌릴지 한 줄 묻는다. `status` 가 없는 기존 노트 · 허브는 `active`, 그런 노트를 끝났다고 처리하면 `status` 줄을 새로 달고 ① 을 한다.

## 6. 다른 skill 에서 쓰려면

완료 단계에서 worklog skill 을 호출하고 §4 입력 계약대로 재료를 넘기면 된다. 설정 파일이 없거나 skill 이 설치돼 있지 않으면 호출하는 쪽이 건너뛴다(기록은 선택 기능).

## 7. 백엔드 추가

`backends/CONTRACT.md` 를 읽고 `backends/<이름>.md` 를 하나 만든다. 이 SKILL.md 는 고치지 않는다.

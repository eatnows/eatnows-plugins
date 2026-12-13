# obsidian

볼트 폴더에 마크다운 파일을 직접 쓴다. 플러그인 · CLI · 외부 의존성 없음. `root` = 볼트 경로.

- 쓸 위치: SKILL.md §3 이 계산한 경로. 볼트 확인: `<root>/.obsidian` 존재.
- frontmatter 는 SKILL.md §4 틀 그대로(Obsidian 이 속성으로 읽는다). `tags` 는 `#` 없이, 중첩은 `/`.
- 링크는 위키링크 `[[노트 이름]]` — 이름은 파일명에서 `.md` 를 뺀 것(허브 노트는 `[[<name>]]` · `[[<domain>]]`). 본문 상단 줄과 `related` 에 쓴다.
- frontmatter 는 Obsidian 속성: `domain` · `related` 는 목록, `related` 항목은 따옴표로 감싼 위키링크(`"[[노트]]"`), `category` · `name` 은 문자열. 태그는 `<tagPrefix>/<domain>` 형태.
- `status` 는 문자열 속성(`active` · `done`, 허브는 `archived` 도). 허브에는 `category` · `created` · `updated`(날짜, `YYYY-MM-DD`)도 둔다.
- **허브 노트** (SKILL.md §4 틀)
  - 프로젝트 허브: `<category>/<name>/<name>.md`. 속성 `title` · `status` · `category` · `created` · `updated` · `tags: [<tagPrefix>/hub]`.
  - 도메인 허브: `<resources>/<도메인>.md`. 속성 `title` · `created` · `updated` · `tags`.
  - `## 기록` 은 한 줄에 노트 하나: `- done · [[2026-12-13-worklog-skill]] — 한 줄`. 위키링크는 **파일 이름만** 쓴다(경로 없이) — 그래서 노트가 `archives` 로 옮겨져도 링크가 그대로 유효하다. 노트가 늘면 Bases · Dataview 쿼리를 선택으로 덧붙일 수 있다.
- **상단 링크줄**: 제목 바로 아래 `[[worklog]] · [[skills]]`(허브가 있는 것만).
- **링크 고유성(생성 시).** 위키링크는 파일 이름만 쓰므로 볼트에서 그 이름이 유일할 때만 안전하다. 노트 · 허브를 **새로 만들기 전에** `find <root> -name '<이름>.md'` 로 같은 이름이 이미 있는지 본다. 있으면 상단 링크줄 · `related` · 허브 `## 기록` 에는 경로를 포함한 링크 `[[<root 기준 경로, .md 없이>|<이름>]]` 를 쓰고 중복을 보고한다(기존 파일은 건드리지 않는다).
- **완료 · 보관 링크 점검** (SKILL.md §5)
  1. 옮기기 전: 옮길 파일 이름이 볼트의 다른 곳에도 있는지 찾는다(위와 같은 `find`). 겹치면 보고하고 중단한다.
  2. 옮긴 뒤: 옮긴 파일 **이름(stem)** 으로 볼트 전체를 검색해(`grep -rnF --include='*.md' '<stem>' <root>`) 모든 참조를 훑는다. 이름만 쓴 `[[stem]]` 은 유지된다. `[[<폴더>/<stem>]]` 같은 **부분 경로 · 전체 경로 위키링크**와 `](…/<stem>.md)` 마크다운 링크는 새 위치 기준으로 그 **대상 부분만** 고친다(SKILL.md 의 수정 범위). 고치지 못하면 보고한다.

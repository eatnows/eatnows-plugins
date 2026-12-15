# obsidian

볼트 폴더에 마크다운 파일을 직접 쓴다. 플러그인 · CLI · 외부 의존성 없음. `root` = 볼트 경로.

- 쓸 위치: SKILL.md §3 이 계산한 경로. 볼트 확인: `<root>/.obsidian` 존재.
- frontmatter 는 SKILL.md §4 틀 그대로(Obsidian 이 속성으로 읽는다). `tags` 는 `#` 없이, 중첩은 `/`.
- 링크는 위키링크 `[[노트 이름]]` — 이름은 파일명에서 `.md` 를 뺀 것(허브 노트는 `[[<name>]]` · `[[<domain>]]`). 본문 상단 줄과 `related` 에 쓴다.
- frontmatter 는 Obsidian 속성: `domain` · `related` 는 목록, `related` 항목은 따옴표로 감싼 위키링크(`"[[노트]]"`), `category` · `name` 은 문자열. 태그는 `<tagPrefix>/<domain>` 형태.
- `status` 는 문자열 속성(`active` · `done`). 허브에는 `category` · `created` · `updated`(날짜, `YYYY-MM-DD`)도 둔다.
- **표 · 콜아웃**: SKILL.md §4 의 요약 카드 · 표 · 콜아웃을 Obsidian 표준 콜아웃(`> [!summary]` · `[!success]` · `[!warning]` · `[!todo]`)과 GFM 표 그대로 쓴다. 콜아웃 종류는 이 넷만 쓰고 접기(`+`/`-`)는 쓰지 않는다.
- **허브 노트** (SKILL.md §4 틀)
  - 프로젝트 허브: `<category>/<name>/<name>.md`(모두 `done` 이면 `archives/<name>/<name>.md`). 속성 `title` · `status` · `category` · `created` · `updated` · `tags: [<tagPrefix>/hub]`.
  - 도메인 허브: `<resources>/<도메인>.md`. 속성 `title` · `created` · `updated` · `tags`.
  - `## 기록` 은 한 줄에 노트 하나: `- done · [[2026-12-13-worklog-skill]] — 한 줄`. 위키링크는 **파일 이름만** 쓴다(경로 없이) — 그래서 노트가 `archives` 로 옮겨져도 링크가 그대로 유효하다. 노트가 늘면 Bases · Dataview 쿼리를 선택으로 덧붙일 수 있다.
- **날짜 인덱스 링크 파일**(`layout.dateIndex` 가 있을 때만, SKILL.md §4): `<dateIndex.folder>/<YYYY>/<MM>/<DD>/<파일명>.md`. `source` 는 따옴표로 감싼 위키링크(`"[[2026-12-13-soom-track-rename]]"`)이고 본문 링크도 이름만 쓰므로 원본이 `archives` 로 가도 유효하다. 태그 `<tagPrefix>/daily-index`.
- **상단 링크줄**: 제목 바로 아래 `[[worklog]] · [[skills]]`(허브가 있는 것만).
- **링크 고유성.** 위키링크는 항상 파일 이름만 쓰고(경로형을 새로 만들지 않는다), 이름이 볼트에서 유일해야 안전하다. 그래서 노트 · 허브를 **새로 만들기 전에** `find <root> -name '<이름>.md'` 로 같은 이름이 있는지 보고, 있으면 SKILL.md §5 대로 새 파일명을 유일하게 만든다(기존 파일 · 링크는 건드리지 않는다). 허브 이름이 기존 파일과 겹치면 만들지 않고 보고한다.
- **완료 처리 링크 점검** (SKILL.md §5 절차 1 · 4, 노트 하나씩)
  1. 이동 전(검사): 옮길 파일 이름이 볼트 다른 곳에도 있으면 중단.
  2. 들어오는 링크: 옮긴 파일 **이름(stem)** 으로 볼트를 검색해(`grep -rnF --include='*.md' '<stem>' <root>`) 모든 참조를 훑는다. 이름만 쓴 `[[stem]]` 은 유지된다. `[[<폴더>/<stem>]]` 같은 경로형 위키링크와 `](…/<stem>.md)` 마크다운 링크는 새 위치 기준 **대상 부분만** 고친다.
  3. 나가는 링크: 옮긴 파일 자신의 `](…)` 상대 마크다운 링크와 경로형 위키링크, frontmatter 의 상대경로 문자열도 새 위치에서 열리도록 다시 계산해 고친다. 이름만 쓴 `[[…]]` 는 둔다.
  4. 고치지 못한 링크는 보고한다.

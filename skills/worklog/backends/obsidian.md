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
- **완료 · 보관 후 링크 점검** (SKILL.md §5)
  1. 옮기기 전: 옮길 파일 이름(`.md` 뺀 것)이 볼트의 다른 곳에도 있는지 찾는다(`find <root> -name '<이름>.md'`). 겹치면 위키링크가 모호해지니 보고하고 중단한다.
  2. 옮긴 뒤: 볼트에서 옛 경로 문자열(`1-Projects/<name>/…`)을 쓴 링크를 찾는다(`grep -rn --include='*.md' '<옛 폴더>/' <root>`). 없으면 통과, 있으면 새 경로로 고치거나 보고한다. 이름만 쓴 위키링크는 고칠 것이 없다.
- PR 은 `[#12](URL)` 마크다운 링크.
- 갱신: 기존 노트를 읽어 해당 섹션만 바꾸거나 끝에 덧붙인다. Obsidian 이 열어 둔 파일도 디스크에 직접 쓰면 반영된다.

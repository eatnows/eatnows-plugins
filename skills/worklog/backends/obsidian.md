# obsidian

볼트 폴더에 마크다운 파일을 직접 쓴다. 플러그인 · CLI · 외부 의존성 없음. `root` = 볼트 경로.

- 쓸 위치: SKILL.md §3 이 계산한 경로. 볼트 확인: `<root>/.obsidian` 존재.
- frontmatter 는 SKILL.md §4 틀 그대로(Obsidian 이 속성으로 읽는다). `tags` 는 `#` 없이, 중첩은 `/`.
- 링크는 위키링크 `[[노트 이름]]` — 이름은 파일명에서 `.md` 를 뺀 것(허브 노트는 `[[<name>]]` · `[[<domain>]]`). 본문 상단 줄과 `related` 에 쓴다.
- frontmatter 는 Obsidian 속성: `domain` · `related` 는 목록, `related` 항목은 따옴표로 감싼 위키링크(`"[[노트]]"`), `category` · `name` 은 문자열. 태그는 `<tagPrefix>/<domain>` 형태.
- 허브 노트의 `## 기록` 에는 `name` · `domain` 속성으로 모으는 안내(Bases · Dataview 를 쓰면 그 쿼리, 아니면 백링크 사용)를 한 줄 적는다.
- PR 은 `[#12](URL)` 마크다운 링크.
- 갱신: 기존 노트를 읽어 해당 섹션만 바꾸거나 끝에 덧붙인다. Obsidian 이 열어 둔 파일도 디스크에 직접 쓰면 반영된다.

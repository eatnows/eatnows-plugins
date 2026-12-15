# markdown

일반 폴더에 `.md` 파일을 쓴다. Obsidian 이 아닌 대부분의 마크다운 앱이 읽는다. `root` = 노트 폴더.

- 쓸 위치: SKILL.md §3 이 계산한 경로.
- frontmatter 는 SKILL.md §4 틀 그대로(YAML 을 못 읽는 앱은 그냥 텍스트로 보인다 — 문제 없음).
- 위키링크 `[[...]]` 를 쓰지 않는다. 상단 링크 · `related` · 허브 링크는 현재 노트 기준 상대경로 마크다운 링크 `[이름](../이름/이름.md)` 로 바꾼다(공백은 `%20`). frontmatter 의 `related` 는 그 상대경로 문자열 목록.
- **허브 노트**는 SKILL.md §4 틀 그대로, 위치도 같다(프로젝트 허브 `<category>/<name>/<name>.md` — 모두 `done` 이면 `archives/<name>/<name>.md`, 도메인 허브 `<resources>/<도메인>.md`). 허브 `## 기록` 은 한 줄에 노트 하나: `- done · [2026-12-13 제목](2026-12-13-key.md) — 한 줄`(허브 기준 상대경로).
- 상단 링크줄: `[worklog](../1-Projects/worklog/worklog.md) · [skills](../../3-Resources/skills.md)` 처럼 **그 노트 기준** 상대경로(허브가 있는 것만).
- **완료 처리 후 링크 갱신** (SKILL.md §5 절차 4, 노트 하나씩). 고치는 것은 링크 **대상 부분 `(…)` 만**이고(본문 · frontmatter `related` 의 상대경로 문자열 모두) 링크 텍스트 · 주변 글은 건드리지 않는다.
  1. 옮긴 파일(노트 또는 허브)을 가리키는 링크: 볼트에서 파일명을 쓴 링크를 찾아(`grep -rn --include='*.md' '<파일명>' <root>`) 새 위치 기준 상대경로로 고친다 — 허브 `## 기록`, 다른 노트의 `related`, 도메인 허브.
  2. 옮긴 파일이 쓰는 링크(상단 링크줄 · `related` · 본문): 새 위치에서 열리도록 `../` 개수를 다시 계산해 고친다(같은 폴더의 허브 링크 등은 바뀐다).
  3. 고친 뒤 바꾼 링크가 실제 파일을 가리키는지 확인한다. 못 고치면 보고한다.
- **날짜 인덱스 링크 파일**(`layout.dateIndex` 가 있을 때만, SKILL.md §4): `<dateIndex.folder>/<YYYY>/<MM>/<DD>/<파일명>.md`. `source` · 본문 링크는 그 파일 기준 상대경로(`../../../../4-Archives/soom/2026-12-13-key.md`, 허브는 `../../../../1-Projects/soom/soom.md`)다. 원본을 `archives` 로 옮기면 링크 점검(위 절차 1)이 이 파일의 링크도 고친다.
- 태그는 frontmatter `tags` 에만 둔다(`#` 본문 태그 없음).
- 갱신 규칙은 SKILL.md §5 그대로.

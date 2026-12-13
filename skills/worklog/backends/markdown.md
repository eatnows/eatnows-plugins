# markdown

일반 폴더에 `.md` 파일을 쓴다. Obsidian 이 아닌 대부분의 마크다운 앱이 읽는다. `root` = 노트 폴더.

- 쓸 위치: SKILL.md §3 이 계산한 경로.
- frontmatter 는 SKILL.md §4 틀 그대로(YAML 을 못 읽는 앱은 그냥 텍스트로 보인다 — 문제 없음).
- 위키링크 `[[...]]` 를 쓰지 않는다. 상단 링크 · `related` · 허브 링크는 현재 노트 기준 상대경로 마크다운 링크 `[이름](../이름/이름.md)` 로 바꾼다(공백은 `%20`). frontmatter 의 `related` 는 그 상대경로 문자열 목록.
- 태그는 frontmatter `tags` 에만 둔다(`#` 본문 태그 없음).
- 갱신 규칙은 SKILL.md §5 그대로.

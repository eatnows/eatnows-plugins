# eatnows-plugins

여러 AI agent(Claude Code · Codex · Antigravity · Cursor · Copilot)에서 쓸 수 있는 skill 과 rule 을 내려받는 CLI. Node 18 이상.

## 사용

```bash
npx github:eatnows/eatnows-plugins list                              # 목록
npx github:eatnows/eatnows-plugins add <이름...>                      # 현재 폴더에 설치 (터미널이면 agent 선택 화면)
npx github:eatnows/eatnows-plugins add <이름> --agent claude,codex    # 설치할 agent 만 지정
npx github:eatnows/eatnows-plugins add <이름> --global                # 현재 폴더 대신 홈 디렉터리(~)에 같은 구조로 설치
```

- `--agent` 를 주지 않고 터미널에서 실행하면 설치할 agent 를 고르는 화면이 뜬다(↑↓ 이동 · space 선택 · `a` 전체 · enter 확인, 기본은 전체 선택). 터미널이 아니면(파이프 · CI) 전체에 설치한다. codex 와 antigravity 는 같은 `.agents/skills/` 를 쓰므로 둘 중 하나만 골라도 설치된다.
- `--agent` 값은 `claude` `codex` `antigravity` `cursor` `copilot` 만 받는다. 다른 값이면 오류 메시지를 내고 멈춘다.
- `--global` 은 위치만 `~` 로 바꾼다. agent 별 전역 설정 경로(예: `~/.codex/`)와 다를 수 있으니 설치 후 각 agent 문서로 확인한다.

## 설치 위치

| agent | skill | rule |
|---|---|---|
| claude | `.claude/skills/` | `.claude/rules/*.md` |
| codex | `.agents/skills/` | `AGENTS.md` (마커 블록, 다시 설치하면 교체) |
| antigravity | `.agents/skills/` | `.agents/rules/*.md` |
| cursor | `.cursor/skills/` | `.cursor/rules/*.mdc` |
| copilot | `.github/skills/` | `.github/instructions/*.instructions.md` |

## 들어 있는 skill

| 이름 | 하는 일 | 필요한 것 |
|---|---|---|
| `architecture-map` | 클릭해서 보는 아키텍처 맵(HTML)과 시나리오별 트래픽 재생 | python3, node, perl, Chrome(검사용, `CHROME` 환경변수로 경로 지정) |
| `herdr-orchestrate` | Herdr 로 작업 · 리뷰 세션을 띄워 위임 → 리뷰 → 반영 루프 | Herdr pane 안(`HERDR_ENV=1`), `herdr` 바이너리, `jq` |

## 라이선스

MIT

## 구성

- `skills/<이름>/SKILL.md` — skill 본문. 같은 폴더의 `scripts/` 등도 함께 복사된다.
- `rules/<이름>.md` — rule. 첫머리에 `description:` frontmatter.
- `skills/<이름>/requires.json` — 의존성(선택).

```json
{ "skills": ["다른-skill"], "external": [{ "name": "herdr", "generate": "herdr --skill" }] }
```

- `skills`: 이 repo 의 다른 skill. 함께 설치된다.
- `external`: 설치 중에 `generate` 명령을 **셸에서 실행**하고, 그 출력을 `<이름>/SKILL.md` 로 저장한다. 이미 있으면 건너뛰고, 명령이 실패하면 경고만 내고 계속한다. 신뢰하는 명령만 적는다.

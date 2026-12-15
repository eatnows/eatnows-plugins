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
| `herdr-orchestrate` | Herdr 로 작업 · 리뷰 세션을 띄워 위임 → 리뷰 → 반영 루프. 세션을 만들 때 같은 계열의 최신 모델을 조회해 쓴다. agent · 모델 · effort 를 세션별로 지정 가능 | Herdr pane 안(`HERDR_ENV=1`), `herdr` 바이너리, `jq`, `perl` |
| `herdr-orchestrate-low` | 위와 같되 최상위 모델 대신 중간 · 가벼운 모델(tier)을 쓰는 저비용판. agent · 모델 · effort 를 세션별로 지정 가능 | 위와 같음 |
| `worklog` | 끝난 작업의 기록(결과 · 변경 · 검증 · 결정 · 미결)을 문서 앱에 노트로 남긴다. 백엔드 `obsidian` · `markdown`, 저장 위치 · 분류(PARA 등 프리셋) · 언어는 사용자 설정. 다른 skill(예: herdr-orchestrate 의 시작 · 완료 처리)이 붙어 쓸 수 있는 선택 기능 | 없음(설정 파일 하나) |

## 모델 지정 (herdr-orchestrate · herdr-orchestrate-low)

`herdr-orchestrate` 는 `top`(기본) · `std`, `herdr-orchestrate-low` 는 `mid`(기본) · `light` tier 를 쓴다. 세션마다 tier 의 agent · 모델 · effort 로 뜬다. `spawn.sh` 가 세션을 만들 때 설치된 CLI 에서 같은 계열의 가장 새 버전(CLI 가 알려 주는 모델 목록)을 찾아 쓰고, 조회에 실패하면 스크립트 표의 기본값을 쓴다. `ORCH_LATEST=0` 으로 조회를 끈다.

```bash
ORCH_KIND=codex ORCH_TIER=light ORCH_EFFORT=high spawn.sh …   # agent · tier · effort
ORCH_MODEL_AGY_MID=gemini-4-hydrogen spawn.sh …                # tier 별 기본 모델만 바꾸기
```

우선순위: `-- --model` > `ORCH_MODEL` > `ORCH_MODEL_<KIND>_<TIER>` > 최신 조회 > 표.

## 작업 기록 (worklog)

```bash
npx github:eatnows/eatnows-plugins add worklog
```

첫 실행 때 설정 파일이 없으면 skill 이 저장할 앱 · 폴더 · **분류 방식**(PARA · 날짜 폴더 · 평평하게 · 직접 정의)을 물어 `~/.config/worklog/config.json` 을 만든다(`XDG_CONFIG_HOME` 존중, `WORKLOG_CONFIG` 로 경로 지정). 설정은 `backend` · `root` 둘만 필수다. 설정이 없으면 기록을 건너뛴다. 노트는 임시 파일에 먼저 써서 민감정보(키 · 토큰 · 개인 경로)를 점검한 뒤 목적지로 옮기고, 선택 입력 `reviews` 로 코드 리뷰 결과(라운드별 판정 · 지적과 처리 · 못 다룬 것)도 남길 수 있다. 노트 양식은 위에 요약 카드(결과 한 줄 · 상태 · PR), 변경 · 검증 · 리뷰는 표, 주의 · 미결은 Obsidian 콜아웃(일반 markdown 백엔드는 인용 블록으로 대체), 결정은 MADR 처럼 결정 요인 · 선택지 비교표 · 결과로 따라오는 장단점으로 쓴다. 분류 기준은 `layout`(프리셋 + 경로 틀)으로 사용자가 정하고, 노트는 도메인 · 이름 · 관련 노트로 서로 연결돼 그래프로 볼 수 있다. PARA 면 노트와 프로젝트 · 영역 허브에 상태(`active` · `done`)를 두고, 완료 처리한 노트는 묻지 않고 `4-Archives/<이름>/` 으로 옮긴다(프로젝트 허브도 노트가 모두 끝나면 함께 보관). 설정 `layout.dateIndex` 를 켜면 노트는 PARA 에 그대로 두고, 작업마다 짧은 링크 파일을 `<폴더>/2026/12/14/soom-작업이름.md` 로 날짜 폴더에 둬 프로젝트를 가로지르는 "그날 무슨 일을 했나" 보기를 만든다("날짜 인덱스 다시 채워줘" 로 기존 노트도 채움). 다른 앱은 `backends/<이름>.md` 를 추가해 붙인다(`backends/CONTRACT.md`).

## 구성

- `skills/<이름>/SKILL.md` — skill 본문. 같은 폴더의 `scripts/` 등도 함께 복사된다.
- `rules/<이름>.md` — rule. 첫머리에 `description:` frontmatter.
- `skills/<이름>/requires.json` — 의존성(선택).

```json
{ "skills": ["다른-skill"], "external": [{ "name": "herdr", "generate": "herdr --skill" }] }
```

- `skills`: 이 repo 의 다른 skill. 함께 설치된다.
- `external`: 설치 중에 `generate` 명령을 **셸에서 실행**하고, 그 출력을 `<이름>/SKILL.md` 로 저장한다. 이미 있으면 건너뛰고, 명령이 실패하면 경고만 내고 계속한다. 신뢰하는 명령만 적는다.

## 라이선스

MIT

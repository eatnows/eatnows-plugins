# eatnows-plugins

여러 AI agent(Claude Code · Codex · Antigravity · Cursor · Copilot)에서 쓸 수 있는 skill 과 rule 을 내려받는 CLI. Node 18 이상.

## 사용

```bash
npx github:eatnows/eatnows-plugins list                              # 목록
npx github:eatnows/eatnows-plugins add <이름...>                      # 현재 폴더에 설치 (터미널이면 agent 선택 화면)
npx github:eatnows/eatnows-plugins add <이름> --agent claude,codex    # 설치할 agent 만 지정
npx github:eatnows/eatnows-plugins add <이름> --global                # 현재 폴더 대신 홈 디렉터리(~)에 같은 구조로 설치
npx github:eatnows/eatnows-plugins add <이름> --dry-run               # 할 일만 출력하고 아무것도 안 함
```

- `--agent` 를 주지 않고 터미널에서 실행하면 설치할 agent 를 고르는 화면이 뜬다(↑↓ 이동 · space 선택 · `a` 전체 · enter 확인, 기본은 전체 선택). 터미널이 아니면(파이프 · CI) 전체에 설치한다. codex 와 antigravity 는 같은 `.agents/skills/` 를 쓰므로 둘 중 하나만 골라도 설치된다.
- `--agent` 값은 `claude` `codex` `antigravity` `cursor` `copilot` 만 받는다. 다른 값이면 오류 메시지를 내고 멈춘다.
- `--global` 은 위치만 `~` 로 바꾼다. agent 별 전역 설정 경로(예: `~/.codex/`)와 다를 수 있으니 설치 후 각 agent 문서로 확인한다. Claude 플러그인 설치에서는 범위가 `user` 가 된다(아래).

## 설치 방식

skill 의 원본은 `skills/` 한 곳이다. agent 마다 설치 방식이 다르다.

| agent | skill | rule |
|---|---|---|
| claude | **플러그인**(`claude plugin install`, 기본) 또는 `.claude/skills/` 복사(`--format copy`) | `.claude/rules/*.md` (복사) |
| codex | `.agents/skills/` 복사 | `AGENTS.md` (마커 블록, 다시 설치하면 교체) |
| antigravity | `.agents/skills/` 복사 | `.agents/rules/*.md` |
| cursor | `.cursor/skills/` 복사 | `.cursor/rules/*.mdc` |
| copilot | `.github/skills/` 복사 | `.github/instructions/*.instructions.md` |

rule 은 플러그인에 담을 수 없어(로드되지 않는다) Claude 도 복사한다.

### Claude: 플러그인 설치

플러그인 `elp` 하나에 모든 skill 이 담긴다(`.claude-plugin/marketplace.json` 이 repo 루트를 가리키고 `skills/` 를 그대로 읽는다 — 복제본 없음). 그래서 `add <이름> --agent claude` 는 일부만 골라도 **전부 설치**하며, 실행 전에 그렇게 알린다. 외부 의존성(`herdr` 등)도 전체 skill 몫을 만든다. 골라서 설치하려면 `--format copy`. `add` 는 아래 명령을 **먼저 보여 주고, 확인(`y`)을 받은 뒤** 실행한다.

```bash
claude plugin marketplace add eatnows/eatnows-plugins --scope project   # --global 이면 --scope 없이(user)
claude plugin marketplace update elp
claude plugin install elp@elp -s project                     # --global 이면 -s user

# project 범위는 `.claude/settings.json` 에 마켓플레이스 선언(`extraKnownMarketplaces`)과 `enabledPlugins` 가 함께 들어가 커밋해 팀이 공유할 수 있다
```

| 옵션 | 뜻 |
|---|---|
| `--format plugin\|copy` | 기본 `plugin`. `copy` 면 예전처럼 `.claude/skills/` 로 복사. Claude 에만 의미 있다 |
| `--dry-run` | 실행할 명령 · 복사할 경로만 출력하고 아무것도 하지 않는다(모든 agent 공통) |
| `--yes`, `-y` | 명령 확인 프롬프트를 건너뛴다. 기존 복사본 삭제까지 수락하지는 않는다 |
| `--remove-old` | 같은 이름의 기존 복사본을 지울 후보로 올린다(아래). 삭제 확인은 따로 받는다 |
| `--marketplace <소스>` | 마켓플레이스 소스 바꾸기(기본 `eatnows/eatnows-plugins`). 로컬 경로를 주면 그 폴더에서 바로 로드되므로, 임시 폴더(예: npx 캐시)는 주지 않는다. 같은 이름(`elp`)으로 이미 다른 소스가 등록돼 있으면 claude 가 소스를 조용히 바꾸고 설치한 플러그인도 새 소스에서 갱신하니 주의. `--marketplace` 를 준 경우에만 실행 전에 경고를 출력하고, 기존 소스와 비교하지는 않는다(범위가 달라도 같은 이름이면 바뀔 수 있다). 로컬 경로를 project 범위로 쓰면 그 절대 경로가 커밋 대상 `.claude/settings.json` 에 들어간다 |

폴더 복사로 **폴백**하는 경우(폴백했다고 출력한다): `claude` 명령이 없을 때 · 마켓플레이스 등록이 실패했을 때 · 플러그인 `install` 이 실패했을 때 · 터미널이 아니고 `--yes` 도 없어서 확인을 받을 수 없을 때(파이프 · CI 는 예전과 같이 복사). 확인에 `n` 이면 실행도 복사도 외부 의존성(`herdr` 등) 생성도 하지 않는다. 이 CLI 는 `~/.claude/plugins/*` 나 `settings.json` 을 직접 쓰지 않는다 — 그건 `claude` 가 쓴다.

**호출 이름.** 플러그인으로 설치한 skill 은 `/elp:<skill>` 로 부른다(`/elp:worklog`, `/elp:herdr-orchestrate`, `/elp:herdr-orchestrate-low`, `/elp:architecture-map`, `/elp:readback`). 복사본은 `/worklog`. skill 끼리 서로 부르는 대목은 어느 쪽 이름이든 읽히게 적혀 있다.

**기존 복사본.** 고른 skill 이 설치 범위와 같은 폴더(project → `.claude/skills/<이름>`, `--global` → `~/.claude/skills/<이름>`)에 이미 있으면 설치 뒤에 경로를 알려 준다(이 CLI 가 설치한 것인지는 기록이 없어 이름과 `SKILL.md` 로만 찾는다). 같은 이름을 두 방식으로 두면 둘 다 로드돼 충돌은 없지만 트리거가 겹칠 수 있다. 지우려면 `--remove-old` 를 붙이면 되고, 그래도 경로를 보여 주고 `[y/N]` 를 따로 묻는다(터미널이 아니면 지우지 않는다). 고르지 않았지만 플러그인에 담겨 겹치는 복사본도 경로만 알리고 지우지 않는다. 다른 범위의 복사본(예: project 설치 때의 `~/.claude/skills`)은 "참고"로 경로만 알리고 지우지 않는다.

**갱신 · 제거.**

```bash
claude plugin marketplace update elp           # 목록 새로 받기
claude plugin update elp@elp -s project     # 갱신 (재시작 필요, -s 는 설치한 범위)
claude plugin uninstall elp@elp -s project  # 제거(모든 skill)
```

버전은 `marketplace.json` 에 적지 않는다. 적지 않으면 repo 의 커밋 SHA 가 버전이라 커밋마다 `update` 가 새 내용을 받는다(적으면 그 문자열이 바뀔 때만 갱신된다 — 일일이 올려야 하므로 쓰지 않는다). 이 CLI 에는 `remove` 가 없다.

**마이그레이션(복사본 → 플러그인).** `add <이름> --agent claude --remove-old` 한 번이면 플러그인을 설치하고 기존 복사본 삭제를 확인한다. 손으로 하려면 `claude plugin install elp@elp -s user` 후 `rm -r ~/.claude/skills/<이름>`. 되돌리려면 `uninstall` 후 `add <이름> --agent claude --format copy`.

**옛 이름에서 옮기기.** 예전에 `<이름>@eatnows-plugins` 로 설치했다면 옛 플러그인과 마켓플레이스를 지우고 다시 설치한다. 그대로 두면 같은 skill 이 두 번 로드될 수 있다.

```bash
claude plugin uninstall <이름>@eatnows-plugins -s user     # 설치한 skill 마다, -s 는 설치한 범위(user · project)
claude plugin marketplace remove eatnows-plugins
npx github:eatnows/eatnows-plugins add <이름> --agent claude --global   # project 범위였다면 --global 없이
```

project 범위였다면 `.claude/settings.json` 에 `eatnows-plugins` 항목이 남았는지 확인해 지운다.

## 들어 있는 skill

| 이름 | 하는 일 | 필요한 것 |
|---|---|---|
| `architecture-map` | 클릭해서 보는 아키텍처 맵(HTML)과 시나리오별 트래픽 재생 | python3, node, perl, Chrome(검사용, `CHROME` 환경변수로 경로 지정) |
| `herdr-orchestrate` | 새 작업은 크기와 상관없이 Herdr 로 매니저 세션부터 띄워 넘긴다. 매니저는 작은 작업은 직접 하고, 큰 작업은 작업 · 리뷰 세션을 띄워 위임 → 리뷰 → 반영 루프. 세션을 만들 때 같은 계열의 최신 모델을 조회해 쓴다. agent · 모델 · effort 를 세션별로 지정 가능 | Herdr pane 안(`HERDR_ENV=1`), `herdr` 바이너리, `jq`, `perl` |
| `herdr-orchestrate-low` | 위와 같되 매니저를 언제나 중간 모델로 두고, 최상위 모델은 사용자가 고를 때만 쓰는 저비용판. agent · 모델 · effort 를 세션별로 지정 가능 | 위와 같음 |
| `readback` | 일을 받으면 시작 전에 요청자의 목표 · 풀려는 문제를 자기 말로 되짚고 불명확한 점을 짚은 뒤 `GO` 나 정정을 기다린다(복명복창) | 없음 |
| `worklog` | 끝난 작업의 기록(결과 · 성과 · 변경 · 검증 · 결정 · 미결)을 문서 앱에 노트로 남긴다. 백엔드 `obsidian` · `markdown`, 저장 위치 · 분류(PARA 등 프리셋) · 언어는 사용자 설정. 다른 skill(예: herdr-orchestrate 의 시작 · 완료 처리)이 붙어 쓸 수 있는 선택 기능 | 없음(설정 파일 하나) |

## 모델 지정 (herdr-orchestrate · herdr-orchestrate-low)

`herdr-orchestrate` 는 `std`(기본, sonnet 급) · `top`(opus 급) · `light`(haiku 급), `herdr-orchestrate-low` 는 `mid`(기본) · `light` tier 를 쓴다. 세션마다 tier 의 agent · 모델 · effort 로 뜬다. `spawn.sh` 가 세션을 만들 때 설치된 CLI 에서 같은 계열의 가장 새 버전(CLI 가 알려 주는 모델 목록)을 찾아 쓰고, 조회에 실패하면 스크립트 표의 기본값을 쓴다. `ORCH_LATEST=0` 으로 조회를 끈다.

```bash
ORCH_KIND=codex ORCH_TIER=light ORCH_EFFORT=high spawn.sh …   # agent · tier · effort
ORCH_MODEL_AGY_MID=gemini-4-helium spawn.sh …                # tier 별 기본 모델만 바꾸기
```

우선순위: `-- --model` > `ORCH_MODEL` > `ORCH_MODEL_<KIND>_<TIER>` > 최신 조회 > 표.

## 작업 기록 (worklog)

```bash
npx github:eatnows/eatnows-plugins add worklog
```

첫 실행 때 설정 파일이 없으면 skill 이 저장할 앱 · 폴더 · **분류 방식**(PARA · 날짜 폴더 · 평평하게 · 직접 정의)을 물어 `~/.config/worklog/config.json` 을 만든다(`XDG_CONFIG_HOME` 존중, `WORKLOG_CONFIG` 로 경로 지정). 설정은 `backend` · `root` 둘만 필수다. 설정이 없으면 기록을 건너뛴다. 노트는 임시 파일에 먼저 써서 민감정보(키 · 토큰 · 개인 경로)를 점검한 뒤 목적지로 옮기고, 선택 입력 `reviews` 로 코드 리뷰 결과(라운드별 판정 · 지적과 처리 · 못 다룬 것)도 남길 수 있다. 분류 기준은 `layout`(프리셋 + 경로 틀)으로 사용자가 정하고, 노트는 도메인 · 이름 · 관련 노트로 서로 연결돼 그래프로 볼 수 있다. 도메인(studio · ai 처럼 제품 안의 영역)은 넘기지 않으면 작업 내용에서 정하고, 같은 이름의 기존 노트가 쓰는 값을 먼저 쓴다. PARA 면 노트와 프로젝트 · 영역 허브에 상태(`active` · `done`)를 두고, 완료 처리한 노트는 묻지 않고 `4-Archives/<이름>/` 으로 옮긴다(프로젝트 허브도 노트가 모두 끝나면 함께 보관). 설정 `layout.dateIndex` 를 켜면 노트는 PARA 에 그대로 두고, 작업마다 짧은 링크 파일을 `<폴더>/2026/12/14/soom-작업이름.md` 로 날짜 폴더에 둬 프로젝트를 가로지르는 "그날 무슨 일을 했나" 보기를 만든다("날짜 인덱스 다시 채워줘" 로 기존 노트도 채움). 다른 앱은 `backends/<이름>.md` 를 추가해 붙인다(`backends/CONTRACT.md`).

**qmd 검색(선택).** [qmd](https://github.com/tobi/qmd) 로 노트를 검색하려면 볼트를 컬렉션으로 한 번 등록한다(날짜 인덱스 폴더는 빼는 편이 결과가 깔끔하다).

```bash
qmd collection add <root> --name worklog --mask "{1-Projects,2-Areas,3-Resources,4-Archives}/**/*.md"
qmd embed
```

그 뒤로는 skill 의 frontmatter hook(`scripts/qmd-refresh.sh`)이 알아서 갱신한다. worklog 를 부른 세션에서만 등록되고, Bash 명령이 끝날 때마다 `root` 아래 노트가 마지막 갱신 뒤 바뀌었는지만 본다. 바뀌었고 `root` 를 경로로 둔 qmd 컬렉션이 있으면 `qmd update` · `qmd embed` 를 백그라운드로 돌린다. 모델을 거치지 않아 토큰을 쓰지 않고, qmd · 설정 · 컬렉션 중 하나라도 없으면 아무것도 하지 않는다(오류 표시 없음).

## 구성

- `skills/<이름>/SKILL.md` — skill 본문. 같은 폴더의 `scripts/` 등도 함께 복사된다.
- `rules/<이름>.md` — rule. 첫머리에 `description:` frontmatter.
- `.claude-plugin/marketplace.json` — Claude 플러그인 목록. 플러그인 `elp` 하나가 `skills/` 전체를 담으므로 skill 을 추가해도 고칠 것이 없다.
- `skills/<이름>/requires.json` — 의존성(선택).

```json
{ "skills": ["다른-skill"], "external": [{ "name": "herdr", "generate": "herdr --skill" }] }
```

- `skills`: 이 repo 의 다른 skill. 함께 설치된다.
- `external`: 설치 중에 `generate` 명령을 **셸에서 실행**하고, 그 출력을 `<이름>/SKILL.md` 로 저장한다. 이미 있으면 건너뛰고, 명령이 실패하면 경고만 내고 계속한다. 신뢰하는 명령만 적는다.

## 라이선스

MIT

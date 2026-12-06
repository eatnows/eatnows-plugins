# 데이터 모델과 작성 규약

`template/page.html` 이 그리는 것과 `template/build.py` 가 끼워 넣는 데이터 파일의 계약.

## 캔버스 좌표

- viewBox `1600 × 900`. 왼쪽 열(x 50~270)은 클라이언트·외부 호출자, 가운데 큰 상자(`box:true`, 예 x 360~1120)는 대상 시스템의 프로세스, 오른쪽 열(x 1240~1560)은 상류·외부 시스템.
- 큰 상자 안은 레이어 순서대로 위→아래(템플릿이 지원하는 레이어 키: apps → domain → infra → common, 외부는 ext. 이 키만 쓴다 — 아래 「화면 규칙」). 같은 행에 상자 둘 이상이면 간격 20~40.
- 상자 폭은 제목(17px bold)과 보조 줄(12.5px)이 들어가는지로 정한다. 라틴 1자 ≈ 7px(보조) · 9.5px(제목), 한글 1자 ≈ 12.5px · 17px. 패딩 16px. 넘치면 `check.py` 가 `text overflow` 로 잡는다.

## map.js — `LAYER` · `NODES` · `EDGES`

```js
const LAYER = { apps:'apps', domain:'domain', infra:'infra', common:'common', ext:'외부 시스템' }; // 레이어 키 → 상자 아래 태그 글자
const NODES = [
  { id:'fe', layer:'common', x:50, y:380, w:220, h:120, title:'…', sub:['한 줄', '한 줄'], tag:'D1', dashed:true,
    role:'드로어 머리글의 한 문장',
    sections:[ ['절 제목', ['항목(HTML 허용 · <code> · <strong>)', '…']], … ] },   // 「모듈 메모 · 결정」 탭
  { id:'core', box:true, x:360, y:110, w:760, h:680, title:'…', sub:'한 문장', tag:'D2' },   // 큰 상자: 클릭 불가 · 드로어 없음
];
const EDGES = [
  { id:'e_fe_apps', traffic:true, from:'fe', to:'apps', label:'…', path:'M270,420 C320,420 330,235 390,235', lx:280, ly:372, style:'solid',
    role:'…', sections:[…] },   // style: solid | dashed | dotted(후속·외부)
];
```

- `id` 는 영문 소문자. 간선 id 는 `e_<from>_<to>`. 시나리오 · 내부 다이어그램이 이 id 로 참조한다.
- `layer` 는 색을 정한다(`--apps` `--domain` `--infra` `--common` `--ext`). `dashed:true` 는 「후속·선택」.
- `tag` 는 설계 문서의 결정·질문 번호(D1 · Q3). 이 번호는 **맵 안에서만** 쓴다 — 레포 코드·주석엔 넣지 않는다.
- `path` 는 SVG d 문자열. 화살표 머리는 끝점에 자동. 라벨 배경 사각형은 `lx, ly` 기준 폭 `글자수 × 7.2 + 14` 이라 노드와 겹치면 `check.py` 가 잡는다.
- `x · y · w · h`(노드)와 `path · lx · ly`(간선)는 맵의 「배치 복사」 JSON 과 같은 필드다. 사용자가 끌어 옮긴 배치는 `apply_layout.py data/map.js layout.json` 으로 되적는다(SKILL.md § 4½). `path` 는 `x,y` 쌍을 공백으로 잇는 절대 좌표(`M… C… L…`)로만 써야 평행이동이 된다.
- `traffic:true` 인 간선만 배경 흐름 애니메이션(`흐름 끄기` 버튼)이 돈다.
- 간선 라벨에 턴 번호(①②…)를 넣지 않는다 — 시나리오 번호와 충돌한다. 라벨은 무엇이 오가는지만.

## inner.js — `INNER[nodeId]` 상자별 내부 클래스 다이어그램

```js
const INNER = {};
INNER.apps = { rows: [ [n, n], [n], [{…, col:0}] ],   // 행 배열. 한 행에 1개면 전폭, 2개면 두 열. col 로 열 고정
  roles: [ ['classId', '왜 있고 무엇을 책임지나 · 무엇은 하지 않나'], … ],
  msgs: [ { n:1, from:'a', to:'b', label:'의미가 먼저 — … <code>메서드()</code>', dashed:true, via:12, shift:14, list:true }, … ] };
INNER.domain = [ { title:'① …', rows, roles, msgs }, { title:'② …', … } ];   // 다이어그램 여러 장이면 배열
// n = { id, name:'ClassName (domain)', layer, kind:'new'|'existing'|'port'|'ext'|'later', notes:['한 줄', '한 줄'] }
```

- **로직을 가진 클래스만** 그린다. DTO · 엔티티 · 설정 클래스는 뺀다. 다른 모듈의 클래스는 `kind:'ext'` 로 `(domain)` 같은 출처를 이름에 붙인다.
- `kind` — new 실선 · existing 점선 + 「재사용」 · port 둥근 모서리 + «port» · ext 채움 · later 「후속」.
- `via:12` / `via:452` 는 왼쪽·오른쪽 통로로 꺾어 다른 상자를 피한다(`shift` 로 y 보정). `via:[[x,y],…]` 는 임의 꺾임. 전폭 상자로 가는 화살표는 렌더러가 세로로 맞춘다.
- `list:true` 는 화살표 없이 목록에만 적는 메모(규칙 · 스키마 포인터).
- 라벨은 **의미 우선**. 메서드명은 `<code>` 로 뒤에 붙인다.
- 캔버스 폭 472, 두 열 각 196. 이름은 10px 모노라 ≈ 6px/자 — 두 열은 약 30자, 전폭 상자는 약 65자를 넘으면 렌더러가 글자 간격을 줄여 맞춘다.

## schema.js — `SCHEMA[nodeId]` 드로어 기본 탭 하단의 스키마 표

```js
const SCHEMA = {};
SCHEMA.db = `<h4 class="isub">스키마 — …</h4><p class="inote">…</p>` + schemaTable(['컬럼','타입','의미','쓰는 흐름'], [['id','bigint','내부 PK','—'], …]) + `<h5>제약 · 인덱스</h5><ul>…</ul>`;
```

`schemaTable(cols, rows)` 는 템플릿 함수. 첫 열은 `<code>` 로 감싼다. 긴 키 이름은 `<wbr>` 로 끊을 자리를 준다. 좁은 드로어에선 표만 가로 스크롤한다.

## scenarios.js — 사용자 시나리오와 트래픽

```js
const COMBO = () => all(sse('e_a_b'), ['e_c_d', { dur: 900, count: 4, gap: 230 }], sse('e_e_f'));   // 자주 쓰는 조합은 이름을 붙인다
const SCENARIOS = [
  { g:'정상 흐름', title:'…', later:false,
    sum:'두세 문장 요약',
    steps:[ ['①', '단계 설명(HTML)', () => go('e_fe_apps', ['e_apps_domain', { dur: 400 }], rv('e_fe_apps'))], … ],
    handle:['어떻게 처리되나 — 한 줄씩'], end:'결과 한 줄' },
];
```

템플릿이 주는 헬퍼:

| 헬퍼 | 뜻 |
|---|---|
| `go(...xs)` | 순서대로. 원소는 `'edgeId'` · `['edgeId', opts]` · 함수 |
| `all(...xs)` | 동시에 |
| `rv(id, o)` | 응답(역방향) · `er(id, o)` 에러 응답(빨간 패킷) · `sse(id, o)` 스트림(보라 패킷 여러 개) |
| `mark('dead'\|'fail'\|'ok', ...nodeIds)` | 상자 상태 표시(죽음 · 실패 · 정상) — 즉시 켜진다 |
| `cut(...edgeIds)` | 끊긴 연결(빨간 점선) |
| `W(ms)` | 대기(드라이런에선 0) |

travel 옵션: `reverse` · `dur` · `count` · `gap` · `sse` · `err`. 패킷이 떠날 때 보내는 상자와 간선이, 도착할 때 받는 상자가 켜지고 한 번 맥동한다. 단계가 끝나도 켜진 채 남는다.

- `mark` · `cut` · `er` 는 장애 표시도 겸한다 — 캔버스 상자 알약 · 끊긴 간선 ✕ · 시나리오 목록 배지(✕ 다운 · ! 실패 · ⚡ 끊김 · ↩ 에러 응답)와 단계 배지(여기에는 ✓ 정상도 나온다)가 여기서 나온다. 장애 시나리오인데 배지가 없으면 그 단계에 `mark`/`cut`/`er` 를 빠뜨린 것이다.
- 시나리오 묶음(`g`)은 정상 흐름 → 끊김·장애 → 거절·충돌 → 조작·조회 → 후속 순으로 둔다. `later:true` 는 「후속」 배지.
- 단계 하나엔 트래픽이 반드시 하나는 있어야 한다. 설명만 있는 단계는 `check.py` 가 `nothing lit` 으로 잡는다.
- 시나리오의 관련 요소는 모든 단계를 드라이런(`DRY`)해 모은다 — `travel` · `mark` · `cut` 만 요소를 등록하므로 다른 DOM 조작을 step 함수에 넣지 않는다.
- 변형은 새 시나리오가 아니라 마지막 단계 「변형 —」 으로 붙인다.

## links.js

```js
const LINKS = { order: { note: '정확한 구현 순서는 별도 문서 → ', href: 'https://example.com/구현-순서', label: '구현 순서' } };
```
`order` 가 없으면 드로어의 링크 문단이 빠진다.

## 화면 규칙(템플릿이 이미 지킨다 · 바꾸지 말 것)

- 라이트/다크 색 토큰(OS 설정을 따른다), 폰트는 Google Fonts(Noto Sans KR · JetBrains Mono)만, 외부 스크립트 없음.
- 900px 미만이면 시나리오 패널이 접히고 헤더 「☰ 시나리오」로 연다. 640px 미만이면 드로어가 아래에서 올라온다.
- 범례는 `LAYER` 로 그린다(키 → 색 · 글리프 ◧ apps · ◆ domain · ▤ infra · ○ common · ⬡ ext). 글리프는 색을 못 보는 사람 · 흑백 인쇄용 두 번째 단서다 — 레이어 키를 새로 만들면 색 토큰과 `GLYPH` 둘 다 없어 `•` 로 나온다.
- 노드 그룹의 첫 `rect` 는 `body`(내부 다이어그램은 `b`)여야 한다 — `check.py` 가 그것으로 넘침 · 겹침을 잰다. 장식 요소 클래스는 `bar` · `gl` · `pill` · `kp` · `ptail`.
- 상태 클래스 이름: SVG 는 `filtered` · `dim` · `flowing`, 노드는 `rel` `cur` `hit` `dead` `fail` `ok`, 간선은 `rel` `step` `cut` `active`. 배치 편집이 쓰는 `edit` · `dragging`(SVG), `active` · `near` · `sizing`(노드), `hl` · `rev`(간선)도 있다. **패널 클래스(`scen` · `sc` · `sct` …)와 겹치는 이름을 SVG 에 쓰지 않는다** — 겹치면 칩과 버튼이 지도 밑에 깔린다.

#!/usr/bin/env bash
# 새 탭을 만들거나 pane 을 쪼개고 그 안에 에이전트(기본 claude)를 띄운다. 성공하면 pane id 를 stdout 한 줄로 낸다.
# usage: spawn.sh <name> <cwd> tab "<탭 이름>" [-- <agent args...>]                  새 탭 (탭 id 는 stderr 에 `tab=<id>`)
#        spawn.sh <name> <cwd> [right|down] [split-from-pane-id] [-- <agent args...>]   기존 pane 쪼개기
# 환경변수(모두 선택):
#   ORCH_KIND   agent 종류(claude|codex|agy|cursor|copilot …, herdr agent start --kind 값). 기본 claude.
#   ORCH_TIER   top(기본: Claude opus 급) | std(Claude sonnet 급)
#   ORCH_MODEL  모델 직접 지정. ORCH_MODEL_<KIND>_<TIER> 로 tier 별 기본값만 바꿀 수도 있다.
#   ORCH_LATEST=0  세션을 만들 때 하는 최신 버전 조회를 끈다(기본: 켬, 조회 실패 시 아래 표 값). claude 는 별칭이라 조회하지 않는다.
#   ORCH_EFFORT effort 직접 지정(기본: 지정하지 않음).
# `-- --model <id> --effort <lv>` 처럼 agent 인자로 직접 준 값이 있으면 그것이 제일 우선이다.
# claude 일 때만 세션 이름(--name)을 "<네모> <역할> <name>" 으로 준다.
set -euo pipefail
test "${HERDR_ENV:-}" = 1 || { echo "Herdr pane 안이 아니다 (HERDR_ENV != 1)" >&2; exit 1; }

kind=${ORCH_KIND:-claude} tier=${ORCH_TIER:-top} effort=${ORCH_EFFORT:-}
[ "$tier" = top ] || [ "$tier" = std ] || { echo "ORCH_TIER 는 top | std: $tier" >&2; exit 1; }
name=${1:?name} cwd=${2:?cwd}; shift 2
dir=right from=
[ $# -gt 0 ] && [ "$1" != -- ] && { dir=$1; shift; }
[ $# -gt 0 ] && [ "$1" != -- ] && { from=$1; shift; }
[ "${1:-}" = -- ] && shift

[[ $name =~ ^[a-z][a-z0-9_-]{0,31}$ ]] || { echo "이름 규칙 위반: [a-z][a-z0-9_-]{0,31}" >&2; exit 1; }
[ -d "$cwd" ] || { echo "cwd 없음: $cwd" >&2; exit 1; }
# 이름은 Herdr 세션 전체에서 유일해야 한다 — 겹치면 남의 에이전트에 프롬프트가 들어간다.
if herdr agent get "$name" >/dev/null 2>&1; then
  echo "이름 사용 중: $name — 다른 이름을 고른다" >&2; exit 1
fi

# >>> model — tier → agent 인자(--model / --effort). "$@" 는 여기서 agent 인자만 남아 있다.
case "$kind:$tier" in # tier 별 모델 계열 후보(앞이 우선 — 계정에 없으면 다음 계열)와, 조회에 실패했을 때 쓰는 기본 id. 표에 없는 kind 는 모델을 붙이지 않는다.
  claude:top) chain=opus;   tier_model=opus ;;               claude:std) chain=sonnet; tier_model=sonnet ;;
  codex:top)  chain="astra sol terra"; tier_model=gpt-6-astra ;;   codex:std)  chain="terra luna"; tier_model=gpt-6.1-terra ;;
  agy:top)    chain="carbon neon hydrogen"; tier_model=gemini-4-carbon ;;   agy:std) chain="neon hydrogen"; tier_model=gemini-4-neon ;;
  *) chain=; tier_model= ;;
esac

has_model() { local a; for a in "$@"; do case $a in --model|--model=*|-m|-m?*|model=*) return 0 ;; esac; done; return 1; }
has_effort() { local a; for a in "$@"; do case $a in --effort|--effort=*|model_reasoning_effort=*) return 0 ;; esac; done; return 1; }
ver_of() { printf '%s\n' "$1" | sed -nE 's/^(gpt|gemini)-([0-9]+(\.[0-9]+)*)-.*/\2/p'; }

# 세션을 만들 때 설치된 CLI 에서 같은 계열의 가장 새 버전을 찾는다. 실패하면 빈 값(→ 위 표 값).
codex_latest() { # codex 가 캐시한 모델 목록에서 gpt-<버전>-<계열> 중 가장 높은 버전
  jq -r '(.models // .)[] | select(.visibility=="list") | .slug' "$HOME/.codex/models_cache.json" 2>/dev/null \
    | sed -nE "s/^(gpt-([0-9]+(\.[0-9]+)*)-$1)\$/\2 \1/p" | sort -V | tail -1 | cut -d' ' -f2
}
agy_models() { # 이 계정에서 쓸 수 있는 "<버전> <계열>" 목록. 조회에 몇 초 걸려 1시간 캐시하고, 실패하면 5분간 다시 조회하지 않는다.
  local d="${TMPDIR:-/tmp}/herdr-orchestrate-models" c f raw tmp
  c=$d/agy-models.txt f=$d/agy-models.failed
  mkdir -p "$d" 2>/dev/null || return 0
  if [ -z "$(find "$c" -mmin -60 2>/dev/null)" ]; then
    [ -z "$(find "$f" -mmin -5 2>/dev/null)" ] || return 0
    raw=$(mktemp "$d/raw.XXXXXX" 2>/dev/null) || return 0
    tmp=$(mktemp "$d/list.XXXXXX" 2>/dev/null) || { rm -f "$raw"; return 0; }
    # 파이프 대신 파일로 받아서 agy 가 자식을 남겨도 본체가 끝나면 넘어간다. cwd 는 캐시 폴더(프롬프트가 실행돼도 repo 를 건드리지 않게).
    (cd "$d" && perl -e 'alarm 20; exec @ARGV' agy --model __probe__ -p . >"$raw" 2>&1) || true
    sed -nE 's/^ *Gemini ([0-9]+(\.[0-9]+)*) ([A-Za-z]+) \(.*/\1 \3/p' "$raw" | sort -u > "$tmp" || true
    if [ -s "$tmp" ]; then mv "$tmp" "$c"; rm -f "$f"; else rm -f "$tmp"; : > "$f"; fi
    rm -f "$raw"
  fi
  cat "$c" 2>/dev/null || true
}
latest_id() { # latest_id <kind> <계열> <agy 목록> → 모델 id (없으면 빈 값)
  case "$1" in
    codex) codex_latest "$2" ;;
    agy) local v; v=$(printf '%s\n' "$3" | awk -v f="$2" 'tolower($2)==f {print $1}' | sort -V | tail -1) || true
         [ -z "$v" ] || echo "gemini-$v-$2" ;;
  esac
}

# 모델 우선순위: -- --model(agent 인자) > ORCH_MODEL > ORCH_MODEL_<KIND>_<TIER> > 최신 조회(ORCH_LATEST=0 으로 끔) > 위 표
tier_var=ORCH_MODEL_$(printf '%s_%s' "$kind" "$tier" | tr 'a-z' 'A-Z' | tr -c 'A-Z0-9' _)
model=${ORCH_MODEL:-${!tier_var:-}}
if [ -z "$model" ] && ! has_model "$@"; then
  model=$tier_model
  if [ "${ORCH_LATEST:-1}" = 1 ] && [ "$kind" != claude ] && [ -n "$chain" ]; then
    list=; [ "$kind" != agy ] || list=$(agy_models || true)
    found=
    for f in $chain; do
      found=$(latest_id "$kind" "$f" "$list" || true)
      if [ -n "$found" ]; then # 앞 계열이 계정에 없어 더 낮은 계열로 내려갔으면 effort 를 올려 보완한다
        [ "$f" = "${chain%% *}" ] || [ -n "${ORCH_EFFORT:-}" ] || effort=high
        break
      fi
    done
    if [ -n "$found" ] && [ "${found##*-}" = "${tier_model##*-}" ]; then # 같은 계열인데 표 값보다 낮은 버전이면 무시한다
      fv=$(ver_of "$found"); tv=$(ver_of "$tier_model")
      [ -z "$fv" ] || [ -z "$tv" ] || [ "$(printf '%s\n%s\n' "$tv" "$fv" | sort -V | tail -1)" = "$fv" ] || found=
    fi
    if [ -n "$found" ] && [ "$found" != "$tier_model" ]; then
      echo "model: $kind/$tier 표 $tier_model → 조회 $found${effort:+ (effort $effort)}" >&2; model=$found
    fi
  fi
fi
case "$kind" in
  claude|agy)
    if [ -n "$model" ] && ! has_model "$@"; then set -- --model "$model" "$@"; fi
    if [ -n "$effort" ] && ! has_effort "$@"; then set -- --effort "$effort" "$@"; fi ;;
  codex)
    if [ -n "$model" ] && ! has_model "$@"; then set -- --model "$model" "$@"; fi
    if [ -n "$effort" ] && ! has_effort "$@"; then set -- -c "model_reasoning_effort=\"$effort\"" "$@"; fi ;;
  *)
    if [ -n "${ORCH_MODEL:-}${ORCH_EFFORT:-}" ]; then echo "model: $kind 는 ORCH_MODEL · ORCH_EFFORT 를 적용하지 않는다 — -- <agent 인자> 로 넘긴다" >&2; fi ;;
esac
# <<< model

if [ "$dir" = tab ]; then
  # 네 번째 인자가 탭 이름이다 — 탭 줄에서 무슨 작업인지 읽히게 짧은 요약을 준다.
  [ -n "$from" ] || { echo "탭 이름이 없다: spawn.sh <name> <cwd> tab \"<탭 이름>\"" >&2; exit 1; }
  # 워크스페이스를 명시한다 — 생략하면 사용자가 지금 보고 있는 워크스페이스에 탭이 생긴다.
  # 환경변수의 워크스페이스는 pane 이 옮겨지면 낡는다 — 지금 위치를 Herdr 에 물어본다.
  ws=(); here=$(herdr pane get "${HERDR_PANE_ID:-}" 2>/dev/null | jq -r '.result.pane.workspace_id // empty' || true)
  [ -n "$here" ] && ws=(--workspace "$here")
  created=$(herdr tab create ${ws[@]+"${ws[@]}"} --cwd "$cwd" --label "$from" --no-focus)
  pane=$(jq -r .result.root_pane.pane_id <<<"$created")
  [ -n "$pane" ] && [ "$pane" != null ] || { echo "tab create 실패" >&2; exit 1; }
  echo "tab=$(jq -r .result.tab.tab_id <<<"$created")" >&2
else
  [ "$dir" = right ] || [ "$dir" = down ] || { echo "방향은 tab | right | down: $dir" >&2; exit 1; }
  target=(--current); [ -n "$from" ] && target=(--pane "$from")
  pane=$(herdr pane split "${target[@]}" --direction "$dir" --cwd "$cwd" --no-focus | jq -r .result.pane.pane_id)
  [ -n "$pane" ] && [ "$pane" != null ] || { echo "pane split 실패" >&2; exit 1; }
fi

# 역할 표시 — 이름 접미어로 색 네모 + 한글 한 단어를 정한다.
case "$name" in
  *-mgr|*-mgr-*) role="⬜ 매니저" ;;
  *-work|*-work-*|*-work[0-9]*) role="🟨 코드" ;;
  *-doc|*-doc-*|*-doc[0-9]*) role="🟨 문서" ;;
  *-review|*-review-*|*-review[0-9]*) role="🟪 리뷰" ;;
  *-verify|*-verify-*|*-verify[0-9]*) role="🟪 검증" ;;
  *-data|*-data-*|*-search|*-search-*) role="🟧 검색" ;;
  *) role="🟧 분석" ;;
esac
# Claude 세션 이름은 "<네모> <역할> <Herdr 이름>" — 이 문자열 전체가 SendMessage 의 주소다(ListAgents 에 이대로 뜬다).
# Herdr 에이전트 이름은 네모 없는 $name 그대로다(herdr agent get/read 에 쓴다).
[ "$kind" = claude ] && case " $* " in *" --name "*|*" --name="*|*" -n "*) ;; *) set -- --name "$role $name" "$@" ;; esac
# 방금 만든 pane 은 셸이 아직 준비 전이라 첫 start 가 조용히 실패하곤 한다 — 한 번만 시도하면 빈 pane 을 남기고 죽는다.
# start 의 종료코드는 믿지 않고(agent_not_ready 오탐) 실제 점유를 확인하며, 안 떴으면 다시 start 한다.
got=
for _ in 1 2 3 4 5 6; do
  herdr agent start "$name" --kind "$kind" --pane "$pane" -- "$@" >/dev/null 2>&1 || true
  for _ in 1 2 3 4; do
    got=$(herdr agent get "$name" 2>/dev/null | jq -r '.. | .pane_id? // empty' 2>/dev/null | head -1 || true)
    [ "$got" = "$pane" ] && break 2
    sleep 0.5
  done
done
[ "$got" = "$pane" ] || { echo "에이전트가 $pane 에 안 떴다 — herdr pane read $pane 로 확인하고, 빈 pane 이면 herdr pane close $pane" >&2; exit 1; }
# pane 라벨에도 같은 표시 — Herdr 화면에서 이 세션이 그 작업 안에서 무슨 일을 하는지 보이게.
herdr pane rename "$pane" "$role $name" >/dev/null 2>&1 || true
# Herdr 사이드바 · 에이전트 목록에 뜨는 표시 이름(display_agent)도 같게 — 안 주면 전부 "claude" 로만 보인다.
# 에이전트가 뜬 뒤에 보고한다(빈 pane 에 먼저 주면 에이전트 감지 때 덮일 수 있다).
herdr pane report-metadata "$pane" --source herdr-orchestrate --display-agent "$role $name" >/dev/null 2>&1 || true
echo "$pane"

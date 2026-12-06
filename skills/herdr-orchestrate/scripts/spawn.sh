#!/usr/bin/env bash
# 새 탭을 만들거나 pane 을 쪼개고 그 안에 claude 에이전트를 띄운다. 성공하면 pane id 를 stdout 한 줄로 낸다.
# usage: spawn.sh <name> <cwd> tab "<탭 이름>" [-- <claude args...>]                  새 탭 (탭 id 는 stderr 에 `tab=<id>`)
#        spawn.sh <name> <cwd> [right|down] [split-from-pane-id] [-- <claude args...>]   기존 pane 쪼개기
# 에이전트 종류: 환경변수 ORCH_KIND(claude|codex|agy|cursor|copilot …, herdr agent start --kind 값). 기본 claude.
# claude 일 때만: 모델 기본값은 opus(별칭 = 최신 Opus). 바꾸려면 `-- --model <id>`. 세션 이름(--name)은 <name> 으로 준다.
set -euo pipefail
test "${HERDR_ENV:-}" = 1 || { echo "Herdr pane 안이 아니다 (HERDR_ENV != 1)" >&2; exit 1; }

kind=${ORCH_KIND:-claude}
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

[ "$kind" = claude ] && case " $* " in *" --model "*|*" --model="*) ;; *) set -- --model opus "$@" ;; esac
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

#!/usr/bin/env bash
# Creates a new tab or splits a pane and starts an agent (default claude) in it. On success prints the pane id as one line on stdout.
# usage: spawn.sh <name> <cwd> tab "<tab name>" [-- <agent args...>]                  new tab (tab id on stderr as `tab=<id>`)
#        spawn.sh <name> <cwd> [right|down] [split-from-pane-id] [-- <agent args...>]   split an existing pane
# Environment variables (all optional):
#   ORCH_KIND   agent kind (claude|codex|agy|cursor|copilot …, a herdr agent start --kind value). Default claude.
#   ORCH_TIER   std (default: Claude sonnet class) | top (Claude opus class) | light (Claude haiku class)
#   ORCH_MODEL  specify the model directly. ORCH_MODEL_<KIND>_<TIER> can instead change just the per-tier default.
#   ORCH_LATEST=0  turns off the latest-version lookup done when creating a session (default: on; on lookup failure, the table value below). claude is not looked up because it uses aliases.
#   ORCH_EFFORT specify effort directly (default: not specified).
# Values given directly as agent args, like `-- --model <id> --effort <lv>`, take top precedence.
# Only for claude, the session name (--name) is set to "<marker> <role> <name>".
set -euo pipefail
test "${HERDR_ENV:-}" = 1 || { echo "not inside a Herdr pane (HERDR_ENV != 1)" >&2; exit 1; }

kind=${ORCH_KIND:-claude} tier=${ORCH_TIER:-std} effort=${ORCH_EFFORT:-}
case $tier in top|std|light) ;; *) echo "ORCH_TIER must be std | top | light: $tier" >&2; exit 1 ;; esac
name=${1:?name} cwd=${2:?cwd}; shift 2
dir=right from=
[ $# -gt 0 ] && [ "$1" != -- ] && { dir=$1; shift; }
[ $# -gt 0 ] && [ "$1" != -- ] && { from=$1; shift; }
[ "${1:-}" = -- ] && shift

[[ $name =~ ^[a-z][a-z0-9_-]{0,31}$ ]] || { echo "name rule violated: [a-z][a-z0-9_-]{0,31}" >&2; exit 1; }
[ -d "$cwd" ] || { echo "cwd not found: $cwd" >&2; exit 1; }
# The name must be unique across the whole Herdr session — if it collides, prompts go into someone else's agent.
if herdr agent get "$name" >/dev/null 2>&1; then
  echo "name in use: $name — pick a different name" >&2; exit 1
fi

# >>> model — tier → agent args (--model / --effort). At this point "$@" holds only the agent args.
case "$kind:$tier" in # per-tier model family candidates (earlier wins — if not on the account, the next family) and the default id used when the lookup fails. kinds not in the table get no model attached.
  claude:top) chain=opus;   tier_model=opus ;;               claude:std) chain=sonnet; tier_model=sonnet ;;
  codex:top)  chain="astra sol terra"; tier_model=gpt-6-astra ;;   codex:std)  chain="terra luna"; tier_model=gpt-6.1-terra ;;
  agy:top)    chain="carbon neon helium"; tier_model=gemini-4-carbon ;;   agy:std) chain="neon helium"; tier_model=gemini-4-neon ;;
  claude:light) chain=haiku; tier_model=haiku ;;   codex:light) chain=luna; tier_model=gpt-6-luna ;;   agy:light) chain=helium; tier_model=gemini-4-helium ;;
  *) chain=; tier_model= ;;
esac

has_model() { local a; for a in "$@"; do case $a in --model|--model=*|-m|-m?*|model=*) return 0 ;; esac; done; return 1; }
has_effort() { local a; for a in "$@"; do case $a in --effort|--effort=*|model_reasoning_effort=*) return 0 ;; esac; done; return 1; }
ver_of() { printf '%s\n' "$1" | sed -nE 's/^(gpt|gemini)-([0-9]+(\.[0-9]+)*)-.*/\2/p'; }

# When creating a session, find the newest version of the same family from the installed CLI. On failure, empty (→ the table value above).
codex_latest() { # highest version among gpt-<version>-<family> in codex's cached model list
  jq -r '(.models // .)[] | select(.visibility=="list") | .slug' "$HOME/.codex/models_cache.json" 2>/dev/null \
    | sed -nE "s/^(gpt-([0-9]+(\.[0-9]+)*)-$1)\$/\2 \1/p" | sort -V | tail -1 | cut -d' ' -f2
}
agy_models() { # list of "<version> <family>" usable on this account. The lookup takes a few seconds, so it is cached for 1 hour; on failure, it is not retried for 5 minutes.
  local d="${TMPDIR:-/tmp}/herdr-orchestrate-models" c f raw tmp
  c=$d/agy-models.txt f=$d/agy-models.failed
  mkdir -p "$d" 2>/dev/null || return 0
  if [ -z "$(find "$c" -mmin -60 2>/dev/null)" ]; then
    [ -z "$(find "$f" -mmin -5 2>/dev/null)" ] || return 0
    raw=$(mktemp "$d/raw.XXXXXX" 2>/dev/null) || return 0
    tmp=$(mktemp "$d/list.XXXXXX" 2>/dev/null) || { rm -f "$raw"; return 0; }
    # Capture to a file instead of a pipe so we move on once the main process ends even if agy leaves children behind. cwd is the cache folder (so the repo isn't touched even if the prompt runs).
    (cd "$d" && perl -e 'alarm 20; exec @ARGV' agy --model __probe__ -p . >"$raw" 2>&1) || true
    sed -nE 's/^ *Gemini ([0-9]+(\.[0-9]+)*) ([A-Za-z]+) \(.*/\1 \3/p' "$raw" | sort -u > "$tmp" || true
    if [ -s "$tmp" ]; then mv "$tmp" "$c"; rm -f "$f"; else rm -f "$tmp"; : > "$f"; fi
    rm -f "$raw"
  fi
  cat "$c" 2>/dev/null || true
}
latest_id() { # latest_id <kind> <family> <agy list> → model id (empty if none)
  case "$1" in
    codex) codex_latest "$2" ;;
    agy) local v; v=$(printf '%s\n' "$3" | awk -v f="$2" 'tolower($2)==f {print $1}' | sort -V | tail -1) || true
         [ -z "$v" ] || echo "gemini-$v-$2" ;;
  esac
}

# Model precedence: -- --model (agent arg) > ORCH_MODEL > ORCH_MODEL_<KIND>_<TIER> > latest lookup (off with ORCH_LATEST=0) > table above
tier_var=ORCH_MODEL_$(printf '%s_%s' "$kind" "$tier" | tr 'a-z' 'A-Z' | tr -c 'A-Z0-9' _)
model=${ORCH_MODEL:-${!tier_var:-}}
if [ -z "$model" ] && ! has_model "$@"; then
  model=$tier_model
  if [ "${ORCH_LATEST:-1}" = 1 ] && [ "$kind" != claude ] && [ -n "$chain" ]; then
    list=; [ "$kind" != agy ] || list=$(agy_models || true)
    found=
    for f in $chain; do
      found=$(latest_id "$kind" "$f" "$list" || true)
      if [ -n "$found" ]; then # if the earlier family isn't on the account and we stepped down to a lower family, compensate by raising effort
        [ "$f" = "${chain%% *}" ] || [ -n "${ORCH_EFFORT:-}" ] || effort=high
        break
      fi
    done
    if [ -n "$found" ] && [ "${found##*-}" = "${tier_model##*-}" ]; then # same family but a lower version than the table value → ignore it
      fv=$(ver_of "$found"); tv=$(ver_of "$tier_model")
      [ -z "$fv" ] || [ -z "$tv" ] || [ "$(printf '%s\n%s\n' "$tv" "$fv" | sort -V | tail -1)" = "$fv" ] || found=
    fi
    if [ -n "$found" ] && [ "$found" != "$tier_model" ]; then
      echo "model: $kind/$tier table $tier_model → looked up $found${effort:+ (effort $effort)}" >&2; model=$found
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
    if [ -n "${ORCH_MODEL:-}${ORCH_EFFORT:-}" ]; then echo "model: ORCH_MODEL · ORCH_EFFORT are not applied for $kind — pass them as -- <agent args>" >&2; fi ;;
esac
# <<< model

if [ "$dir" = tab ]; then
  # The fourth argument is the tab name — give a short summary so the tab bar shows what the task is.
  [ -n "$from" ] || { echo "no tab name: spawn.sh <name> <cwd> tab \"<tab name>\"" >&2; exit 1; }
  # Specify the workspace explicitly — if omitted, the tab is created in the workspace the user is currently looking at.
  # The workspace in the environment goes stale if the pane is moved — ask Herdr for the current location.
  ws=(); here=$(herdr pane get "${HERDR_PANE_ID:-}" 2>/dev/null | jq -r '.result.pane.workspace_id // empty' || true)
  [ -n "$here" ] && ws=(--workspace "$here")
  created=$(herdr tab create ${ws[@]+"${ws[@]}"} --cwd "$cwd" --label "$from" --no-focus)
  pane=$(jq -r .result.root_pane.pane_id <<<"$created")
  [ -n "$pane" ] && [ "$pane" != null ] || { echo "tab create failed" >&2; exit 1; }
  echo "tab=$(jq -r .result.tab.tab_id <<<"$created")" >&2
else
  [ "$dir" = right ] || [ "$dir" = down ] || { echo "direction must be tab | right | down: $dir" >&2; exit 1; }
  target=(--current); [ -n "$from" ] && target=(--pane "$from")
  pane=$(herdr pane split "${target[@]}" --direction "$dir" --cwd "$cwd" --no-focus | jq -r .result.pane.pane_id)
  [ -n "$pane" ] && [ "$pane" != null ] || { echo "pane split failed" >&2; exit 1; }
fi

# Role marker — the name suffix decides a star or meaning emoji + one English word.
case "$name" in
  *-mgr|*-mgr-*) role="⭐ manager" ;;
  *-work|*-work-*|*-work[0-9]*) role="🛠️ code" ;;
  *-doc|*-doc-*|*-doc[0-9]*) role="📝 doc" ;;
  *-review|*-review-*|*-review[0-9]*) role="👀 review" ;;
  *-verify|*-verify-*|*-verify[0-9]*) role="⚖️ verify" ;;
  *-data|*-data-*|*-search|*-search-*) role="🔍 search" ;;
  *) role="📈 analysis" ;;
esac
# The Claude session name is "<marker> <role> <Herdr name>" — this whole string is the SendMessage address (it appears exactly like this in ListAgents).
# The Herdr agent name is the bare $name without the marker (used for herdr agent get/read).
[ "$kind" = claude ] && case " $* " in *" --name "*|*" --name="*|*" -n "*) ;; *) set -- --name "$role $name" "$@" ;; esac
# In a just-created pane the shell often isn't ready yet, so the first start tends to fail silently — trying only once dies leaving an empty pane.
# Don't trust start's exit code (agent_not_ready false alarms); check actual occupancy, and start again if it didn't come up.
got=
for _ in 1 2 3 4 5 6; do
  herdr agent start "$name" --kind "$kind" --pane "$pane" -- "$@" >/dev/null 2>&1 || true
  for _ in 1 2 3 4; do
    got=$(herdr agent get "$name" 2>/dev/null | jq -r '.. | .pane_id? // empty' 2>/dev/null | head -1 || true)
    [ "$got" = "$pane" ] && break 2
    sleep 0.5
  done
done
[ "$got" = "$pane" ] || { echo "agent did not start in $pane — check with herdr pane read $pane, and if the pane is empty, herdr pane close $pane" >&2; exit 1; }
# Same marker on the pane label too — so the Herdr screen shows what this session does within that task.
herdr pane rename "$pane" "$role $name" >/dev/null 2>&1 || true
# Make the display name (display_agent) shown in the Herdr sidebar · agent list the same — without it everything shows up as just "claude".
# Report after the agent is up (if given to an empty pane first, it may be overwritten when the agent is detected).
herdr pane report-metadata "$pane" --source herdr-orchestrate --display-agent "$role $name" >/dev/null 2>&1 || true
echo "$pane"

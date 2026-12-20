#!/bin/sh
# worklog skill hook (PostToolUse · Bash): when a note in the worklog root changed since the last
# run and qmd indexes that folder, re-index it in the background. Optional: with no qmd, no
# config or no matching qmd collection it exits 0 silently, so the hook never shows an error.
command -v qmd >/dev/null 2>&1 || exit 0
command -v node >/dev/null 2>&1 || exit 0   # qmd runs on node, so node is there when qmd is

CONFIG=${WORKLOG_CONFIG:-${XDG_CONFIG_HOME:-$HOME/.config}/worklog/config.json}
[ -f "$CONFIG" ] || exit 0
ROOT=$(node -e '
  const c = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"));
  let r = String(c.root || "");
  r = r.replace(/^~(?=\/|$)/, process.env.HOME).replace(/\$\{?(\w+)\}?/g, (_, v) => process.env[v] || "");
  process.stdout.write(r);
' "$CONFIG" 2>/dev/null) || exit 0
case $ROOT in /*) ;; *) exit 0 ;; esac
ROOT=$(cd "$ROOT" 2>/dev/null && pwd -P) || exit 0

STATE=${XDG_CACHE_HOME:-$HOME/.cache}/worklog
mkdir -p "$STATE" || exit 0
STAMP=$STATE/qmd.stamp
LOCK=$STATE/qmd.lock
if [ -f "$STAMP" ] && [ -z "$(find "$ROOT" -name '*.md' -not -path '*/.*' -newer "$STAMP" -print -quit 2>/dev/null)" ]; then
  exit 0
fi

# Only when a qmd collection is rooted at the worklog root (checked here, after a change was seen).
NAME=$(qmd collection list 2>/dev/null | sed -n 's/^\([^ ]*\) (qmd:\/\/.*/\1/p' | while read -r n; do
  p=$(qmd collection show "$n" 2>/dev/null | sed -n 's/^ *Path: *//p')
  [ "$p" = "$ROOT" ] && { echo "$n"; break; }
done)
# No collection: remember the check too, so the next hooks stay cheap until a note changes again.
[ -n "$NAME" ] || { touch "$STAMP"; exit 0; }

mkdir "$LOCK" 2>/dev/null || exit 0   # one run at a time; a later hook picks up what it missed
touch "$STAMP"                         # before indexing, so notes written meanwhile count next time
( qmd update && qmd embed -c "$NAME"; rmdir "$LOCK" ) >/dev/null 2>&1 &
exit 0

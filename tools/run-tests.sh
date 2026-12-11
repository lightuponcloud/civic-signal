#!/usr/bin/env bash
# Runs the browser-based test pages in headless Chrome/Chromium. No Node.js, no npm.
# Needs: a Chrome/Chromium binary (CHROME=...) and any static file server (python3 here, as a convenience).
set -euo pipefail
cd "$(dirname "$0")/.."

PORT="${PORT:-8765}"
CHROME="${CHROME:-$(command -v google-chrome || command -v chromium || command -v chromium-browser || true)}"
PY="$(command -v python3 || command -v python || true)"
[ -n "$CHROME" ] || { echo "Set CHROME to a Chrome/Chromium binary" >&2; exit 2; }
[ -n "$PY" ] || { echo "A static file server is needed (python3 -m http.server, or any other)" >&2; exit 2; }

"$PY" -m http.server "$PORT" --bind 127.0.0.1 >/dev/null 2>&1 &
SERVER=$!
trap 'kill $SERVER 2>/dev/null || true' EXIT
sleep 1

status=0
for page in tests/run.html tests/app.html; do
  profile="$(mktemp -d)"
  dom="$("$CHROME" --headless=new --no-sandbox --disable-gpu --virtual-time-budget=300000 --user-data-dir="$profile" --dump-dom "http://127.0.0.1:$PORT/$page" 2>/dev/null || true)"
  summary="$(printf '%s' "$dom" | grep -o 'RESULT total=[0-9]* passed=[0-9]* failed=[0-9]*' | head -1 || true)"
  echo "$page: ${summary:-NO RESULT (page did not finish)}"
  printf '%s' "$dom" | grep -o '<li class="fail">[^<]*' | sed 's/<li class="fail">/  /' || true
  case "$summary" in *"failed=0"*) ;; *) status=1 ;; esac
done
exit $status


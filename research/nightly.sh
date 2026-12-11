#!/usr/bin/env bash
# Nightly update of the live data layer. Runs from cron on a Linux server; needs python3 + numpy, poppler-utils (pdftotext), curl, git.
# It never edits the main branch: results go to the orphan branch `live-data`, which the Pages workflow overlays onto the site.
#
#   17 5 * * *  /path/to/civic-signal/research/nightly.sh >> $HOME/civic-signal-nightly.log 2>&1
#
# Configuration (environment variables or ~/.config/civic-signal.env, which is sourced if present):
#   DATA      directory for the raw GDELT files and aggregates         (default /mnt/pool3/life/gdelt)
#   WORK      scratch and state directory                               (default $HOME/civic-signal-work)
#   MAIN_DIR  clone of the repository (main branch): code, config, .venv (default $HOME/civic-signal; on the Qwen server /home/xentime/src/civic-signal)
#   LIVE_DIR  clone holding only the live-data branch                   (default $HOME/civic-signal-live)
#   REMOTE    git remote URL                                            (default git@github.com:lightuponcloud/civic-signal.git)
#   DEPLOY_KEY  private key with write access to the repository         (default $HOME/.ssh/civic_signal_deploy)
set -euo pipefail
[ -f "$HOME/.config/civic-signal.env" ] && . "$HOME/.config/civic-signal.env"
DATA=${DATA:-/mnt/pool3/life/gdelt}
WORK=${WORK:-$HOME/civic-signal-work}
MAIN_DIR=${MAIN_DIR:-$HOME/civic-signal}
LIVE_DIR=${LIVE_DIR:-$HOME/civic-signal-live}
REMOTE=${REMOTE:-git@github.com:lightuponcloud/civic-signal.git}
DEPLOY_KEY=${DEPLOY_KEY:-$HOME/.ssh/civic_signal_deploy}
export GIT_SSH_COMMAND="ssh -i $DEPLOY_KEY -o IdentitiesOnly=yes -o StrictHostKeyChecking=accept-new"
log() { echo "$(date -u +%FT%TZ) $*"; }
mkdir -p "$WORK/out" "$WORK/scratch" "$WORK/landmark-meta"

log "update code"
if [ -d "$MAIN_DIR/.git" ]; then git -C "$MAIN_DIR" pull --ff-only --quiet; else git clone --quiet --depth 1 "$REMOTE" "$MAIN_DIR"; fi
R="$MAIN_DIR/research"

log "download the last 10 days of GDELT events (resumable; older gaps are permanent)"
bash "$R/download-gdelt-events.sh" "$DATA" "$(date -u -d '10 days ago' +%Y%m%d)"

log "aggregate"
python3 "$R/aggregate.py" "$DATA" --workers 8 --combine | tail -2

log "country KPIs, projections and backtests"
python3 "$R/kpi.py" "$DATA" --out "$WORK/out" | tail -8
log "organizations"
python3 "$R/orgs.py" "$DATA" --orgs "$MAIN_DIR/config/organizations.json" --out "$WORK/out" | tail -3
log "landmark events (sources retrieved through open interfaces, quotes verified)"
python3 "$R/landmarks.py" --manifest "$MAIN_DIR/data/landmarks/sources.manifest.json" --events "$MAIN_DIR/data/landmarks/iran-cluster.events.json" \
  --sources-dir "$WORK/scratch" --meta-dir "$WORK/landmark-meta" --out "$WORK/out/landmarks.json" | tail -2

BASE=""
if [ "${USE_LOCAL_READER:-0}" = "1" ] && [ -x "$MAIN_DIR/.venv/bin/python" ]; then
  log "read yesterday's articles with the local Qwen model (optional; failure does not block the other data)"
  mkdir -p "$WORK/reader"
  "$MAIN_DIR/.venv/bin/python" "$R/reader/read_news.py" --events-dir "$DATA/events" --out "$WORK/reader" | tail -15 || log "reader failed; continuing"
  [ -f "$WORK/reader/signals.json" ] && BASE="$WORK/reader/signals.json"
fi
if [ -z "$BASE" ]; then   # continue from the last published reports
  for f in "$LIVE_DIR/site/data/live/signals.json" "$MAIN_DIR/site/data/live/signals.json"; do [ -f "$f" ] && { BASE="$f"; break; }; done
fi
log "verify the saved Gemini runs (each item's source is retrieved and its quote checked) and merge them into the reports"
python3 "$R/gemini/ingest.py" verify --runs-dir "$MAIN_DIR/data/gemini/runs" --cache-dir "$WORK/gemini-cache" ${BASE:+--base "$BASE"} --out "$WORK/out/signals.json" | tail -3 || log "Gemini verification failed; reports not updated"
log "gate: refuse to publish stale or inconsistent data"
python3 "$R/validate_live.py" "$WORK/out" --max-age-days 10

log "publish to the live-data branch"
if [ ! -d "$LIVE_DIR/.git" ]; then
  git init --quiet "$LIVE_DIR"
  git -C "$LIVE_DIR" remote add origin "$REMOTE"
  if git -C "$LIVE_DIR" fetch --quiet origin live-data 2>/dev/null; then git -C "$LIVE_DIR" checkout --quiet -B live-data origin/live-data; else git -C "$LIVE_DIR" checkout --quiet --orphan live-data; fi
  git -C "$LIVE_DIR" config user.name "Civic Signal nightly"; git -C "$LIVE_DIR" config user.email "noreply@invalid"
fi
git -C "$LIVE_DIR" fetch --quiet origin live-data 2>/dev/null && git -C "$LIVE_DIR" reset --quiet --hard origin/live-data || true
mkdir -p "$LIVE_DIR/site/data/live"
cp "$WORK/out/kpis.json" "$WORK/out/dyads.json" "$WORK/out/orgs.json" "$WORK/out/landmarks.json" "$LIVE_DIR/site/data/live/"
[ -f "$WORK/out/signals.json" ] && cp "$WORK/out/signals.json" "$LIVE_DIR/site/data/live/"
git -C "$LIVE_DIR" add site/data/live
if git -C "$LIVE_DIR" diff --cached --quiet; then log "no change"; else
  git -C "$LIVE_DIR" commit --quiet -m "data: nightly update $(date -u +%F)"
  git -C "$LIVE_DIR" push --quiet origin live-data
  log "pushed"
fi
log "done"

#!/usr/bin/env bash
# Resumable, polite download of GDELT 1.0 daily Event files (one zip per day, tab-delimited CSV inside).
# Research tooling: runs on a server, not part of the deployed site.
# Usage: download-gdelt-events.sh DEST_DIR [START_YYYYMMDD] [END_YYYYMMDD]
set -u
DEST=${1:?usage: $0 DEST_DIR [START] [END]}
START=${2:-20130401}                         # first daily file in the GDELT 1.0 event database
END=${3:-$(date -u -d yesterday +%Y%m%d)}    # latest complete day
UA="CivicSignalResearch/0.1 (+https://github.com/lightuponcloud/civic-signal; public-interest research)"
mkdir -p "$DEST/events"
# Remove empty leftovers from an interrupted run (a download is only kept when it is a non-trivial zip).
find "$DEST/events" -maxdepth 1 -type f \( -name '*.part' -o -size -200c \) -delete
d=$START
while [ "$d" -le "$END" ]; do
  f="$d.export.CSV.zip"
  if [ ! -s "$DEST/events/$f" ]; then
    # -L follows the http->https redirect; the size check rejects empty or error bodies.
    if curl -fsSL --retry 5 --retry-delay 15 --max-time 900 -A "$UA" -o "$DEST/events/$f.part" "https://data.gdeltproject.org/events/$f" \
       && [ "$(stat -c %s "$DEST/events/$f.part")" -gt 1000 ] && unzip -tq "$DEST/events/$f.part" >/dev/null 2>&1; then
      mv "$DEST/events/$f.part" "$DEST/events/$f"
    else
      rm -f "$DEST/events/$f.part"
      echo "$(date -u +%FT%TZ) MISSING $d" >> "$DEST/missing.log"
    fi
    sleep 0.5
  fi
  d=$(date -u -d "$d +1 day" +%Y%m%d)
done
echo "$(date -u +%FT%TZ) DONE $START..$END" >> "$DEST/download.log"

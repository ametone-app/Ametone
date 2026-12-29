#!/bin/sh
# Starts a packaged backend with an empty cache and waits for its /config: a package whose server does not start is not
# built. AMETONE_PYTHON is the Python it runs on. Usage: packaging/start-check.sh <folder with ametone-backend>
set -eu
DIR=${1:?usage: packaging/start-check.sh <folder with ametone-backend>}
TMP=$(mktemp -d)
PORT=${START_CHECK_PORT:-18799}
CACHE_DIRECTORY=$TMP AMETONE_NO_DEFAULT_PLUGINS=1 PYTHONDONTWRITEBYTECODE=1 "$DIR/ametone-backend" "$PORT" > "$TMP/log" 2>&1 &
PID=$!
trap 'kill $PID 2>/dev/null || true; wait $PID 2>/dev/null || true; rm -rf "$TMP"' EXIT
for _ in $(seq 60); do
  kill -0 $PID 2>/dev/null || break
  if curl -sf -o /dev/null "http://127.0.0.1:$PORT/config"; then echo "the packaged backend starts"; exit 0; fi
  sleep 0.5
done
echo "the packaged backend does not start:" >&2
tail -20 "$TMP/log" >&2
exit 1

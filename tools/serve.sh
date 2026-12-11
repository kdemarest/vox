#!/data/data/com.termux/files/usr/bin/bash
# Starts vox's server detached (tools/serve.py: the published game at /index.html, the working files at /dev/) and prints its address;
# `serve.sh stop` stops it. PORT=8093 by default.
set -e
PORT="${PORT:-8093}"
DIR="$(cd "$(dirname "$0")" && pwd)"
PIDFILE="${TMPDIR:-/tmp}/vox-serve-$PORT.pid"
LOG="${TMPDIR:-/tmp}/vox-serve-$PORT.log"

stop() {
  if [ -f "$PIDFILE" ] && kill "$(cat "$PIDFILE")" 2>/dev/null; then
    echo "vox: stopped the server on port $PORT"
  else
    echo "vox: no server of ours was running on port $PORT"
  fi
  rm -f "$PIDFILE"
}

if [ "$1" = "stop" ]; then stop; exit 0; fi

if [ -f "$PIDFILE" ] && kill -0 "$(cat "$PIDFILE")" 2>/dev/null; then
  echo "vox: already serving at http://127.0.0.1:$PORT/"
  exit 0
fi
# Our own server whose pidfile is gone (a tmp cleanup, or one started under another TMPDIR): adopt it.
OURS="$(pgrep -f "tools/serve.py $PORT\$" | head -1 || true)"
if [ -n "$OURS" ]; then
  echo "$OURS" > "$PIDFILE"
  echo "vox: already serving at http://127.0.0.1:$PORT/ (adopted, pid $OURS)"
  exit 0
fi
if curl -s -o /dev/null "http://127.0.0.1:$PORT/"; then
  echo "vox: port $PORT is taken by something else; run with PORT=<another>" >&2
  exit 1
fi
setsid nohup python3 "$DIR/serve.py" "$PORT" > "$LOG" 2>&1 < /dev/null &
echo $! > "$PIDFILE"
for i in 1 2 3 4 5 6 7 8 9 10; do
  curl -s -o /dev/null "http://127.0.0.1:$PORT/" && { echo "vox: serving at http://127.0.0.1:$PORT/ (log $LOG)"; exit 0; }
  sleep 0.3
done
echo "vox: the server did not start; its log, $LOG:" >&2
cat "$LOG" >&2
exit 1

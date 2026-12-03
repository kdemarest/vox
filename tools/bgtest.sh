#!/data/data/com.termux/files/usr/bin/bash
# vox's full tests in the background, at the lowest priority, on a frozen copy of the code (Ken,
# 30 Nov 2026: testing "a lightweight background process, very low priority, possibly on a copy of
# the game"), so nobody waits on them and editing goes on while they run.
#
#   bash tools/bgtest.sh          test the code as it is now: starts a run, or, if one is going,
#                                 marks the latest code to test when it ends
#   bash tools/bgtest.sh status   what the last run found, whether one is going, and whether the
#                                 code as it is now has been tested
#   bash tools/bgtest.sh stop     ends the run going
#
# Policy: a run always finishes (a full result a version behind beats none: restarting on each
# change would never finish while edits come fast). Changes made meanwhile don't queue up one run
# each: when a run ends, if the code differs from what it tested, one more run takes the code as it
# is then. So the result is at most a run behind, and never more than one run waits.
#
# A run: node tools/climb.js, then node tools/layout.js --test 100 (the blu, the only layout since
# 3 Dec 2026, u2: 100 seeds of each of five crypt shapes and each other theme, every one with a chasm
# and a river, then its breaks, which show the checks catch each break), all under nice 19, on a copy
# of js/ and tools/ in ~/.cache/vox-bgtest/snap. last.txt says what it
# found, last.log has everything they printed.
set -e
DIR="$(cd "$(dirname "$0")/.." && pwd)"
HOME_DIR="$HOME/.cache/vox-bgtest"
PIDFILE="$HOME_DIR/run.pid"
mkdir -p "$HOME_DIR"

# The code's version: a hash of what the tests read, and the commit it's on.
version() {
  local h
  h="$(cat "$DIR"/js/*.js "$DIR"/tools/*.js | md5sum | cut -c1-8)"
  echo "$h ($(git -C "$DIR" rev-parse --short HEAD)$(git -C "$DIR" diff --quiet HEAD -- js tools || echo ' + changes'))"
}

running() { [ -f "$PIDFILE" ] && kill -0 "$(cat "$PIDFILE")" 2>/dev/null; }

# One run on a copy of the code as it is now; then another while the code has changed since.
runner() {
  while :; do
    local v snap="$HOME_DIR/snap" t0 status
    rm -rf "$snap" && mkdir -p "$snap"
    cp -r "$DIR/js" "$DIR/tools" "$snap/"
    v="$(version)"
    echo "$v" > "$HOME_DIR/testing.txt"
    t0=$(date +%s)
    status=passed
    {
      echo "== climb.js"; nice -n 19 node "$snap/tools/climb.js" || status=FAILED
      echo "== layout.js --test 100"; nice -n 19 node "$snap/tools/layout.js" --test 100 || status=FAILED
    } > "$HOME_DIR/last.log" 2>&1
    {
      echo "$status: $v, tested $(date '+%Y-%m-%d %H:%M'), $(( $(date +%s) - t0 )) s"
      grep -E 'FAILED|^Error|^not ok|fails?:' "$HOME_DIR/last.log" | head -20
      tail -2 "$HOME_DIR/last.log"
    } > "$HOME_DIR/last.txt"
    rm -f "$HOME_DIR/testing.txt"
    [ "$(version)" = "$v" ] && break
  done
  rm -f "$PIDFILE"
}

case "$1" in
  status)
    if [ -f "$HOME_DIR/last.txt" ]; then cat "$HOME_DIR/last.txt"; else echo "vox bgtest: no run has finished yet"; fi
    if running; then echo "running now on $(cat "$HOME_DIR/testing.txt" 2>/dev/null)"; fi
    if [ -f "$HOME_DIR/last.txt" ] && head -1 "$HOME_DIR/last.txt" | grep -qF "$(version)"; then
      echo "the code as it is now: tested"
    elif running && grep -qF "$(version)" "$HOME_DIR/testing.txt" 2>/dev/null; then
      echo "the code as it is now: being tested"
    else
      echo "the code as it is now ($(version)): not tested yet$(running && echo ', a run will take it when this one ends' || echo '; bash tools/bgtest.sh to test it')"
    fi
    ;;
  stop)
    if running; then
      # The run is its own process group (setsid): end it all, node included. Killed, layout.js
      # can't let go of the wake lock it holds while testing, so let go of it here.
      kill -- -"$(cat "$PIDFILE")"
      command -v termux-wake-unlock > /dev/null && termux-wake-unlock
      rm -f "$PIDFILE" "$HOME_DIR/testing.txt"
      echo "vox bgtest: stopped"
    else
      echo "vox bgtest: none running"
    fi
    ;;
  __run)
    runner
    ;;
  "")
    if running; then
      echo "vox bgtest: a run is going on $(cat "$HOME_DIR/testing.txt"); the code as it is now gets one when it ends"
    else
      setsid nohup bash "$0" __run > /dev/null 2>&1 < /dev/null &
      echo $! > "$PIDFILE"
      echo "vox bgtest: started on $(version); bash tools/bgtest.sh status for the result"
    fi
    ;;
  *)
    echo "usage: bash tools/bgtest.sh [status|stop]" >&2; exit 1
    ;;
esac

#!/usr/bin/env bash
# stop_spending.sh - safety stop for the end of SubQ's free access period.
#
# Why this exists: SubQ told the owner (email, 2026-12-12) that free access to SubQ Savant ends on
# Dec 13 at 11:59 PM Pacific (= Dec 14, 2:59 AM Eastern) and that standard pricing starts Dec 14.
# The sidecar and the Atrui swarm use the API around the clock, so if they were still running after
# that moment they would start costing real money. This script is run once by cron, well before
# that moment, and stops everything that calls the API.
#
# What it does, in order:
#   1. Saves a copy of the crontab, then removes the lines that would restart the watchdog
#      (otherwise cron brings it back within a minute) and its own line.
#   2. Closes the tmux windows watchdog, feeder, atrui and sidecar, one at a time. Windows are
#      closed by name, never with pkill -f (that once killed the whole tmux server).
#   3. Leaves receipt, autopush, proxy and tunnel running, because they do not call the API and
#      the last commits still need pushing.
#   4. Writes .atrui/STOPPED_FOR_PRICING and a log, and reports anything still running.
# To undo: put the saved crontab back (crontab FILE) and run scripts/ensure_watchdog.sh.
set -u
ROOT="$HOME/Orchid"
cd "$ROOT" || exit 1
LOG="$ROOT/.atrui/stop_spending.log"
log() { echo "[stop_spending $(date '+%Y-%m-%d %H:%M:%S %Z')] $*" | tee -a "$LOG"; }

mkdir -p "$ROOT/.atrui/backups"
SAVED="$ROOT/.atrui/backups/crontab.pre-stop-$(date +%s).txt"
crontab -l > "$SAVED" 2>/dev/null && log "crontab saved to $SAVED"
crontab -l 2>/dev/null | grep -v 'ensure_watchdog.sh' | grep -v 'queue_health_ticket' | grep -v 'stop_spending.sh' | crontab - \
  && log "removed the watchdog restart lines and this job from cron"

for window in watchdog feeder atrui sidecar; do
  if tmux kill-window -t "orchid:$window" 2>/dev/null; then log "closed window $window"; else log "window $window was not open"; fi
  sleep 3
done

sleep 5
left_sidecar=$(pgrep -fc 'sidecar_burner\.py' || true)
left_atrui=$(pgrep -fc '(^|/)atrui start' || true)
date '+stopped %Y-%m-%d %H:%M:%S %Z (SubQ free access ends Dec 13 11:59 PM PT)' > "$ROOT/.atrui/STOPPED_FOR_PRICING"
log "done; processes still matching: sidecar=$left_sidecar atrui=$left_atrui (a count of 1 can be this script's own pgrep)"

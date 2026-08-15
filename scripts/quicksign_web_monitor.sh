#!/usr/bin/env bash
# ==============================================================================
# QuickSign Cron Liveness Monitor
# Runs via crontab to guarantee wrapper 24/7 uptime
# ==============================================================================

BASE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
WRAPPER="$BASE/scripts/quicksign_web_wrapper.sh"
SSH_DIR="$HOME/ssh"
mkdir -p "$SSH_DIR"

LOG="$SSH_DIR/quicksign_web_monitor.log"
LOCK="$SSH_DIR/quicksign_web_monitor.lock"

exec 9>"$LOCK"
if flock -n 9; then
    if [[ -f "$WRAPPER" ]]; then
        if ! pgrep -f "quicksign_web_wrapper.sh" > /dev/null; then
            echo "$(date '+%F %T') quicksign-web wrapper missing. Starting..." >> "$LOG"
            nohup /bin/bash "$WRAPPER" >> "$LOG" 2>&1 </dev/null 9>&- &
            disown
        fi
    fi
fi

#!/usr/bin/env bash
# ==============================================================================
# QuickSign Web & Cloudflare Tunnel Supervisor
# Adapted from production flock supervisor pattern
# ==============================================================================

# Directory where QuickSign is installed on your Ubuntu server
BASE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SSH_DIR="$HOME/ssh"
mkdir -p "$SSH_DIR"

LOG="$SSH_DIR/quicksign_web_wrapper.log"
LOCK="$SSH_DIR/quicksign_web_wrapper.lock"
CF_LOG="$SSH_DIR/quicksign_cloudflared.log"
PORT=3000
URL_FILE="$BASE/web_app_url.txt"
RAW_TUNNEL_FILE="$BASE/web_app_tunnel_raw.txt"

# Load optional .env overrides (WORKER_URL, WORKER_SECRET, PORT)
if [[ -f "$BASE/.env" ]]; then
  set -a
  # shellcheck disable=SC1091
  source "$BASE/.env"
  set +a
fi

# Cloudflare Worker Subdomain Configuration (optional; leave empty for direct trycloudflare.com URL)
WORKER_URL="${WORKER_URL:-}"
WORKER_SECRET="${WORKER_SECRET:-}"

# Helper to sync tunnel URL to Cloudflare Worker
sync_worker() {
  local target_tunnel="$1"
  local is_heartbeat="${2:-false}"

  if [[ -n "$WORKER_URL" && -n "$target_tunnel" ]]; then
    local sync_res
    sync_res=$(curl -s --max-time 10 --connect-timeout 5 -X POST "$WORKER_URL/__update_tunnel" \
      -H "Authorization: Bearer $WORKER_SECRET" \
      -H "Content-Type: application/json" \
      -d "{\"url\":\"$target_tunnel\"}" 2>&1)

    if [[ "$is_heartbeat" == "true" ]]; then
      echo "$(date '+%F %T') [Heartbeat] Cloudflare sync ok: $sync_res" >> "$LOG"
    else
      echo "$(date '+%F %T') Syncing tunnel to Cloudflare Worker $WORKER_URL..." >> "$LOG"
      echo "$(date '+%F %T') Worker sync response: $sync_res" >> "$LOG"
      echo "$WORKER_URL" > "$URL_FILE"
      echo "$(date '+%F %T') Public URL set to Worker: $WORKER_URL" >> "$LOG"
    fi
  else
    echo "$target_tunnel" > "$URL_FILE"
    echo "$(date '+%F %T') Public URL set to Tunnel: $target_tunnel" >> "$LOG"
  fi
}

# Enforce single instance execution with non-blocking flock
exec 9>"$LOCK"
if ! flock -n 9; then 
  exit 0
fi
trap 'exit 0' SIGTERM INT

echo "$(date '+%F %T') QuickSign wrapper started in $BASE." >> "$LOG"

LOOP_COUNT=0

while true; do
  # 1. Check and Start Node.js QuickSign Server
  if ! pgrep -f "node src/server.js" > /dev/null; then
    echo "$(date '+%F %T') QuickSign Node server on port $PORT crashed or not running. Starting..." >> "$LOG"
    cd "$BASE" && nohup node src/server.js >> "$LOG" 2>&1 9>&- &
    sleep 2
  fi

  # 2. Check and Start Cloudflare Quick Tunnel
  if ! pgrep -f "cloudflared tunnel --url http://localhost:$PORT" > /dev/null; then
    echo "$(date '+%F %T') cloudflared tunnel crashed or stopped. Restarting..." >> "$LOG"
    
    # Truncate old log to capture the fresh link cleanly
    > "$CF_LOG"
    nohup cloudflared tunnel --url http://localhost:$PORT >> "$CF_LOG" 2>&1 9>&- &
    
    # Wait up to 15 seconds for the new URL to appear in the log file
    for i in {1..15}; do
      sleep 1
      CF_URL=$(grep -oE 'https://[a-zA-Z0-9.-]+\.trycloudflare\.com' "$CF_LOG" | tail -n 1)
      if [[ -n "$CF_URL" ]]; then
        echo "$CF_URL" > "$RAW_TUNNEL_FILE"
        echo "$(date '+%F %T') New Cloudflare tunnel URL detected: $CF_URL" >> "$LOG"
        sync_worker "$CF_URL"
        break
      fi
    done
  fi

  # 3. Fallback: If URL file gets deleted or is empty, try to re-extract the link
  if [[ ! -f "$URL_FILE" || ! -s "$URL_FILE" ]]; then
    CF_URL=$(grep -oE 'https://[a-zA-Z0-9.-]+\.trycloudflare\.com' "$CF_LOG" | tail -n 1)
    if [[ -n "$CF_URL" ]]; then
      echo "$CF_URL" > "$RAW_TUNNEL_FILE"
      sync_worker "$CF_URL"
    fi
  fi

  # 4. Periodic Keep-Alive Sync (Every 60s) to keep all Cloudflare edge isolates warm
  LOOP_COUNT=$((LOOP_COUNT + 1))
  if (( LOOP_COUNT >= 6 )); then
    LOOP_COUNT=0
    if [[ -f "$RAW_TUNNEL_FILE" ]]; then
      CURRENT_RAW=$(tr -d '\r\n' < "$RAW_TUNNEL_FILE")
      if [[ "$CURRENT_RAW" =~ ^https://[a-zA-Z0-9.-]+\.trycloudflare\.com$ ]]; then
        sync_worker "$CURRENT_RAW" "true"
      fi
    fi
  fi

  sleep 10
done

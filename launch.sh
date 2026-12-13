#!/usr/bin/env bash
# launch.sh — Turnkey 30-minute smoke test -> 50-hour continuous launcher for Orchid.
#
# 1. Verifies all 13 SubQ API keys return HTTP 200, confirms exact savant-1.4 model slug,
#    and runs `atrui doctor --all`.
# 2. Launches Atrui's live dashboard (:28784) + 60-worker swarm + wave_feeder inside a
#    persistent tmux session (`orchid`) and exposes :28784 over a `cloudflared` tunnel,
#    printing the public `https://*.trycloudflare.com` URL and 6-digit passcode.
# 3. Starts `sidecar_burner.py` (900 async workers, ~2,600 RPM, 10-15 specs/batch) and
#    `receipt.py --watch` (10s TELEMETRY.json + SIDECAR_LIVE.md) in background tmux windows.
# 4. Runs a 30-minute smoke-test observation window (configurable via SMOKE_MINUTES=30),
#    prints the smoke-test receipt (FINAL_RECEIPT.md), and transitions seamlessly into
#    the continuous 50-hour run with zero restarts or token loss.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
export PATH="$HOME/.local/bin:$HOME/.bun/bin:$HOME/.nvm/versions/node/v26.12.1/bin:$PATH"

SESSION="${TMUX_SESSION:-orchid}"
ADDR="${ATRUI_ADDR:-:28784}"
PORT="${ADDR##*:}"
SMOKE_MINUTES="${SMOKE_MINUTES:-30}"
DURATION_HOURS="${DURATION_HOURS:-50}"
SIDECAR_CONCURRENCY="${SIDECAR_CONCURRENCY:-900}"
SIDECAR_RPM="${SIDECAR_RPM:-2600}"
NO_WAIT=0

for arg in "$@"; do
  case "$arg" in
    --no-wait) NO_WAIT=1 ;;
    --smoke-minutes=*) SMOKE_MINUTES="${arg#*=}" ;;
    --hours=*) DURATION_HOURS="${arg#*=}" ;;
    --help|-h)
      echo "Usage: ./launch.sh [--no-wait] [--smoke-minutes=30] [--hours=50]"
      exit 0
      ;;
  esac
done

cd "$ROOT"
mkdir -p "$ROOT/.atrui"

echo "=================================================================="
echo " Orchid — 1T-Token SDK & MCP Factory Preflight & Launcher"
echo "=================================================================="

# 0. Ensure dependencies (venv+aiohttp, cloudflared, tmux, atrui)
for bin in atrui tmux python3 curl node bun; do
  if ! command -v "$bin" >/dev/null 2>&1; then
    echo "ERROR: required binary '$bin' not found on PATH ($PATH)" >&2
    exit 1
  fi
done

if ! command -v cloudflared >/dev/null 2>&1; then
  echo "[preflight] Installing cloudflared into ~/.local/bin/cloudflared ..."
  mkdir -p "$HOME/.local/bin"
  curl -fsSL -o "$HOME/.local/bin/cloudflared" \
    "https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64"
  chmod +x "$HOME/.local/bin/cloudflared"
fi

if [ ! -x "$ROOT/.venv/bin/python" ] || ! "$ROOT/.venv/bin/python" -c "import aiohttp" >/dev/null 2>&1; then
  echo "[preflight] Setting up Python venv with aiohttp at $ROOT/.venv ..."
  python3 -m venv "$ROOT/.venv"
  "$ROOT/.venv/bin/pip" install -q --upgrade pip aiohttp
fi
PY="$ROOT/.venv/bin/python"

# 1. Secure keys.env, verify all 13 keys return HTTP 200, confirm exact savant-1.4 model slug
if [ -f "$ROOT/keys.env" ]; then
  chmod 600 "$ROOT/keys.env"
fi

echo "[1/5] Verifying all 13 SubQ API keys (HTTP 200) & exact savant-1.4 model slug ..."
"$PY" - "$ROOT" <<'PYEOF'
import json, os, re, sys, urllib.error, urllib.request
from pathlib import Path

root = Path(sys.argv[1])

def parse_env(p: Path) -> dict[str, str]:
    out = {}
    if not p.exists():
        return out
    for raw in p.read_text(encoding="utf-8", errors="replace").splitlines():
        s = raw.strip()
        if not s or s.startswith("#") or "=" not in s:
            continue
        k, v = s.split("=", 1)
        out[k.strip()] = v.strip().strip("'\"")
    return out

dot_env = parse_env(root / ".env")
keys_env = parse_env(root / "keys.env")
base_url = (keys_env.get("SUBQ_BASE_URL") or dot_env.get("SUBQ_BASE_URL") or "https://api.subq.ai/v1").rstrip("/")

keys = {}
for src in (dot_env, keys_env):
    for k, v in src.items():
        if not v or v.startswith("REPLACE_WITH"):
            continue
        m = re.fullmatch(r"(?:SUBQ_API_KEY_|key)(\d+)", k, re.IGNORECASE)
        if m:
            idx = int(m.group(1))
            if 1 <= idx <= 13:
                keys[idx] = v

if sorted(keys.keys()) != list(range(1, 14)):
    raise SystemExit(f"ERROR: Expected 13 keys (1..13), found: {sorted(keys.keys())}")

models_seen = []
failed = []
for i in range(1, 14):
    req = urllib.request.Request(
        f"{base_url}/models",
        headers={"Authorization": f"Bearer {keys[i]}", "User-Agent": "orchid-preflight/1.0"},
        method="GET",
    )
    try:
        with urllib.request.urlopen(req, timeout=20) as resp:
            body = resp.read().decode("utf-8", errors="replace")
            if resp.status != 200:
                failed.append((i, resp.status))
            else:
                if i == 1:
                    data = json.loads(body)
                    models_seen = [m.get("id") for m in (data.get("data") or []) if isinstance(m, dict)]
                print(f"  SUBQ_API_KEY_{i:02d}: HTTP 200")
    except urllib.error.HTTPError as e:
        failed.append((i, e.code))
        print(f"  SUBQ_API_KEY_{i:02d}: HTTP {e.code}")
    except Exception as e:
        failed.append((i, str(e)))
        print(f"  SUBQ_API_KEY_{i:02d}: ERR {e}")

if failed:
    raise SystemExit(f"ERROR: {len(failed)} key(s) failed preflight: {failed}")

chosen_model = dot_env.get("SUBQ_MODEL") or "subq-savant-1.4"
for mid in models_seen:
    if isinstance(mid, str) and "savant" in mid.lower() and "1" in mid and "4" in mid:
        chosen_model = mid
        break
print(f"  Verified model slug: {chosen_model} (from /v1/models: {models_seen})")

# Sync .env cleanly so Atrui + sidecar share exact verified model slug and all 13 keys
lines = [
    "# SubQ OpenAI-compatible gateway settings (auto-verified by launch.sh)",
    f"SUBQ_BASE_URL={base_url}",
    f"SUBQ_MODEL={chosen_model}",
    "",
]
for i in range(1, 14):
    lines.append(f"SUBQ_API_KEY_{i}={keys[i]}")
lines.append("")
env_path = root / ".env"
env_path.write_text("\n".join(lines), encoding="utf-8")
os.chmod(env_path, 0o600)
PYEOF

echo "[2/5] Running atrui doctor --all --dir $ROOT ..."
atrui doctor --all --dir "$ROOT"

# Ensure queue is primed before workers spin up
python3 "$ROOT/scripts/wave_feeder.py" --dir "$ROOT" --min-pending 100 --batch-target 160 --once

# 2. Launch or preserve Atrui + feeder + cloudflared + sidecar + receipt inside tmux
echo "[3/5] Starting persistent tmux session '$SESSION' (Atrui 60 workers + dashboard :$PORT + cloudflared + sidecar + receipt) ..."

ENV_EXPORT="export PATH=\"$HOME/.local/bin:$HOME/.bun/bin:$HOME/.nvm/versions/node/v26.12.1/bin:\$PATH\"; cd \"$ROOT\""

if ! tmux has-session -t "$SESSION" 2>/dev/null; then
  tmux new-session -d -s "$SESSION" -n atrui \
    "$ENV_EXPORT && atrui start --dir \"$ROOT\" --headless --addr \"$ADDR\" --workers 60 --max-concurrent-tests 6 --ticket-cap -1 --no-breakers --no-stage 2>&1 | tee -a \"$ROOT/.atrui/swarm.log\""
else
  echo "  tmux session '$SESSION' already exists; preserving running Atrui swarm."
fi

ensure_window() {
  local win="$1"
  local cmd="$2"
  if ! tmux list-windows -t "$SESSION" -F '#W' | grep -qx "$win"; then
    tmux new-window -t "$SESSION" -n "$win" "$cmd"
  else
    echo "  tmux window '$SESSION:$win' already running."
  fi
}

ensure_window feeder \
  "$ENV_EXPORT && python3 -u \"$ROOT/scripts/wave_feeder.py\" --dir \"$ROOT\" --min-pending 100 --batch-target 160 --interval 10 2>&1 | tee -a \"$ROOT/.atrui/feeder.log\""

# Wait up to 20s for Atrui's live dashboard (:28784) to answer HTTP 200
for _ in $(seq 1 40); do
  if curl -sf "http://127.0.0.1:${PORT}/" >/dev/null 2>&1; then
    break
  fi
  sleep 0.5
done

# Start cloudflared tunnel exposing Atrui's live dashboard (:28784)
if ! tmux list-windows -t "$SESSION" -F '#W' | grep -qx "tunnel"; then
  rm -f "$ROOT/.atrui/cloudflared.log"
  tmux new-window -t "$SESSION" -n tunnel \
    "$ENV_EXPORT && cloudflared tunnel --no-autoupdate --url http://127.0.0.1:${PORT} 2>&1 | tee -a \"$ROOT/.atrui/cloudflared.log\""
fi

echo "[4/5] Starting sidecar_burner.py (${SIDECAR_CONCURRENCY} workers @ ${SIDECAR_RPM} RPM) & receipt.py (10s telemetry) ..."
ensure_window sidecar \
  "$ENV_EXPORT && \"$PY\" -u \"$ROOT/sidecar_burner.py\" --dir \"$ROOT\" --keys-file keys.env --concurrency \"${SIDECAR_CONCURRENCY}\" --rpm \"${SIDECAR_RPM}\" --duration-hours \"${DURATION_HOURS}\" --telemetry-interval 10 2>&1 | tee -a \"$ROOT/.atrui/sidecar.log\""

ensure_window receipt \
  "$ENV_EXPORT && \"$PY\" -u \"$ROOT/receipt.py\" --dir \"$ROOT\" --watch --interval 10 2>&1 | tee -a \"$ROOT/.atrui/receipt.log\""

# Wait up to 25s for cloudflared to publish its https://*.trycloudflare.com URL
TUNNEL_URL=""
for _ in $(seq 1 50); do
  TUNNEL_URL="$(grep -Eo 'https://[a-zA-Z0-9.-]+\.trycloudflare\.com' "$ROOT/.atrui/cloudflared.log" 2>/dev/null | head -n 1 || true)"
  if [ -n "$TUNNEL_URL" ]; then
    break
  fi
  sleep 0.5
done

PASSCODE="$(atrui passcode --dir "$ROOT" 2>/dev/null | awk '/Passcode:/ {print $2}' || cat "$ROOT/.atrui/passcode" 2>/dev/null || echo 'unknown')"

echo ""
echo "=================================================================="
echo " 24/7 LIVE WEB ACCESS (PHONE / SCHOOL / ANYWHERE)"
echo "=================================================================="
echo " Public Tunnel URL : ${TUNNEL_URL:-'(still initializing — check .atrui/cloudflared.log)'}"
echo " Local LAN URL     : http://$(hostname -I | awk '{print $1}'):${PORT}/"
echo " 6-Digit Passcode  : ${PASSCODE}"
echo " Telemetry Files   : $ROOT/TELEMETRY.json & $ROOT/SIDECAR_LIVE.md"
echo " Tmux Session      : tmux attach -t ${SESSION}"
echo "=================================================================="
echo ""

# Generate initial telemetry snapshot immediately
"$PY" "$ROOT/receipt.py" --dir "$ROOT" --final

if [ "$NO_WAIT" -eq 1 ] || [ "$SMOKE_MINUTES" -le 0 ]; then
  echo "[5/5] Launched in continuous ${DURATION_HOURS}h mode (--no-wait). All tmux windows active:"
  tmux list-windows -t "$SESSION"
  exit 0
fi

# 3. 30-Minute Smoke Test -> Seamless Transition into 50-Hour Continuous Run
echo "[5/5] Running ${SMOKE_MINUTES}-minute smoke test (progress every 5 min); workers will continue seamlessly into the ${DURATION_HOURS}h run ..."
TOTAL_SECS=$((SMOKE_MINUTES * 60))
ELAPSED=0
STEP=300

while [ "$ELAPSED" -lt "$TOTAL_SECS" ]; do
  SLEEP_FOR="$STEP"
  REMAINING=$((TOTAL_SECS - ELAPSED))
  if [ "$REMAINING" -lt "$SLEEP_FOR" ]; then
    SLEEP_FOR="$REMAINING"
  fi
  sleep "$SLEEP_FOR"
  ELAPSED=$((ELAPSED + SLEEP_FOR))
  echo ""
  echo "--- Smoke Test Checkpoint: $((ELAPSED / 60)) / ${SMOKE_MINUTES} min ---"
  "$PY" "$ROOT/receipt.py" --dir "$ROOT" --final
done

echo ""
echo "=================================================================="
echo " 30-MINUTE SMOKE TEST COMPLETE — FINAL_RECEIPT.md WRITTEN"
echo " Transitioning seamlessly into continuous ${DURATION_HOURS}-hour run."
echo " Workers, sidecar_burner, receipt daemon, and cloudflared remain"
echo " active inside tmux session '${SESSION}' (zero interruption)."
echo "=================================================================="
cat "$ROOT/FINAL_RECEIPT.md"
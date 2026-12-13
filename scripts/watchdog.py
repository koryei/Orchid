#!/usr/bin/env python3
"""
Orchid 24/7 Self-Healing Watchdog.

Monitors every process in the `orchid` tmux session and heals blockers
automatically so Atrui + Sidecar run unattended for 50+ hours:
  1. Auto-restarts dead processes: atrui, wave_feeder, sidecar_burner, receipt, cloudflared.
  2. Detects Atrui HTTP hangs (/api/status) or log stalls (>5m) and cleanly restarts atrui.
  3. Adaptive 429 traffic cop: dynamically throttles sidecar per-key concurrency via
     .atrui/sidecar_limit.json if Atrui sees 429s, then ramps back up once clear.
  4. Auto-unblocks falsely-blocked tickets (e.g. empty closing message or attempts < 3).
  5. Rotates oversized logs (>150 MB) and prunes leaked worktrees older than 45 min.
"""

from __future__ import annotations

import argparse
import collections
import json
import os
import re
import signal
import subprocess
import sys
import time
import urllib.request
from pathlib import Path

STOP = False
SESSION = "orchid"
HOME = str(Path.home())
PATH_PREFIX = (
    f"{HOME}/.local/bin:{HOME}/.bun/bin:"
    f"{HOME}/.nvm/versions/node/v26.12.1/bin:/usr/local/bin:/usr/bin:/bin"
)


def handle_sig(signum: int, _frame: object) -> None:
    global STOP
    STOP = True


def log(msg: str) -> None:
    ts = time.strftime("%Y-%m-%d %H:%M:%S %Z")  # server clock is US Eastern, so this reads EST
    print(f"[watchdog {ts}] {msg}", flush=True)


def run_cmd(cmd: list[str], cwd: Path | None = None, timeout: int = 20) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        cmd,
        cwd=str(cwd) if cwd else None,
        text=True,
        capture_output=True,
        timeout=timeout,
    )


def pgrep_alive(pattern: str) -> list[int]:
    """Return PIDs whose command line matches pattern (excluding self)."""
    me = os.getpid()
    pids: list[int] = []
    for entry in os.listdir("/proc"):
        if not entry.isdigit():
            continue
        pid = int(entry)
        if pid == me:
            continue
        try:
            raw = Path(f"/proc/{pid}/cmdline").read_bytes()
            cmdline = raw.replace(b"\x00", b" ").decode("utf-8", "ignore")
            if pattern in cmdline and "watchdog.py" not in cmdline and "bash -c" not in cmdline:
                pids.append(pid)
        except OSError:
            continue
    return pids


def ensure_tmux_session(root: Path) -> None:
    r = run_cmd(["tmux", "has-session", "-t", SESSION])
    if r.returncode != 0:
        log("tmux session 'orchid' missing; recreating")
        run_cmd(["tmux", "new-session", "-d", "-s", SESSION, "-n", "watchdog", "-c", str(root)])


def restart_tmux_window(root: Path, window: str, shell_cmd: str) -> None:
    ensure_tmux_session(root)
    # Check if window already exists
    r = run_cmd(["tmux", "list-windows", "-t", SESSION, "-F", "#{window_name}"])
    windows = [w.strip() for w in r.stdout.splitlines() if w.strip()]
    wrapped = f'export PATH="{PATH_PREFIX}:$PATH"; cd "{root}" && {shell_cmd}'
    if window in windows:
        run_cmd(["tmux", "kill-window", "-t", f"{SESSION}:{window}"])
        time.sleep(0.4)
    run_cmd(["tmux", "new-window", "-d", "-t", SESSION, "-n", window, "-c", str(root), "bash", "-c", wrapped])
    log(f"started tmux window {SESSION}:{window}")


def stop_pids(pids: list[int], label: str) -> None:
    for pid in pids:
        try:
            os.kill(pid, signal.SIGTERM)
        except OSError:
            pass
    deadline = time.time() + 8.0
    while time.time() < deadline:
        alive = [p for p in pids if Path(f"/proc/{p}").exists()]
        if not alive:
            return
        time.sleep(0.5)
    for pid in pids:
        try:
            os.kill(pid, signal.SIGKILL)
        except OSError:
            pass
    log(f"force-killed stubborn {label} pids={pids}")


def probe_atrui_http(port: int = 28784, timeout: float = 15.0) -> tuple[bool, dict]:
    url = f"http://127.0.0.1:{port}/api/status"
    try:
        with urllib.request.urlopen(url, timeout=timeout) as resp:
            if resp.status != 200:
                return False, {}
            data = json.loads(resp.read().decode("utf-8", "ignore"))
            return True, data
    except Exception:
        return False, {}


def write_sidecar_limit(root: Path, per_key: int, reason: str) -> None:
    p = root / ".atrui" / "sidecar_limit.json"
    tmp = p.with_suffix(".tmp")
    payload = {"per_key_concurrency": per_key, "reason": reason, "updated_at": time.time()}
    tmp.write_text(json.dumps(payload, indent=2) + "\n")
    tmp.replace(p)


def auto_unblock_transient_tickets(root: Path) -> int:
    """Requeue falsely blocked tickets (e.g. empty closing message or <3 attempts)."""
    tasks_path = root / "swarm" / "TASKS.jsonl"
    if not tasks_path.exists():
        return 0
    try:
        lines = tasks_path.read_text().splitlines()
    except OSError:
        return 0

    changed = 0
    out_lines: list[str] = []
    # Once the Final Polish & Docs phase has begun, wave tickets stay parked; only docs tickets may be re-queued.
    polish_active = (root / ".atrui" / "polish_phase.json").exists()
    for line in lines:
        s = line.strip()
        if not s:
            continue
        try:
            obj = json.loads(s)
        except json.JSONDecodeError:
            out_lines.append(line)
            continue
        if obj.get("status") == "blocked":
            note = str(obj.get("note") or "")
            attempts = int(obj.get("attempts") or 0)
            transient_match = (
                "the agent finished without a closing message" in note
                or "429" in note
                or "rate limit" in note.lower()
                or "timeout" in note.lower()
                or "timed out" in note.lower()
                or "connection reset" in note.lower()
                or "context deadline exceeded" in note.lower()
            )
            wave_parked = polish_active and not str(obj.get("id") or "").startswith("docs-")
            if attempts < 3 and transient_match and not wave_parked:
                obj["status"] = "todo"
                obj["note"] = "auto-requeued by watchdog after transient stop"
                changed += 1
        out_lines.append(json.dumps(obj, separators=(",", ":")))

    if changed > 0:
        tmp = tasks_path.with_suffix(".watchdog.tmp")
        tmp.write_text("\n".join(out_lines) + "\n")
        tmp.replace(tasks_path)
        log(f"auto-unblocked {changed} transiently blocked ticket(s) back to todo")
    return changed


def rotate_large_logs(root: Path, max_bytes: int = 150 * 1024 * 1024) -> None:
    log_dir = root / ".atrui"
    if not log_dir.exists():
        return
    for p in log_dir.glob("*.log"):
        try:
            if p.stat().st_size > max_bytes:
                tail_lines = p.read_text(errors="ignore").splitlines()[-10000:]
                p.write_text("\n".join(tail_lines) + "\n")
                log(f"rotated oversized log {p.name} (kept last 10,000 lines)")
        except OSError:
            pass


def prune_stale_worktrees(root: Path, max_age_sec: int = 2700) -> None:
    """Prune orphaned git worktrees older than max_age_sec not currently in_progress."""
    wt_root = root / ".atrui" / "worktrees"
    tasks_path = root / "swarm" / "TASKS.jsonl"
    if not wt_root.exists() or not tasks_path.exists():
        return
    active_ids: set[str] = set()
    try:
        for line in tasks_path.read_text().splitlines():
            s = line.strip()
            if not s:
                continue
            obj = json.loads(s)
            if obj.get("status") == "in_progress":
                active_ids.add(str(obj.get("id") or ""))
    except Exception:
        return

    now = time.time()
    pruned = 0
    for d in wt_root.iterdir():
        if not d.is_dir():
            continue
        if d.name in active_ids:
            continue
        try:
            age = now - d.stat().st_mtime
        except OSError:
            continue
        if age > max_age_sec:
            r = run_cmd(["git", "-C", str(root), "worktree", "remove", "--force", str(d)], timeout=30)
            if r.returncode == 0:
                pruned += 1
    if pruned > 0:
        run_cmd(["git", "-C", str(root), "worktree", "prune"], timeout=20)
        log(f"pruned {pruned} stale orphaned worktree(s)")


def extract_tunnel_url(root: Path) -> str:
    log_path = root / ".atrui" / "cloudflared.log"
    if not log_path.exists():
        return ""
    try:
        txt = log_path.read_text(errors="ignore")[-32768:]
        urls = re.findall(r"https://[a-zA-Z0-9.-]+\.trycloudflare\.com", txt)
        if urls:
            url = urls[-1]
            (root / ".atrui" / "TUNNEL_URL.txt").write_text(url + "\n")
            return url
    except OSError:
        pass
    return ""


def read_sidecar_ceiling(root: Path, fallback: int) -> int:
    """How many requests per API key the sidecar is configured to run (the most it can ever use)."""
    try:
        cfg = json.loads((root / ".atrui" / "sidecar_config.json").read_text())
        return max(1, int(cfg.get("per_key_concurrency") or fallback))
    except (OSError, ValueError):
        return fallback


def process_uptime_sec(pid: int) -> float:
    """Seconds since a process started (0 if it cannot be read)."""
    try:
        stat = Path(f"/proc/{pid}/stat").read_text()
        start_ticks = int(stat.rsplit(")", 1)[1].split()[19])
        since_boot = float(Path("/proc/uptime").read_text().split()[0])
        return since_boot - start_ticks / os.sysconf("SC_CLK_TCK")
    except (OSError, ValueError, IndexError):
        return 0.0


def est_stamp(ts: float) -> str:
    return time.strftime("%Y-%m-%d %H:%M:%S %Z", time.localtime(ts))


class FloorMonitor:
    """Checks the sidecar's real output against the owner's minimum targets.

    The owner wants the sidecar to *always* spend more than a set number of dollars per hour
    and move more than a set number of tokens per second. This class measures both over a
    rolling window (default 5 minutes), writes the verdict to .atrui/floor_status.json, keeps
    a one-line-per-minute history in .atrui/floor_history.csv, and tells the watchdog when the
    sidecar is alive but stuck so it can be restarted.
    """

    KEEP_SEC = 1200.0
    STUCK_SEC = 150.0

    def __init__(self, root: Path, floor_tps: float, floor_usd_hr: float, window_sec: float) -> None:
        self.state_path = root / ".atrui" / "sidecar_state.json"
        self.status_path = root / ".atrui" / "floor_status.json"
        self.history_path = root / ".atrui" / "floor_history.csv"
        self.floor_tps = floor_tps
        self.floor_usd_hr = floor_usd_hr
        self.window_sec = window_sec
        self.samples: collections.deque[tuple[float, float, float]] = collections.deque()
        self.last_tokens = -1.0
        self.last_progress_ts = time.time()
        self.in_breach = False
        self.breach_since = 0.0
        self.breach_count = 0
        self.last_history_ts = 0.0

    def _read_state(self) -> dict | None:
        try:
            return json.loads(self.state_path.read_text())
        except (OSError, ValueError):
            return None

    def _rate(self, window: float) -> tuple[float, float] | None:
        """(tokens per second, dollars per hour) over the last `window` seconds, if we have enough history."""
        if len(self.samples) < 2:
            return None
        newest = self.samples[-1]
        base = next((s for s in self.samples if s[0] >= newest[0] - window), None)
        if base is None:
            return None
        span = newest[0] - base[0]
        if span < window * 0.9:
            return None
        return (newest[1] - base[1]) / span, (newest[2] - base[2]) / span * 3600.0

    @staticmethod
    def _round(rate: tuple[float, float] | None) -> dict | None:
        if rate is None:
            return None
        return {"tokens_per_sec": round(rate[0]), "usd_per_hour": round(rate[1], 2)}

    def update(self, now: float, sidecar_pids: list[int]) -> dict:
        state = self._read_state()
        if state is None or not sidecar_pids:
            return {"status": "DOWN", "wedged": False, "updated_est": est_stamp(now)}

        tokens = float(state.get("total_tokens", 0) or 0)
        usd = float(state.get("shadow_cost_usd", 0) or 0)
        if self.samples and tokens < self.samples[-1][1]:
            self.samples.clear()  # counters were reset; old samples are meaningless
        self.samples.append((now, tokens, usd))
        while self.samples and now - self.samples[0][0] > self.KEEP_SEC:
            self.samples.popleft()

        if tokens > self.last_tokens or tokens < self.last_tokens:
            self.last_progress_ts = now
        self.last_tokens = tokens

        uptime = min(process_uptime_sec(p) for p in sidecar_pids)
        state_age = time.time() - float(state.get("updated_at", 0) or 0)
        stalled = now - self.last_progress_ts
        short = self._rate(self.window_sec)
        long = self._rate(900.0)

        warming = uptime < self.window_sec + 30 or short is None
        below = short is not None and (short[0] < self.floor_tps or short[1] < self.floor_usd_hr)
        status = "WARMING" if warming else ("BREACH" if below else "OK")
        wedged = uptime > self.STUCK_SEC and (stalled >= self.STUCK_SEC or state_age >= 120.0)

        if status == "BREACH" and not self.in_breach:
            self.in_breach, self.breach_since = True, now
            self.breach_count += 1
            log(
                f"FLOOR BREACH: last {int(self.window_sec)}s = {short[0]:,.0f} tok/s, ${short[1]:.2f}/hr "
                f"(floors {self.floor_tps:,.0f} tok/s, ${self.floor_usd_hr:.0f}/hr)"
            )
        elif status == "OK" and self.in_breach:
            log(f"floor recovered after {int(now - self.breach_since)}s below target")
            self.in_breach = False

        result = {
            "updated_at": now,
            "updated_est": est_stamp(now),
            "status": status,
            "floors": {"tokens_per_sec": self.floor_tps, "usd_per_hour": self.floor_usd_hr},
            "window_sec": self.window_sec,
            "last_window": self._round(short),
            "last_15m": self._round(long),
            "sidecar_uptime_sec": round(uptime),
            "in_flight": state.get("in_flight"),
            "current_pass": state.get("current_pass"),
            "seconds_without_new_tokens": round(stalled),
            "state_file_age_sec": round(state_age),
            "wedged": wedged,
            "breach_count_since_watchdog_start": self.breach_count,
            "breach_since_est": est_stamp(self.breach_since) if self.in_breach else None,
        }
        self._persist(now, result, short, long, state)
        return result

    def _persist(self, now: float, result: dict, short, long, state: dict) -> None:
        try:
            tmp = self.status_path.with_suffix(".tmp")
            tmp.write_text(json.dumps(result, indent=2) + "\n")
            tmp.replace(self.status_path)
            if now - self.last_history_ts >= 60.0:
                self.last_history_ts = now
                new_file = not self.history_path.exists()
                with self.history_path.open("a") as f:
                    if new_file:
                        f.write("time_est,status,tok_s_window,usd_hr_window,tok_s_15m,usd_hr_15m,in_flight,pass,total_429\n")
                    cells = [
                        est_stamp(now), result["status"],
                        f"{short[0]:.0f}" if short else "", f"{short[1]:.2f}" if short else "",
                        f"{long[0]:.0f}" if long else "", f"{long[1]:.2f}" if long else "",
                        str(state.get("in_flight", "")), str(state.get("current_pass", "")),
                        str(state.get("rate_limits_429", "")),
                    ]
                    f.write(",".join(cells) + "\n")
        except OSError:
            pass  # monitoring must never take the watchdog down


def main() -> int:
    parser = argparse.ArgumentParser(description="Orchid 24/7 self-healing watchdog")
    parser.add_argument("--dir", default=str(Path(__file__).resolve().parent.parent))
    parser.add_argument("--interval", type=float, default=15.0)
    parser.add_argument("--workers", type=int, default=30)
    parser.add_argument("--sidecar-per-key", type=int, default=7)
    parser.add_argument("--sidecar-rpm", type=int, default=2600)
    parser.add_argument("--cooldown", default="10s")
    # 0 means "never throttle the sidecar below its configured level" (the floors need full speed).
    parser.add_argument("--sidecar-min-per-key", type=int, default=0)
    parser.add_argument("--floor-tps", type=float, default=230000.0, help="minimum tokens per second")
    parser.add_argument("--floor-usd-hr", type=float, default=95.0, help="minimum dollars spent per hour")
    parser.add_argument("--floor-window", type=float, default=300.0, help="seconds the floors are measured over")
    parser.add_argument("--max-turns", type=int, default=80, help="most tool turns one agent run may use (Atrui default 40; the hardest tickets need more)")
    args = parser.parse_args()

    signal.signal(signal.SIGTERM, handle_sig)
    signal.signal(signal.SIGINT, handle_sig)

    root = Path(args.dir).resolve()
    atrui_dir = root / ".atrui"
    atrui_dir.mkdir(parents=True, exist_ok=True)

    atrui_cmd = (
        f'atrui start --dir "{root}" --headless --addr ":28784" '
        f'--workers {args.workers} --max-concurrent-tests 6 --ticket-cap -1 --max-turns {args.max_turns} '
        f'--cooldown {args.cooldown} --no-breakers --no-stage '
        f'2>&1 | tee -a "{atrui_dir}/swarm.log"'
    )
    feeder_cmd = (
        f'python3 -u "{root}/scripts/wave_feeder.py" --dir "{root}" '
        f'--min-pending 120 --batch-target 200 --deep-ratio 0.90 --interval 10 '
        f'2>&1 | tee -a "{atrui_dir}/feeder.log"'
    )
    sidecar_cmd = (
        f'"{root}/.venv/bin/python" -u "{root}/sidecar_burner.py" '
        f'--dir "{root}" --keys-file keys.env --per-key-concurrency {args.sidecar_per_key} '
        f'--concurrency {args.sidecar_per_key * 13} --rpm {args.sidecar_rpm} '
        f'--reasoning-effort low --prefix-target-tokens 450000 --prefix-specs 55 --max-output-tokens 32768 --request-timeout 240 --duration-hours 72 '
        f'--telemetry-interval 10 2>&1 | tee -a "{atrui_dir}/sidecar.log"'
    )
    receipt_cmd = (
        f'"{root}/.venv/bin/python" -u "{root}/receipt.py" --dir "{root}" '
        f'--watch --interval 10 2>&1 | tee -a "{atrui_dir}/receipt.log"'
    )
    autopush_cmd = (
        f'python3 -u "{root}/scripts/auto_push.py" --dir "{root}" '
        f'--interval 15 --timeout 300 2>&1 | tee -a "{atrui_dir}/autopush.log"'
    )
    proxy_cmd = (
        f'"{root}/.venv/bin/python" -u "{root}/scripts/public_proxy.py" --dir "{root}" '
        f'--listen 127.0.0.1 --port 28785 --upstream http://127.0.0.1:28784 '
        f'2>&1 | tee -a "{atrui_dir}/proxy.log"'
    )
    tunnel_cmd = (
        f'while true; do cloudflared tunnel --no-autoupdate --url http://127.0.0.1:28785 '
        f'2>&1 | tee -a "{atrui_dir}/cloudflared.log"; sleep 30; done'
    )

    http_failures = 0
    swarm_log = atrui_dir / "swarm.log"
    swarm_log_pos = swarm_log.stat().st_size if swarm_log.exists() else 0
    last_swarm_activity = time.time()
    recent_429_ts: collections.deque[float] = collections.deque()
    current_sidecar_limit = read_sidecar_ceiling(root, args.sidecar_per_key)
    last_429_high_ts = 0.0
    last_hold_log_ts = 0.0
    last_sidecar_heal_ts = 0.0
    monitor = FloorMonitor(root, args.floor_tps, args.floor_usd_hr, args.floor_window)
    floor_status: dict = {}
    last_maintenance_ts = 0.0
    restarts = collections.Counter()

    write_sidecar_limit(root, current_sidecar_limit, "startup")
    log(f"started | workers={args.workers} | cooldown={args.cooldown} | sidecar_per_key={args.sidecar_per_key}")

    while not STOP:
        now = time.time()
        sidecar_ceiling = read_sidecar_ceiling(root, args.sidecar_per_key)
        sidecar_floor = min(args.sidecar_min_per_key or sidecar_ceiling, sidecar_ceiling)

        # 1. Check process liveness
        atrui_pids = pgrep_alive(f"atrui start --dir {root}")
        if not atrui_pids:
            log("atrui is NOT running — restarting immediately")
            run_cmd(["git", "-C", str(root), "worktree", "prune"], timeout=20)
            restart_tmux_window(root, "atrui", atrui_cmd)
            restarts["atrui"] += 1
            http_failures = 0
            last_swarm_activity = now
            time.sleep(5)

        if not pgrep_alive("wave_feeder.py"):
            log("wave_feeder.py is NOT running — restarting")
            restart_tmux_window(root, "feeder", feeder_cmd)
            restarts["feeder"] += 1

        if not pgrep_alive("sidecar_burner.py"):
            log("sidecar_burner.py is NOT running — restarting")
            restart_tmux_window(root, "sidecar", sidecar_cmd)
            restarts["sidecar"] += 1

        if not pgrep_alive("receipt.py"):
            log("receipt.py is NOT running — restarting")
            restart_tmux_window(root, "receipt", receipt_cmd)
            restarts["receipt"] += 1

        if not pgrep_alive("auto_push.py"):
            log("auto_push.py is NOT running — restarting")
            restart_tmux_window(root, "autopush", autopush_cmd)
            restarts["autopush"] += 1

        if not pgrep_alive("public_proxy.py"):
            log("public_proxy.py is NOT running — restarting")
            restart_tmux_window(root, "proxy", proxy_cmd)
            restarts["proxy"] += 1
            time.sleep(1)

        if not pgrep_alive("cloudflared tunnel"):
            log("cloudflared tunnel is NOT running — restarting")
            restart_tmux_window(root, "tunnel", tunnel_cmd)
            restarts["tunnel"] += 1

        # 2. Tail swarm.log for activity & 429 bursts
        if swarm_log.exists():
            try:
                sz = swarm_log.stat().st_size
                if sz < swarm_log_pos:
                    swarm_log_pos = 0
                if sz > swarm_log_pos:
                    with swarm_log.open("r", errors="ignore") as f:
                        f.seek(swarm_log_pos)
                        chunk = f.read()
                        swarm_log_pos = f.tell()
                    if chunk.strip():
                        last_swarm_activity = now
                    for line in chunk.splitlines():
                        if "429 rate limit" in line:
                            recent_429_ts.append(now)
            except OSError:
                pass

        while recent_429_ts and (now - recent_429_ts[0]) > 60.0:
            recent_429_ts.popleft()
        rl_60s = len(recent_429_ts)

        # 3. Adaptive 429 traffic cop (Atrui always gets priority)
        desired = current_sidecar_limit
        if rl_60s >= 20:
            desired = 0
            last_429_high_ts = now
        elif rl_60s >= 8:
            desired = max(1, min(current_sidecar_limit, 2))
            last_429_high_ts = now
        elif rl_60s <= 2 and (now - last_429_high_ts) >= 90.0:
            desired = min(sidecar_ceiling, current_sidecar_limit + 1)
            last_429_high_ts = now  # step up gradually every 90s, up to the sidecar's real maximum

        # The minimum spend and token rate cannot be met if the sidecar is slowed down, so by
        # default 429 pressure from Atrui no longer pushes the sidecar below its configured level.
        if desired < sidecar_floor:
            if rl_60s >= 8 and (now - last_hold_log_ts) >= 300.0:
                last_hold_log_ts = now
                log(f"429 pressure noted (atrui_429_60s={rl_60s}) but holding sidecar at {sidecar_floor}/key to protect the floor")
            desired = sidecar_floor

        if desired != current_sidecar_limit:
            reason = f"atrui_429_60s={rl_60s}"
            write_sidecar_limit(root, desired, reason)
            log(f"adaptive sidecar limit: {current_sidecar_limit} -> {desired} per key ({reason})")
            current_sidecar_limit = desired

        # 4. Probe Atrui HTTP /api/status & stall detector
        ok_http, status_data = probe_atrui_http(28784, timeout=15.0)
        needs_you_cnt = 0
        if ok_http:
            http_failures = 0
            for th in status_data.get("threads") or []:
                if th.get("state") == "needs you" or th.get("needs_you"):
                    needs_you_cnt += 1
        else:
            http_failures += 1
            log(f"WARNING: /api/status probe failed ({http_failures}/4)")

        for db_name in ("pool.db", "pool.db-wal", "events.db", "events.db-wal"):
            dbp = atrui_dir / db_name
            if dbp.exists():
                try:
                    last_swarm_activity = max(last_swarm_activity, dbp.stat().st_mtime)
                except OSError:
                    pass
        stall_sec = now - last_swarm_activity
        if http_failures >= 4 or stall_sec > 600.0:
            why = f"http_failures={http_failures}" if http_failures >= 4 else f"swarm_log_stalled={int(stall_sec)}s"
            log(f"SELF-HEAL: Atrui unhealthy ({why}) — restarting atrui cleanly")
            stop_pids(pgrep_alive(f"atrui start --dir {root}"), "atrui")
            run_cmd(["git", "-C", str(root), "worktree", "prune"], timeout=20)
            restart_tmux_window(root, "atrui", atrui_cmd)
            restarts["atrui_heal"] += 1
            http_failures = 0
            last_swarm_activity = now

        # 5. Periodic maintenance (every 60s)
        tunnel_url = extract_tunnel_url(root)
        if now - last_maintenance_ts >= 60.0:
            last_maintenance_ts = now
            auto_unblock_transient_tickets(root)
            rotate_large_logs(root)
            prune_stale_worktrees(root)

        # 5b. Measure the sidecar against the floors; restart it if it is alive but stuck
        sidecar_pids = pgrep_alive("sidecar_burner.py")
        floor_status = monitor.update(now, sidecar_pids)
        if floor_status.get("wedged") and (now - last_sidecar_heal_ts) >= 600.0:
            log(
                f"SELF-HEAL: sidecar stuck (no new tokens for {floor_status.get('seconds_without_new_tokens')}s, "
                f"state file age {floor_status.get('state_file_age_sec')}s) — restarting it"
            )
            stop_pids(sidecar_pids, "sidecar")
            restart_tmux_window(root, "sidecar", sidecar_cmd)
            restarts["sidecar_heal"] += 1
            last_sidecar_heal_ts = now

        # 6. Persist live watchdog health snapshot
        state = {
            "updated_at": now,
            "atrui_http_ok": ok_http,
            "atrui_needs_you_threads": needs_you_cnt,
            "atrui_429_last_60s": rl_60s,
            "sidecar_per_key_limit": current_sidecar_limit,
            "swarm_idle_sec": round(stall_sec, 1),
            "tunnel_url": tunnel_url,
            "restarts": dict(restarts),
            "floor": floor_status,
            "procs": {
                "atrui": len(pgrep_alive(f"atrui start --dir {root}")),
                "feeder": len(pgrep_alive("wave_feeder.py")),
                "sidecar": len(pgrep_alive("sidecar_burner.py")),
                "receipt": len(pgrep_alive("receipt.py")),
                "autopush": len(pgrep_alive("auto_push.py")),
                    "proxy": len(pgrep_alive("public_proxy.py")),
                    "tunnel": len(pgrep_alive("cloudflared tunnel")),
            },
        }
        tmp_st = atrui_dir / "watchdog_state.tmp"
        tmp_st.write_text(json.dumps(state, indent=2) + "\n")
        tmp_st.replace(atrui_dir / "watchdog_state.json")

        for _ in range(int(args.interval)):
            if STOP:
                break
            time.sleep(1)

    log("watchdog stopped cleanly")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

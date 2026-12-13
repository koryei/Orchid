#!/usr/bin/env python3
"""
replay_log.py - keeps the diary that powers the /replay time-lapse.

What it does, in plain words
  * Every 30 seconds it writes ONE short line (a "snapshot") to
    .atrui/timeline_replay.jsonl: the clock, the money, the tokens, the commit
    count, the speeds, how many workers are busy and the newest commit.
  * It can also rebuild the older part of the diary (Hour 0 up to now) from the
    records the factory already kept, so the replay covers the whole run.

Where the old numbers come from (and how exact they are)
  * Atrui tokens and cost ...... the pool.db ledger, one row per model call.  EXACT.
  * Commits and their titles ... git log, using each commit's own timestamp.  EXACT.
  * Sidecar tokens and cost .... the sidecar only keeps a running total, not a
    history, so the past is estimated: the last stretch is rebuilt from the
    watchdog's floor_history.csv (rates once a minute) and the part before that
    is a straight line from zero.  APPROXIMATE, and every such line is marked
    "src":"backfill" so nobody mistakes it for a live measurement.
  * Busy workers (backfill only) .. how many different tickets made a model call
    in the previous five minutes.  An estimate, same marker.

Live lines are marked "src":"live" and are measured, not estimated.

One snapshot per line, keys kept short on purpose:
  ts, elapsed_s, shadow_usd, total_tokens, commits, tok_per_sec, usd_per_hr,
  active_workers, hash, subject, new (up to 12 [hash, subject] pairs for the
  commits made since the previous snapshot), src, and final (last line only).
"""
from __future__ import annotations

import bisect
import csv
import datetime as dt
import json
import os
import sqlite3
import subprocess
import threading
import time
from collections import deque
from pathlib import Path
from typing import Any, Callable
from zoneinfo import ZoneInfo

INTERVAL_S = 30  # one snapshot every 30 seconds, on the clock (:00 and :30)
REPLAY_FILE = ".atrui/timeline_replay.jsonl"
META_FILE = ".atrui/timeline_replay_meta.json"
FLOOR_HISTORY_FILE = ".atrui/floor_history.csv"
RATE_WINDOW_S = 900  # speeds are averaged over 15 minutes, like the live dashboard
WORKER_WINDOW_S = 300  # backfill: a ticket counts as busy if it called a model in the last 5 min (checked: 41 vs 45 real)
MAX_NEW_COMMITS = 12  # most commit titles stored per snapshot
SUBJECT_MAX = 100
FINAL_GRACE_S = 120  # a recorder that wakes up this late after the cutoff still writes the closing line
EASTERN = ZoneInfo("America/New_York")

# (prompt tokens, cached tokens, output tokens) -> dollars at the showcase's list prices.
PriceFn = Callable[[int, int, int], float]


# --------------------------------------------------------------------------- #
# Small file helpers
# --------------------------------------------------------------------------- #


def replay_path(root: Path) -> Path:
    return root / REPLAY_FILE


def read_last_row(path: Path) -> dict[str, Any] | None:
    """The newest complete snapshot in the diary, or None if there is none yet."""
    try:
        size = path.stat().st_size
        with path.open("rb") as handle:
            handle.seek(max(0, size - 16384))
            tail = handle.read()
    except OSError:
        return None
    for line in reversed(tail.decode("utf-8", "replace").splitlines()):
        try:
            row = json.loads(line)
        except ValueError:
            continue
        if isinstance(row, dict) and "ts" in row:
            return row
    return None


def append_row(path: Path, row: dict[str, Any]) -> None:
    """Add one line with a single write, so a crash can never leave half a row in the middle."""
    line = (json.dumps(row, separators=(",", ":"), ensure_ascii=False) + "\n").encode("utf-8")
    fd = os.open(path, os.O_WRONLY | os.O_APPEND | os.O_CREAT, 0o644)
    try:
        os.write(fd, line)
    finally:
        os.close(fd)


def _terminate_last_line(path: Path) -> None:
    """If a crash cut the last line short, close it so the next snapshot starts cleanly."""
    try:
        with path.open("rb") as handle:
            handle.seek(0, os.SEEK_END)
            if handle.tell() == 0:
                return
            handle.seek(-1, os.SEEK_END)
            ends_cleanly = handle.read(1) == b"\n"
    except OSError:
        return
    if not ends_cleanly:
        fd = os.open(path, os.O_WRONLY | os.O_APPEND)
        try:
            os.write(fd, b"\n")
        finally:
            os.close(fd)


def _atomic_write(path: Path, text: str) -> None:
    tmp = path.with_name(f".{path.name}.{os.getpid()}.tmp")
    tmp.write_text(text, encoding="utf-8")
    os.replace(tmp, path)


def write_meta(root: Path, run_start_ts: float, deadline_ts: float) -> dict[str, Any]:
    """
    Remember when Hour 0 was and when the run ends, so /replay and the home-page
    banner agree with the recorder.  Hour 0 is fixed the first time and then never moves.
    """
    path = root / META_FILE
    meta: dict[str, Any] = {}
    try:
        loaded = json.loads(path.read_text(encoding="utf-8"))
        if isinstance(loaded, dict):
            meta = loaded
    except (OSError, ValueError):
        pass
    start = float(meta.get("run_start_ts") or 0) or float(run_start_ts)
    new_meta = {
        "run_start_ts": round(start, 2),
        "deadline_ts": float(deadline_ts),
        "interval_s": INTERVAL_S,
        "timezone": "America/New_York",
    }
    if new_meta != meta:
        _atomic_write(path, json.dumps(new_meta, indent=2) + "\n")
    return new_meta


# --------------------------------------------------------------------------- #
# Git helpers
# --------------------------------------------------------------------------- #

_LOG_FORMAT = "--format=%ct%x09%h%x09%s"


def _git(root: Path, *args: str) -> list[str]:
    try:
        res = subprocess.run(
            ["git", "-C", str(root), *args], capture_output=True, text=True, timeout=30
        )
    except (OSError, subprocess.SubprocessError):
        return []
    return res.stdout.splitlines() if res.returncode == 0 else []


def _split_commit(line: str) -> tuple[int, str, str]:
    stamp, short_hash, subject = (line.split("\t", 2) + ["", ""])[:3]
    return int(stamp or 0), short_hash, subject.strip()[:SUBJECT_MAX]


def git_commit_count(root: Path) -> int:
    out = _git(root, "rev-list", "--count", "HEAD")
    return int(out[0]) if out and out[0].isdigit() else 0


def git_newest_commit(root: Path) -> tuple[str, str]:
    out = _git(root, "log", "-1", _LOG_FORMAT, "HEAD")
    if not out:
        return "", ""
    _, short_hash, subject = _split_commit(out[0])
    return short_hash, subject


def git_commits_between(root: Path, after_ts: float, until_ts: float) -> list[tuple[str, str]]:
    """Commits made in the window (after_ts, until_ts], oldest first, capped for size."""
    out = _git(root, "log", f"--since=@{int(after_ts) + 1}", f"--until=@{int(until_ts)}", _LOG_FORMAT)
    commits = [_split_commit(line) for line in out if line.strip()]
    commits.sort(key=lambda item: item[0])
    return [(h, s) for _, h, s in commits[-MAX_NEW_COMMITS:]]


# --------------------------------------------------------------------------- #
# Live recorder
# --------------------------------------------------------------------------- #


class ReplayRecorder:
    """
    Writes a snapshot at every :00 and :30 of the clock until the cutoff.

    `get_snapshot` hands back the newest telemetry the receipt loop has
    produced (a dict, or None before the first one).  Reading it from a
    background thread keeps the 30-second beat steady even though the
    receipt loop itself ticks every ~10 seconds.
    """

    def __init__(self, root: Path, deadline_ts: float, get_snapshot: Callable[[], dict[str, Any] | None]):
        self.root = root
        self.path = replay_path(root)
        self.deadline_ts = float(deadline_ts)
        self.get_snapshot = get_snapshot
        self._stop = threading.Event()
        self._thread: threading.Thread | None = None
        self._last_ts: float | None = None
        self._finished = False
        self._loaded = False

    # ---- lifecycle ----
    def start(self) -> None:
        self._thread = threading.Thread(target=self._run, name="replay-recorder", daemon=True)
        self._thread.start()

    def stop(self) -> None:
        self._stop.set()

    def _run(self) -> None:
        while not self._stop.is_set():
            tick = (int(time.time() // INTERVAL_S) + 1) * INTERVAL_S
            while not self._stop.is_set() and time.time() < tick:
                time.sleep(min(0.5, max(0.0, tick - time.time())))
            if self._stop.is_set():
                return
            try:
                self.record_tick(tick)
            except Exception as exc:  # the diary must never take the receipt daemon down
                print(f"[replay] snapshot error: {exc}", flush=True)

    # ---- one snapshot ----
    def _load_state(self) -> None:
        if self._loaded:
            return
        self._loaded = True
        _terminate_last_line(self.path)
        last = read_last_row(self.path)
        if last:
            self._last_ts = float(last["ts"])
            self._finished = bool(last.get("final")) or self._last_ts >= self.deadline_ts

    def record_tick(self, tick: int) -> dict[str, Any] | None:
        """Write the snapshot for second `tick` (a multiple of 30).  Returns the row, or None if skipped."""
        self._load_state()
        if self._finished:
            return None
        if tick > self.deadline_ts + FINAL_GRACE_S:
            self._finished = True  # we missed the cutoff entirely; leave the finished diary alone
            return None
        if self._last_ts is not None and tick <= self._last_ts:
            return None
        snap = self.get_snapshot()
        if not snap or time.time() - float(snap.get("taken_at", 0)) > 90:
            return None  # telemetry is stale; better a gap than a wrong number

        prev_ts = self._last_ts if self._last_ts is not None else tick - INTERVAL_S
        newest_hash, newest_subject = git_newest_commit(self.root)
        new_commits = git_commits_between(self.root, prev_ts, tick)
        row: dict[str, Any] = {
            "ts": tick,
            "elapsed_s": int(tick - float(snap["started_at"])),
            "shadow_usd": round(float(snap["shadow_usd"]), 2),
            "total_tokens": int(snap["total_tokens"]),
            "commits": git_commit_count(self.root),
            "tok_per_sec": round(float(snap["tok_per_sec"])),
            "usd_per_hr": round(float(snap["usd_per_hr"]), 2),
            "active_workers": int(snap["active_workers"]),
            "hash": newest_hash,
            "subject": newest_subject,
        }
        if new_commits:
            row["new"] = [list(item) for item in new_commits]
        row["src"] = "live"
        if tick >= self.deadline_ts:
            row["final"] = True
            self._finished = True
        append_row(self.path, row)
        self._last_ts = float(tick)
        return row


# --------------------------------------------------------------------------- #
# Backfill (Hour 0 -> now)
# --------------------------------------------------------------------------- #


def _interp(points: list[tuple[float, float]], x: float) -> float:
    """Straight-line reading between known (time, value) points; flat outside the ends."""
    if x <= points[0][0]:
        return points[0][1]
    if x >= points[-1][0]:
        return points[-1][1]
    xs = [p[0] for p in points]
    i = bisect.bisect_right(xs, x)
    (x0, y0), (x1, y1) = points[i - 1], points[i]
    return y0 + (y1 - y0) * (x - x0) / (x1 - x0) if x1 > x0 else y1


def _read_atrui_ledger(root: Path) -> list[tuple[float, str, int, int, int]]:
    """(seconds, ticket, prompt, cached, output) for every settled model call, oldest first."""
    db_path = root / ".atrui" / "pool.db"
    if not db_path.exists():
        return []
    con = sqlite3.connect(f"file:{db_path}?mode=ro", uri=True, timeout=10.0)
    try:
        rows = con.execute(
            "SELECT at, ticket_id, prompt_tokens, cached_tokens, completion_tokens "
            "FROM ledger WHERE settled = 1 ORDER BY at"
        ).fetchall()
    finally:
        con.close()
    out = []
    for at, ticket, prompt, cached, output in rows:
        seconds = float(at)
        if seconds > 1e12:  # stored as nanoseconds
            seconds /= 1e9
        out.append((seconds, str(ticket), int(prompt or 0), int(cached or 0), int(output or 0)))
    return out


def _read_floor_rates(root: Path) -> list[tuple[float, float]]:
    """(seconds, tokens/sec over the previous 5 minutes) rows kept by the watchdog."""
    path = root / FLOOR_HISTORY_FILE
    points: list[tuple[float, float]] = []
    try:
        with path.open("r", encoding="utf-8", newline="") as handle:
            for rec in csv.DictReader(handle):
                raw_rate = (rec.get("tok_s_window") or "").strip()
                stamp = (rec.get("time_est") or "").strip()[:19]
                if not raw_rate or not stamp:
                    continue
                try:
                    when = dt.datetime.strptime(stamp, "%Y-%m-%d %H:%M:%S").replace(tzinfo=EASTERN)
                    points.append((when.timestamp(), float(raw_rate)))
                except ValueError:
                    continue
    except OSError:
        return []
    points.sort()
    return points


def _sidecar_curve(
    root: Path, run_start_ts: float, price_fn: PriceFn
) -> tuple[list[tuple[float, float]], float]:
    """
    Cumulative sidecar tokens over time as [(seconds, tokens)], plus dollars per token.

    The sidecar only stores a running total.  So: start from today's total and
    walk backwards through the watchdog's per-minute speeds (good detail for
    the last stretch), then draw a straight line back to zero before that.
    """
    try:
        state = json.loads((root / ".atrui" / "sidecar_state.json").read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return [(run_start_ts, 0.0), (run_start_ts + 1, 0.0)], 0.0
    prompt = int(state.get("prompt_tokens", 0))
    cached = int(state.get("cached_tokens", 0))
    output = int(state.get("output_tokens", 0))
    total_now = float(prompt + output)
    t_now = float(state.get("updated_at") or time.time())
    t_zero = max(float(state.get("started_at") or run_start_ts), run_start_ts)
    usd_per_token = price_fn(prompt, cached, output) / total_now if total_now > 0 else 0.0

    rates = [(t, r) for t, r in _read_floor_rates(root) if t_zero < t <= t_now]
    points: list[tuple[float, float]] = [(t_now, total_now)]
    level = total_now
    later = t_now
    for when, rate in reversed(rates):
        level -= rate * (later - when)
        later = when
        points.append((when, level))
    points.reverse()
    earliest_level = points[0][1]
    if earliest_level <= 0 or points[0][0] <= t_zero:
        points = [(t_zero, 0.0), (t_now, total_now)]  # the rates don't add up: fall back to a straight line
    else:
        for i in range(1, len(points)):  # never let the running total go backwards
            if points[i][1] < points[i - 1][1]:
                points[i] = (points[i][0], points[i - 1][1])
        points.insert(0, (t_zero, 0.0))
    return points, usd_per_token


def build_backfill(root: Path, price_fn: PriceFn, run_start_ts: float, end_ts: float) -> list[dict[str, Any]]:
    """Reconstruct snapshots every 30 s from Hour 0 up to (but not including) `end_ts`."""
    ledger = _read_atrui_ledger(root)
    sidecar_points, sidecar_usd_per_token = _sidecar_curve(root, run_start_ts, price_fn)

    commit_lines = _git(root, "log", "--reverse", _LOG_FORMAT, "HEAD")
    commits = sorted(_split_commit(line) for line in commit_lines if line.strip())
    commit_times = [c[0] for c in commits]

    first_tick = (int(run_start_ts // INTERVAL_S) + 1) * INTERVAL_S
    ticks = list(range(first_tick, int(end_ts), INTERVAL_S))

    rows: list[dict[str, Any]] = []
    totals: list[float] = []  # tokens per tick, used for the 15-minute speeds
    dollars: list[float] = []
    cum_prompt = cum_cached = cum_output = 0
    ledger_i = 0
    recent: deque[tuple[float, str]] = deque()
    recent_count: dict[str, int] = {}
    prev_commit_i = bisect.bisect_right(commit_times, run_start_ts)
    window_ticks = RATE_WINDOW_S // INTERVAL_S

    for n, tick in enumerate(ticks):
        while ledger_i < len(ledger) and ledger[ledger_i][0] <= tick:
            when, ticket, prompt, cached, output = ledger[ledger_i]
            cum_prompt += prompt
            cum_cached += cached
            cum_output += output
            recent.append((when, ticket))
            recent_count[ticket] = recent_count.get(ticket, 0) + 1
            ledger_i += 1
        while recent and recent[0][0] <= tick - WORKER_WINDOW_S:
            _, old_ticket = recent.popleft()
            recent_count[old_ticket] -= 1
            if recent_count[old_ticket] == 0:
                del recent_count[old_ticket]

        sidecar_tokens = _interp(sidecar_points, tick)
        total_tokens = cum_prompt + cum_output + sidecar_tokens
        usd = price_fn(cum_prompt, cum_cached, cum_output) + sidecar_tokens * sidecar_usd_per_token
        totals.append(total_tokens)
        dollars.append(usd)

        back = max(0, n - window_ticks)
        span = max(float(INTERVAL_S), (n - back) * INTERVAL_S) if n > 0 else float(INTERVAL_S)
        tok_per_sec = (total_tokens - totals[back]) / span if n > 0 else 0.0
        usd_per_hr = (usd - dollars[back]) / span * 3600.0 if n > 0 else 0.0

        commit_i = bisect.bisect_right(commit_times, tick)
        newest = commits[commit_i - 1] if commit_i > 0 else (0, "", "")
        row: dict[str, Any] = {
            "ts": tick,
            "elapsed_s": int(tick - run_start_ts),
            "shadow_usd": round(usd, 2),
            "total_tokens": int(total_tokens),
            "commits": commit_i,
            "tok_per_sec": round(max(0.0, tok_per_sec)),
            "usd_per_hr": round(max(0.0, usd_per_hr), 2),
            "active_workers": len(recent_count),
            "hash": newest[1],
            "subject": newest[2],
        }
        fresh = commits[prev_commit_i:commit_i][-MAX_NEW_COMMITS:]
        if fresh:
            row["new"] = [[c[1], c[2]] for c in fresh]
        row["src"] = "backfill"
        prev_commit_i = commit_i
        rows.append(row)
    return rows


def write_backfill(
    root: Path,
    price_fn: PriceFn,
    run_start_ts: float,
    out_path: Path | None = None,
    keep_live: bool = False,
) -> tuple[int, int]:
    """
    Write the reconstructed history.  Refuses to touch a diary that already
    has live lines unless `keep_live` is set, in which case the live lines are
    kept as they are and only the older part is rebuilt.
    Returns (backfill rows written, live rows kept).
    """
    path = out_path or replay_path(root)
    live_rows: list[dict[str, Any]] = []
    if path.exists() and path.stat().st_size > 0:
        if not keep_live:
            raise FileExistsError(f"{path} already has data; pass --replay-rebuild to rebuild the older part")
        for line in path.read_text(encoding="utf-8", errors="replace").splitlines():
            try:
                row = json.loads(line)
            except ValueError:
                continue
            if isinstance(row, dict) and row.get("src") == "live":
                live_rows.append(row)
    end_ts = float(live_rows[0]["ts"]) if live_rows else float(int(time.time() // INTERVAL_S) * INTERVAL_S)
    rows = build_backfill(root, price_fn, run_start_ts, end_ts)
    lines = [json.dumps(r, separators=(",", ":"), ensure_ascii=False) for r in rows + live_rows]
    _atomic_write(path, "\n".join(lines) + "\n")
    return len(rows), len(live_rows)

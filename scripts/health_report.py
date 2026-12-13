#!/usr/bin/env python3
"""
health_report.py - the measuring half of Orchid's hourly health check.

How the hourly check works, in plain words:
  1. Every hour a small script (queue_health_ticket.py) puts one ticket on Atrui's board.
  2. The Atrui agent that picks it up calls `run_check`. That runs THIS script in --write mode,
     which measures the live run (windows, sidecar floors, board, failures, load, disk, secret scan)
     and saves the facts into docs/health/<ticket>.md.
  3. The agent reads the facts and writes an "Assessment" section: a verdict (OK, WATCH or ACTION)
     and a few plain sentences. It cannot change the facts, because every run_check re-measures them.
  4. `--verify` checks that the facts are fresh, the verdict is allowed by the facts (a report with
     red flags cannot say OK) and the assessment is real prose. Only then does the ticket pass.

Secrets: key values are read only to look for them in git. They are never printed or written.
"""
from __future__ import annotations

import argparse
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
from datetime import datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

EST = ZoneInfo("America/New_York")
SESSION = "orchid"
EXPECTED_WINDOWS = ["watchdog", "atrui", "feeder", "sidecar", "receipt", "autopush", "proxy", "tunnel"]
START = "<!-- health:measurements:start -->"
END = "<!-- health:measurements:end -->"
EPOCH_RE = re.compile(r"<!-- health:epoch=(\d+) -->")
LOG_TS = re.compile(r"^atrui: (\d{4})/(\d\d)/(\d\d) (\d\d):(\d\d):(\d\d) ")
FLOOR_TOKENS, FLOOR_USD = 230_000, 95.0
VERDICTS = ("OK", "WATCH", "ACTION")
BANNED_WORDS = ("TODO", "FIXME", "TBD", "lorem", "placeholder")


def run(cmd: list[str], cwd: Path | None = None, timeout: int = 60) -> str:
    """Runs a command and returns its text output; any failure becomes an empty string."""
    try:
        done = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True, timeout=timeout)
        return done.stdout
    except (OSError, subprocess.SubprocessError):
        return ""


def read_json(path: Path) -> dict:
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}


def secret_values(root: Path) -> list[str]:
    """Real key values from .env / keys.env (long, non-URL values). Never printed."""
    values: list[str] = []
    for name in (".env", "keys.env"):
        path = root / name
        if not path.exists():
            continue
        for line in path.read_text(encoding="utf-8", errors="ignore").splitlines():
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            value = line.split("=", 1)[1].strip().strip("'\"")
            if len(value) >= 12 and not value.startswith("http") and value != "subq-savant-1.4":
                values.append(value)
    return sorted(set(values))


def count_secret_hits(root: Path) -> tuple[int, int]:
    """(files in the current commit containing a key value, commits in the last 3 hours doing so)."""
    values = secret_values(root)
    if not values:
        return 0, 0
    with tempfile.NamedTemporaryFile("w", delete=False) as handle:  # file mode is 0600
        handle.write("\n".join(values) + "\n")
        pattern_file = handle.name
    try:
        tracked = run(["git", "grep", "-I", "-l", "-F", "-f", pattern_file, "HEAD"], cwd=root, timeout=120)
        files = len([line for line in tracked.splitlines() if line.strip()])
        recent = run(["git", "log", "--since=3.hours", "-p", "--no-color"], cwd=root, timeout=120)
        commits = 0
        for chunk in recent.split("\ncommit ")[:2000]:
            if any(value in chunk for value in values):
                commits += 1
        return files, commits
    finally:
        os.unlink(pattern_file)


def board_counts(root: Path) -> tuple[dict, list[dict]]:
    counts: dict[str, int] = {}
    blocked: list[dict] = []
    path = root / "swarm" / "TASKS.jsonl"
    try:
        lines = path.read_text(encoding="utf-8").splitlines()
    except OSError:
        return counts, blocked
    for line in lines:
        try:
            ticket = json.loads(line)
        except ValueError:
            continue
        status = ticket.get("status", "todo")
        counts[status] = counts.get(status, 0) + 1
        if status == "blocked":
            blocked.append(ticket)
    return counts, blocked


def recent_log_lines(root: Path, minutes: int, now: datetime) -> list[str]:
    """Atrui log lines from the last N minutes (reads only the end of the big file)."""
    path = root / ".atrui" / "swarm.log"
    try:
        size = path.stat().st_size
        with path.open("rb") as handle:
            handle.seek(max(0, size - 12_000_000))
            text = handle.read().decode("utf-8", errors="ignore")
    except OSError:
        return []
    cutoff = now.replace(tzinfo=None) - timedelta(minutes=minutes)
    kept = []
    for line in text.splitlines():
        found = LOG_TS.match(line)
        if not found:
            continue
        stamp = datetime(*map(int, found.groups()))
        if stamp >= cutoff:
            kept.append(line)
    return kept


FAILURE_KINDS = [
    ("nothing to commit (agent saved nothing)", "nothing to commit"),
    ("over the 40-turn limit", "more than 40 turns"),
    ("environment already exists", "environment already exists"),
    ("check not fixed", "check"),
    ("timed out", "timed out"),
    ("API unreachable", "unreachable"),
    ("429 rate limit", "429"),
]


def measure(root: Path) -> tuple[list[str], list[str]]:
    """Returns (markdown lines, red flags)."""
    now = datetime.now(EST)
    flags: list[str] = []
    out: list[str] = []

    # --- run windows ---
    listing = run(["tmux", "list-windows", "-t", SESSION, "-F", "#W"]).split()
    missing = [w for w in EXPECTED_WINDOWS if w not in listing]
    if missing:
        flags.append("missing tmux windows: " + ", ".join(missing))
    out += ["### Processes", f"- tmux windows present: {len(EXPECTED_WINDOWS) - len(missing)} of {len(EXPECTED_WINDOWS)}"
            + (f" (missing: {', '.join(missing)})" if missing else "")]

    # --- sidecar floors ---
    floor = read_json(root / ".atrui" / "floor_status.json")
    state = read_json(root / ".atrui" / "sidecar_state.json")
    out += ["", "### Sidecar floors (minimum 230,000 tokens/s and $95/hr)"]
    if floor:
        last, quarter = floor.get("last_window", {}), floor.get("last_15m", {})
        out.append(f"- status: {floor.get('status')} (as of {floor.get('updated_est')}); breach since: {floor.get('breach_since_est', 'none')}")
        out.append(f"- last 5 min: {last.get('tokens_per_sec', 0):,} tokens/s, ${last.get('usd_per_hour', 0):.2f}/hr")
        out.append(f"- last 15 min: {quarter.get('tokens_per_sec', 0):,} tokens/s, ${quarter.get('usd_per_hour', 0):.2f}/hr")
        out.append(f"- wedged: {floor.get('wedged')}; seconds without new tokens: {floor.get('seconds_without_new_tokens')}")
        if floor.get("status") == "BREACH" and floor.get("breach_since_est"):
            try:
                since = datetime.strptime(floor["breach_since_est"], "%Y-%m-%d %H:%M:%S %Z").replace(tzinfo=EST)
            except ValueError:
                since = now
            if (now - since).total_seconds() > 1800:
                flags.append("sidecar below its floors for more than 30 minutes")
        if floor.get("wedged"):
            flags.append("sidecar is wedged")
    else:
        flags.append("floor_status.json is missing")
        out.append("- no floor status file found")
    if state:
        sent = max(state.get("requests_sent", 0), 1)
        out.append(f"- sidecar requests so far: {state.get('requests_sent', 0):,}; rate-limit (429) share: "
                   f"{100 * state.get('rate_limits_429', 0) / sent:.1f}%; per-key limit: 7 (never raise)")

    # --- board ---
    counts, blocked = board_counts(root)
    out += ["", "### Board"]
    out.append("- " + ", ".join(f"{k}: {v}" for k, v in sorted(counts.items())))
    notes: dict[str, int] = {}
    for ticket in blocked:
        note = (ticket.get("note") or "no reason recorded")[:60]
        notes[note] = notes.get(note, 0) + 1
    if blocked:
        top = sorted(notes.items(), key=lambda item: -item[1])[:3]
        out.append("- blocked, most common reasons: " + "; ".join(f"{n} x {r}" for r, n in top))

    # --- last-hour failures ---
    lines = recent_log_lines(root, 60, now)
    failed = [ln for ln in lines if "failed:" in ln and "attempt" in ln]
    merged = [ln for ln in lines if "merged" in ln]
    out += ["", "### Last 60 minutes of work"]
    out.append(f"- merged tickets: {len(merged)}; failed attempts: {len(failed)}; "
               f"tickets given up on: {len([ln for ln in lines if 'blocking it' in ln])}")
    reasons = []
    for label, needle in FAILURE_KINDS:
        n = len([ln for ln in failed if needle in ln])
        if n:
            reasons.append(f"{label}: {n}")
    if reasons:
        out.append("- failure reasons: " + "; ".join(reasons))
    exists = len([ln for ln in lines if "environment already exists" in ln])
    if exists:
        flags.append(f"'environment already exists' appeared {exists} times (the fixed bug is back)")

    # --- git and security ---
    ahead_behind = run(["git", "rev-list", "--left-right", "--count", "origin/main...main"], cwd=root).split()
    behind, ahead = (int(ahead_behind[0]), int(ahead_behind[1])) if len(ahead_behind) == 2 else (-1, -1)
    head = run(["git", "log", "-1", "--format=%h %s"], cwd=root).strip()[:90]
    commits_hour = len([x for x in run(["git", "log", "--since=60.minutes", "--format=%h"], cwd=root).split() if x])
    push_log = (root / ".atrui" / "autopush.log")
    push_tail = push_log.read_text(errors="ignore").splitlines()[-200:] if push_log.exists() else []
    aborts = len([ln for ln in push_tail if "SECURITY ABORT" in ln])
    last_push = next((ln for ln in reversed(push_tail) if "pushed" in ln), "no push recorded")[:80]
    files, commits = count_secret_hits(root)
    out += ["", "### Git and security",
            f"- latest commit: {head}; commits in the last 60 min: {commits_hour}",
            f"- commits not yet pushed: {ahead}; commits on GitHub not here: {behind}",
            f"- last push: {last_push}",
            f"- secret scan: key values found in {files} files of the current commit and in {commits} commits of the last 3 hours; "
            f"autopush security aborts (recent): {aborts}"]
    ignored = run(["git", "check-ignore", ".env", "keys.env"], cwd=root).split()
    out.append(f"- secret files ignored by git: {len(ignored)} of 2")
    if files or commits:
        flags.append("a real key value is in git")
    if aborts:
        flags.append("autopush blocked a push because a real key value was in it")
    if len(ignored) < 2:
        flags.append(".env or keys.env is not git-ignored")
    if ahead > 25:
        flags.append(f"{ahead} commits are waiting to be pushed")

    # --- machine ---
    load = os.getloadavg()
    memory = {}
    for line in Path("/proc/meminfo").read_text().splitlines():
        key, _, rest = line.partition(":")
        memory[key] = int(rest.split()[0]) if rest.split() else 0
    free_gb = memory.get("MemAvailable", 0) / 1_048_576
    disk = shutil.disk_usage(root)
    used_pct = 100 * disk.used / disk.total
    out += ["", "### Machine",
            f"- load average (1/5/15 min): {load[0]:.1f} / {load[1]:.1f} / {load[2]:.1f} on {os.cpu_count()} cores",
            f"- memory available: {free_gb:.1f} GB; disk used: {used_pct:.0f}% ({disk.free / 1e9:.0f} GB free)"]
    if used_pct > 85:
        flags.append(f"disk is {used_pct:.0f}% full")
    if free_gb < 1.0:
        flags.append("less than 1 GB of memory available")
    return out, flags


def render(root: Path, existing: str, title: str) -> str:
    now = datetime.now(EST)
    lines, flags = measure(root)
    flag_text = "none" if not flags else "; ".join(flags)
    block = "\n".join([
        START,
        f"<!-- health:epoch={int(time.time())} -->",
        f"Measured at {now.strftime('%Y-%m-%d %I:%M %p')} EST.",
        "",
        f"**Automatic red flags:** {flag_text}",
        "",
        *lines,
        END,
    ])
    if START in existing and END in existing:
        head, _, rest = existing.partition(START)
        _, _, tail = rest.partition(END)
        return head + block + tail
    return (f"# {title}\n\n{block}\n\n## Assessment\n\n"
            "Verdict: (the agent writes OK, WATCH or ACTION here)\n\n(the agent writes its plain-language assessment here)\n")


def verify(path: Path, max_age_min: int) -> list[str]:
    problems: list[str] = []
    if not path.exists():
        return [f"{path} does not exist; call run_check once to create it, then write the Assessment"]
    text = path.read_text(encoding="utf-8")
    stamp = EPOCH_RE.search(text)
    if not stamp or START not in text or END not in text:
        return ["the measurements block is missing; do not delete the lines between the health:measurements markers"]
    age = (time.time() - int(stamp.group(1))) / 60
    if age > max_age_min:
        problems.append(f"the measurements are {age:.0f} minutes old; run_check refreshes them")
    flags_line = re.search(r"\*\*Automatic red flags:\*\* (.*)", text)
    flagged = bool(flags_line) and flags_line.group(1).strip() != "none"
    _, _, assessment = text.partition("## Assessment")
    verdict = re.search(r"^Verdict:\s*(OK|WATCH|ACTION)\b", assessment, re.MULTILINE)
    if not verdict:
        problems.append("add a line 'Verdict: OK', 'Verdict: WATCH' or 'Verdict: ACTION' under ## Assessment")
    elif flagged and verdict.group(1) == "OK":
        problems.append("the automatic red flags are not 'none', so the verdict cannot be OK; use WATCH or ACTION and say what is wrong")
    prose = re.sub(r"^Verdict:.*$", "", assessment, flags=re.MULTILINE).strip()
    if len(prose) < 250:
        problems.append("the assessment needs at least 250 characters of plain sentences that cite numbers from the measurements")
    if len(re.findall(r"\d", prose)) < 6:
        problems.append("quote at least a few numbers from the measurements in the assessment")
    for word in BANNED_WORDS:
        if word.lower() in prose.lower():
            problems.append(f"remove the word '{word}' from the assessment")
    if "the agent writes" in assessment:
        problems.append("the placeholder lines under ## Assessment are still there; replace them")
    return problems


def record(root: Path, path: Path) -> None:
    """Saves the verdict where the watchdog and the owner can find it (outside git)."""
    text = path.read_text(encoding="utf-8")
    verdict = re.search(r"^Verdict:\s*(OK|WATCH|ACTION)", text, re.MULTILINE)
    flags_line = re.search(r"\*\*Automatic red flags:\*\* (.*)", text)
    payload = {"report": str(path.name), "verdict": verdict.group(1) if verdict else "?",
               "flags": flags_line.group(1) if flags_line else "?", "checked_est": datetime.now(EST).isoformat(timespec="minutes")}
    (root / ".atrui").mkdir(exist_ok=True)
    (root / ".atrui" / "health_last.json").write_text(json.dumps(payload, indent=2))
    alert = root / ".atrui" / "health_alert.json"
    if payload["verdict"] == "ACTION":
        alert.write_text(json.dumps(payload, indent=2))
    elif alert.exists():
        alert.unlink()


def main() -> int:
    parser = argparse.ArgumentParser(description="Orchid hourly health report: measure, then verify")
    parser.add_argument("--root", required=True, help="the live Orchid folder to measure")
    parser.add_argument("--out", required=True, help="report file to write or check (inside the worktree)")
    parser.add_argument("--write", action="store_true", help="measure now and save the facts into the report")
    parser.add_argument("--verify", action="store_true", help="check the report")
    parser.add_argument("--max-age-min", type=int, default=25)
    args = parser.parse_args()
    root, out = Path(args.root).resolve(), Path(args.out)
    if args.write:
        out.parent.mkdir(parents=True, exist_ok=True)
        existing = out.read_text(encoding="utf-8") if out.exists() else ""
        title = f"Orchid hourly health report: {out.stem}"
        out.write_text(render(root, existing, title), encoding="utf-8")
    if args.verify:
        problems = verify(out, args.max_age_min)
        if problems:
            print("HEALTH REPORT NOT READY:")
            for item in problems:
                print(" -", item)
            return 1
        record(root, out)
        print("health report ok")
        return 0
    if args.write:
        print("measurements saved; now read the report, then write the Assessment section")
        return 1  # run_check must not pass until an assessment exists
    return 0


if __name__ == "__main__":
    sys.exit(main())

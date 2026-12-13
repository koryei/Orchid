#!/usr/bin/env python3
"""
queue_health_ticket.py - puts the hourly health-report ticket on Atrui's board.

Run from cron at the top of every hour. The ticket is appended to the board (the running Atrui notices
appended tickets; one inserted mid-board is only seen after a restart). At most one health ticket is open at a time,
so a slow hour never piles up a backlog. It stops by itself after --until (Eastern time).
"""
import argparse
import sys
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

sys.path.insert(0, str(Path(__file__).resolve().parent))
import wave_feeder as feeder  # noqa: E402  (the board-safe editing helpers live there)

EST = ZoneInfo("America/New_York")

DESCRIPTION = (
    "This is the hourly health and quality check of the Orchid run, done by you instead of a person. "
    "STEP 1: call run_check. It measures the live run and saves the facts into {report}; it will say the report is not ready, which is expected. "
    "STEP 2: read {report} completely. The facts sit between the health:measurements marker lines; never edit or delete those lines or what is between them. "
    "STEP 3: replace everything below the heading '## Assessment' with: a line 'Verdict: OK' or 'Verdict: WATCH' or 'Verdict: ACTION', "
    "then one or two short paragraphs in plain words for a non-technical reader. "
    "Use OK only when the automatic red flags say 'none' and nothing in the numbers worries you. Use WATCH for something to keep an eye on, "
    "and ACTION when a person or the watchdog must do something now. "
    "Say what is healthy, what is not, and why; quote the real numbers (sidecar tokens per second and dollars per hour against the floors 230,000 and $95, "
    "tickets done and blocked, the most common failure reason, load, disk, the secret-scan result). "
    "Compare with the thresholds written in the facts; do not invent numbers or causes you cannot see. "
    "End with one line starting 'Next hour:' that says what to look at next. "
    "STEP 4: call run_check again and fix the first problem it names until it passes. You cannot run shell commands; run_check is the only way. "
    "Keep the whole report under 120 lines. Write nothing outside {report}."
)


def build(root: Path, ticket_id: str) -> dict:
    report = f"docs/health/{ticket_id}.md"
    script = f'python3 "{root}/scripts/health_report.py" --root "{root}" --out {report} --write --verify'
    return {
        "id": ticket_id,
        "title": f"Hourly health and quality check ({ticket_id.removeprefix('docs-health-')})",
        "description": DESCRIPTION.format(report=report),
        "role": "dev",
        "status": "todo",
        "file_scope": [report],
        "acceptance_cmd": script,
        "attempts": 0,
        "wave": 91,
    }


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--root", default=str(Path(__file__).resolve().parent.parent))
    parser.add_argument("--until", default="2026-12-12 19:30", help="stop queuing after this Eastern time")
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()
    root = Path(args.root).resolve()
    now = datetime.now(EST)
    if now >= datetime.strptime(args.until, "%Y-%m-%d %H:%M").replace(tzinfo=EST):
        print("past the stop time; not queuing")
        return 0
    ticket = build(root, now.strftime("docs-health-%Y%m%d-%H"))
    tasks_path = root / "swarm" / "TASKS.jsonl"
    tickets = feeder.load_tickets(tasks_path)
    open_ones = [t["id"] for t in tickets if t["id"].startswith("docs-health-") and t.get("status", "todo") in ("todo", "in_progress")]
    if any(t["id"] == ticket["id"] for t in tickets):
        outcome = {"skip": "already queued this hour"}
    elif open_ones:
        outcome = {"skip": f"previous health ticket still open: {open_ones[0]}"}
    elif args.dry_run:
        outcome = {"would queue": ticket["id"]}
    else:
        # Appended (not inserted): the running Atrui notices appended tickets, but a ticket inserted
        # in the middle of the board is only seen after Atrui restarts.
        feeder.append_tickets_safely(root, tasks_path, [ticket])
        outcome = {"queued": ticket["id"]}
    print(outcome)
    return 0


if __name__ == "__main__":
    sys.exit(main())

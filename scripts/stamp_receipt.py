#!/usr/bin/env python3
"""
stamp_receipt.py — copies the live "5 / 50 / 5" Factory Receipt into README.md.

The README has a block between two marker comments:

    <!-- RECEIPT:START -->  ...  <!-- RECEIPT:END -->

This script replaces whatever is between them with the current contents of
the live receipt, so the README shows the real final numbers. It also saves a full copy to
docs/FACTORY_RECEIPT.md (FINAL_RECEIPT.md itself is git-ignored, so it never reaches the repository). Every time is shown in
US Eastern time (EST in winter), because that is the clock the owner works to.

Run it from a ticket's working copy:
    python3 /home/aarav/Orchid/scripts/stamp_receipt.py --root . --refresh-dir /home/aarav/Orchid
"""
from __future__ import annotations

import argparse
import re
import subprocess
import sys
import tempfile
import os
from datetime import datetime, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

START, END = "<!-- RECEIPT:START -->", "<!-- RECEIPT:END -->"
EASTERN = ZoneInfo("America/New_York")

ISO_UTC = re.compile(r"\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z")
DAY_UTC = re.compile(r"\b(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun) (\d{4}-\d{2}-\d{2}) (\d{2}):(\d{2}) UTC")


def to_eastern(dt_utc: datetime, with_day: bool) -> str:
    local = dt_utc.astimezone(EASTERN)
    return local.strftime("%a %Y-%m-%d %H:%M %Z") if with_day else local.strftime("%Y-%m-%d %H:%M:%S %Z")


def convert_times(text: str) -> str:
    """Rewrites every UTC timestamp in the receipt as Eastern time."""
    def iso(m: re.Match) -> str:
        dt = datetime.strptime(m.group(0), "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=timezone.utc)
        return to_eastern(dt, with_day=False)

    def day(m: re.Match) -> str:
        dt = datetime.strptime(f"{m.group(1)} {m.group(2)}:{m.group(3)}", "%Y-%m-%d %H:%M").replace(tzinfo=timezone.utc)
        return to_eastern(dt, with_day=True)

    return DAY_UTC.sub(day, ISO_UTC.sub(iso, text))


def build_block(receipt: str, now: datetime) -> str:
    lines = receipt.strip().splitlines()
    if lines and lines[0].startswith("# "):
        lines = lines[1:]  # the README has its own title
    body = "\n".join(re.sub(r"^(#{2,5}) ", r"#\1 ", ln) for ln in lines).strip()  # demote headings one level
    body = convert_times(body)
    stamp = to_eastern(now, with_day=True)
    return (
        f"{START}\n"
        f"<!-- snapshot-epoch: {int(now.timestamp())} -->\n"
        f"_Snapshot taken {stamp} from the live Factory Receipt. Hard stop: Sat 2026-12-12 19:00 EST. "
        f"The full copy is saved in [`docs/FACTORY_RECEIPT.md`](docs/FACTORY_RECEIPT.md)._\n\n"
        f"{body}\n"
        f"{END}"
    )


def main() -> int:
    p = argparse.ArgumentParser(description="Refresh the receipt block in README.md")
    p.add_argument("--root", default=".")
    p.add_argument("--refresh-dir", help="Orchid main folder: run its receipt.py first so the numbers are current")
    p.add_argument("--receipt", help="read this receipt file instead (default: <refresh-dir>/FINAL_RECEIPT.md)")
    args = p.parse_args()

    root = Path(args.root).resolve()
    readme_path = root / "README.md"
    if args.refresh_dir:
        # receipt.py (run once, without --watch) re-measures everything and rewrites FINAL_RECEIPT.md.
        run = subprocess.run(
            [sys.executable, str(Path(args.refresh_dir) / "receipt.py"), "--dir", args.refresh_dir],
            capture_output=True, text=True, timeout=180,
        )
        if run.returncode != 0:
            print(f"receipt.py failed: {run.stderr.strip()[:300]}", file=sys.stderr)
            return 1
    receipt_file = args.receipt or (str(Path(args.refresh_dir) / "FINAL_RECEIPT.md") if args.refresh_dir else "")
    if not receipt_file:
        print("give --refresh-dir or --receipt", file=sys.stderr)
        return 1
    try:
        readme = readme_path.read_text(encoding="utf-8")
        receipt = Path(receipt_file).read_text(encoding="utf-8")
    except OSError as exc:
        print(f"cannot read input: {exc}", file=sys.stderr)
        return 1
    if readme.count(START) != 1 or readme.count(END) != 1 or readme.find(START) > readme.find(END):
        print(f"README.md must contain exactly one {START} ... {END} block", file=sys.stderr)
        return 1
    for needed in ("Shadow", "Tokens", "Commits"):
        if needed not in receipt:
            print(f"the receipt file looks incomplete (no '{needed}' line); refusing to stamp", file=sys.stderr)
            return 1

    block = build_block(receipt, datetime.now(timezone.utc))
    head, rest = readme.split(START, 1)
    tail = rest.split(END, 1)[1]
    new_text = head + block + tail

    fd, tmp = tempfile.mkstemp(dir=str(readme_path.parent), prefix=".stamp-", suffix=".tmp")
    with os.fdopen(fd, "w", encoding="utf-8") as f:
        f.write(new_text)
    os.replace(tmp, readme_path)

    # Full copy, tracked by git (unlike FINAL_RECEIPT.md), with the same Eastern-time conversion.
    full = (
        "# Orchid — Final 5 / 50 / 5 Factory Receipt\n\n"
        f"_Snapshot taken {to_eastern(datetime.now(timezone.utc), with_day=True)}. Hard stop: Sat 2026-12-12 19:00 EST._\n\n"
        + convert_times("\n".join(receipt.strip().splitlines()[1:]).strip())
        + "\n"
    )
    out = root / "docs" / "FACTORY_RECEIPT.md"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(full, encoding="utf-8")
    print(f"receipt stamped into README.md ({len(block):,} bytes) and docs/FACTORY_RECEIPT.md ({len(full):,} bytes)")
    return 0


if __name__ == "__main__":
    sys.exit(main())

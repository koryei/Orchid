#!/usr/bin/env python3
"""
verify_spec.py - checks that SPEC.md tells the truth about the finished Orchid run.

The old SPEC.md described a plan (1 trillion tokens, 3,250 requests per minute, 900 workers) that
never matched what ran. The ticket that rewrites it is only accepted when the required facts are
present and the old claims are gone.
"""
import sys
from pathlib import Path

REQUIRED = [
    "# Orchid", "5 / 50 / 5", "subq-savant-1.4", "APIs.guru", "not human-audited",
    "## The goal", "## What every package must pass", "## Commit rules", "## Waves",
    "## Repository layout", "## How the run is kept healthy", "## Final Polish and Docs Wave",
    "## Limits and honesty", "docs/FACTORY_RECEIPT.md", "docs/health/", "7 concurrent requests per key",
    "`sdk-mcp`", "`chaos-tests`", "`bundle-opt`", "`loc-purge`", "`sub5kb`", "`bench-5x`", "`redteam`",
]
FORBIDDEN = [
    "1 Trillion", "1.0T", "1 trillion", "3,250", "9.75M", "900 Async", "900 async", "2,600 RPM", "60 concurrent",
    "4M-token", "100% Idempotent", "$0.00 actual", "Delusional", "103,000", "actual promo spend",
]


def main() -> int:
    root = Path(sys.argv[sys.argv.index("--root") + 1]) if "--root" in sys.argv else Path(".")
    path = root / "SPEC.md"
    if not path.exists():
        print("SPEC.md does not exist")
        return 1
    text = path.read_text(encoding="utf-8")
    problems = [f"missing required text: {item}" for item in REQUIRED if item not in text]
    problems += [f"old claim still present: {item}" for item in FORBIDDEN if item in text]
    size = len(text.encode("utf-8"))
    if not 5500 <= size <= 12000:
        problems.append(f"SPEC.md is {size} bytes; the correct text is about 7,700 bytes (copy it in full)")
    if problems:
        print("SPEC.md NOT READY:")
        for item in problems[:12]:
            print(" -", item)
        return 1
    print("SPEC.md ok")
    return 0


if __name__ == "__main__":
    sys.exit(main())

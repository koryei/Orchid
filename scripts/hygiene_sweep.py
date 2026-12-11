#!/usr/bin/env python3
"""
hygiene_sweep.py - finds (and, on request, removes) stray scratch files in the repository.

"Stray" means leftovers that nobody meant to keep: editor backups, merge leftovers, temporary
files, compiled Python caches, logs and scratch folders. Real project files are never matched,
because only a short list of well-known leftover patterns is used.

  python3 scripts/hygiene_sweep.py --root .           list what it would remove (exit 1 if any)
  python3 scripts/hygiene_sweep.py --root . --apply   remove them (git rm for tracked files)

Only files git knows about (tracked, or untracked and not ignored) are looked at, so
node_modules, .venv, .atrui and other ignored folders are never touched.
"""
from __future__ import annotations

import argparse
import subprocess
import sys
from pathlib import PurePosixPath
from pathlib import Path

STRAY_NAMES = {".DS_Store", "Thumbs.db", "nohup.out", "desktop.ini"}
STRAY_SUFFIXES = (".bak", ".orig", ".rej", ".tmp", ".temp", ".swp", ".swo", ".pyc", ".pyo", ".log")
STRAY_DIRS = {"__pycache__", "scratch", "tmp", ".pytest_cache", ".mypy_cache"}


def is_stray(path: str) -> bool:
    parts = PurePosixPath(path).parts
    name = parts[-1]
    return (
        name in STRAY_NAMES
        or name.endswith(STRAY_SUFFIXES)
        or name.endswith("~")
        or name.startswith((".gen-", ".#", "._"))  # ._* are macOS metadata files created by tar and copy
        or any(part in STRAY_DIRS for part in parts[:-1])
    )


def _git_lines(root: Path, *args: str) -> list[str]:
    res = subprocess.run(["git", "-C", str(root), *args, "-z"], capture_output=True, text=True, check=False)
    return [p for p in res.stdout.split("\0") if p]


def tracked_files(root: Path) -> list[str]:
    return _git_lines(root, "ls-files")


def untracked_files(root: Path) -> list[str]:
    return _git_lines(root, "ls-files", "--others", "--exclude-standard")


def find_stray(root: Path) -> list[str]:
    return sorted(p for p in tracked_files(root) + untracked_files(root) if is_stray(p))


def main() -> int:
    parser = argparse.ArgumentParser(description="List or remove stray scratch files")
    parser.add_argument("--root", default=".")
    parser.add_argument("--apply", action="store_true", help="remove the files found")
    args = parser.parse_args()
    root = Path(args.root).resolve()

    stray = find_stray(root)
    if not stray:
        print("hygiene: no stray files")
        return 0
    tracked = set(tracked_files(root))
    for path in stray:
        print(f"{'tracked  ' if path in tracked else 'untracked'} {path}")
    if not args.apply:
        print(f"hygiene: {len(stray)} stray file(s); re-run with --apply to remove them")
        return 1
    to_remove = [p for p in stray if p in tracked]
    for start in range(0, len(to_remove), 200):
        subprocess.run(["git", "-C", str(root), "rm", "-q", "-f", "--", *to_remove[start : start + 200]], check=True)
    for path in stray:
        if path not in tracked:
            (root / path).unlink(missing_ok=True)
    print(f"hygiene: removed {len(stray)} stray file(s)")
    return 0


if __name__ == "__main__":
    sys.exit(main())

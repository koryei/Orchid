#!/usr/bin/env python3
# What this does, in plain words:
# Atrui gives every task ("ticket") its own private copy of the project, called
# a worktree. If Atrui is restarted while it is still making a copy, git leaves
# a half-made, "locked" record behind, and every later try on that ticket fails
# with "cannot delete branch ... used by worktree". This script clears such
# leftovers. It never touches a ticket that is in progress, or a folder that a
# running program is using.
#
#   python3 scripts/clean_worktrees.py           show what would be removed
#   python3 scripts/clean_worktrees.py --apply   remove it
#
# Every removal is written to .atrui/worktree_cleanup.log.
import datetime
import glob
import json
import os
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TREES = os.path.join(ROOT, ".atrui", "worktrees")
LOG = os.path.join(ROOT, ".atrui", "worktree_cleanup.log")
APPLY = "--apply" in sys.argv


def git(*args, cwd=ROOT):
    return subprocess.run(["git", "-C", cwd, *args], capture_output=True, text=True, timeout=120)


def note(text):
    stamp = datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    print(text)
    if APPLY:
        with open(LOG, "a") as handle:
            handle.write(f"{stamp} {text}\n")


def ticket_status(ticket):
    # Read the board fresh each time, because Atrui changes it constantly.
    with open(os.path.join(ROOT, "swarm", "TASKS.jsonl")) as handle:
        for line in handle:
            if line.strip():
                row = json.loads(line)
                if row["id"] == ticket:
                    return row.get("status", "")
    return "not on board"


def in_use(path):
    for link in glob.glob("/proc/[0-9]*/cwd"):
        try:
            where = os.readlink(link)
        except OSError:
            continue
        if where == path or where.startswith(path + "/"):
            return True
    # A git command that is still creating the folder names it on its command line.
    for line in subprocess.run(["ps", "-eo", "args"], capture_output=True, text=True).stdout.splitlines():
        if path in line.split():
            return True
    return False


def worktrees():
    for block in git("worktree", "list", "--porcelain").stdout.strip().split("\n\n"):
        fields = dict((line.split(" ", 1) + [""])[:2] for line in block.splitlines())
        if fields.get("worktree", "").startswith(TREES + "/"):
            yield fields["worktree"], fields


def save_unfinished_work(ticket, path):
    changes = git("status", "--porcelain", cwd=path).stdout
    if not changes:
        return
    folder = os.path.join(ROOT, ".atrui", "backups", "worktree_cleanup")
    os.makedirs(folder, exist_ok=True)
    with open(os.path.join(folder, ticket + ".patch"), "w") as handle:
        handle.write(git("diff", "HEAD", cwd=path).stdout)
    note(f"saved unfinished edits of {ticket} to .atrui/backups/worktree_cleanup/")


def main():
    removed = 0
    for path, fields in list(worktrees()):
        ticket = os.path.basename(path)
        status = ticket_status(ticket)
        if status == "in_progress" or in_use(path):
            if "locked" in fields and not os.path.isdir(path):
                print(f"left alone (ticket {status}): locked record with no folder: {ticket}")
            continue
        note(f"{'removing' if APPLY else 'would remove'} {path} (ticket {status})")
        if not APPLY:
            continue
        if os.path.isdir(path):
            save_unfinished_work(ticket, path)
        force = ["--force", "--force"] if "locked" in fields else ["--force"]
        result = git("worktree", "remove", *force, path)
        if result.returncode != 0:
            note(f"FAILED to remove {path}: {result.stderr.strip()}")
            continue
        removed += 1
        branch = "atrui/" + ticket
        # Only delete the branch if it holds nothing that main does not already have.
        if git("merge-base", "--is-ancestor", branch, "main").returncode == 0:
            result = git("branch", "-D", branch)
            note(f"deleted branch {branch}" if result.returncode == 0 else f"kept branch {branch}: {result.stderr.strip()}")
    if APPLY:
        git("worktree", "prune")
    print(f"removed {removed} worktree(s)")


if __name__ == "__main__":
    main()

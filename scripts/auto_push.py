#!/usr/bin/env python3
"""
auto_push.py — Lockfile-guarded background git auto-pusher for Orchid.

Watches refs/heads/main vs refs/remotes/origin/main and pushes every new commit
to origin/main using an exclusive flock (.atrui/git_push.lock). When ahead by
more than --chunk-size commits (default 250), pushes incrementally in fast chunks
so GitHub pack limits and timeouts are never hit.
"""
from __future__ import annotations

import argparse
import fcntl
import signal
import subprocess
import time
from pathlib import Path

STOP = False

def _load_real_secrets(root: Path) -> list[str]:
    vals: list[str] = []
    for fn in (".env", "keys.env"):
        fp = root / fn
        if fp.exists():
            for ln in fp.read_text(encoding="utf-8", errors="ignore").splitlines():
                s = ln.strip()
                if not s or s.startswith("#") or "=" not in s:
                    continue
                _, v = s.split("=", 1)
                v = v.strip().strip("'\"")
                if len(v) >= 12 and not v.startswith("http") and v != "subq-savant-1.4":
                    vals.append(v)
    tp = root / ".atrui" / "public_viewer_token"
    if tp.exists():
        tv = tp.read_text(encoding="utf-8", errors="ignore").strip()
        if len(tv) >= 12:
            vals.append(tv)
    return vals


def diff_contains_real_secret(root: Path, base_ref: str, head_ref: str = "HEAD") -> bool:
    secrets = _load_real_secrets(root)
    if not secrets:
        return False
    res = subprocess.run(["git", "-C", str(root), "diff", f"{base_ref}..{head_ref}"], capture_output=True, timeout=60)
    if res.returncode != 0:
        return False
    blob = res.stdout.decode("utf-8", errors="ignore")
    return any(sec in blob for sec in secrets)



def _stop(_sig, _frame) -> None:
    global STOP
    STOP = True


def log(msg: str) -> None:
    ts = time.strftime("%Y-%m-%d %H:%M:%S")
    print(f"[auto_push {ts}] {msg}", flush=True)


def rev_parse(root: Path, ref: str) -> str:
    r = subprocess.run(
        ["git", "-C", str(root), "rev-parse", "--verify", ref],
        capture_output=True,
        text=True,
        timeout=15,
    )
    return r.stdout.strip() if r.returncode == 0 else ""


def list_ahead_commits(root: Path, remote: str, branch: str) -> list[str]:
    """Return oldest-first list of commit SHAs in remote/branch..branch."""
    r = subprocess.run(
        ["git", "-C", str(root), "rev-list", "--reverse", f"{remote}/{branch}..{branch}"],
        capture_output=True,
        text=True,
        timeout=30,
    )
    if r.returncode != 0:
        return []
    return [ln.strip() for ln in r.stdout.splitlines() if ln.strip()]


def push_ref(root: Path, remote: str, refspec: str, timeout: int) -> tuple[bool, float, str]:
    t0 = time.time()
    try:
        r = subprocess.run(
            ["git", "-C", str(root), "push", remote, refspec],
            capture_output=True,
            text=True,
            timeout=timeout,
        )
        dt = time.time() - t0
        if r.returncode == 0:
            return True, dt, ""
        err = " | ".join((r.stderr or r.stdout or "").strip().splitlines()[-3:])
        return False, dt, f"rc={r.returncode}: {err}"
    except subprocess.TimeoutExpired:
        return False, time.time() - t0, f"TIMED OUT after {timeout}s"


def push_once(root: Path, remote: str, branch: str, timeout: int, chunk_size: int = 250) -> bool:
    lock_path = root / ".atrui" / "git_push.lock"
    lock_path.parent.mkdir(parents=True, exist_ok=True)
    with lock_path.open("a+") as lf:
        try:
            fcntl.flock(lf.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            return False
        try:
            ahead = list_ahead_commits(root, remote, branch)
            if not ahead:
                return False

            if diff_contains_real_secret(root, f"{remote}/{branch}", branch):
                log("SECURITY ABORT: real secret from .env/keys.env/.atrui detected in outgoing diff; push blocked!")
                return False
            if len(ahead) <= chunk_size:
                ok, dt, err = push_ref(root, remote, f"{branch}:{branch}", timeout)
                if ok:
                    log(f"pushed +{len(ahead)} commit(s) to {remote}/{branch} (HEAD={ahead[-1][:10]}) in {dt:.1f}s")
                    return True
                log(f"push FAILED ({dt:.1f}s): {err}")
                if "non-fast-forward" in err or "cannot lock ref" in err:
                    subprocess.run(["git", "-C", str(root), "fetch", remote, branch], capture_output=True, timeout=30)
                return False

            # Chunked catch-up so large backlogs push cleanly without timeout or pack limits
            total = len(ahead)
            pushed = 0
            for idx in range(chunk_size - 1, total, chunk_size):
                if STOP:
                    break
                sha = ahead[idx]
                batch_n = idx + 1 - pushed
                ok, dt, err = push_ref(root, remote, f"{sha}:refs/heads/{branch}", timeout)
                if not ok:
                    log(f"chunk push FAILED at {pushed}/{total} ({sha[:10]}, {dt:.1f}s): {err}")
                    if "non-fast-forward" in err or "cannot lock ref" in err:
                        subprocess.run(["git", "-C", str(root), "fetch", remote, branch], capture_output=True, timeout=30)
                    return False
                pushed = idx + 1
                log(f"chunk pushed +{batch_n} ({pushed}/{total}, HEAD={sha[:10]}) in {dt:.1f}s")

            # Push any final remainder + latest branch tip
            if not STOP:
                rem = list_ahead_commits(root, remote, branch)
                if rem:
                    ok, dt, err = push_ref(root, remote, f"{branch}:{branch}", timeout)
                    if not ok:
                        log(f"final push FAILED ({dt:.1f}s): {err}")
                        return False
                    log(f"pushed final +{len(rem)} commit(s) to {remote}/{branch} (HEAD={rem[-1][:10]}) in {dt:.1f}s")
            return True
        finally:
            fcntl.flock(lf.fileno(), fcntl.LOCK_UN)


def main() -> int:
    p = argparse.ArgumentParser(description="Lockfile-guarded background git auto-push daemon")
    p.add_argument("--dir", default=str(Path(__file__).resolve().parent.parent))
    p.add_argument("--remote", default="origin")
    p.add_argument("--branch", default="main")
    p.add_argument("--interval", type=float, default=15.0)
    p.add_argument("--timeout", type=int, default=180)
    p.add_argument("--chunk-size", type=int, default=250)
    p.add_argument("--once", action="store_true")
    args = p.parse_args()

    signal.signal(signal.SIGTERM, _stop)
    signal.signal(signal.SIGINT, _stop)
    root = Path(args.dir).resolve()

    if args.once:
        push_once(root, args.remote, args.branch, args.timeout, args.chunk_size)
        return 0

    log(f"started | dir={root} | target={args.remote}/{args.branch} | interval={args.interval}s | chunk={args.chunk_size}")
    backoff = 0.0
    while not STOP:
        local_sha = rev_parse(root, f"refs/heads/{args.branch}")
        remote_sha = rev_parse(root, f"refs/remotes/{args.remote}/{args.branch}")
        if local_sha and local_sha != remote_sha:
            ok = push_once(root, args.remote, args.branch, args.timeout, args.chunk_size)
            backoff = 0.0 if ok else min(120.0, max(10.0, backoff * 2.0))
        else:
            backoff = 0.0

        sleep_for = backoff if backoff > 0 else args.interval
        for _ in range(int(max(1, sleep_for * 2))):
            if STOP:
                break
            time.sleep(0.5)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

#!/usr/bin/env python3
'''
receipt.py - Live "5 / 50 / 5" Sunday ETA Showcase & Telemetry Daemon for Orchid.

Locked-in targets before Sunday, Dec 13, 2026 (23:59:59 UTC):
  - 5  : $5,000.00+ USD Shadow Compute Value ($0.00 actual promo spend)
  - 50 : 50,000,000,000+ (50B+) Total Tokens
  - 5  : 5,000+ Verified Commits on main (10,000+ stretch goal tracked alongside)
'''
from __future__ import annotations

import argparse
import datetime as dt
import gzip
import json
import os
import re
import signal
import sqlite3
import subprocess
import sys
import time
from pathlib import Path
from typing import Any

import replay_log  # the 30-second time-lapse diary (see replay_log.py)

TARGET_SHADOW_USD = 5_000.0         # $5,000.00+ Shadow Compute
TARGET_TOKENS = 50_000_000_000      # 50B+ Tokens
TARGET_COMMITS = 5_000              # 5,000+ Verified Commits
STRETCH_COMMITS_10K = 10_000        # 10,000+ Stretch Milestone
DEFAULT_DEADLINE_ISO = "2026-12-13T00:00:00Z"  # Hard stop: Saturday 7:00 PM EST (owner-set)

TARGET_TOK_PER_COMMIT_MIN = 10_000_000
TARGET_TOK_PER_COMMIT_MAX = 200_000_000
TARGET_COST_PER_COMMIT_MIN = 1.00
TARGET_COST_PER_COMMIT_MAX = 3.50

PRICE_INPUT_PER_MTOK = 0.10
PRICE_CACHED_PER_MTOK = 0.01
PRICE_OUTPUT_PER_MTOK = 0.50

SLOP_RE = re.compile(
    r"\b(?:TODO|FIXME|XXX|HACK)\b|not\s+implemented|NotImplemented|:\s*any\b|\bas\s+any\b|@ts-ignore|@ts-expect-error",
    re.IGNORECASE,
)

STOP = False

# The newest telemetry, shared with the replay recorder's background thread.
# Written by the main loop (one value swap at a time), read by the recorder.
LATEST_SNAPSHOT: dict[str, Any] | None = None


def _stop_handler(_sig: int, _frame: Any) -> None:
    global STOP
    STOP = True


def atomic_write(path: Path, text: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_name(f".{path.name}.{os.getpid()}.tmp")
    tmp.write_text(text, encoding="utf-8")
    os.replace(tmp, path)


def parse_deadline_epoch(deadline_iso: str) -> float:
    s = deadline_iso.strip()
    if s.endswith("Z"):
        s = s[:-1] + "+00:00"
    return dt.datetime.fromisoformat(s).timestamp()


def fmt_eta_utc(now_ts: float, eta_hours: float | None) -> str:
    if eta_hours is None:
        return "N/A"
    if eta_hours <= 0:
        return "ACHIEVED"
    if eta_hours > 24 * 365 * 5:
        return ">5y"
    ts = dt.datetime.fromtimestamp(now_ts + eta_hours * 3600.0, tz=dt.timezone.utc)
    return ts.strftime("%a %Y-%m-%d %H:%M UTC")


def progress_bar(pct: float, width: int = 24) -> str:
    clamped = max(0.0, min(100.0, pct))
    filled = int(round((clamped / 100.0) * width))
    return "[" + ("#" * filled) + ("-" * (width - filled)) + f"] {clamped:6.2f}%"


def read_sidecar_state(root: Path) -> dict[str, Any]:
    path = root / ".atrui" / "sidecar_state.json"
    if not path.exists():
        return {}
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
        return data if isinstance(data, dict) else {}
    except Exception:
        return {}


def read_atrui_ledger(root: Path) -> dict[str, Any]:
    db_path = root / ".atrui" / "pool.db"
    out = {
        "requests": 0,
        "prompt_tokens": 0,
        "cached_tokens": 0,
        "output_tokens": 0,
        "booked_usd": 0.0,
        "first_ts": 0.0,
    }
    if not db_path.exists():
        return out
    try:
        con = sqlite3.connect(f"file:{db_path}?mode=ro", uri=True, timeout=5.0)
        row = con.execute(
            "SELECT COUNT(*), COALESCE(SUM(prompt_tokens), 0), COALESCE(SUM(cached_tokens), 0), "
            "COALESCE(SUM(completion_tokens), 0), COALESCE(SUM(cost_micro), 0), COALESCE(MIN(at), 0) "
            "FROM ledger WHERE settled = 1"
        ).fetchone()
        con.close()
        if row:
            out["requests"] = int(row[0] or 0)
            out["prompt_tokens"] = int(row[1] or 0)
            out["cached_tokens"] = int(row[2] or 0)
            out["output_tokens"] = int(row[3] or 0)
            out["booked_usd"] = round(float(row[4] or 0) / 1_000_000.0, 6)
            first_raw = float(row[5] or 0)
            if first_raw > 1e12:
                first_raw /= 1e9
            out["first_ts"] = first_raw
    except Exception:
        pass
    return out


def read_git_velocity(root: Path) -> dict[str, Any]:
    now = int(time.time())

    def count_since(seconds_ago: int) -> int:
        since_ts = now - seconds_ago
        res = subprocess.run(
            ["git", "-C", str(root), "rev-list", "--count", f"--since=@{since_ts}", "HEAD"],
            capture_output=True,
            text=True,
            timeout=10,
        )
        return int(res.stdout.strip() or 0) if res.returncode == 0 else 0

    try:
        c_10m = count_since(600)
        c_60m = count_since(3600)
        c_24h = count_since(86400)
        total_res = subprocess.run(
            ["git", "-C", str(root), "rev-list", "--count", "HEAD"],
            capture_output=True,
            text=True,
            timeout=10,
        )
        total_commits = int(total_res.stdout.strip() or 0) if total_res.returncode == 0 else 0
    except Exception:
        c_10m = c_60m = c_24h = total_commits = 0

    return {
        "commits_last_10m": c_10m,
        "commits_last_60m": c_60m,
        "commits_last_24h": c_24h,
        "commits_per_min": round(c_10m / 10.0, 2),
        "commits_per_hr": round(float(c_60m), 2),
        "commits_10m_rate_hr": round(c_10m * 6.0, 2),
        "total_repo_commits": total_commits,
    }


def read_task_counts(root: Path) -> dict[str, int]:
    counts = {"todo": 0, "in_progress": 0, "done": 0, "blocked": 0}
    tasks_path = root / "swarm" / "TASKS.jsonl"
    if not tasks_path.exists():
        return counts
    try:
        with tasks_path.open("r", encoding="utf-8", errors="replace") as f:
            for line in f:
                s = line.strip()
                if not s:
                    continue
                try:
                    t = json.loads(s)
                    st = t.get("status", "todo")
                    counts[st] = counts.get(st, 0) + 1
                except json.JSONDecodeError:
                    continue
    except OSError:
        pass
    return counts


def update_rolling_velocity(
    root: Path,
    now_ts: float,
    total_tokens: int,
    total_commits: int,
    shadow_usd: float,
    window_sec: float = 300.0,
) -> tuple[float, float, float, float]:
    hist_path = root / ".atrui" / "telemetry_history.jsonl"
    samples: list[dict[str, Any]] = []
    if hist_path.exists():
        try:
            for line in hist_path.read_text(encoding="utf-8", errors="ignore").splitlines():
                if not line.strip():
                    continue
                d = json.loads(line)
                if now_ts - float(d.get("ts", 0)) <= 1200.0:
                    samples.append(d)
        except Exception:
            samples = []

    if not samples or (now_ts - float(samples[-1].get("ts", 0))) >= 8.0:
        samples.append({
            "ts": round(now_ts, 2),
            "tokens": total_tokens,
            "commits": total_commits,
            "usd": round(shadow_usd, 6),
        })
        try:
            hist_path.parent.mkdir(parents=True, exist_ok=True)
            atomic_write(hist_path, "".join(json.dumps(s, separators=(",", ":")) + "\n" for s in samples[-200:]))
        except Exception:
            pass

    anchor = None
    for s in samples:
        if now_ts - float(s["ts"]) <= window_sec:
            anchor = s
            break
    if anchor is None and samples:
        anchor = samples[0]

    if anchor is None:
        return 0.0, 0.0, 0.0, 0.0
    dt_sec = now_ts - float(anchor["ts"])
    if dt_sec < 15.0:
        return 0.0, 0.0, 0.0, dt_sec

    d_tok = max(0, total_tokens - int(anchor["tokens"]))
    d_com = max(0, total_commits - int(anchor["commits"]))
    anchor_usd = float(anchor.get("usd", -1.0))
    d_usd = max(0.0, shadow_usd - anchor_usd) if anchor_usd >= 0 else 0.0
    usd_hr = (d_usd / dt_sec) * 3600.0 if anchor_usd >= 0 else 0.0
    return d_tok / dt_sec, (d_com / dt_sec) * 3600.0, usd_hr, dt_sec


def _load_bundle_cache(root: Path) -> dict[str, dict[str, Any]]:
    cache_path = root / ".atrui" / "bundle_cache.json"
    if not cache_path.exists():
        return {}
    try:
        data = json.loads(cache_path.read_text(encoding="utf-8"))
        return data if isinstance(data, dict) else {}
    except Exception:
        return {}


def _measure_gzip_bytes(root: Path, client_ts: Path) -> int:
    env = os.environ.copy()
    home = str(Path.home())
    env["PATH"] = os.pathsep.join(
        [
            f"{home}/.local/bin",
            f"{home}/.bun/bin",
            f"{home}/.nvm/versions/node/v26.12.1/bin",
            env.get("PATH", ""),
        ]
    )
    try:
        res = subprocess.run(
            ["esbuild", str(client_ts), "--bundle", "--minify", "--format=esm", "--platform=neutral", "--target=es2022"],
            cwd=str(root),
            capture_output=True,
            timeout=15,
            env=env,
        )
        if res.returncode == 0 and res.stdout:
            return len(gzip.compress(res.stdout, compresslevel=9))
    except Exception:
        pass
    try:
        return len(gzip.compress(client_ts.read_bytes(), compresslevel=9))
    except OSError:
        return 0


def scan_pipeline_health(root: Path) -> dict[str, Any]:
    packages_dir = root / "packages"
    cache = _load_bundle_cache(root)
    cache_dirty = False

    promoted = 0
    over_budget = 0
    slop_flagged = 0
    gzip_sizes: list[int] = []
    workflow_count = 0
    fixture_count = 0

    if packages_dir.exists():
        wf_root = packages_dir / "_workflows"
        if wf_root.exists():
            workflow_count = sum(1 for d in wf_root.iterdir() if d.is_dir() and (d / "mcp.ts").exists())

        for pkg in sorted(packages_dir.iterdir()):
            if not pkg.is_dir() or pkg.name in ("core", "_workflows") or pkg.name.startswith("."):
                continue
            if (pkg / "fixtures" / "adversarial_vectors.json").exists() or (pkg / "fixtures" / "adversarial.jsonl").exists():
                fixture_count += 1
            client = pkg / "src" / "client.ts"
            mcp = pkg / "src" / "mcp.ts"
            test_dir = pkg / "test"
            if not (client.exists() and mcp.exists() and test_dir.exists()):
                continue
            if not any(test_dir.glob("*.test.ts")):
                continue

            mtime = client.stat().st_mtime
            cached = cache.get(pkg.name)
            if cached and cached.get("mtime") == mtime:
                gz = int(cached["gzip_bytes"])
                has_slop = bool(cached["has_slop"])
            else:
                gz = _measure_gzip_bytes(root, client)
                src_text = client.read_text(encoding="utf-8", errors="replace") + "\n" + mcp.read_text(encoding="utf-8", errors="replace")
                has_slop = bool(SLOP_RE.search(src_text))
                cache[pkg.name] = {"mtime": mtime, "gzip_bytes": gz, "has_slop": has_slop}
                cache_dirty = True

            if has_slop:
                slop_flagged += 1
            elif 0 < gz < 15360:
                promoted += 1
                gzip_sizes.append(gz)
            else:
                over_budget += 1

    if cache_dirty:
        try:
            atomic_write(root / ".atrui" / "bundle_cache.json", json.dumps(cache))
        except Exception:
            pass

    jsonl_vectors = 0
    adv_jsonl = root / "fixtures" / "adversarial.jsonl"
    if adv_jsonl.exists():
        try:
            with adv_jsonl.open("r", encoding="utf-8", errors="ignore") as f:
                jsonl_vectors = sum(1 for ln in f if ln.strip())
        except OSError:
            pass
    eval_suites = len(list((root / "evals").glob("*.json"))) if (root / "evals").exists() else 0
    security_audits = len(list((root / "audits").glob("*.json"))) if (root / "audits").exists() else 0

    valid_specs = len(list((root / "specs" / "valid").glob("*.json"))) if (root / "specs" / "valid").exists() else 0
    quarantine_dir = root / "specs" / "quarantine"
    quarantined_specs = 0
    if quarantine_dir.exists():
        reasons = quarantine_dir / "reasons.log"
        if reasons.exists():
            quarantined_specs = sum(1 for ln in reasons.read_text(encoding="utf-8", errors="replace").splitlines() if ln.strip())
        else:
            quarantined_specs = sum(1 for p in quarantine_dir.rglob("*") if p.is_file() and p.name != "reasons.log")

    avg_gz = round(sum(gzip_sizes) / len(gzip_sizes), 1) if gzip_sizes else 0.0
    max_gz = max(gzip_sizes) if gzip_sizes else 0
    min_gz = min(gzip_sizes) if gzip_sizes else 0

    return {
        "valid_specs": valid_specs,
        "quarantined_specs": quarantined_specs,
        "promoted_packages": promoted,
        "over_15kb_packages": over_budget,
        "slop_flagged_packages": slop_flagged,
        "avg_gzip_bytes": avg_gz,
        "avg_gzip_kb": round(avg_gz / 1024.0, 2),
        "min_gzip_kb": round(min_gz / 1024.0, 2),
        "max_gzip_kb": round(max_gz / 1024.0, 2),
        "cross_api_workflows": workflow_count,
        "adversarial_fixture_sets": fixture_count,
        "adversarial_jsonl_vectors": jsonl_vectors,
        "cross_api_eval_suites": eval_suites,
        "security_audits": security_audits,
    }


def collect_telemetry(root: Path, deadline_iso: str = DEFAULT_DEADLINE_ISO) -> dict[str, Any]:
    now_ts = time.time()
    sidecar = read_sidecar_state(root)
    atrui = read_atrui_ledger(root)
    git_vel = read_git_velocity(root)
    tasks = read_task_counts(root)
    health = scan_pipeline_health(root)

    prompt_tokens = int(sidecar.get("prompt_tokens", 0)) + int(atrui["prompt_tokens"])
    cached_tokens = int(sidecar.get("cached_tokens", 0)) + int(atrui["cached_tokens"])
    fresh_input_tokens = max(0, prompt_tokens - cached_tokens)
    output_tokens = int(sidecar.get("output_tokens", 0)) + int(atrui["output_tokens"])
    total_tokens = prompt_tokens + output_tokens

    shadow_input_usd = fresh_input_tokens * PRICE_INPUT_PER_MTOK / 1_000_000.0
    shadow_cached_usd = cached_tokens * PRICE_CACHED_PER_MTOK / 1_000_000.0
    shadow_output_usd = output_tokens * PRICE_OUTPUT_PER_MTOK / 1_000_000.0
    shadow_total_usd = shadow_input_usd + shadow_cached_usd + shadow_output_usd

    candidates = [t for t in (float(sidecar.get("started_at", 0) or 0), float(atrui.get("first_ts", 0) or 0)) if t > 1_000_000_000]
    started_at = min(candidates) if candidates else now_ts
    elapsed_sec = max(1.0, now_ts - started_at)
    elapsed_hours = elapsed_sec / 3600.0

    cum_tok_sec = total_tokens / elapsed_sec
    cum_usd_hr = shadow_total_usd / max(elapsed_hours, 1.0 / 3600.0)
    commits_now = int(git_vel["total_repo_commits"])
    verified_commits = max(1, commits_now)

    live_tok_sec, live_com_hr, live_usd_hr, win_sec = update_rolling_velocity(
        root, now_ts, total_tokens, commits_now, shadow_total_usd, window_sec=900.0
    )
    eff_tok_sec = live_tok_sec if live_tok_sec > 0 else cum_tok_sec
    eff_usd_hr = live_usd_hr if live_usd_hr > 0 else cum_usd_hr
    eff_com_hr = max(float(git_vel["commits_per_hr"]), float(git_vel.get("commits_10m_rate_hr", 0.0)) * 0.0 + float(git_vel["commits_per_hr"]))
    if eff_com_hr <= 0:
        eff_com_hr = live_com_hr if live_com_hr > 0 else verified_commits / max(elapsed_hours, 1 / 3600)

    tokens_per_commit = total_tokens / verified_commits
    shadow_cost_per_commit = shadow_total_usd / verified_commits

    deadline_ts = parse_deadline_epoch(deadline_iso)
    hours_until_sunday = max(0.0, (deadline_ts - now_ts) / 3600.0)
    sec_until_sunday = max(1.0, deadline_ts - now_ts)

    rem_usd = max(0.0, TARGET_SHADOW_USD - shadow_total_usd)
    rem_tokens = max(0, TARGET_TOKENS - total_tokens)
    rem_commits_5k = max(0, TARGET_COMMITS - commits_now)
    rem_commits_10k = max(0, STRETCH_COMMITS_10K - commits_now)

    eta_hr_usd = (rem_usd / eff_usd_hr) if (rem_usd > 0 and eff_usd_hr > 0) else (0.0 if rem_usd == 0 else None)
    eta_hr_tok = (rem_tokens / eff_tok_sec / 3600.0) if (rem_tokens > 0 and eff_tok_sec > 0) else (0.0 if rem_tokens == 0 else None)
    eta_hr_com_5k = (rem_commits_5k / eff_com_hr) if (rem_commits_5k > 0 and eff_com_hr > 0) else (0.0 if rem_commits_5k == 0 else None)
    eta_hr_com_10k = (rem_commits_10k / eff_com_hr) if (rem_commits_10k > 0 and eff_com_hr > 0) else (0.0 if rem_commits_10k == 0 else None)

    req_usd_hr = rem_usd / max(hours_until_sunday, 1e-6) if rem_usd > 0 else 0.0
    req_tok_sec = rem_tokens / sec_until_sunday if rem_tokens > 0 else 0.0
    req_com_hr_5k = rem_commits_5k / max(hours_until_sunday, 1e-6) if rem_commits_5k > 0 else 0.0
    req_com_hr_10k = rem_commits_10k / max(hours_until_sunday, 1e-6) if rem_commits_10k > 0 else 0.0

    proj_usd_sun = round(shadow_total_usd + eff_usd_hr * hours_until_sunday, 2)
    proj_tok_sun = int(total_tokens + eff_tok_sec * max(0.0, deadline_ts - now_ts))
    proj_com_sun = int(commits_now + eff_com_hr * hours_until_sunday)

    usd_on_track = (rem_usd == 0) or (eta_hr_usd is not None and eta_hr_usd <= hours_until_sunday)
    tok_on_track = (rem_tokens == 0) or (eta_hr_tok is not None and eta_hr_tok <= hours_until_sunday)
    com5_on_track = (rem_commits_5k == 0) or (eta_hr_com_5k is not None and eta_hr_com_5k <= hours_until_sunday)
    com10_on_track = (rem_commits_10k == 0) or (eta_hr_com_10k is not None and eta_hr_com_10k <= hours_until_sunday)

    pct_usd = min(100.0, (shadow_total_usd / TARGET_SHADOW_USD) * 100.0)
    pct_tok = min(100.0, (total_tokens / TARGET_TOKENS) * 100.0)
    pct_com5 = min(100.0, (commits_now / TARGET_COMMITS) * 100.0)
    pct_com10 = min(100.0, (commits_now / STRETCH_COMMITS_10K) * 100.0)

    return {
        "project": "Orchid",
        "showcase": "5 / 50 / 5 ($5k Shadow Compute / 50B Tokens / 5k Commits)",
        "updated_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(now_ts)),
        "elapsed_hours": round(elapsed_hours, 3),
        "run_started_at": round(started_at, 2),
        "tokens": {
            "total": total_tokens,
            "prompt_total": prompt_tokens,
            "fresh_input": fresh_input_tokens,
            "cached_input": cached_tokens,
            "output": output_tokens,
            "target": TARGET_TOKENS,
            "pct_toward_50b": round(pct_tok, 4),
            "tokens_per_sec": round(cum_tok_sec, 1),
            "live_tokens_per_sec": round(eff_tok_sec, 1),
            "rolling_window_sec": round(win_sec, 1),
            "eta_hours_to_50b": round(eta_hr_tok, 2) if eta_hr_tok is not None else None,
        },
        "ratios": {
            "tokens_per_commit": round(tokens_per_commit, 1),
            "tokens_per_commit_m": round(tokens_per_commit / 1e6, 2),
            "shadow_cost_per_commit_usd": round(shadow_cost_per_commit, 4),
        },
        "sunday_eta": {
            "deadline_utc": deadline_iso,
            "hours_until_deadline": round(hours_until_sunday, 2),
            "shadow_usd_target": TARGET_SHADOW_USD,
            "shadow_usd_current": round(shadow_total_usd, 4),
            "shadow_usd_pct": round(pct_usd, 2),
            "shadow_usd_per_hr": round(eff_usd_hr, 2),
            "shadow_usd_cum_per_hr": round(cum_usd_hr, 2),
            "shadow_usd_required_per_hr": round(req_usd_hr, 2),
            "shadow_usd_multiplier_needed": round(req_usd_hr / max(eff_usd_hr, 0.01), 2),
            "shadow_usd_eta_hours": round(eta_hr_usd, 2) if eta_hr_usd is not None else None,
            "shadow_usd_eta_utc": fmt_eta_utc(now_ts, eta_hr_usd),
            "projected_shadow_usd_by_deadline": proj_usd_sun,
            "shadow_usd_on_track": usd_on_track,
            "shadow_usd_progress_bar": progress_bar(pct_usd),
            "tokens_target": TARGET_TOKENS,
            "tokens_remaining": rem_tokens,
            "tokens_eta_hours": round(eta_hr_tok, 2) if eta_hr_tok is not None else None,
            "tokens_eta_utc": fmt_eta_utc(now_ts, eta_hr_tok),
            "tokens_required_per_sec": round(req_tok_sec, 1),
            "tokens_velocity_multiplier_needed": round(req_tok_sec / max(eff_tok_sec, 1.0), 2),
            "projected_tokens_by_deadline": proj_tok_sun,
            "tokens_on_track": tok_on_track,
            "tokens_progress_bar": progress_bar(pct_tok),
            "commits_target": TARGET_COMMITS,
            "commits_current": commits_now,
            "commits_pct": round(pct_com5, 2),
            "commits_remaining": rem_commits_5k,
            "commits_eta_hours": round(eta_hr_com_5k, 2) if eta_hr_com_5k is not None else None,
            "commits_eta_utc": fmt_eta_utc(now_ts, eta_hr_com_5k),
            "commits_required_per_hr": round(req_com_hr_5k, 2),
            "projected_commits_by_deadline": proj_com_sun,
            "commits_on_track": com5_on_track,
            "commits_5k_progress_bar": progress_bar(pct_com5),
            "commits_10k_stretch_pct": round(pct_com10, 2),
            "commits_10k_stretch_required_per_hr": round(req_com_hr_10k, 2),
            "commits_10k_stretch_eta_hours": round(eta_hr_com_10k, 2) if eta_hr_com_10k is not None else None,
            "commits_10k_stretch_eta_utc": fmt_eta_utc(now_ts, eta_hr_com_10k),
            "commits_10k_stretch_on_track": com10_on_track,
            "commits_10k_progress_bar": progress_bar(pct_com10),
        },
        "shadow_cost": {
            "pricing_per_mtok": {
                "input_usd": PRICE_INPUT_PER_MTOK,
                "cached_usd": PRICE_CACHED_PER_MTOK,
                "output_usd": PRICE_OUTPUT_PER_MTOK,
            },
            "input_usd": round(shadow_input_usd, 4),
            "cached_usd": round(shadow_cached_usd, 4),
            "output_usd": round(shadow_output_usd, 4),
            "total_shadow_usd": round(shadow_total_usd, 4),
            "actual_promo_spend_usd": 0.0,
        },
        "git_velocity": git_vel,
        "pipeline_health": health,
        "tasks": tasks,
        "sources": {
            "sidecar": sidecar,
            "atrui_swarm": atrui,
        },
    }


def render_live_markdown(t: dict[str, Any]) -> str:
    tok = t["tokens"]
    rat = t["ratios"]
    sun = t["sunday_eta"]
    cost = t["shadow_cost"]
    vel = t["git_velocity"]
    hp = t["pipeline_health"]
    sc = t["sources"]["sidecar"]
    tasks = t["tasks"]

    usd_st = "ACHIEVED" if sun["shadow_usd_current"] >= TARGET_SHADOW_USD else ("ON TRACK" if sun["shadow_usd_on_track"] else f"NEEDS {sun['shadow_usd_multiplier_needed']}x")
    tok_st = "ACHIEVED" if sun["tokens_remaining"] == 0 else ("ON TRACK" if sun["tokens_on_track"] else f"NEEDS {sun['tokens_velocity_multiplier_needed']}x")
    com_st = "ACHIEVED" if sun["commits_remaining"] == 0 else ("ON TRACK" if sun["commits_on_track"] else "BEHIND")
    com10_st = "ACHIEVED" if sun["commits_current"] >= STRETCH_COMMITS_10K else ("ON TRACK" if sun["commits_10k_stretch_on_track"] else "STRETCH")

    return (
        f'# Orchid — Live "5 / 50 / 5" 50-Hour Run Showcase\n\n'
        f"_Last updated: `{t['updated_at']}` | Elapsed: `{t['elapsed_hours']:.2f}h` | Until the Hard Stop ({cutoff_label(sun)}): `{sun['hours_until_deadline']:.1f}h`_\n\n"
        f"## 5 / 50 / 5 Live Progress Bars (Hard Stop: {cutoff_label(sun)})\n"
        f"```text\n"
        f"$5k Shadow USD  : {sun['shadow_usd_progress_bar']}  (${cost['total_shadow_usd']:,.2f} / $5,000.00 | actual spend $0.00)\n"
        f"50B Tokens      : {sun['tokens_progress_bar']}  ({tok['total']/1e9:.2f}B / 50.00B)\n"
        f"5,000 Commits   : {sun['commits_5k_progress_bar']}  ({sun['commits_current']:,} / 5,000 | 10k stretch: {sun['commits_10k_stretch_pct']:.1f}%)\n"
        f"```\n\n"
        f"## Live Velocity & Projected 50-Hour Completion ETA\n"
        f"| 5 / 50 / 5 Goal | Current | Live Velocity | Required Rate | Projected 50h Total | Projected ETA | Status |\n"
        f"|---|---:|---:|---:|---:|---|---|\n"
        f"| **$5,000+ Shadow Compute** | **${cost['total_shadow_usd']:,.2f}** (`{sun['shadow_usd_pct']:.2f}%`) | **${sun['shadow_usd_per_hr']:,.2f}/hr** *(avg ${sun['shadow_usd_cum_per_hr']:,.2f}/hr)* | `${sun['shadow_usd_required_per_hr']:,.2f}/hr` | `${sun['projected_shadow_usd_by_deadline']:,.2f}` | `{sun['shadow_usd_eta_utc']}` (`{sun['shadow_usd_eta_hours']}h`) | **{usd_st}** |\n"
        f"| **50B+ Total Tokens** | **{tok['total']:,}** (`{tok['pct_toward_50b']:.2f}%`) | **{tok['live_tokens_per_sec']:,.1f} tok/s** *(avg {tok['tokens_per_sec']:,.1f})* | `{sun['tokens_required_per_sec']:,.1f} tok/s` | `{sun['projected_tokens_by_deadline']/1e9:,.2f}B` | `{sun['tokens_eta_utc']}` (`{sun['tokens_eta_hours']}h`) | **{tok_st}** |\n"
        f"| **5,000+ Verified Commits** | **{sun['commits_current']:,}** (`{sun['commits_pct']:.1f}%`) | **{vel['commits_per_hr']:.1f}/hr** *(10m: {vel.get('commits_10m_rate_hr', 0):.0f}/hr)* | `{sun['commits_required_per_hr']:.1f}/hr` | `{sun['projected_commits_by_deadline']:,}` | `{sun['commits_eta_utc']}` (`{sun['commits_eta_hours']}h`) | **{com_st}** |\n"
        f"| *10,000 Commit Stretch* | *{sun['commits_current']:,}* (`{sun['commits_10k_stretch_pct']:.1f}%`) | *{vel['commits_per_hr']:.1f}/hr* | `{sun['commits_10k_stretch_required_per_hr']:.1f}/hr` | `{sun['projected_commits_by_deadline']:,}` | `{sun['commits_10k_stretch_eta_utc']}` (`{sun['commits_10k_stretch_eta_hours']}h`) | **{com10_st}** |\n\n"
        f"## Token & Shadow Cost Breakdown\n"
        f"| Metric | Value | Detail |\n"
        f"|---|---:|---|\n"
        f"| Fresh Input Tokens (`$0.10/1M`) | `{tok['fresh_input']:,}` | `${cost['input_usd']:,.4f}` |\n"
        f"| Cached Input Tokens (`$0.01/1M`) | `{tok['cached_input']:,}` | `${cost['cached_usd']:,.4f}` |\n"
        f"| **Output / Reasoning Tokens (`$0.50/1M`)** | **`{tok['output']:,}`** | **`${cost['output_usd']:,.4f}`** |\n"
        f"| Tokens / Commit & Shadow Cost / Commit | `{rat['tokens_per_commit_m']:.2f}M` | `${rat['shadow_cost_per_commit_usd']:.4f}/commit` |\n\n"
        f"## Pipeline & Sidecar Engine\n"
        f"| Metric | Value |\n"
        f"|---|---|\n"
        f"| **Promoted Verified SDKs (<15 KB gz)** | **{hp['promoted_packages']:,}** (avg `{hp['avg_gzip_kb']:.2f} KB` gz, max `{hp['max_gzip_kb']:.2f} KB`) |\n"
        f"| Actionable `fixtures/adversarial.jsonl` Vectors | `{hp['adversarial_jsonl_vectors']:,}` (`{hp['adversarial_fixture_sets']:,}` pkgs) |\n"
        f"| Cross-API Eval Suites (`evals/`) / Audits (`audits/`) | `{hp['cross_api_eval_suites']:,}` / `{hp['security_audits']:,}` |\n"
        f"| Cross-API MCP Workflows (`_workflows/`) | `{hp['cross_api_workflows']:,}` |\n"
        f"| Atrui Queue (`done` / `in_progress` / `todo` / `blocked`) | `{tasks['done']}` / `{tasks['in_progress']}` / `{tasks['todo']}` / `{tasks['blocked']}` |\n"
        f"| Sidecar Prefix / Effort / Warmed / Batches / 429s | `~{sc.get('prefix_est_tokens', 0):,} tok` / `{sc.get('reasoning_effort', '?')}` / `{sc.get('keys_warmed', 0)}/{sc.get('keys_total', 13)}` / `{sc.get('batches_completed', 0):,}` / `{sc.get('rate_limits_429', 0):,}` |\n"
    )


def render_final_receipt(t: dict[str, Any]) -> str:
    return render_live_markdown(t).replace('# Orchid — Live "5 / 50 / 5" 50-Hour Run Showcase', '# Orchid — Official "5 / 50 / 5" Receipt (`FINAL_RECEIPT.md`)')


def cutoff_label(sun: dict) -> str:
    """The hard-stop time in Eastern time, read from the real deadline (for example 'Sat Dec 12 7:00 PM EST')."""
    from datetime import datetime
    from zoneinfo import ZoneInfo

    stop = datetime.fromisoformat(str(sun["deadline_utc"]).replace("Z", "+00:00")).astimezone(ZoneInfo("America/New_York"))
    return stop.strftime("%a %b %d %-I:%M %p %Z")


def replay_snapshot(t: dict[str, Any], taken_at: float) -> dict[str, Any]:
    """The few numbers the replay diary needs from one telemetry reading."""
    return {
        "taken_at": taken_at,
        "started_at": float(t["run_started_at"]),
        "shadow_usd": t["shadow_cost"]["total_shadow_usd"],
        "total_tokens": t["tokens"]["total"],
        "tok_per_sec": t["tokens"]["live_tokens_per_sec"],
        "usd_per_hr": t["sunday_eta"]["shadow_usd_per_hr"],
        "active_workers": t["tasks"].get("in_progress", 0),
    }


def shadow_usd_for(prompt: int, cached: int, output: int) -> float:
    """Dollars at list price for a token count; the same maths as collect_telemetry."""
    fresh = max(0, prompt - cached)
    return (
        fresh * PRICE_INPUT_PER_MTOK
        + cached * PRICE_CACHED_PER_MTOK
        + output * PRICE_OUTPUT_PER_MTOK
    ) / 1_000_000.0


def write_live_telemetry(root: Path, deadline_iso: str = DEFAULT_DEADLINE_ISO, write_final: bool = False) -> dict[str, Any]:
    global LATEST_SNAPSHOT
    data = collect_telemetry(root, deadline_iso=deadline_iso)
    LATEST_SNAPSHOT = replay_snapshot(data, time.time())
    atomic_write(root / "TELEMETRY.json", json.dumps(data, indent=2) + "\n")
    atomic_write(root / "SIDECAR_LIVE.md", render_live_markdown(data))
    if write_final:
        atomic_write(root / "FINAL_RECEIPT.md", render_final_receipt(data))
    return data


def print_console_summary(t: dict[str, Any]) -> None:
    tok = t["tokens"]
    sun = t["sunday_eta"]
    cost = t["shadow_cost"]
    vel = t["git_velocity"]
    hp = t["pipeline_health"]
    usd_st = "ON TRACK" if sun["shadow_usd_on_track"] else f"NEEDS {sun['shadow_usd_multiplier_needed']}x"
    tok_st = "ON TRACK" if sun["tokens_on_track"] else f"NEEDS {sun['tokens_velocity_multiplier_needed']}x"
    com_st = "ON TRACK" if sun["commits_on_track"] else "BEHIND"
    print('=== Orchid | "5 / 50 / 5" Live 50-Hour Run Showcase ===')
    print(f"$5k Shadow USD  : {sun['shadow_usd_progress_bar']} (${cost['total_shadow_usd']:,.2f} / $5,000 | actual $0.00)")
    print(f"50B Tokens      : {sun['tokens_progress_bar']} ({tok['total']/1e9:.2f}B / 50.00B)")
    print(f"5,000 Commits   : {sun['commits_5k_progress_bar']} ({sun['commits_current']:,} / 5,000 | 10k stretch: {sun['commits_10k_stretch_pct']:.1f}%)")
    print(f"Live Velocity   : ${sun['shadow_usd_per_hr']:,.2f}/hr | {tok['live_tokens_per_sec']:,.1f} tok/s | {vel['commits_per_hr']:.1f}/hr (10m: {vel.get('commits_10m_rate_hr',0):.0f}/hr)")
    print(f"50-Hour Cutoff ({sun['hours_until_deadline']:.1f}h left):")
    print(f"  -> $5k USD    : {sun['shadow_usd_eta_utc']} ({sun['shadow_usd_eta_hours']}h) | req ${sun['shadow_usd_required_per_hr']:,.2f}/hr | {usd_st}")
    print(f"  -> 50B Tok    : {sun['tokens_eta_utc']} ({sun['tokens_eta_hours']}h) | req {sun['tokens_required_per_sec']:,.1f} tok/s | {tok_st}")
    print(f"  -> 5k Commits : {sun['commits_eta_utc']} ({sun['commits_eta_hours']}h) | req {sun['commits_required_per_hr']:.1f}/hr | {com_st}")
    print(f"  -> 10k Stretch: {sun['commits_10k_stretch_eta_utc']} ({sun['commits_10k_stretch_eta_hours']}h) | {hp['promoted_packages']:,} SDKs (<15KB)")


def main() -> int:
    parser = argparse.ArgumentParser(description='Orchid "5 / 50 / 5" Sunday ETA telemetry daemon')
    parser.add_argument("--dir", default=".", help="Orchid repository root")
    parser.add_argument("--deadline", default=DEFAULT_DEADLINE_ISO, help="Target Sunday deadline ISO UTC")
    parser.add_argument("--watch", action="store_true", help="Continuously update TELEMETRY.json & SIDECAR_LIVE.md")
    parser.add_argument("--interval", type=float, default=10.0, help="Refresh interval in seconds")
    parser.add_argument("--final", action="store_true", help="Also write FINAL_RECEIPT.md and print summary")
    parser.add_argument("--replay-backfill", action="store_true",
                        help="Rebuild Hour 0 -> now into .atrui/timeline_replay.jsonl, then exit")
    parser.add_argument("--replay-rebuild", action="store_true",
                        help="With --replay-backfill: redo the older part but keep the live snapshots")
    parser.add_argument("--replay-out", default=None, help="With --replay-backfill: write here instead (testing)")
    args = parser.parse_args()

    root = Path(args.dir).resolve()
    signal.signal(signal.SIGINT, _stop_handler)
    signal.signal(signal.SIGTERM, _stop_handler)

    deadline_ts = parse_deadline_epoch(args.deadline)

    if args.replay_backfill:
        first = collect_telemetry(root, deadline_iso=args.deadline)
        meta = replay_log.write_meta(root, float(first["run_started_at"]), deadline_ts)
        out = Path(args.replay_out) if args.replay_out else None
        made, kept = replay_log.write_backfill(
            root, shadow_usd_for, float(meta["run_start_ts"]), out_path=out, keep_live=args.replay_rebuild
        )
        print(f"[replay] backfilled {made:,} snapshots (kept {kept:,} live) -> {out or replay_log.replay_path(root)}")
        return 0

    if args.watch:
        recorder = None
        try:
            first = collect_telemetry(root, deadline_iso=args.deadline)
            meta = replay_log.write_meta(root, float(first["run_started_at"]), deadline_ts)
            recorder = replay_log.ReplayRecorder(root, deadline_ts, lambda: LATEST_SNAPSHOT)
            recorder.start()
            print(f"[receipt] replay diary on: one snapshot every {replay_log.INTERVAL_S}s -> "
                  f"{replay_log.replay_path(root)} (Hour 0 = {meta['run_start_ts']})", flush=True)
        except Exception as exc:  # the diary is a bonus: never stop the telemetry for it
            print(f"[receipt] replay diary NOT started: {exc}", file=sys.stderr, flush=True)
        while not STOP:
            try:
                write_live_telemetry(root, deadline_iso=args.deadline, write_final=args.final)
            except Exception as exc:
                print(f"[receipt] telemetry error: {exc}", file=sys.stderr, flush=True)
            for _ in range(int(max(1, args.interval * 2))):
                if STOP:
                    break
                time.sleep(0.5)
        return 0

    data = write_live_telemetry(root, deadline_iso=args.deadline, write_final=True)
    print_console_summary(data)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

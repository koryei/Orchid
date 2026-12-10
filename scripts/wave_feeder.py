#!/usr/bin/env python3
"""
wave_feeder.py — Continuous background queue feeder for universal-mcp-factory.

Watches swarm/TASKS.jsonl and automatically appends Wave 1–3 build tickets and
"Delusional Self-Optimization" Escalation waves whenever pending (todo) tasks
drop below --min-pending (default 50), so Atrui never runs out of high-value
work over a 50-hour autonomous run.

Delusional Self-Optimization Escalation Cycle (on already-passing packages):
  1. loc-purge : 50% LOC Purge (extract shared abstractions into @factory/core)
  2. sub5kb    : Sub-5 KB Gzipped Bundle Challenge (<5120 bytes + >=5% cut)
  3. bench-5x  : 5x Benchmark Ops/Sec Hill-Climb (verified on-host speedup)
  4. redteam   : Hostile Red-Team Exploit Injection (SSRF, proto pollution,
                 path traversal, ReDoS, CRLF injection, OAuth race/leakage)

Strict Atrui TASKS.jsonl compatibility:
  - Emits ONLY known blackboard.Ticket JSON fields (DisallowUnknownFields-safe).
  - Uses file locking + post-write verification against concurrent Atrui renames.
"""
import argparse
import fcntl
import json
import os
import re
import signal
import sys
import time
from pathlib import Path

SLUG_RE = re.compile(r"^[a-z0-9][a-z0-9._-]*$", re.IGNORECASE)

# Ordered milestone ladder per OpenAPI package.
# Waves 1–3 build & tighten the initial deliverable; Waves 4–7 are the
# Delusional Self-Optimization Escalation cycle.
BASE_LADDER = [
    ("sdk-mcp", 1, "dev"),
    ("chaos-tests", 2, "qa"),
    ("bundle-opt", 3, "dev"),
]

ESCALATION_CYCLE = [
    ("loc-purge", 4, "dev"),
    ("sub5kb", 5, "dev"),
    ("bench-5x", 6, "dev"),
    ("redteam", 7, "qa"),
]

STOP = False


def _handle_signal(_sig, _frame):
    global STOP
    STOP = True


def sanitize_slug(filename: str) -> str:
    stem = Path(filename).stem.lower()
    stem = re.sub(r"[^a-z0-9._-]+", "-", stem).strip("-.")
    return stem


def load_tickets(tasks_path: Path) -> list[dict]:
    if not tasks_path.exists():
        return []
    tickets = []
    with tasks_path.open("r", encoding="utf-8") as f:
        for idx, raw in enumerate(f, 1):
            line = raw.strip()
            if not line:
                continue
            try:
                tickets.append(json.loads(line))
            except json.JSONDecodeError as exc:
                raise RuntimeError(f"Malformed JSON in {tasks_path}:{idx}: {exc}") from exc
    return tickets


def append_tickets_safely(root: Path, tasks_path: Path, new_tickets: list[dict]) -> int:
    """Append tickets while protecting against concurrent Atrui atomic renames."""
    if not new_tickets:
        return 0
    lock_dir = root / ".atrui"
    lock_dir.mkdir(parents=True, exist_ok=True)
    lock_path = lock_dir / "wave_feeder.lock"

    with lock_path.open("a+") as lf:
        fcntl.flock(lf.fileno(), fcntl.LOCK_EX)
        try:
            for _attempt in range(5):
                existing = load_tickets(tasks_path)
                existing_ids = {t["id"] for t in existing}
                to_add = [t for t in new_tickets if t["id"] not in existing_ids]
                if not to_add:
                    return 0

                before_ino = tasks_path.stat().st_ino if tasks_path.exists() else None
                payload = "".join(json.dumps(t, separators=(",", ":")) + "\n" for t in to_add)
                with tasks_path.open("a", encoding="utf-8") as f:
                    f.write(payload)
                    f.flush()
                    os.fsync(f.fileno())

                after_ino = tasks_path.stat().st_ino if tasks_path.exists() else None
                if before_ino is None or before_ino == after_ino:
                    # Verify all appended IDs are visible on disk.
                    verify_ids = {t["id"] for t in load_tickets(tasks_path)}
                    if all(t["id"] in verify_ids for t in to_add):
                        return len(to_add)
                time.sleep(0.05)
            raise RuntimeError("Could not append tickets after 5 retries due to concurrent rewrites")
        finally:
            fcntl.flock(lf.fileno(), fcntl.LOCK_UN)


def build_ticket(slug: str, spec_rel: str, milestone: str, wave: int, role: str, dep_id: str | None, round_num: int = 1) -> dict:
    suffix = "" if round_num == 1 else f"-r{round_num}"
    tid = f"{slug}-{milestone}{suffix}"
    verify = f"node scripts/verify_milestone.mjs --pkg {slug} --milestone {milestone} --spec {spec_rel}"

    anti_slop = (
        "HARD RULES: Zero placeholders/stubs (no TODO, FIXME, ..., not implemented, any, @ts-ignore, skipped tests). "
        "100% OpenAPI endpoint parity with every (METHOD, path) in " + spec_rel + " in BOTH src/client.ts (SDK_ENDPOINTS) "
        "and src/mcp.ts (MCP_TOOLS with strict Zod schemas). Run the acceptance_cmd before finishing and fix every failure."
    )

    if milestone == "sdk-mcp":
        title = f"Add zero-dependency TypeScript SDK & semantic MCP server for {slug}"
        desc = (
            f"Read {spec_rel} completely and build packages/{slug}/ from scratch:\n"
            f"- package.json (type: module, zero runtime deps for SDK), tsconfig.json (extends ../../tsconfig.base.json)\n"
            f"- src/client.ts: zero-dependency TypeScript SDK (<15 KB gzipped) using pure fetch/URL/Headers/AbortController, exporting SDK_ENDPOINTS covering 100% of OpenAPI paths/methods.\n"
            f"- src/mcp.ts: semantic MCP server exporting MCP_TOOLS with strict Zod inputSchema and executable handler for 100% of endpoints.\n"
            f"- src/index.ts: clean re-exports.\n"
            f"- test/sdk.test.ts: >=5 real mock HTTP tests verifying SDK methods and MCP tool handlers.\n"
            f"{anti_slop}"
        )
        file_scope = [f"packages/{slug}/"]
    elif milestone == "chaos-tests":
        title = f"Test 25 stateful chaos mock & OAuth refresh race cases for {slug}"
        desc = (
            f"Expand packages/{slug}/test/ to >=25 passing stateful chaos mock HTTP & OAuth refresh race tests:\n"
            f"- 429 rate limits with Retry-After backoff, 502/503/504 transient outage retries, AbortController timeouts, malformed JSON, empty 204 responses, and concurrent single-flight OAuth token refresh races.\n"
            f"- Also add bench/bench.ts running >=10000 real SDK/MCP dispatch iterations and printing JSON {{\"opsPerSec\": N, \"iterations\": M}}.\n"
            f"- Fix any SDK or MCP edge-case bugs uncovered by chaos testing.\n"
            f"{anti_slop}"
        )
        file_scope = [f"packages/{slug}/"]
    elif milestone == "bundle-opt":
        title = f"Optimize gzipped SDK bundle size by >=5% for {slug}"
        desc = (
            f"Optimize packages/{slug}/src/client.ts to cut its minified gzipped bundle size by at least 5% vs HEAD "
            f"(strictly <15 KB gzipped) via table-driven route dispatch, tree-shaking, and eliminating redundant boilerplate, "
            f"while preserving 100% OpenAPI endpoint parity and 100% test pass rate.\n"
            f"{anti_slop}"
        )
        file_scope = [f"packages/{slug}/"]
    elif milestone == "loc-purge":
        title = f"Refactor 50% LOC of {slug} into @factory/core"
        desc = (
            f"DELUSIONAL SELF-OPTIMIZATION (Escalation 1 — 50% LOC Purge, round {round_num}):\n"
            f"Cut non-comment, non-blank source LOC in packages/{slug}/src/ by >=50% vs HEAD by extracting shared HTTP, retry, "
            f"auth, Zod schema, or endpoint-table helpers into @factory/core (packages/core/src/) and importing them from @factory/core.\n"
            f"Must keep 100% of existing tests passing and 100% OpenAPI endpoint parity.\n"
            f"{anti_slop}"
        )
        file_scope = [f"packages/{slug}/", "packages/core/"]
    elif milestone == "sub5kb":
        title = f"Optimize {slug} SDK bundle strictly below 5 KB gzipped"
        desc = (
            f"DELUSIONAL SELF-OPTIMIZATION (Escalation 2 — Sub-5 KB Gzipped Bundle Challenge, round {round_num}):\n"
            f"Shrink minified gzipped packages/{slug}/src/client.ts strictly below 5120 bytes (<5 KB) AND at least 5% smaller than HEAD, "
            f"using compact route tables and zero-bloat primitives while keeping 100% OpenAPI endpoint parity and 100% test pass rate.\n"
            f"{anti_slop}"
        )
        file_scope = [f"packages/{slug}/"]
    elif milestone == "bench-5x":
        title = f"Optimize {slug} benchmark throughput by >=5x ops/sec"
        desc = (
            f"DELUSIONAL SELF-OPTIMIZATION (Escalation 3 — 5x Benchmark Ops/Sec Hill-Climb, round {round_num}):\n"
            f"Eliminate per-call allocations, precompile URL templates/headers/Zod validators, and optimize hot paths in packages/{slug}/src/ "
            f"so packages/{slug}/bench/bench.ts achieves >=5.0x ops/sec vs HEAD on the same host (>=10000 iterations) with 100% test pass rate.\n"
            f"{anti_slop}"
        )
        file_scope = [f"packages/{slug}/"]
    elif milestone == "redteam":
        title = f"Fix hostile red-team exploit injection vectors in {slug}"
        desc = (
            f"DELUSIONAL SELF-OPTIMIZATION (Escalation 4 — Hostile Red-Team Exploit Injection, round {round_num}):\n"
            f"Add packages/{slug}/test/redteam{suffix}.test.ts with >=6 net-new passing exploit regression tests AND harden packages/{slug}/src/ against:\n"
            f"1. SSRF / origin-override host injection\n"
            f"2. Path traversal (../, %2e%2e, encoded slashes) in path parameters\n"
            f"3. Prototype pollution (__proto__, constructor.prototype) in JSON/query inputs\n"
            f"4. CRLF / header injection in auth and custom headers\n"
            f"5. ReDoS / oversized payload & deep-nesting denial-of-service in Zod MCP schemas\n"
            f"6. Auth token leakage in error messages/logs and concurrent OAuth refresh race exploits\n"
            f"{anti_slop}"
        )
        file_scope = [f"packages/{slug}/"]
    else:
        raise ValueError(f"Unknown milestone: {milestone}")

    ticket = {
        "id": tid,
        "title": title,
        "description": desc,
        "role": role,
        "status": "todo",
        "file_scope": file_scope,
        "acceptance_cmd": verify,
        "attempts": 0,
        "wave": wave,
    }
    if dep_id:
        ticket["depends_on"] = [dep_id]
    return ticket


def discover_valid_specs(root: Path) -> list[tuple[str, str]]:
    specs_dir = root / "specs" / "valid"
    if not specs_dir.exists():
        return []
    found = []
    for p in sorted(specs_dir.glob("*.json")):
        slug = sanitize_slug(p.name)
        if slug and SLUG_RE.match(slug):
            found.append((slug, f"specs/valid/{p.name}"))
    return found


def plan_next_tickets(root: Path, existing: list[dict], min_pending: int, batch_target: int) -> list[dict]:
    pending = sum(1 for t in existing if t.get("status", "todo") == "todo")
    if pending >= min_pending:
        return []

    need = max(min_pending, batch_target) - pending
    by_id = {t["id"]: t for t in existing}
    specs = discover_valid_specs(root)
    if not specs:
        return []

    planned: list[dict] = []
    planned_ids: set[str] = set()

    def known(tid: str) -> bool:
        return tid in by_id or tid in planned_ids

    def is_done(tid: str) -> bool:
        t = by_id.get(tid)
        return bool(t and t.get("status") == "done")

    def is_blocked(tid: str) -> bool:
        t = by_id.get(tid)
        return bool(t and t.get("status") == "blocked")

    # Priority 1: Wave 1–3 progression across all valid specs.
    for milestone, wave, role in BASE_LADDER:
        if len(planned) >= need:
            break
        for slug, spec_rel in specs:
            if len(planned) >= need:
                break
            tid = f"{slug}-{milestone}"
            if known(tid):
                continue
            dep_id = None
            if milestone == "chaos-tests":
                dep_id = f"{slug}-sdk-mcp"
                if not known(dep_id) or is_blocked(dep_id):
                    continue
            elif milestone == "bundle-opt":
                dep_id = f"{slug}-chaos-tests"
                if not known(dep_id) or is_blocked(dep_id):
                    continue
            t = build_ticket(slug, spec_rel, milestone, wave, role, dep_id, round_num=1)
            planned.append(t)
            planned_ids.add(tid)

    # Priority 2: "Delusional Self-Optimization" Escalation cycling on passing packages.
    # Only schedule an escalation step on packages whose Wave 1+2 are DONE (and the package
    # exists on disk), cycling through (1) loc-purge -> (2) sub5kb -> (3) bench-5x ->
    # (4) redteam, then the next round.
    round_num = 1
    while len(planned) < need and round_num <= 5:
        added_this_round = 0
        for idx, (milestone, base_wave, role) in enumerate(ESCALATION_CYCLE):
            if len(planned) >= need:
                break
            wave = base_wave + (round_num - 1) * len(ESCALATION_CYCLE)
            for slug, spec_rel in specs:
                if len(planned) >= need:
                    break
                # Package must already have passed Wave 1+2 to enter self-optimization.
                if not (is_done(f"{slug}-sdk-mcp") and is_done(f"{slug}-chaos-tests")):
                    continue
                if not (root / "packages" / slug / "src" / "client.ts").exists():
                    continue

                suffix = "" if round_num == 1 else f"-r{round_num}"
                tid = f"{slug}-{milestone}{suffix}"
                if known(tid):
                    continue

                # Determine immediate prerequisite in the escalation ladder.
                if idx == 0 and round_num == 1:
                    dep_id = f"{slug}-bundle-opt" if known(f"{slug}-bundle-opt") and not is_blocked(f"{slug}-bundle-opt") else f"{slug}-chaos-tests"
                elif idx == 0:
                    prev_m = ESCALATION_CYCLE[-1][0]
                    prev_suffix = "" if round_num == 2 else f"-r{round_num - 1}"
                    dep_id = f"{slug}-{prev_m}{prev_suffix}"
                else:
                    prev_m = ESCALATION_CYCLE[idx - 1][0]
                    dep_id = f"{slug}-{prev_m}{suffix}"

                if not known(dep_id) or is_blocked(dep_id):
                    continue

                t = build_ticket(slug, spec_rel, milestone, wave, role, dep_id, round_num=round_num)
                planned.append(t)
                planned_ids.add(tid)
                added_this_round += 1
        if added_this_round == 0:
            break
        round_num += 1

    return planned


def main() -> int:
    parser = argparse.ArgumentParser(description="Atrui Wave 2–4 & Delusional Self-Optimization feeder daemon")
    parser.add_argument("--dir", default=".", help="Project root containing swarm/TASKS.jsonl and specs/valid/")
    parser.add_argument("--min-pending", type=int, default=50, help="Refill queue whenever todo count drops below this")
    parser.add_argument("--batch-target", type=int, default=80, help="Target pending queue size after refill")
    parser.add_argument("--interval", type=float, default=15.0, help="Polling interval in seconds")
    parser.add_argument("--once", action="store_true", help="Run one refill pass and exit")
    parser.add_argument("--status", action="store_true", help="Print queue summary and exit")
    args = parser.parse_args()

    root = Path(args.dir).resolve()
    tasks_path = root / "swarm" / "TASKS.jsonl"

    signal.signal(signal.SIGINT, _handle_signal)
    signal.signal(signal.SIGTERM, _handle_signal)

    if args.status:
        tickets = load_tickets(tasks_path)
        counts = {"todo": 0, "in_progress": 0, "done": 0, "blocked": 0}
        for t in tickets:
            st = t.get("status", "todo")
            counts[st] = counts.get(st, 0) + 1
        specs = discover_valid_specs(root)
        print(json.dumps({"validSpecs": len(specs), "tickets": len(tickets), "counts": counts}))
        return 0

    while not STOP:
        try:
            existing = load_tickets(tasks_path)
            new_tickets = plan_next_tickets(root, existing, args.min_pending, args.batch_target)
            if new_tickets:
                added = append_tickets_safely(root, tasks_path, new_tickets)
                if added:
                    print(
                        f"[wave_feeder] appended {added} tickets (total={len(existing) + added}, "
                        f"sample={new_tickets[0]['id']}..{new_tickets[-1]['id']})",
                        flush=True,
                    )
        except Exception as exc:
            print(f"[wave_feeder] error: {exc}", file=sys.stderr, flush=True)
            if args.once:
                return 1
        if args.once:
            return 0
        for _ in range(int(max(1, args.interval * 2))):
            if STOP:
                break
            time.sleep(0.5)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

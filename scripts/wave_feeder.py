#!/usr/bin/env python3
"""
wave_feeder.py — Continuous background queue feeder for Orchid.

Watches swarm/TASKS.jsonl and automatically appends tickets whenever pending
(todo) tasks drop below --min-pending (default 100), so Atrui never runs out
of high-value work over a 50-hour autonomous run.

Deep-Optimization Priority Mode (--deep-ratio, default 0.90):
  Prioritizes deep reasoning optimization waves on already-passing SDK packages:
    - redteam     : Hostile red-team exploit injection (>=6 net-new exploit tests)
    - sub5kb      : Sub-5 KB gzipped bundle challenge (<5120 B + >=5% cut)
    - loc-purge   : 50% LOC purge into @factory/core (capped share so shared core lock never bottlenecks)
    - chaos-tests : >=25 stateful chaos mock & OAuth refresh race tests + bench/bench.ts
    - bundle-opt  : >=5% gzipped bundle size cut
    - bench-5x    : >=5x ops/sec benchmark hill-climb
  while keeping steady Wave 1 (sdk-mcp) expansion for the remaining share.

Final Polish & Docs Wave (automatic, Eastern time):
  At --polish-at (default Sat 2026-12-12 16:00 EST, three hours before the 19:00 EST hard stop)
  the feeder stops planning SDK / red-team / optimisation waves, lets workers that are already
  running finish, parks every not-yet-started wave ticket as 'blocked', and queues documentation
  tickets instead: root README.md, AGENTS.md, llms.txt, CATALOG.md, a README.md + SKILL.md for
  every package, and fresh copies of the 5 / 50 / 5 receipt just before the stop.

Strict Atrui TASKS.jsonl compatibility:
  - Emits ONLY known blackboard.Ticket JSON fields (DisallowUnknownFields-safe).
  - Uses file locking + post-write verification against concurrent Atrui renames.
"""
import argparse
import collections
import fcntl
import json
import os
import re
import signal
import sys
import time
from datetime import datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

SLUG_RE = re.compile(r"^[a-z0-9][a-z0-9._-]*$", re.IGNORECASE)

# Deep optimization waves eligible immediately on any passing sdk-mcp package.
# (milestone, wave, role, weight)
# loc-purge shares packages/core/ scope so its weight stays modest while the
# other 64 workers run per-package deep waves fully in parallel.
DEEP_WAVES = [
    ("redteam", 7, "qa", 30),
    ("sub5kb", 5, "dev", 25),
    ("chaos-tests", 2, "qa", 20),
    ("loc-purge", 4, "dev", 10),
    ("bundle-opt", 3, "dev", 10),
    ("bench-5x", 6, "dev", 5),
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
                    verify_ids = {t["id"] for t in load_tickets(tasks_path)}
                    if all(t["id"] in verify_ids for t in to_add):
                        return len(to_add)
                time.sleep(0.05)
            raise RuntimeError("Could not append tickets after 5 retries due to concurrent rewrites")
        finally:
            fcntl.flock(lf.fileno(), fcntl.LOCK_UN)


# ---- worker training: the standing instructions every package ticket carries ----
#
# Why this exists: about 13% of tickets needed a second try. Reading the board showed why:
#   * 98% of small specs (<20 KB) pass first time, but only 57% of big ones (>400 KB). The agent
#     tried to write one huge file in a single reply; replies are capped at 16K tokens, so the
#     file was cut off, nothing was written, and the run ended with "nothing to commit".
#   * Redteam / chaos tests failed mostly on the style rules the gate enforces (`as any`,
#     @ts-expect-error, the words TODO / XXX inside test strings), which agents only learned by failing.
# The text below tells the agent the real rules up front. It describes only checks that
# scripts/verify_milestone.mjs actually makes, so it must be kept in step with that file.

BIG_SPEC_BYTES = 60_000

_WORKFLOW = (
    "HOW TO WORK (in this order):\n"
    "1. Your FIRST reply must be a tool call. A reply with no tool call ENDS the run; a run that wrote nothing is thrown away. "
    "Never answer with a plan, and never stop to ask questions.\n"
    "2. Read only what you need. Read big files in pieces with read_file offset. You have 40 turns and 4 tool calls per turn, "
    "so spend at most 6 turns reading, then start writing.\n"
    "3. Write files EARLY and SMALL. One reply is capped at 16K tokens: a write_file with more than about 250 lines is cut off "
    "and LOST. Put big content in several files of at most ~250 lines each, one write_file per file.\n"
    "4. As soon as the files exist, call run_check. It runs the real gate. Read the FIRST error line, fix exactly that, "
    "call run_check again. Repeat until it passes.\n"
    "5. When run_check passes, do not stop yet. Use turns 15 to 30 for a depth pass: re-read the spec and every file you wrote, "
    "list the spec operations whose behaviour is still not tested, add tests for them (error responses, optional parameters, "
    "empty and oversized inputs), and read the reference package named in the spec folder if it helps you match its style. "
    "Spend tokens only where they make the package more correct or better tested; never pad, repeat yourself, or re-read "
    "files you already hold. Run run_check again after every change. Always be finished by turn 30, because a run that goes "
    "past 40 turns is thrown away.\n"
    "6. Finish with ONE short sentence and no tool call, and only when the last run_check passed.\n"
)

_GATE_RULES = (
    "THE GATE REJECTS (it scans every .ts file in src/, test/ and bench/, including strings and comments):\n"
    "- the words TODO, FIXME, XXX, HACK, or the phrase 'not implemented' (do not use XXX as sample data either);\n"
    "- `: any`, `as any`, `<any>`, `any[]` (use unknown, Record<string, unknown>, or `as unknown as T`);\n"
    "- @ts-ignore, @ts-expect-error, @ts-nocheck, eslint-disable, test.skip / it.skip / describe.skip / .todo, "
    "or a line that is only `...`.\n"
    "It also needs: tsc --noEmit (strict) passes; bun test has zero failures and zero skips; "
    "src/client.ts imports only relative files or @factory/core; every (METHOD, path) of the spec is in BOTH SDK_ENDPOINTS "
    "(src/client.ts) and MCP_TOOLS (src/mcp.ts, each with a Zod inputSchema that has safeParse, and a real handler); "
    "the minified gzipped client bundle is under 15360 bytes; and the diff has real code changes, not only comments.\n"
)

_BIG_SPEC = (
    "THIS SPEC IS LARGE ({kb} KB). Do not write one method per endpoint by hand. Build ONE generic request function and describe "
    "every endpoint as one short row (method, path, operationId) in a table. Split the table over several small files "
    "(for example src/endpoints/part-1.ts, part-2.ts ...) of at most ~150 rows each, and build SDK_ENDPOINTS and MCP_TOOLS "
    "from that table with a loop. Generate each tool's Zod schema from the row's path parameters, so the schemas are real "
    "without being typed out by hand. Table-driven code is also what keeps the bundle small.\n"
)

_PLAYBOOK = {
    "sdk-mcp": (
        "Order of work: package.json, tsconfig.json, src/client.ts, src/mcp.ts, src/index.ts, then test/sdk.test.ts (at least 5 "
        "tests that start a local mock server with Bun.serve on port 0, so no fake fetch typing is needed), then run_check."
    ),
    "chaos-tests": (
        "The gate wants at least 25 passing tests AND more tests than before. Use a local Bun.serve mock whose behaviour changes "
        "per request (429 with Retry-After, 502/503/504, a hang for the timeout, malformed JSON, empty 204). Fix real bugs in src/ "
        "when a test exposes one; never weaken a test to make it pass. Also add bench/bench.ts that runs at least 10000 dispatches "
        "and prints, as its LAST line, JSON like {\"opsPerSec\": 123456, \"iterations\": 10000}."
    ),
    "redteam": (
        "The gate wants a file named test/redteam.test.ts (the name must contain 'redteam') with at least 6 NEW passing tests, "
        "and every older test must still pass. To feed bad input without @ts-expect-error or `as any`, build it with JSON.parse "
        "(for example JSON.parse('{\"__proto__\":{\"x\":1}}')) or `value as unknown as ExpectedType`. Each test should show the "
        "attack being REFUSED or neutralised: assert on the thrown error or the sanitised request, and fix src/ first when the "
        "attack currently works. Error messages must never contain the token."
    ),
    "bundle-opt": (
        "The gate measures the minified, gzipped bundle of src/client.ts with esbuild and wants at least 5% less than HEAD, with no "
        "fewer tests. Comments and whitespace are removed by minification, so removing them gains nothing. Real savings come from "
        "a table of short rows instead of one method per endpoint, one shared request function, shorter repeated strings, and "
        "removing unused helpers. Make the biggest structural change first, run_check, read the before/after bytes it reports, "
        "then trim."
    ),
    "sub5kb": (
        "The gate wants the minified gzipped client bundle under 5120 bytes AND at least 5% smaller than HEAD, with no fewer tests. "
        "Comments are free (stripped). Aim at structure, not micro-trimming: keep each endpoint as one compact string such as "
        "'GET /pets/{id}', derive names from it, build request functions lazily, and keep Zod out of client.ts. After each "
        "run_check read the reported size and, if it is far above the limit, restructure instead of shaving characters."
    ),
    "bench-5x": (
        "The gate runs bench/bench.ts and wants its last stdout line to be JSON {\"opsPerSec\": N, \"iterations\": M} with M at "
        "least 10000, and at least 5.0x the ops/sec of HEAD (50,000 ops/sec if HEAD had no benchmark). Do NOT change what "
        "bench/bench.ts measures: make the code in src/ faster (precompiled URL templates and header objects, no per-call "
        "allocation or regex, a Map lookup instead of a scan, validators built once)."
    ),
    "loc-purge": (
        "The gate wants at least 50% fewer non-blank, non-comment source lines in packages/<slug>/src than HEAD, at least one "
        "import from @factory/core in src/, and no fewer tests. Move shared request, retry and schema helpers into "
        "your own packages/core/src/kits folder first (see SHARED CODE RULE), "
        "then delete the duplicated code from the package."
    ),
}


def _spec_bytes(spec_rel: str) -> int:
    path = Path(__file__).resolve().parent.parent / spec_rel
    try:
        return path.stat().st_size
    except OSError:
        return 0


def worker_brief(spec_rel: str, milestone: str) -> str:
    """The standing instructions appended to every package ticket (see the comment block above)."""
    parts = [_WORKFLOW, _GATE_RULES]
    size = _spec_bytes(spec_rel)
    if size >= BIG_SPEC_BYTES:
        parts.append(_BIG_SPEC.format(kb=size // 1000))
    parts.append(_PLAYBOOK[milestone])
    parts.append("If you are shown an earlier failure, fix that exact reason first.")
    return "\n".join(parts)



def build_ticket(slug: str, spec_rel: str, milestone: str, wave: int, role: str, dep_id: str | None, round_num: int = 1) -> dict:
    suffix = "" if round_num == 1 else f"-r{round_num}"
    tid = f"{slug}-{milestone}{suffix}"
    verify = f"node scripts/verify_milestone.mjs --pkg {slug} --milestone {milestone} --spec {spec_rel}"

    anti_slop = worker_brief(spec_rel, milestone)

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
        kit = f"packages/core/src/kits/{slug}/"
        desc = (f"SHARED CODE RULE (overrides anything below): many agents run at once. Inside packages/core you may ONLY create or edit files under {kit} . "
                f'Import them as "@factory/core/kits/{slug}/<file>". You may import any existing @factory/core file, but do not edit it, index.ts or package.json.\n\n') + desc
        file_scope = [f"packages/{slug}/", kit]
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


def extract_slug_from_scope(ticket: dict) -> str | None:
    for scope in ticket.get("file_scope") or []:
        if scope.startswith("packages/") and scope != "packages/core/":
            return scope[len("packages/"):].strip("/")
    return None


def plan_next_tickets(
    root: Path,
    existing: list[dict],
    min_pending: int,
    batch_target: int,
    deep_ratio: float = 0.90,
) -> list[dict]:
    pending = sum(1 for t in existing if t.get("status", "todo") == "todo")
    if not NEW_WAVES_ENABLED or pending >= min_pending:
        return []

    need = max(min_pending, batch_target) - pending
    by_id = {t["id"]: t for t in existing}
    specs = discover_valid_specs(root)
    if not specs:
        return []

    # Track slugs that currently have an active (todo or in_progress) ticket so
    # we never queue two simultaneous tickets touching the same package.
    active_slugs: set[str] = set()
    for t in existing:
        if t.get("status") in ("todo", "in_progress"):
            s = extract_slug_from_scope(t)
            if s:
                active_slugs.add(s)

    planned: list[dict] = []
    planned_ids: set[str] = set()

    def known(tid: str) -> bool:
        return tid in by_id or tid in planned_ids

    def is_done(tid: str) -> bool:
        t = by_id.get(tid)
        return bool(t and t.get("status") == "done")

    # Collect already-passing sdk-mcp packages sorted by client.ts size descending
    # so the deepest, most complex SDKs get hardened & optimized first!
    eligible_pkgs: list[tuple[int, str, str]] = []
    for slug, spec_rel in specs:
        if not is_done(f"{slug}-sdk-mcp"):
            continue
        if slug in active_slugs:
            continue
        client_p = root / "packages" / slug / "src" / "client.ts"
        if not client_p.exists():
            continue
        try:
            sz = client_p.stat().st_size
        except OSError:
            continue
        eligible_pkgs.append((sz, slug, spec_rel))
    eligible_pkgs.sort(key=lambda x: x[0], reverse=True)

    deep_budget = int(round(need * max(0.0, min(1.0, deep_ratio))))
    if not eligible_pkgs:
        deep_budget = 0

    # Priority 1: Deep optimization waves on existing passing packages.
    # Allocate per-wave quotas according to DEEP_WAVES weights across rounds 1..5.
    if deep_budget > 0:
        total_weight = sum(w for _, _, _, w in DEEP_WAVES)
        wave_targets = {}
        assigned = 0
        for milestone, _wave, _role, weight in DEEP_WAVES:
            q = max(1, int(deep_budget * weight / total_weight))
            wave_targets[milestone] = q
            assigned += q
        # Trim any rounding overshoot from largest bucket
        if assigned > deep_budget:
            wave_targets["redteam"] = max(1, wave_targets["redteam"] - (assigned - deep_budget))

        # Round-robin pick across waves so the queued batch has a rich interleaved mix
        # (prevents 30 loc-purge tickets sitting together).
        wave_counts = collections.Counter()
        round_num = 1
        while len(planned) < deep_budget and round_num <= 5:
            progressed = False
            for milestone, base_wave, role, _weight in DEEP_WAVES:
                if len(planned) >= deep_budget:
                    break
                if wave_counts[milestone] >= wave_targets[milestone]:
                    continue
                wave_num = base_wave + (round_num - 1) * len(DEEP_WAVES)
                suffix = "" if round_num == 1 else f"-r{round_num}"

                for sz, slug, spec_rel in eligible_pkgs:
                    if slug in active_slugs:
                        continue
                    tid = f"{slug}-{milestone}{suffix}"
                    if known(tid):
                        continue
                    # Milestone-specific eligibility for high pass rate & deep impact:
                    if milestone == "loc-purge" and sz < 6000:
                        continue
                    if milestone == "bench-5x":
                        # Prefer packages that already have bench/bench.ts from chaos-tests
                        if not (root / "packages" / slug / "bench" / "bench.ts").exists():
                            continue
                    if milestone == "sub5kb" and sz < 4500:
                        continue

                    dep_id = f"{slug}-sdk-mcp"
                    if round_num > 1:
                        prev_suffix = "" if round_num == 2 else f"-r{round_num - 1}"
                        prev_tid = f"{slug}-{milestone}{prev_suffix}"
                        if not is_done(prev_tid):
                            continue
                        dep_id = prev_tid

                    t = build_ticket(slug, spec_rel, milestone, wave_num, role, dep_id, round_num=round_num)
                    planned.append(t)
                    planned_ids.add(tid)
                    active_slugs.add(slug)
                    wave_counts[milestone] += 1
                    progressed = True
                    break  # advance to next wave for smooth interleaving

            if not progressed:
                # If any wave exhausted its candidates (e.g. bench-5x before chaos-tests finish),
                # spill remaining deep_budget into redteam / sub5kb / chaos-tests / bundle-opt.
                fallback_added = False
                for milestone, base_wave, role in [
                    ("redteam", 7, "qa"),
                    ("sub5kb", 5, "dev"),
                    ("chaos-tests", 2, "qa"),
                    ("bundle-opt", 3, "dev"),
                ]:
                    if len(planned) >= deep_budget:
                        break
                    wave_num = base_wave + (round_num - 1) * len(DEEP_WAVES)
                    suffix = "" if round_num == 1 else f"-r{round_num}"
                    for sz, slug, spec_rel in eligible_pkgs:
                        if len(planned) >= deep_budget:
                            break
                        if slug in active_slugs:
                            continue
                        tid = f"{slug}-{milestone}{suffix}"
                        if known(tid):
                            continue
                        dep_id = f"{slug}-sdk-mcp"
                        if round_num > 1:
                            prev_suffix = "" if round_num == 2 else f"-r{round_num - 1}"
                            prev_tid = f"{slug}-{milestone}{prev_suffix}"
                            if not is_done(prev_tid):
                                continue
                            dep_id = prev_tid
                        t = build_ticket(slug, spec_rel, milestone, wave_num, role, dep_id, round_num=round_num)
                        planned.append(t)
                        planned_ids.add(tid)
                        active_slugs.add(slug)
                        fallback_added = True
                        break
                if not fallback_added:
                    round_num += 1

    # Priority 2: Remaining share continues Wave 1 (sdk-mcp) breadth across remaining specs.
    for slug, spec_rel in specs:
        if len(planned) >= need:
            break
        if slug in active_slugs:
            continue
        tid = f"{slug}-sdk-mcp"
        if known(tid):
            continue
        t = build_ticket(slug, spec_rel, "sdk-mcp", 1, "dev", None, round_num=1)
        planned.append(t)
        planned_ids.add(tid)
        active_slugs.add(slug)

    return planned


# ===========================================================================
# Final Polish & Docs Wave
# ===========================================================================
# What this section does, in plain words:
#   * Before --polish-at the feeder behaves exactly as before (it keeps queueing SDK waves).
#   * From --polish-at until --hard-stop it queues ONLY documentation work. Workers that are
#     already busy finish what they are doing; waiting wave tickets are parked, not deleted.
#   * After --hard-stop it queues nothing at all.
# Every clock time here is US Eastern time (EST in winter).

OWNER_TZ = ZoneInfo("America/New_York")
DOCS_PREFIX = "docs-"
# Owner, Sat 2026-12-12: finish every open ticket first, then run the final polish. Was 16:00.
DEFAULT_POLISH_AT = "2026-12-12 17:00"
# False stops new optimization waves, so the open tickets can actually run out.
NEW_WAVES_ENABLED = False
DEFAULT_HARD_STOP = "2026-12-12 19:00"
CHUNK_SIZE = 50
STAMP_MINUTES_BEFORE_STOP = (45, 25, 10)  # when the README receipt block is refreshed
DEFERRED_NOTE = "deferred: the Final Polish and Docs phase began, so this wave ticket was never started"
VALID_STATUSES = {"todo", "in_progress", "done", "blocked"}
REWRITE_ATTEMPTS = 10
REWRITE_SETTLE_SECONDS = 1.5  # how long we wait for an Atrui write that was already under way
_SCOPE_CHARS = re.compile(r"^[A-Za-z0-9._/@+-]+$")


def parse_eastern(text: str) -> datetime:
    """'2026-12-12 16:00' (or with :SS) read as Eastern time."""
    text = text.strip()
    fmt = "%Y-%m-%d %H:%M:%S" if text.count(":") == 2 else "%Y-%m-%d %H:%M"
    return datetime.strptime(text, fmt).replace(tzinfo=OWNER_TZ)


def eastern_label(moment: datetime) -> str:
    return moment.astimezone(OWNER_TZ).strftime("%a %Y-%m-%d %I:%M %p %Z")


def phase_at(now: datetime, polish_at: datetime, hard_stop: datetime) -> str:
    if now >= hard_stop:
        return "stopped"
    return "polish" if now >= polish_at else "waves"


def valid_scope_path(entry: str) -> bool:
    """Exact port of Atrui's ValidScopePath. One bad entry makes Atrui reject the WHOLE board."""
    if not entry or entry[0] in "/-" or ".." in entry or not _SCOPE_CHARS.match(entry):
        return False
    trimmed = entry[:-1] if entry.endswith("/") else entry
    return bool(trimmed) and all(seg not in ("", ".", "..") for seg in trimmed.split("/"))


def board_problems(tickets: list[dict]) -> list[str]:
    """Port of Atrui's validateTickets, so we never write a board Atrui would refuse to read."""
    problems, ids = [], set()
    for i, t in enumerate(tickets, 1):
        tid = t.get("id")
        if not tid:
            problems.append(f"ticket #{i} has no id")
            continue
        if tid in ids:
            problems.append(f"duplicate ticket id {tid!r}")
        ids.add(tid)
        if not str(t.get("title", "")).strip() or not str(t.get("role", "")).strip():
            problems.append(f"ticket {tid} needs a title and a role")
        if not t.get("file_scope"):
            problems.append(f"ticket {tid} needs a file_scope")
        if t.get("status", "todo") not in VALID_STATUSES:
            problems.append(f"ticket {tid} has invalid status {t.get('status')!r}")
        for entry in t.get("file_scope") or []:
            if not valid_scope_path(entry):
                problems.append(f"ticket {tid} has invalid file_scope entry {entry!r}")
    for t in tickets:
        for dep in t.get("depends_on") or []:
            if dep not in ids:
                problems.append(f"ticket {t.get('id')} depends on unknown ticket {dep!r}")
    return problems


def rewrite_tickets(root: Path, tasks_path: Path, mutate, dry_run: bool = False):
    """Changes the board safely while Atrui is also writing to it.

    Atrui keeps no cross-process lock and rewrites the whole file for every ticket update. Two things
    can therefore go wrong, and both are handled here:
      1. Atrui writes while we are preparing our version. We notice (the file changed) and start over.
      2. Atrui is already halfway through an update at the moment we swap our file in, and then saves
         its OLDER copy over ours. We cannot see that happen, so after every swap we wait for in-flight
         writes to settle, read the board again, and check that every ticket we added is still there
         and every ticket we parked is still parked. If anything was lost we simply do it again.
    `mutate(tickets)` returns (new_tickets_or_None, info); None means "nothing to change".
    """
    lock_dir = root / ".atrui"
    lock_dir.mkdir(parents=True, exist_ok=True)
    with (lock_dir / "wave_feeder.lock").open("a+") as lf:
        fcntl.flock(lf.fileno(), fcntl.LOCK_EX)
        try:
            for attempt in range(1, REWRITE_ATTEMPTS + 1):
                before = tasks_path.stat()
                tickets = load_tickets(tasks_path)
                was = {t["id"]: t.get("status", "todo") for t in tickets}
                new_tickets, info = mutate(tickets)
                if new_tickets is None:
                    return info
                problems = board_problems(new_tickets)
                if problems:
                    raise RuntimeError("refusing to write an invalid board: " + "; ".join(problems[:5]))
                if dry_run:
                    return info
                added = {t["id"] for t in new_tickets} - set(was)
                parked = {t["id"] for t in new_tickets if t["id"] in was and t.get("status", "todo") != was[t["id"]]}

                tmp = tasks_path.with_suffix(".feeder.tmp")
                with tmp.open("w", encoding="utf-8") as f:
                    f.write("".join(json.dumps(t, separators=(",", ":")) + "\n" for t in new_tickets))
                    f.flush()
                    os.fsync(f.fileno())
                after = tasks_path.stat()
                if (before.st_ino, before.st_mtime_ns, before.st_size) != (after.st_ino, after.st_mtime_ns, after.st_size):
                    tmp.unlink(missing_ok=True)  # Atrui wrote in between; try again on fresh data
                    time.sleep(0.2)
                    continue
                os.replace(tmp, tasks_path)

                time.sleep(REWRITE_SETTLE_SECONDS)  # let any write Atrui had already started finish
                now_status = {t["id"]: t.get("status", "todo") for t in load_tickets(tasks_path)}
                lost = [i for i in added if i not in now_status] + [i for i in parked if now_status.get(i) == was[i]]
                if not lost:
                    return info
                print(f"[wave_feeder] board update #{attempt}: Atrui overwrote {len(lost)} change(s); retrying", flush=True)
            raise RuntimeError("could not update TASKS.jsonl: Atrui kept overwriting the change")
        finally:
            fcntl.flock(lf.fileno(), fcntl.LOCK_UN)


# ---- documentation tickets -------------------------------------------------
def _gate_footer(root: Path) -> str:
    return (
        " HOW TO WORK: your first reply must be a tool call (a reply without one ends the run, and a run that wrote nothing is thrown away). "
        "Read what you need, write the file early, then call run_check, read the first error it prints, fix exactly that and call run_check again "
        "until it passes. Only then finish, with one short sentence and no tool call. You cannot run shell commands yourself; run_check is how "
        "the real gate runs. A reply is capped at about 16K tokens, so keep each file you write in one piece under roughly 250 lines. "
        "QUALITY BAR: this is the public face of the project, so it must read as if one careful editor wrote it: consistent headings, "
        "plain words, short sentences, every claim checked against a file you actually read, no filler and no repetition. "
        "Write for everyone, not only developers: plain words, short sentences, and explain each technical term the first time you use it. "
        "No placeholder text (TODO, FIXME, TBD, lorem ipsum). Use only facts you can see in this repository or in the live "
        f"telemetry file {root}/TELEMETRY.json; never invent numbers."
    )


def _docs_ticket(tid: str, title: str, desc: str, scope: list[str], cmd: str, depends: list[str] | None = None) -> dict:
    ticket = {
        "id": tid,
        "title": title,
        "description": desc,
        "role": "dev",
        "status": "todo",
        "file_scope": scope,
        "acceptance_cmd": cmd,
        "attempts": 0,
        "wave": 90,
    }
    if depends:
        ticket["depends_on"] = depends
    return ticket


def root_doc_tickets(root: Path) -> list[dict]:
    s = f'python3 "{root}/scripts'
    verify = lambda target: f'{s}/verify_docs.py" --root . --target {target}'  # noqa: E731
    footer = _gate_footer(root)
    return [
        _docs_ticket(
            "docs-root-readme",
            "Polish the root README.md: Orchid branding and the 5 / 50 / 5 receipt block",
            "Rewrite README.md at the repository root into the front page of the finished Orchid project. Read SPEC.md, "
            f"{root}/TELEMETRY.json and the packages/ folder first. Required: (1) a title '# Orchid', a one-line tagline and a short "
            "plain-language paragraph that says what Orchid is and who it is for. (2) At least these ## sections: What Orchid makes; "
            "How it works (tickets, workers, acceptance gates, verified commits, in plain words); What is inside a package; "
            "The 5 / 50 / 5 Factory Receipt; Try it yourself (only commands that really work, taken from SPEC.md and package.json files); "
            "Repository map; For AI assistants (link AGENTS.md, llms.txt and CATALOG.md); Quality rules. "
            "(3) Under the heading '## The 5 / 50 / 5 Factory Receipt' put exactly one block: a line '<!-- RECEIPT:START -->', one sentence "
            "'The final receipt is inserted automatically shortly before the hard stop.', then a line '<!-- RECEIPT:END -->'. "
            "Do not type receipt numbers yourself; a script fills that block in. Briefly explain in plain words what 5 / 50 / 5 means "
            "(5,000 dollars of shadow compute, 50 billion tokens, 5,000 verified commits) and link to docs/FACTORY_RECEIPT.md, the file the final "
            "receipt is saved to. "
            "(4) Do not state package or commit counts in prose, because they change every minute; say 'thousands' or point to the receipt. "
            "Brand voice: the name is Orchid, calm and confident, no emoji, no hype words." + footer,
            ["README.md"],
            verify("readme"),
        ),
        _docs_ticket(
            "docs-root-agents",
            "Write AGENTS.md: a guide for AI coding agents working in Orchid",
            "Create AGENTS.md at the repository root for AI coding agents that open this repository cold. Read SPEC.md and "
            "scripts/verify_milestone.mjs. Required sections (use these words in the headings): Project overview; Repository layout; "
            "Commands you can run; Conventions and quality rules; How to verify your work; How to add or change a package; How the "
            "documentation is organised (each package has README.md and SKILL.md; the marker comments '<!-- orchid-docs: baseline -->' "
            "and '<!-- orchid-docs: polished -->' show how far a package's docs have been checked); What never to do (no secrets or "
            ".env / keys.env content in commits, no placeholder code, no stubs). List only commands you confirmed exist. At least 2,000 characters."
            + footer,
            ["AGENTS.md"],
            verify("agents"),
        ),
        _docs_ticket(
            "docs-root-llms",
            "Write llms.txt: the AI-discovery index for Orchid",
            "Create llms.txt at the repository root following the llmstxt.org format: first line '# Orchid'; a blockquote line starting "
            "'> ' with a one-sentence summary; a short plain paragraph; then ## sections 'Docs', 'Packages', 'Quality and receipts' and "
            "'Optional'. Every entry is written '- [Name](https://github.com/koryei/Orchid/blob/main/PATH): one-line note' where PATH is a real "
            "file or folder in this repository. Include at least 8 entries covering README.md, AGENTS.md, CATALOG.md, SPEC.md, "
            "docs/FACTORY_RECEIPT.md, catalog/page-001.md, scripts/verify_milestone.mjs and three real package folders (use /tree/main/ for folders)."
            + footer,
            ["llms.txt"],
            verify("llms"),
        ),
        _docs_ticket(
            "docs-root-catalog",
            "Generate CATALOG.md and the catalog pages",
            "CATALOG.md and catalog/page-NNN.md are generated from the OpenAPI documents by a script, and you cannot run scripts. "
            "The acceptance_cmd runs the generator and then the checker, so your only job is to call run_check ONCE and read the result. "
            "Do not write these files by hand. If the check reports a problem, report it in your closing sentence." + footer,
            ["CATALOG.md", "catalog/"],
            f'{s}/gen_package_docs.py" --root . --catalog --index-file "{root}/.atrui/docs_index.json" && {verify("catalog")}',
        ),
    ]


def chunk_doc_ticket(root: Path, number: int, slugs: list[str]) -> dict:
    chunk_file = root / ".atrui" / "docs_chunks" / f"chunk-{number:04d}.txt"
    scope = [f"packages/{s}/{name}" for s in slugs for name in ("README.md", "SKILL.md")]
    return _docs_ticket(
        f"docs-pkg-chunk-{number:04d}",
        f"Write baseline README.md and SKILL.md for {len(slugs)} packages (batch {number})",
        "The baseline README.md and SKILL.md of each listed package are written straight from its OpenAPI document by a script (it never "
        "overwrites a file that already exists), and you cannot run scripts. The acceptance_cmd runs the script and then the checker, so your "
        "only job is to call run_check ONCE and read the result. Do not write these files by hand; if the check reports a problem, report it in "
        "your closing sentence." + _gate_footer(root),
        scope,
        f'python3 "{root}/scripts/gen_package_docs.py" --root . --pkgs-file "{chunk_file}" && '
        f'python3 "{root}/scripts/verify_docs.py" --root . --target packages --pkgs-file "{chunk_file}"',
    )


def polish_doc_ticket(root: Path, slug: str, spec_rel: str, chunk_id: str) -> dict:
    return _docs_ticket(
        f"docs-polish-{slug}",
        f"Verify and polish the docs of {slug}",
        f"Check and improve packages/{slug}/README.md and packages/{slug}/SKILL.md. Read {spec_rel}, packages/{slug}/src/client.ts, "
        f"src/mcp.ts and test/sdk.test.ts. (1) Fix anything in the two files that is not true of the code. (2) Add a '## Quick start' "
        "to README.md with a ```ts example that imports from the package's real exports and calls a real operation (every name must exist "
        "in src/client.ts). (3) In SKILL.md add concrete trigger phrases for when an AI assistant should use this package, drawn from the "
        "API's real operations. (4) Replace the marker '<!-- orchid-docs: baseline -->' in README.md with '<!-- orchid-docs: polished -->'. "
        "Edit nothing except these two files. If one of them is missing, the acceptance_cmd creates a baseline first, so call run_check "
        "once before you start editing." + _gate_footer(root),
        [f"packages/{slug}/README.md", f"packages/{slug}/SKILL.md"],
        f'python3 "{root}/scripts/gen_package_docs.py" --root . --pkgs {slug} && '
        f'python3 "{root}/scripts/verify_docs.py" --root . --target polished --pkg {slug}',
        depends=[chunk_id],
    )


def stamp_doc_ticket(root: Path, number: int) -> dict:
    return _docs_ticket(
        f"docs-receipt-stamp-{number}",
        f"Refresh the README receipt block (snapshot {number} of {len(STAMP_MINUTES_BEFORE_STOP)})",
        "A script re-measures the run and copies the 5 / 50 / 5 Factory Receipt into the marked block of README.md and into "
        "docs/FACTORY_RECEIPT.md. You cannot run scripts: the acceptance_cmd runs it and then the checker, so call run_check ONCE, read "
        "the result, and change nothing yourself.",
        ["README.md", "docs/FACTORY_RECEIPT.md"],
        f'python3 "{root}/scripts/stamp_receipt.py" --root . --refresh-dir "{root}" && '
        f'python3 "{root}/scripts/verify_docs.py" --root . --target receipt --max-age-min 25',
        depends=["docs-root-readme"],
    )


# ---- the phase itself ------------------------------------------------------
def documentable_slugs(root: Path) -> list[tuple[str, str]]:
    """(slug, spec path) for every package that has an SDK and a spec, and a scope Atrui will accept."""
    found = []
    for slug, spec_rel in discover_valid_specs(root):
        if not (root / "packages" / slug / "src" / "client.ts").is_file():
            continue
        if all(valid_scope_path(f"packages/{slug}/{name}") for name in ("README.md", "SKILL.md")):
            found.append((slug, spec_rel))
    return sorted(found)


def _state_path(root: Path) -> Path:
    return root / ".atrui" / "polish_phase.json"


def read_polish_state(root: Path) -> dict:
    try:
        return json.loads(_state_path(root).read_text())
    except (OSError, ValueError):
        return {}


def write_polish_state(root: Path, state: dict) -> None:
    path = _state_path(root)
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(state, indent=2) + "\n")
    tmp.replace(path)


def prepare_docs_plan(root: Path, dry_run: bool) -> dict:
    """Works out (once) which package goes in which batch and which order to polish them in."""
    plan_dir = root / ".atrui" / "docs_chunks"
    order_file = plan_dir / "polish_order.txt"
    packages = documentable_slugs(root)
    spec_of = dict(packages)
    slugs = [s for s, _ in packages]
    chunks = [slugs[i : i + CHUNK_SIZE] for i in range(0, len(slugs), CHUNK_SIZE)]
    chunk_of = {s: n for n, group in enumerate(chunks, 1) for s in group}

    def client_size(slug: str) -> int:
        try:
            return (root / "packages" / slug / "src" / "client.ts").stat().st_size
        except OSError:
            return 0

    # Largest, richest APIs first: they gain the most from a careful human-quality pass.
    order = sorted(slugs, key=lambda s: (-client_size(s), s))
    if not dry_run:
        plan_dir.mkdir(parents=True, exist_ok=True)
        for n, group in enumerate(chunks, 1):
            (plan_dir / f"chunk-{n:04d}.txt").write_text("\n".join(group) + "\n")
        order_file.write_text("\n".join(order) + "\n")
    return {"chunks": chunks, "chunk_of": chunk_of, "order": order, "spec_of": spec_of}


_PLAN_CACHE: dict[str, dict] = {}


def load_docs_plan(root: Path) -> dict | None:
    """Reads back the batches saved at the start of the phase, so a restarted feeder keeps the same batches."""
    plan_dir = root / ".atrui" / "docs_chunks"
    order_file = plan_dir / "polish_order.txt"
    if not order_file.is_file():
        return None
    chunks = [
        [ln.strip() for ln in f.read_text().splitlines() if ln.strip()]
        for f in sorted(plan_dir.glob("chunk-*.txt"))
    ]
    return {
        "chunks": chunks,
        "chunk_of": {s: n for n, group in enumerate(chunks, 1) for s in group},
        "order": [ln.strip() for ln in order_file.read_text().splitlines() if ln.strip()],
        "spec_of": dict(documentable_slugs(root)),
    }


def polish_cycle(root: Path, tasks_path: Path, now: datetime, hard_stop: datetime, args, dry_run: bool = False) -> dict:
    """One pass of the Final Polish phase. Safe to repeat: tickets already queued are never duplicated."""
    state = read_polish_state(root)
    key = str(root)
    if key not in _PLAN_CACHE:
        _PLAN_CACHE[key] = (load_docs_plan(root) if not dry_run else None) or prepare_docs_plan(root, dry_run)
    plan = _PLAN_CACHE[key]
    due_stamps = [n for n, m in enumerate(STAMP_MINUTES_BEFORE_STOP, 1) if now >= hard_stop - timedelta(minutes=m)]

    def mutate(tickets: list[dict]):
        info = collections.Counter()
        known = {t["id"] for t in tickets}
        changed = False

        # 1. Park every wave ticket that has not started (also catches wave tickets Atrui re-queues after a failure).
        for t in tickets:
            if t.get("status", "todo") == "todo" and not str(t.get("id", "")).startswith(DOCS_PREFIX):
                t["status"], t["note"] = "blocked", DEFERRED_NOTE
                info["deferred"] += 1
                changed = True

        tail: list[dict] = []

        # 2. Core documentation tickets (root files + one batch ticket per 50 packages), queued once.
        if not state.get("core_queued"):
            for t in root_doc_tickets(root):
                if t["id"] not in known:
                    tail.append(t)
                    info["root"] += 1
            for n, group in enumerate(plan["chunks"], 1):
                t = chunk_doc_ticket(root, n, group)
                if t["id"] not in known:
                    tail.append(t)
                    info["chunk"] += 1

        # 3. Keep a healthy supply of per-package polish tickets (largest APIs first).
        pending_docs = sum(1 for t in tickets if t.get("status", "todo") == "todo" and str(t.get("id", "")).startswith(DOCS_PREFIX))
        if pending_docs + len(tail) < args.docs_min_pending:
            room = args.docs_batch
            for slug in plan["order"]:
                if room <= 0:
                    break
                tid = f"{DOCS_PREFIX}polish-{slug}"
                if tid in known:
                    continue
                chunk_id = f"docs-pkg-chunk-{plan['chunk_of'][slug]:04d}"
                if chunk_id not in known and not any(t["id"] == chunk_id for t in tail):
                    continue
                tail.append(polish_doc_ticket(root, slug, plan["spec_of"][slug], chunk_id))
                info["polish"] += 1
                room -= 1

        # 4. Receipt refreshes jump the queue so they still run if the polish backlog is long.
        front: list[dict] = []
        for n in due_stamps:
            if f"docs-receipt-stamp-{n}" not in known:
                front.append(stamp_doc_ticket(root, n))
                info["stamp"] += 1

        if not (changed or tail or front):
            return None, info
        new_tickets = list(tickets)
        if front:
            first_todo = next((i for i, t in enumerate(new_tickets) if t.get("status", "todo") == "todo"), len(new_tickets))
            new_tickets[first_todo:first_todo] = front
        return new_tickets + tail, info

    info = rewrite_tickets(root, tasks_path, mutate, dry_run=dry_run)
    if not dry_run and (info or not state.get("core_queued")):
        state.setdefault("started_at_est", eastern_label(now))
        state["core_queued"] = True
        state["deferred_total"] = state.get("deferred_total", 0) + info.get("deferred", 0)
        state["polish_queued_total"] = state.get("polish_queued_total", 0) + info.get("polish", 0)
        state["stamps_queued"] = sorted(set(state.get("stamps_queued", [])) | set(due_stamps))
        state["updated_est"] = eastern_label(now)
        write_polish_state(root, state)
    return dict(info or {})


def main() -> int:
    parser = argparse.ArgumentParser(description="Orchid deep-optimization & wave queue feeder daemon")
    parser.add_argument("--dir", default=".", help="Repository root")
    parser.add_argument("--min-pending", type=int, default=100, help="Refill when todo count drops below this")
    parser.add_argument("--batch-target", type=int, default=180, help="Target pending todo count after refill")
    parser.add_argument("--deep-ratio", type=float, default=0.90, help="Fraction of batch dedicated to deep optimization waves")
    parser.add_argument("--interval", type=float, default=10.0, help="Poll interval in seconds")
    parser.add_argument("--once", action="store_true", help="Run a single planning pass and exit")
    parser.add_argument("--polish-at", default=DEFAULT_POLISH_AT, help="Eastern time the Final Polish & Docs phase begins")
    parser.add_argument("--hard-stop", default=DEFAULT_HARD_STOP, help="Eastern time the run ends; nothing is queued after it")
    parser.add_argument("--docs-min-pending", type=int, default=80, help="Polish phase: refill docs tickets below this many waiting")
    parser.add_argument("--docs-batch", type=int, default=120, help="Polish phase: docs tickets added per refill")
    parser.add_argument("--now", default="", help="TESTING ONLY: pretend it is this Eastern time (YYYY-MM-DD HH:MM[:SS])")
    parser.add_argument("--dry-run", action="store_true", help="Polish phase: report what would change, write nothing")
    args = parser.parse_args()

    signal.signal(signal.SIGTERM, _handle_signal)
    signal.signal(signal.SIGINT, _handle_signal)

    root = Path(args.dir).resolve()
    tasks_path = root / "swarm" / "TASKS.jsonl"
    tasks_path.parent.mkdir(parents=True, exist_ok=True)

    print(
        f"[wave_feeder] started | dir={root} | min_pending={args.min_pending} "
        f"| batch_target={args.batch_target} | deep_ratio={args.deep_ratio:.2f}",
        flush=True,
    )

    polish_at, hard_stop = parse_eastern(args.polish_at), parse_eastern(args.hard_stop)
    fixed_now = parse_eastern(args.now) if args.now else None
    print(
        f"[wave_feeder] schedule: Final Polish & Docs begins {eastern_label(polish_at)}; hard stop {eastern_label(hard_stop)}",
        flush=True,
    )
    last_phase = None

    while not STOP:
        try:
            now = fixed_now or datetime.now(OWNER_TZ)
            phase = phase_at(now, polish_at, hard_stop)
            if phase != last_phase:
                print(f"[wave_feeder] phase -> {phase.upper()} at {eastern_label(now)}", flush=True)
                last_phase = phase
            if phase == "polish":
                done = polish_cycle(root, tasks_path, now, hard_stop, args, dry_run=args.dry_run)
                if done:
                    print(f"[wave_feeder] polish: {dict(done)}{' (dry run)' if args.dry_run else ''}", flush=True)
            # Waves are only planned before the polish phase starts; afterwards nothing new is queued.
            existing = load_tickets(tasks_path) if phase == "waves" else []
            planned = (
                plan_next_tickets(
                    root,
                    existing,
                    min_pending=args.min_pending,
                    batch_target=args.batch_target,
                    deep_ratio=args.deep_ratio,
                )
                if phase == "waves"
                else []
            )
            if planned:
                added = append_tickets_safely(root, tasks_path, planned)
                if added > 0:
                    by_wave = collections.Counter(
                        re.sub(r"-r\d+$", "", t["id"]).split("-")[-1] if "-" in t["id"] else "?"
                        for t in planned[:added]
                    )
                    # Better milestone summary from acceptance_cmd
                    ms_cnt = collections.Counter()
                    for t in planned[:added]:
                        m = re.search(r"--milestone\s+(\S+)", t.get("acceptance_cmd", ""))
                        ms_cnt[m.group(1) if m else "?"] += 1
                    print(
                        f"[wave_feeder] appended {added} tickets -> {dict(ms_cnt)}",
                        flush=True,
                    )
        except Exception as exc:
            print(f"[wave_feeder] ERROR: {exc}", file=sys.stderr, flush=True)

        if args.once:
            break
        for _ in range(int(max(1, args.interval * 2))):
            if STOP:
                break
            time.sleep(0.5)

    return 0


if __name__ == "__main__":
    raise SystemExit(main())

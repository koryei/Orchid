---
title: "Run tooling"
description: "A reference to the scripts under scripts/ and to receipt.py: what each one does, how to run it, and what it reads and writes."
---

This page describes the scripts that ran, checked and documented the Orchid run. Every command is run from the repository root unless its section says otherwise. The code and the documents in this repository were produced by AI agents and checked by machines; not all of it was reviewed by a person. Read a script before you rely on it.

For the final run numbers see [the factory receipt](docs/FACTORY_RECEIPT.md). For the folder layout see [the repository map](docs/REPO_MAP.md).

## `scripts/wave_feeder.py`

**What it does.** Keeps `swarm/TASKS.jsonl` filled with work. Before the Final Polish and Docs phase it plans package waves: `sdk-mcp` for new packages, and deep waves (`redteam`, `sub5kb`, `chaos-tests`, `loc-purge`, `bundle-opt`, `bench-5x`) for packages that already passed `sdk-mcp`. After the polish time it stops planning waves, parks waiting wave tickets as `blocked`, and queues documentation tickets instead.

**How to run it.** From the repository root:

```bash
python3 scripts/wave_feeder.py --dir . --min-pending 100 --batch-target 160 --once
```

Useful options are `--deep-ratio` (default `0.90`), `--interval` (default `10`), `--polish-at` (default `2026-12-12 17:00` Eastern), `--hard-stop` (default `2026-12-12 19:00` Eastern), `--docs-min-pending` (default `80`), `--docs-batch` (default `120`), `--now` (testing only) and `--dry-run`. The watchdog normally runs it without `--once`.

**Reads and writes.** It reads the OpenAPI files in `specs/valid/`, the ticket board, package `src/client.ts` sizes, and its saved documentation plan under `.atrui/docs_chunks/`. It writes the board through a file lock (`.atrui/wave_feeder.lock`) and an atomic replace, then checks that Atrui did not overwrite the change. In the polish phase it also writes `.atrui/polish_phase.json`. Batches are 50 packages. It queues the root documentation tickets, one baseline batch ticket per 50 packages, per-package polish tickets (largest client first), and receipt stamps 45, 25 and 10 minutes before the hard stop. Nothing is queued after the hard stop.

## `scripts/queue_health_ticket.py`

**What it does.** Puts the hourly health-report ticket on Atrui's board. It keeps at most one health ticket open, so a slow hour does not build a backlog, and it stops by itself after `--until`.

**How to run it.** From cron at the top of an hour, or by hand:

```bash
python3 scripts/queue_health_ticket.py --root . --dry-run
```

`--until` defaults to `2026-12-12 19:30` Eastern.

**Reads and writes.** It reads `swarm/TASKS.jsonl` and imports the board helpers from `wave_feeder.py`. With no `--dry-run` it appends one ticket named `docs-health-YYYYMMDD-HH` to the end of the board. Appending matters: a running Atrui notices appended tickets, but a ticket inserted in the middle is only seen after a restart. The ticket's acceptance command runs `scripts/health_report.py --write --verify` on `docs/health/<ticket>.md`.

## `scripts/watchdog.py`

**What it does.** The long-running self-healing watchdog for the `orchid` tmux session. It restarts the Atrui builder, the feeder, the sidecar burner, the receipt daemon, the auto-pusher, the public proxy and the tunnel when one stops. It probes Atrui's status endpoint and restarts Atrui after four failed probes or a stalled log. It also measures the sidecar against minimum floors, restarts a wedged sidecar, requeues transiently blocked tickets, rotates oversized logs, and prunes stale worktrees.

**How to run it.** Normally started by `scripts/ensure_watchdog.sh` or `./launch.sh`. Directly:

```bash
python3 scripts/watchdog.py --dir .
```

Options include `--interval` (default `15`), `--workers` (default `30`), `--sidecar-per-key` (default `7`), `--sidecar-rpm` (default `2600`), `--cooldown` (default `10s`), `--sidecar-min-per-key`, `--floor-tps` (default `230000`), `--floor-usd-hr` (default `95`), `--floor-window` (default `300`) and `--max-turns` (default `80`).

**Reads and writes.** It reads the tmux window list, process command lines, Atrui logs, `swarm/TASKS.jsonl`, `.atrui/sidecar_state.json`, `.atrui/sidecar_config.json`, the Atrui databases and the status endpoint. It writes `.atrui/watchdog_state.json`, `.atrui/sidecar_limit.json`, `.atrui/floor_status.json` and `.atrui/floor_history.csv`, and it starts or restarts tmux windows. The floor monitor is the part that checks the sidecar's real token rate and shadow spend against the configured minimums. Its 429 traffic cop is deliberately held back from slowing the sidecar below the floor.

## `scripts/ensure_watchdog.sh`

**What it does.** A small Bash entry point for cron and boot. It starts the watchdog, and through it the rest of the stack, if the watchdog is not already running.

**How to run it.**

```bash
bash scripts/ensure_watchdog.sh
```

**Reads and writes.** It reads the process list and the tmux session list. It starts a `watchdog` window in the `orchid` session when needed. It matches the watchdog's own Python command line, not just the script name, because the tmux server's command line can contain the same words and make a dead watchdog look alive.

## `scripts/auto_push.py`

**What it does.** A background git auto-pusher. It watches `refs/heads/main` against `refs/remotes/origin/main` and pushes new commits. When the backlog is larger than `--chunk-size`, it pushes in chunks so a large pack does not hit a server limit or timeout. Before pushing it searches the outgoing diff for real secret values and stops if it finds one.

**How to run it.**

```bash
python3 scripts/auto_push.py --dir . --once
```

Without `--once` it runs as a daemon. Options are `--remote` (default `origin`), `--branch` (default `main`), `--interval` (default `15`), `--timeout` (default `180`) and `--chunk-size` (default `250`).

**Reads and writes.** It reads git refs and the diff, and it reads real key values from `.env`, `keys.env` and `.atrui/public_viewer_token` only to search for them. It never prints those values. It takes an exclusive lock at `.atrui/git_push.lock` and pushes to the remote. A blocked push is logged as `SECURITY ABORT`.

## `scripts/clean_worktrees.py`

**What it does.** Clears leftover Atrui worktrees. Atrui gives each ticket a private copy of the repository, and a restart while a copy is being made can leave a locked, half-made record behind. The script never touches a ticket that is `in_progress`, or a folder a running process is using.

**How to run it.**

```bash
python3 scripts/clean_worktrees.py           # show what would be removed
python3 scripts/clean_worktrees.py --apply   # remove it
```

**Reads and writes.** It reads `git worktree list`, `swarm/TASKS.jsonl`, process working directories and process arguments. With `--apply` it saves unfinished edits as `.atrui/backups/worktree_cleanup/<ticket>.patch`, removes the worktree, deletes the `atrui/<ticket>` branch only if `main` already contains it, runs `git worktree prune`, and writes `.atrui/worktree_cleanup.log`.

## `scripts/verify_milestone.mjs`

**What it does.** The acceptance gate for package work. A package ticket passes only when this command exits 0. The gate is stricter at each wave, and a later wave only runs on a package that passed the earlier ones.

**How to run it.**

```bash
node scripts/verify_milestone.mjs --pkg <slug> --milestone <wave> --spec specs/valid/<slug>.json
```

`--spec` is optional because the gate reads `specs/valid/<slug>.json` by default. The waves are `sdk-mcp`, `chaos-tests`, `bundle-opt`, `loc-purge`, `sub5kb`, `bench-5x` and `redteam`.

**Reads and writes.** It reads the package, its OpenAPI document and the strict TypeScript settings in `tsconfig.base.json`. It rejects placeholders and stub text, loose `any` types, compiler or linter suppressions, skipped or todo tests, missing endpoints in either the SDK or the MCP server, type errors, failing tests, an oversized gzipped SDK bundle, and runtime dependencies in the SDK. On failure it prints one `VERIFY_FAIL [<slug>/<wave>]:` line and exits 1. On success it prints a JSON summary with `"ok": true`, the endpoint count, test count, source lines, gzipped size and any baseline it measured.

## `scripts/verify_docs.py`

**What it does.** The acceptance gate for documentation tickets in the Final Polish and Docs wave. It checks one target at a time and prints every problem it finds.

**How to run it.**

```bash
python3 scripts/verify_docs.py --root . --target readme
python3 scripts/verify_docs.py --root . --target polished --pkg <slug>
python3 scripts/verify_docs.py --root . --target packages --pkgs-file <list.txt>
```

The targets are `packages`, `polished`, `readme`, `agents`, `llms`, `catalog` and `receipt`. `--max-age-min` (default `20`) applies to the receipt target.

**Reads and writes.** It reads package `README.md` and `SKILL.md` files, the matching OpenAPI document, `CATALOG.md` and `catalog/page-*.md`, the root documents, and the README receipt block plus `docs/FACTORY_RECEIPT.md`. It writes nothing. Examples of its checks: a package README must be 300 to 60,000 bytes and mention its operation count; a SKILL front matter needs a valid `name` and a 40 to 1,024 character `description`; placeholder words are rejected; a polished package must carry the polished marker, a TypeScript import example and mention real operations; the catalog must list every promoted package exactly once; and the receipt block must be fresh.

## `scripts/verify_spec.py`

**What it does.** Checks that `SPEC.md` tells the truth about the finished run. The old `SPEC.md` described a plan that never matched what ran, so this gate requires the real facts and rejects the old claims.

**How to run it.**

```bash
python3 scripts/verify_spec.py --root .
```

**Reads and writes.** It reads `SPEC.md` and writes nothing. It requires the `5 / 50 / 5` goal, the model name, the API sources, the statement that the work is not human-audited, the goal, gate, commit, waves, layout, health, polish and honesty sections, the receipt and health paths, and the 7-concurrent-requests-per-key fact. It rejects old claims such as a one-trillion-token plan, 900 async workers or impossible request rates. It also checks that the file is between 5,500 and 12,000 bytes.

## `scripts/gen_package_docs.py`

**What it does.** Writes factual baseline `README.md` and `SKILL.md` files for packages straight from their OpenAPI documents, and generates the package catalog. It exists because AI workers could only hand-polish a few hundred packages in the final three hours.

**How to run it.**

```bash
python3 scripts/gen_package_docs.py --root . --pkgs <slug>
python3 scripts/gen_package_docs.py --root . --pkgs-file <list.txt>
python3 scripts/gen_package_docs.py --root . --all
python3 scripts/gen_package_docs.py --root . --catalog --index-file .atrui/docs_index.json
python3 scripts/gen_package_docs.py --root . --stats
```

Add `--dry-run` to see what would be written, `--force` to refresh files that still carry the baseline marker, and `--workers` to set parallelism.

**Reads and writes.** It reads `specs/valid/*.json`, package folders, existing docs and its index cache (`.atrui/docs_index.json` by default). It writes package `README.md` and `SKILL.md` only when the file is missing, or when it is an untouched baseline and `--force` is given; it never overwrites polished or hand-written docs. With `--catalog` it writes `CATALOG.md` and `catalog/page-NNN.md` (500 packages per page) and removes stale pages. Output is deterministic.

## `scripts/stamp_receipt.py`

**What it does.** Copies the live `5 / 50 / 5` Factory Receipt into the marked block of `README.md` and saves a full copy to `docs/FACTORY_RECEIPT.md`.

**How to run it.** From a ticket worktree, pointing at the main checkout for fresh numbers:

```bash
python3 scripts/stamp_receipt.py --root . --refresh-dir .
```

`--receipt <file>` reads a receipt file directly instead of running `receipt.py`.

**Reads and writes.** It reads `README.md` and `FINAL_RECEIPT.md` (or the file given with `--receipt`). It runs `receipt.py` first when `--refresh-dir` is given. It rewrites only the text between `<!-- RECEIPT:START -->` and `<!-- RECEIPT:END -->`, converts UTC timestamps to Eastern time, demotes receipt headings one level, and writes the full copy to `docs/FACTORY_RECEIPT.md`. It refuses to stamp an incomplete receipt that lacks the Shadow, Tokens or Commits lines.

## `scripts/health_report.py`

**What it does.** The measuring half of the hourly health check. It measures the live run and saves the facts into a report; an Atrui agent then writes the assessment. The verifier checks that the facts are fresh, that the verdict is allowed by those facts, and that the assessment is real prose.

**How to run it.**

```bash
python3 scripts/health_report.py --root . --out docs/health/<report>.md --write
python3 scripts/health_report.py --root . --out docs/health/<report>.md --verify
```

`--max-age-min` defaults to `25`.

**Reads and writes.** It reads the tmux windows, `.atrui/floor_status.json`, `.atrui/sidecar_state.json`, `swarm/TASKS.jsonl`, the end of `.atrui/swarm.log`, git state, key files (only to scan for leaked values, never to print them), `/proc/meminfo` and disk use. `--write` replaces the block between the health marker lines in the report. `--verify` writes `.atrui/health_last.json` when the report passes, and writes or clears `.atrui/health_alert.json` for an ACTION verdict. Allowed verdicts are `OK`, `WATCH` and `ACTION`; a report with automatic red flags cannot say `OK`.

## `scripts/public_proxy.py`

**What it does.** A read-only public viewer in front of Atrui. It forwards only GET and HEAD requests to Atrui and adds the viewer token. Any POST, PUT, PATCH or DELETE gets HTTP 403. It also serves the dashboard, the replay page, the telemetry files and a small allowlist of brand assets.

**How to run it.** It is normally started by `./launch.sh` or the watchdog. It imports `aiohttp`, so it is run with the project's virtual-environment Python. Options are `--dir`, `--listen`, `--port` (default `28785`) and `--upstream` (Atrui is on port `28784`).

**Reads and writes.** It reads `.atrui/public_viewer_token` (never logged), `scripts/dashboard.html`, `scripts/replay.html`, `TELEMETRY.json`, `SIDECAR_LIVE.md` or `FINAL_RECEIPT.md`, `.atrui/timeline_replay.jsonl`, `.atrui/timeline_replay_meta.json`, `.atrui/telemetry_history.jsonl` and the allowlisted files in `scripts/public_assets/`. It writes nothing to the repository; it serves responses. Its routes are `/`, `/dashboard`, `/assets/<name>`, `/telemetry.json`, `/telemetry/history.json`, `/receipt`, `/console`, `/replay`, `/replay/data.jsonl` and `/replay/meta.json`.

## `scripts/receipt.sh`

**What it does.** Prints a quick token and shadow-cost summary from the Atrui ledger.

**How to run it.**

```bash
bash scripts/receipt.sh [path/to/pool.db]
```

Without an argument it uses `.atrui/pool.db`.

**Reads and writes.** It opens the SQLite ledger read-only and sums settled requests: prompt tokens, cached tokens, completion tokens and booked cost. It prints the request count, total tokens, fresh input, cached input with its cache-hit share, output, and the shadow cost at the assumed prices. It writes nothing. Shadow cost is an estimate at list prices, not a bill. If the ledger does not exist it says so and exits.

## `scripts/stop_spending.sh`

**What it does.** The safety stop for the end of free API access. It stops everything that calls the API so the run cannot start costing money after the free period ends.

**How to run it.** Once, by cron, before the end time:

```bash
bash scripts/stop_spending.sh
```

**Reads and writes.** It reads the crontab and the tmux session. It saves the crontab to `.atrui/backups/crontab.pre-stop-<epoch>.txt`, removes the watchdog restart lines and its own cron line, and closes the `watchdog`, `feeder`, `atrui` and `sidecar` windows one at a time. It leaves `receipt`, `autopush`, `proxy` and `tunnel` running because they do not call the API. It writes `.atrui/STOPPED_FOR_PRICING` and `.atrui/stop_spending.log`. To undo it, restore the saved crontab and run `scripts/ensure_watchdog.sh`. It closes windows by name and does not use `pkill -f`, which once killed the whole tmux server.

## `receipt.py`

**What it does.** The live `5 / 50 / 5` telemetry daemon and receipt builder. It measures tokens, estimated shadow cost, commits and pipeline health, writes the live receipt, and can write the final receipt. It also feeds the time-lapse replay diary through `replay_log.py`.

**How to run it.**

```bash
python3 receipt.py --dir . --watch --interval 10
python3 receipt.py --dir . --final
python3 receipt.py --dir . --replay-backfill
```

`--replay-rebuild` redoes the older replay snapshots while keeping live ones, and `--replay-out` writes them somewhere else for testing. `--deadline` defaults to `2026-12-13T00:00:00Z`, which is the Saturday 7 PM Eastern hard stop.

**Reads and writes.** It reads `.atrui/sidecar_state.json`, the Atrui ledger `.atrui/pool.db`, git history for commit velocity, `swarm/TASKS.jsonl`, package bundle sizes (cached in `.atrui/bundle_cache.json`), `specs/valid/`, `evals/`, `audits/`, `packages/_workflows/` and fixture files. It writes `TELEMETRY.json`, `SIDECAR_LIVE.md`, `FINAL_RECEIPT.md` when `--final` is set, `.atrui/telemetry_history.jsonl`, and the replay files under `.atrui/`. It computes shadow cost from token counts at $0.10 per million fresh input tokens, $0.01 per million cached input tokens and $0.50 per million output tokens. Its targets are $5,000 of shadow compute, 50 billion tokens and 5,000 verified commits, with a 10,000-commit stretch. These are estimates, not invoices.

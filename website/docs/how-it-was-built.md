---
title: "How it was built"
description: "The parts of the Orchid factory and how they fit together, from the planner and the ticket board to the agents, the acceptance gate, the sidecar, the watchdog, auto push and the receipt."
---

Orchid was made by a factory: a set of small programs on one machine, plus many AI agents doing the work in parallel. This page explains each part in plain words. The code and these documents were produced by AI agents and checked by machines, and they were not all reviewed by a person, so read them before you rely on them. For how much to trust the numbers, see [the experiment note](EXPERIMENT.md).

## The pieces

### The planner and the board

The planner is `scripts/wave_feeder.py`. Its job is to make sure the workers never run out of work. It reads the OpenAPI documents in `specs/valid/` and writes **tickets** onto a board, the file `swarm/TASKS.jsonl`. A ticket is one small unit of work: it has an id, a description, a **file scope** (the only files a worker may touch) and an **acceptance command** (the check that decides whether the work is good).

Tickets belong to **waves**, and a package can only move to a later wave if it passed the earlier ones:

1. `sdk-mcp` — the SDK, the MCP server and baseline tests.
2. `chaos-tests` — more tests for rate limits, retries, timeouts and malformed responses.
3. `bundle-opt` — a smaller gzipped bundle.
4. `loc-purge` — fewer lines, by moving shared code into `@factory/core`.
5. `sub5kb` — a bundle under 5 KB.
6. `bench-5x` — a benchmark at least 5x faster.
7. `redteam` — extra hostile-input tests.

The planner mostly queued the deep waves (`redteam`, `sub5kb`, `chaos-tests`, `loc-purge`, `bundle-opt`, `bench-5x`) on packages that already passed `sdk-mcp`, with some fresh `sdk-mcp` work mixed in. In the last hours before the hard stop it stopped planning new package work and queued documentation tickets instead.

### The workers and their worktrees

The builder is **Atrui**, an open-source tool that runs many AI workers at once (about 65 at the peak settings). Each worker takes one ticket and works in its own private copy of the repository, called a **git worktree**. That isolation is the point: dozens of workers can edit, test and commit without stepping on each other's files.

A worker cannot wander: it may only change files inside its ticket's file scope.

### The acceptance gate

No worker's word is taken for a result. A ticket passes only when its acceptance command exits successfully, and for package tickets that command is `scripts/verify_milestone.mjs`. The gate rejects:

- placeholder text, stub code, loose `any` types, compiler or linter suppressions, and skipped tests;
- missing endpoints: every `(METHOD, path)` in the OpenAPI document must appear in both the SDK (`SDK_ENDPOINTS`) and the MCP server (`MCP_TOOLS`), with strict input schemas and real handlers;
- type errors and failing tests (strict `tsc --noEmit`, and tests with zero failures and zero skips);
- oversized bundles (15,360 bytes gzipped, or 5,120 for `sub5kb`);
- runtime dependencies in the SDK.

Only then is the work merged into `main`, as **one verified commit** per package milestone. Every commit also had to show a measurable gain: a new package, more tests, a bundle at least 5% smaller, at least 50% fewer lines, or at least 5x more operations per second. A commit that only changed comments or formatting was rejected.

### The sidecar

Beside the builders ran the **audit sidecar**, `sidecar_burner.py`. It sent large batches (about 180,000 tokens, made of around a dozen specifications) to the model with low reasoning effort, and wrote adversarial test material, cross-API workflows, evaluation suites and audit notes. Most of its output is kept out of git and none of it is part of the shipped packages.

The sidecar and the swarm shared the same API keys, so it was held to at most 7 concurrent requests per key; going higher caused rate-limit errors and lowered total throughput. Most of the tokens in the run (about 81%) came from the sidecar, which is why the token total is much larger than the amount of product code.

### The watchdog

`scripts/watchdog.py` is the self-healing supervisor. It watches the tmux session named `orchid` (the terminal session that hosts every process) and:

- restarts anything that died: the builder, the feeder, the sidecar, the receipt daemon, auto push, the viewer proxy, the tunnel;
- detects a hung builder (a failing local status probe, or a log that stopped moving) and restarts it cleanly;
- acts as a traffic cop when too many rate-limit (HTTP 429) errors appear;
- re-queues tickets that were blocked for a passing reason, rotates oversized logs and prunes stale worktrees;
- measures the sidecar against two floors, 230,000 tokens per second and $95 of shadow spend per hour, writes the verdict to `.atrui/floor_status.json`, and restarts the sidecar if it is alive but producing nothing.

### The proxy

`scripts/public_proxy.py` is a read-only public viewer. It forwards only `GET`/`HEAD` requests to the builder's dashboard, adds a read-only viewer token (loaded from a file and never logged), and refuses every mutating method with HTTP 403. It also serves the dashboard, the replay of the run, the live telemetry JSON, the receipt as Markdown, and a small set of brand assets.

### Auto push

`scripts/auto_push.py` is the background pusher. It compares local `main` with the remote `main`, takes an exclusive lock, and pushes new commits. Two details matter: it refuses to push when the outgoing diff would contain a real key value from the secret files, and for a big backlog it pushes in chunks of 250 commits so the remote never times out.

### The receipt

`receipt.py` is the accountant. Every ten seconds it read the run counters (the builder's ledger, the sidecar's state, the git history, the board) and wrote `TELEMETRY.json` and `SIDECAR_LIVE.md`, with `FINAL_RECEIPT.md` at the end. It tracked the three targets called **5 / 50 / 5**: $5,000 of shadow compute, 50 billion tokens, and 5,000 verified commits. Shadow compute is an estimate of list price from token counts ($0.10 per million fresh input tokens, $0.01 per million cached, $0.50 per million output), not a bill; the run used promotional credits. `scripts/stamp_receipt.py` copied the final receipt into the marked block of the root README and into `docs/FACTORY_RECEIPT.md`.

### Launch and health

`./launch.sh` starts the whole stack in the `orchid` tmux session (windows for the watchdog, builder, feeder, sidecar, receipt, auto push, proxy and tunnel). Every hour a health ticket made an agent measure the run and write a short report to `docs/health/`, with a verdict of OK, WATCH or ACTION; the measuring is done by `scripts/health_report.py`, so the agent cannot invent the numbers.

## How a ticket flowed

```mermaid
flowchart TD
    SPECS["Public OpenAPI documents (specs/valid)"] --> FEEDER["wave_feeder.py: plans tickets"]
    FEEDER --> BOARD["swarm/TASKS.jsonl: the ticket board"]
    BOARD --> ATRUI["Atrui: many AI workers"]
    ATRUI --> WT["One git worktree per ticket"]
    WT --> GATE{"Acceptance gate: verify_milestone.mjs"}
    GATE -- "fails: fix and retry" --> WT
    GATE -- "passes" --> COMMIT["One verified commit on main"]
    COMMIT --> PUSH["auto_push.py: secret scan, then push"]
    COMMIT --> RECEIPT["receipt.py: counters and the 5 / 50 / 5 receipt"]
    SIDECAR["sidecar_burner.py: audit sidecar"] --> MATERIAL["Test material, evals and audits, not shipped"]
    WATCHDOG["watchdog.py: keeps the tmux session alive"] -. restarts .-> ATRUI
    WATCHDOG -. measures .-> SIDECAR
    PROXY["public_proxy.py: read-only viewer"] --> ATRUI
```

## The end of the run and the final numbers

The run started late on Wednesday 9 December 2026 and stopped on Saturday 12 December 2026 at 7 PM Eastern time. In the final hours the feeder switched to documentation work: baseline README and SKILL files for each package were generated from the specification by `scripts/gen_package_docs.py`, and `scripts/verify_docs.py` checked them; some were later polished by agents and marked as such.

The final receipt, saved in [FACTORY_RECEIPT.md](FACTORY_RECEIPT.md) and summarised on the [front page](../README.md), records:

- 4,582 packages, covering 128,097 API operations;
- 6,337 verified commits on `main`, from a target of 5,000;
- 68.86 billion tokens processed, from a target of 50 billion;
- $6,141.61 of shadow compute, from a target of $5,000;
- about 68.5 hours of elapsed run time.

At the snapshot the board held 6,590 tickets: 6,403 done, 93 blocked and 94 still waiting.

None of this proves that a package works against the real service: the tests use stand-ins for the network and never call the real API. Treat the packages as machine-checked drafts that still need a person's review. The [repository map](REPO_MAP.md) and [AGENTS.md](../AGENTS.md) explain where each part lives.

# Orchid

Orchid is a for-fun experiment: can a swarm of AI agents turn thousands of public API descriptions into small, tested software packages, with no human writing the code? Each package is a zero-dependency TypeScript SDK (a client library for one web API, under 15 KB gzipped) plus an MCP server (a tool interface that lets AI assistants call that API). The input is about 10,000 public OpenAPI 3.x specifications (the machine-readable description of a web API) collected from public sources, mainly Microsoft's Azure API descriptions and the APIs.guru directory.

The work was done with the SubQ Savant model (`subq-savant-1.4`) through 13 API keys and its promotional credits. Everything in this repository was written by AI agents and checked by machines. It has not been audited by humans, so read it before you rely on it.

## The goal: "5 / 50 / 5"

The run set three targets, which are the three numbers on the final receipt:

- **$5,000** of shadow compute: what the tokens would cost at assumed list prices.
- **50 billion** tokens processed.
- **5,000** verified commits on `main`.

All figures are estimates computed from token counts at assumed prices ($0.10 per million fresh input tokens, $0.01 per million cached input tokens, $0.50 per million output tokens). They are not invoices. The run used promotional credits. A tenfold target (10 / 100 / 10) was ruled out because the rate limits and the time window made it impossible. The final numbers are written to `docs/FACTORY_RECEIPT.md`.

The run began late on Wednesday 2026-12-09 (Eastern time) and has a hard stop on Saturday 2026-12-12 at 7:00 PM Eastern.

## Two engines that share the same 13 keys

1. **Atrui swarm** (the builder). The open-source tool Atrui runs about 65 AI workers at once. Each worker takes one ticket from the board (`swarm/TASKS.jsonl`), works in its own isolated copy of the repository (a git worktree), and writes only the files the ticket allows. A ticket passes only when its acceptance command succeeds. Then the work is merged into `main` as one verified commit. `scripts/wave_feeder.py` keeps the board filled with new tickets.
2. **Audit sidecar** (`sidecar_burner.py`). A separate script that sends large batches (about 180,000 tokens each, made of about a dozen specs) to the model with low reasoning effort. It writes adversarial test material for each API, cross-API workflows, evaluation suites and security audit notes. This output is machine-made test material. Most of it is git-ignored, and none of it is part of the shipped packages.

Both engines share the same keys, so the sidecar is capped at 7 concurrent requests per key. Higher values caused rate-limit (HTTP 429) errors and lowered total throughput.

## What every package must pass

`scripts/verify_milestone.mjs` rejects any change that breaks these rules:

1. **No placeholders.** No `TODO`, `FIXME`, `XXX`, `HACK`, "not implemented", stub ellipsis lines, `any` types (`: any`, `as any`, `<any>`, `any[]`), `@ts-ignore`, `@ts-expect-error`, `@ts-nocheck`, `eslint-disable`, or skipped and todo tests.
2. **100% endpoint parity.** Every `(METHOD, path)` in `specs/valid/<slug>.json` appears in both the SDK (`SDK_ENDPOINTS` in `src/client.ts`) and the MCP server (`MCP_TOOLS` in `src/mcp.ts`, with strict Zod input schemas and handlers wired to the SDK).
3. **Strict build and tests.** `tsc --noEmit` passes under the strict settings in `tsconfig.base.json`, and `bun test` passes with zero failures and zero skips.
4. **Small bundles.** The minified, gzipped `src/client.ts` is under 15,360 bytes (under 5,120 bytes in the `sub5kb` wave).
5. **No runtime dependencies in the SDK.** It uses only web-standard `fetch`, `URL`, `Headers` and `AbortController`. `zod` is allowed only in the MCP server. The shared package `@factory/core` is allowed.

## Commit rules

- One commit is one complete, verified package milestone: `feat(<slug>)`, `test(<slug>)`, `perf(<slug>)`, `refactor(<slug>)` or `fix(<slug>)`. No per-file micro-commits.
- A commit must prove a measurable gain: a new verified package, more passing tests, a gzipped bundle at least 5% smaller, at least 50% fewer lines, or at least 5x more operations per second.
- Commits that only change comments or formatting are rejected.

## Waves

Each package climbs through waves. Later waves only run on packages that passed the earlier ones.

1. `sdk-mcp`: the SDK, the MCP server and baseline tests with full endpoint parity.
2. `chaos-tests`: at least 25 stateful mock-server tests (rate limits, retries, timeouts, malformed JSON, concurrent token refresh).
3. `bundle-opt`: a bundle at least 5% smaller, still under 15 KB.
4. `loc-purge`: at least 50% fewer lines by moving shared code into `@factory/core` (`packages/core/`).
5. `sub5kb`: a gzipped bundle under 5 KB.
6. `bench-5x`: at least 5x ops/sec against the baseline, measured on the same machine with `bench/bench.ts`.
7. `redteam`: at least 6 new hostile-input regression tests (SSRF, prototype pollution, path traversal, ReDoS, header injection, token leakage).

Some packages could not finish every wave. A hard upstream spec, or a gate that cannot honestly be met, leaves that package at the last wave it passed.

## Repository layout

```
SPEC.md             this file: what Orchid is and the rules it ran under
README.md           the front page (written by the docs wave)
AGENTS.md           a guide for AI coding agents (written by the docs wave)
llms.txt            an index for AI tools (written by the docs wave)
CATALOG.md          a generated list of all packages
packages/<slug>/    one package per API: package.json, src/, test/, bench/, README.md, SKILL.md
packages/core/      @factory/core, the code shared by many packages
specs/valid/        the OpenAPI documents that passed validation (about 10,000)
swarm/              the ticket board (TASKS.jsonl) and Atrui's seat settings
scripts/            the feeder, the watchdog, the gates and the docs tools
docs/               the final receipt, the hourly health reports (docs/health/) and other written records
receipt.py          builds the live and final receipts
sidecar_burner.py   the audit sidecar
launch.sh           one-command start of everything on the home server
```

Generated material stays out of git: `.env` and `keys.env` (secrets), `.atrui/` (Atrui's local state), `packages/*/fixtures/` and `packages/_workflows/` (sidecar output), `TELEMETRY.json`, `SIDECAR_LIVE.md` and `FINAL_RECEIPT.md`.

## How the run is kept healthy

The run lives in a tmux session named `orchid` with these windows: `watchdog`, `atrui`, `feeder`, `sidecar`, `receipt`, `autopush`, `proxy` and `tunnel`. The watchdog restarts anything that stops and watches two floors for the sidecar (more than 230,000 tokens per second and more than $95 of shadow spend per hour). `autopush` pushes `main` to GitHub and blocks the push if a real key value would be in it. Every hour, an Atrui ticket measures the run (windows, floors, board, failures, load, disk, secret scan) and an agent writes a short health report to `docs/health/`.

## Final Polish and Docs Wave

At 4:00 PM Eastern on Saturday 2026-12-12, the feeder stops starting new package work. It then queues documentation tickets: the root README, AGENTS.md, llms.txt and CATALOG.md, a README and SKILL.md for every package, and receipt stamps before the hard stop. `scripts/verify_docs.py` checks each one.

## Limits and honesty

- The code is AI-written and machine-verified, not human-audited. Do not use it in production without your own review.
- Token, cost and commit figures are estimates from the run's own counters.
- The OpenAPI specifications come from the public sources listed in [NOTICE.md](NOTICE.md) and remain under their own licences. Orchid is not affiliated with, or endorsed by, the owners of those APIs or by SubQ.

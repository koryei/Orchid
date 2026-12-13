# Orchid

Thousands of small, tested client libraries, written by AI agents and checked by machines.

Orchid is a for-fun experiment. It asks one question: can a swarm of AI agents turn thousands of public API descriptions into small, tested software packages, with no human writing the code? The answer so far is a large and growing set of packages in this repository, each generated from a public OpenAPI document and gated by automated checks. Orchid is meant for people who are curious about machine-written software and for AI assistants that want a ready-made tool for a web API.

There is no human audit here. Read the code before you rely on it.

**Documentation website:** <https://koryei.github.io/Orchid/>

## How Orchid uses SubQ Savant

Every line of the packages was written by [SubQ Savant](https://subq.ai)
(`subq-savant-1.4`) through the SubQ API, in two kinds of work:

- **Builders.** Each worker took one ticket, read the API description and the
  shared code, and wrote the SDK, the MCP server and the tests. The work was
  accepted only when the automated checks passed.
- **Audit sidecar.** A second program sent large batches, about a dozen API
  descriptions at a time with shared reference material, and wrote attack
  examples, evaluation suites and audit notes. It produced most of the tokens
  (about 81%), and that material is not part of the published packages.

The run used 13 API keys, which put it far above a single account's published
limits. The token total below should be read with that in mind.

## What Orchid makes

The input is about 10,000 public OpenAPI 3.x specifications (OpenAPI is a machine-readable description of a web API) collected from public sources, mainly Microsoft's Azure API descriptions and the APIs.guru directory. For each API that passes validation, Orchid produces one package with two things in it:

- **An SDK** (software development kit, a TypeScript client library with one method per endpoint) that is zero-dependency: it uses only the web-standard `fetch`, `URL`, `Headers` and `AbortController`, so nothing extra has to be installed to use it.
- **An MCP server** (Model Context Protocol, a small tool interface that lets AI assistants call the API) with strict input schemas and handlers wired to the SDK.

Each package is kept small: the minified, gzipped SDK is under 15 KB.

## How it works

The whole run is a loop of small jobs, called tickets.

1. **A board of tickets.** A file, `swarm/TASKS.jsonl`, holds one ticket per unit of work. Each ticket names the files a worker may touch and an acceptance command that decides whether the work is good.
2. **Many workers at once.** Atrui, the builder tool, runs many AI workers in parallel. Each worker takes one ticket and works in its own isolated copy of the repository, so workers do not collide.
3. **An acceptance gate.** A ticket passes only when its acceptance command exits successfully. For package tickets that is a check script that rejects placeholders, missing endpoints, type errors, failing tests and oversized bundles.
4. **A verified commit.** Only then is the work merged into `main` as a single verified commit. One commit is one complete package milestone, never a per-file micro-commit.
5. **A feeder.** A script, `scripts/wave_feeder.py`, keeps refilling the board with new tickets.

Because every step is machine-checked, the history on `main` is a record of what passed, not of what someone claimed.

## What is inside a package

One package lives under `packages/<slug>/`, where the slug is derived from the API's name, host and version. A package holds:

- `src/client.ts`, the SDK, with its endpoint table in `SDK_ENDPOINTS`.
- `src/mcp.ts`, the MCP server, with its tool table in `MCP_TOOLS`.
- `test/`, the test suite, including mock-server and hostile-input tests.
- `bench/bench.ts`, the benchmark used to measure speed.
- `package.json`, `README.md` and `SKILL.md`, which describes the package to AI assistants.

Shared code lives in `packages/core/` as `@factory/core`, so many packages can stay short.

Packages climb through waves, and a later wave only runs on a package that passed the earlier ones: `sdk-mcp`, then `chaos-tests`, then `bundle-opt`, then `loc-purge`, then `sub5kb`, then `bench-5x`, then `redteam`. A hard specification or a gate that cannot honestly be met leaves a package at the last wave it passed.

## The 5 / 50 / 5 Factory Receipt

<details>
<summary>The full receipt, as the run recorded it</summary>

<!-- RECEIPT:START -->
<!-- snapshot-epoch: 1797120213 -->
_Snapshot taken Sat 2026-12-12 19:03 EST from the live Factory Receipt. Hard stop: Sat 2026-12-12 19:00 EST. The full copy is saved in [`docs/FACTORY_RECEIPT.md`](docs/FACTORY_RECEIPT.md)._

_Last updated: `2026-12-12 19:03:21 EST` | Elapsed: `68.51h` | Until the Hard Stop (Sat Dec 12 7:00 PM EST): `0.0h`_

### 5 / 50 / 5 Live Progress Bars (Hard Stop: Sat Dec 12 7:00 PM EST)
```text
$5k Shadow USD  : [########################] 100.00%  ($6,141.61 / $5,000.00 | actual spend $0.00)
50B Tokens      : [########################] 100.00%  (68.86B / 50.00B)
5,000 Commits   : [########################] 100.00%  (6,337 / 5,000 | 10k stretch: 63.4%)
```

### Live Velocity & Projected 50-Hour Completion ETA
| 5 / 50 / 5 Goal | Current | Live Velocity | Required Rate | Projected 50h Total | Projected ETA | Status |
|---|---:|---:|---:|---:|---|---|
| **$5,000+ Shadow Compute** | **$6,141.61** (`100.00%`) | **$154.76/hr** *(avg $89.65/hr)* | `$0.00/hr` | `$6,141.61` | `ACHIEVED` (`0.0h`) | **ACHIEVED** |
| **50B+ Total Tokens** | **68,861,563,968** (`100.00%`) | **458,923.7 tok/s** *(avg 279,204.6)* | `0.0 tok/s` | `68.86B` | `ACHIEVED` (`0.0h`) | **ACHIEVED** |
| **5,000+ Verified Commits** | **6,337** (`100.0%`) | **122.0/hr** *(10m: 192/hr)* | `0.0/hr` | `6,337` | `ACHIEVED` (`0.0h`) | **ACHIEVED** |
| *10,000 Commit Stretch* | *6,337* (`63.4%`) | *122.0/hr* | `n/a` | `6,337` | not reached | **STRETCH** |

### Token & Shadow Cost Breakdown
| Metric | Value | Detail |
|---|---:|---|
| Fresh Input Tokens (`$0.10/1M`) | `53,019,897,065` | `$5,301.9897` |
| Cached Input Tokens (`$0.01/1M`) | `14,451,451,520` | `$144.5145` |
| **Output / Reasoning Tokens (`$0.50/1M`)** | **`1,390,215,383`** | **`$695.1077`** |
| Tokens / Commit & Shadow Cost / Commit | `10.87M` | `$0.9692/commit` |

### Pipeline & Sidecar Engine
| Metric | Value |
|---|---|
| **Promoted Verified SDKs (<15 KB gz)** | **4,582** (avg `2.07 KB` gz, max `12.16 KB`) |
| Actionable `fixtures/adversarial.jsonl` Vectors | `1,151,704` (`80,647` pkgs) |
| Cross-API Eval Suites (`evals/`) / Audits (`audits/`) | `840` / `840` |
| Cross-API MCP Workflows (`_workflows/`) | `432` |
| Atrui Queue (`done` / `in_progress` / `todo` / `blocked`) | `6325` / `25` / `146` / `93` |
| Sidecar Prefix / Effort / Warmed / Batches / 429s | `~2,092,409 tok` / `minimal` / `13/13` / `289,129` / `10,526` |
<!-- RECEIPT:END -->

</details>

The run set three targets, which are the three numbers of 5 / 50 / 5:

- **5** stands for $5,000 of shadow compute: what the tokens would have cost at assumed list prices.
- **50** stands for 50 billion tokens processed.
- **5** stands for 5,000 verified commits on `main`.

These are estimates computed from token counts, not invoices. The run used promotional credits and assumed prices ($0.10 per million fresh input tokens, $0.01 per million cached input tokens, $0.50 per million output tokens). The final receipt is saved to [docs/FACTORY_RECEIPT.md](docs/FACTORY_RECEIPT.md).

## Try it yourself

Requirements: Node.js with npm, and Bun for the test runner.

```bash
npm install                 # install workspace dependencies
bun test                    # run a package's tests, from inside packages/<slug>/
npx tsc --noEmit            # strict type check, using tsconfig.base.json
bun run bench/bench.ts      # run the benchmark, from inside packages/<slug>/
```

To check one package against its specification:

```bash
node scripts/verify_milestone.mjs --pkg <slug> --milestone sdk-mcp --spec specs/valid/<slug>.json
```

To start everything on the home server, run `./launch.sh`.

## Repository map

```
SPEC.md             what Orchid is and the rules it ran under
packages/<slug>/    one API per package: SDK, MCP server, tests, bench, docs
packages/core/      @factory/core, shared code
specs/valid/        the OpenAPI documents that passed validation
swarm/              the ticket board and worker settings
scripts/            the feeder, the gates and the docs tools
docs/               the factory receipt, health reports and written records
receipt.py          builds the live and final receipts
sidecar_burner.py   the audit sidecar that writes extra test material
launch.sh           one-command start of everything on the home server
```

## For AI assistants

- [AGENTS.md](AGENTS.md) is a guide for AI coding agents working in this repository.
- [llms.txt](llms.txt) is an index of the project for AI tools.
- [CATALOG.md](CATALOG.md) is a generated list of every package.

## Quality rules

The gate script `scripts/verify_milestone.mjs` rejects any change that breaks these rules:

1. **No placeholders.** No leftover task markers or stub text, no loose `any` types, no compiler or linter suppressions, and no skipped or todo tests.
2. **Full endpoint parity.** Every method and path in the specification appears in both the SDK and the MCP server, with strict input schemas and handlers wired to the SDK.
3. **Strict build and tests.** `tsc --noEmit` passes under the strict settings in `tsconfig.base.json`, and `bun test` passes with zero failures and zero skips.
4. **Small bundles.** The minified, gzipped SDK is under 15,360 bytes, and under 5,120 bytes in the `sub5kb` wave.
5. **No runtime dependencies in the SDK.** Only web-standard APIs, plus `zod` in the MCP server and `@factory/core` where shared.

Every commit must also show a measurable gain: a new verified package, more passing tests, a bundle at least 5% smaller, at least 50% fewer lines, or at least 5x more operations per second. Commits that only change comments or formatting are rejected.

## Limits and honesty

- This was a for-fun experiment. [docs/EXPERIMENT.md](docs/EXPERIMENT.md) explains what the numbers mean and how much to trust the code.
- Orchid's own code is [MIT licensed](LICENSE). [docs/REPO_MAP.md](docs/REPO_MAP.md) explains the folders.
- The code is AI-written and machine-verified, not human-audited. Do not use it in production without your own review.
- Token, cost and commit figures are estimates from the run's own counters.
- The OpenAPI specifications come from the public sources listed in [NOTICE.md](NOTICE.md) and remain under their own licences. Orchid is not affiliated with, or endorsed by, the owners of those APIs or by SubQ.

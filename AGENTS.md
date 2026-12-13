# AGENTS.md

A guide for AI coding agents that open this repository cold. Read it before you change anything.

## Project overview

Orchid is a finished experiment. It asked one question: can a swarm of AI agents turn thousands of public API descriptions into small, tested software packages, with no human writing the code? The answer is the set of packages in this repository, each built from a public OpenAPI document (a machine-readable description of a web API) and gated by automated checks.

The run began late on Wednesday 9 December 2026 and stopped on Saturday 12 December 2026 at 7 PM Eastern time. It is over: no new work is being started. The final numbers are in [`docs/FACTORY_RECEIPT.md`](docs/FACTORY_RECEIPT.md):

- 4,582 packages, covering 128,097 API operations (see [`CATALOG.md`](CATALOG.md)).
- 6,337 verified commits on `main`, from a target of 5,000.
- 68.86 billion tokens processed, from a target of 50 billion.
- $6,141.61 of shadow compute (what the tokens would cost at assumed list prices), from a target of $5,000.

Each package holds two things: a zero-dependency TypeScript SDK (a client library with one method per endpoint) and an MCP server (Model Context Protocol, a small tool interface that lets AI assistants call the API).

Everything here was written by AI agents and checked by machines. It has not been audited by humans, so read the code before you rely on it.

## Repository layout

```text
SPEC.md             what Orchid is and the rules the run followed
README.md           the front page of the project
AGENTS.md           this file
llms.txt            an index of the project for AI tools
CATALOG.md          a generated list of every package
catalog/            the catalog split into pages of 500 packages
packages/<slug>/    one API per package: SDK, MCP server, tests, docs
packages/core/      @factory/core, the code shared by many packages
specs/valid/        the OpenAPI documents that passed validation
swarm/              TASKS.jsonl (the ticket board) and seats.yaml (worker settings)
scripts/            verify_milestone.mjs, wave_feeder.py, receipt.sh
docs/               FACTORY_RECEIPT.md and the hourly health reports
receipt.py          builds the live and final receipts from the run counters
sidecar_burner.py   the audit sidecar that wrote extra test material
launch.sh           one command to start everything on the home server
tsconfig.base.json  the strict TypeScript settings every package extends
```

A package folder uses the slug of its specification and contains `package.json`, `tsconfig.json`, `src/client.ts` (the SDK and its `SDK_ENDPOINTS` table), `src/mcp.ts` (the MCP server and its `MCP_TOOLS` table), `src/index.ts`, `test/`, `README.md` and `SKILL.md`. Packages that reached the speed wave also have `bench/bench.ts`.

## Commands you can run

These are the commands that exist in this repository. Run them from the repository root unless a line says otherwise.

- `npm install` installs the workspace dependencies: `zod`, TypeScript, esbuild and `@types/bun`.
- `bun test packages/<slug>/test` runs one package's test suite.
- `bun test` runs the tests of the package you are in, when you run it from inside `packages/<slug>/`.
- `tsc --noEmit -p packages/<slug>/tsconfig.json` type-checks one package with the strict settings from `tsconfig.base.json`.
- `node scripts/verify_milestone.mjs --pkg <slug> --milestone <wave> --spec specs/valid/<slug>.json` runs the full acceptance gate for one package and one wave (`sdk-mcp`, `chaos-tests`, `bundle-opt`, `loc-purge`, `sub5kb`, `bench-5x` or `redteam`). It reads the specification from `specs/valid/<slug>.json` by default, so `--spec` is optional.
- `bun run bench/bench.ts` runs the benchmark, from inside a package that has a `bench/` folder.
- `python3 scripts/wave_feeder.py --dir . --min-pending 100 --batch-target 160 --once` refills the ticket board once.
- `python3 receipt.py --dir . --final` rebuilds the receipt from the run counters and writes `FINAL_RECEIPT.md`.
- `bash scripts/receipt.sh [path/to/pool.db]` prints a token and shadow-cost summary from the Atrui ledger (by default `.atrui/pool.db`).
- `./launch.sh` starts everything on the home server: it checks the 13 API keys, then launches Atrui, the feeder, the sidecar burner, the receipt daemon and a tunnel inside a tmux session named `orchid`. It needs key material in `.env` or `keys.env`, which are not in git. It also has flags `--no-wait`, `--smoke-minutes=<n>` and `--hours=<n>`.

## Conventions and quality rules

`scripts/verify_milestone.mjs` rejects any change that breaks these rules, so treat them as the definition of done.

1. **No placeholders.** The gate scans every `.ts` file in `src/`, `test/` and `bench/` for leftover task markers, the words "not implemented", explicit `any` types (`: any`, `as any`, `<any>`, `any[]`), TypeScript suppressions (`@ts-ignore`, `@ts-expect-error`, `@ts-nocheck`), `eslint-disable`, skipped or todo tests, and bare ellipsis stub lines.
2. **100% endpoint parity.** Every `(METHOD, path)` in the OpenAPI document must appear in `SDK_ENDPOINTS` in `src/client.ts` and in `MCP_TOOLS` in `src/mcp.ts`. Every MCP tool needs a strict Zod input schema (one with `safeParse`) and a handler function wired to the SDK.
3. **Strict build and tests.** `tsc --noEmit` must pass under `tsconfig.base.json` (`strict`, `noImplicitAny`, `strictNullChecks`, `noUncheckedIndexedAccess`), and `bun test` must pass with zero failures and zero skips.
4. **Small bundles.** The minified, gzipped `src/client.ts` must stay under 15,360 bytes, and under 5,120 bytes in the `sub5kb` wave.
5. **No runtime dependencies in the SDK.** `src/client.ts` may import only relative modules and `@factory/core`. It uses the web-standard `fetch`, `URL`, `Headers` and `AbortController`. `zod` is allowed only in the MCP server.
6. **Shared code goes in `@factory/core`.** If two packages need the same helper, put it in `packages/core/` and import it as `@factory/core` instead of copying it.

Commits follow the same spirit. One commit is one complete, verified package milestone, with a message such as `feat(<slug>)`, `test(<slug>)`, `perf(<slug>)`, `refactor(<slug>)` or `fix(<slug>)`. Never commit one file at a time. Every commit must prove a measurable gain: a new verified package, more passing tests, a bundle at least 5% smaller, at least 50% fewer lines, or at least 5x more operations per second. Commits that only change comments or formatting are rejected.

## How to verify your work

Always run the acceptance command named in your ticket before you finish, and fix every failure until it exits 0.

For package work, that command is `scripts/verify_milestone.mjs`. On failure it prints one line that begins `VERIFY_FAIL [<slug>/<wave>]:` followed by the first reason, and exits 1. Read that reason, fix exactly it, and run the gate again. On success it prints a JSON summary with `"ok": true`, plus the endpoint count, test count, source lines, gzipped size and any baseline it measured.

The gate is stricter at each wave, and a later wave only runs on a package that passed the earlier ones:

| Wave | What it must add |
|---|---|
| `sdk-mcp` | SDK, MCP server and baseline tests, with at least 5 passing tests and full parity |
| `chaos-tests` | At least 25 passing tests, and more than the wave before (rate limits, retries, timeouts, malformed JSON) |
| `bundle-opt` | A gzipped bundle at least 5% smaller than the baseline, still under 15 KB |
| `loc-purge` | Imports `@factory/core` and cuts at least 50% of the source lines |
| `sub5kb` | A gzipped bundle under 5,120 bytes, at least 5% smaller than the baseline |
| `bench-5x` | A `bench/bench.ts` that prints JSON with `opsPerSec` and at least 10,000 `iterations`, at least 5x faster than the baseline |
| `redteam` | A `test/redteam*.test.ts` suite with at least 6 net-new passing tests |

For documentation work, run the documentation gate named in your ticket and fix what it reports.

## How to add or change a package

1. Find the specification at `specs/valid/<slug>.json`. If it is not there, the API did not pass validation and you cannot build it.
2. Look at a finished package, such as `packages/apisguru-apis-1forge.com-0.0.1-swagger/`, and copy its shape: `package.json`, `tsconfig.json`, `src/client.ts`, `src/mcp.ts`, `src/index.ts`, `test/` and the two docs files.
3. In `src/client.ts`, write `SDK_ENDPOINTS` with one entry per `(METHOD, path)` in the specification, and one method per entry.
4. In `src/mcp.ts`, write `MCP_TOOLS` with one tool per endpoint. Each tool needs a name, its method and path, a strict Zod `inputSchema` and a `handler` that calls the SDK.
5. Add tests under `test/` that cover the SDK methods and the MCP handlers against a mock HTTP server.
6. Move any helper that more than one package could use into `packages/core/src/`.
7. Write `README.md` and `SKILL.md` for the package, then run the gate for the wave you are doing.

Keep the change inside the file scope of your ticket. If your ticket names only two files, change only those two.

## How the documentation is organised

- Repository-level docs sit at the root: [`README.md`](README.md) (for people), [`SPEC.md`](SPEC.md) (the rules of the run), this file (for AI agents), [`llms.txt`](llms.txt) (an index for AI tools) and [`CATALOG.md`](CATALOG.md) (generated, with pages under `catalog/`).
- Written records live in `docs/`: the final [`FACTORY_RECEIPT.md`](docs/FACTORY_RECEIPT.md) and one short health report per hour under `docs/health/`.
- A documented package has two docs files (1,167 packages have no `README.md` yet). `README.md` is for people: what the API is, the operations table, and a short usage example. `SKILL.md` is for AI assistants: YAML front matter with `name` and `description`, when to use the package, and how to call it.
- Marker comments show how far a package's docs have been checked. A line holding `<!-- orchid-docs: baseline -->` means the docs were generated from the specification and checked at the baseline level. A line holding `<!-- orchid-docs: polished -->` means a later pass edited and re-checked them. Neither marker is a placeholder; both are signals to a reader or a tool.
- Write plain words and short sentences, and explain a technical term the first time you use it. Every number you write must come from a file in this repository.

## What never to do

- Never put secrets in a file or a commit. `.env` and `keys.env` are git-ignored for this reason, and so is `.atrui/`, the builder's local state. Never paste an API key, a token or a password into code, docs, tests or a commit message, even as an example.
- Never write placeholder code or stubs: no leftover task markers, no "not implemented" text, no function that returns nothing meaningful, no ellipsis-only body, no commented-out code standing in for the real thing.
- Never use a loose `any` type, a compiler or linter suppression, or a skipped test to get past the gate. Fix the cause instead.
- Never edit the generated receipt block in `README.md`, between the `RECEIPT:START` and `RECEIPT:END` markers. `receipt.py` writes it.
- Never touch a file outside the scope of your ticket, and never edit the OpenAPI documents in `specs/valid/`.
- Never run `git commit`, `git push` or `git merge` when the ticket says the builder does it for you.
- Never claim a result the gate did not produce. If a check fails, say so and fix it.

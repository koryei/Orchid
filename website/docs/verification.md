---
title: "Checks and limits"
description: "How Orchid verifies its packages, specifications and documentation, what those checks do not prove, and the limits to keep in mind."
---

Orchid is a for-fun experiment that turns public OpenAPI descriptions into small TypeScript packages: a zero-dependency SDK plus an MCP server. The code and documents were produced by AI agents and were not all reviewed by a person. Read the code before relying on it.

## How a package is checked

Work runs as tickets. Each ticket names the files a worker may touch and an acceptance command that decides whether the work is good. For package work the command is:

```bash
node scripts/verify_milestone.mjs --pkg <slug> --milestone <wave> --spec specs/valid/<slug>.json
```

`scripts/verify_milestone.mjs` is the package gate. It scans every `.ts` file in `src/`, `test/` and `bench/` and rejects leftover task markers, stub text, loose `any` types, compiler or linter suppressions, and skipped or todo tests. It also requires:

- **Full endpoint parity.** Every method and path in the OpenAPI document must appear in `SDK_ENDPOINTS` in `src/client.ts` and in `MCP_TOOLS` in `src/mcp.ts`. Each MCP tool needs a strict Zod input schema and a handler wired to the SDK.
- **A strict build and passing tests.** `tsc --noEmit` must pass under the strict settings in `tsconfig.base.json`, and `bun test` must pass with zero failures and zero skips.
- **A small bundle.** The minified, gzipped SDK must stay under 15,360 bytes, and under 5,120 bytes in the `sub5kb` wave.
- **No runtime dependencies in the SDK.** `src/client.ts` may import only relative modules and `@factory/core`, and may use only web-standard `fetch`, `URL`, `Headers` and `AbortController`. `zod` is allowed only in the MCP server.

The gate gets stricter at each wave, and a later wave only runs on a package that passed the earlier ones:

| Wave | What it must add |
|---|---|
| `sdk-mcp` | SDK, MCP server and baseline tests, with at least 5 passing tests and full parity |
| `chaos-tests` | At least 25 passing tests, and more than the wave before |
| `bundle-opt` | A bundle at least 5% smaller, still under 15 KB |
| `loc-purge` | Imports `@factory/core` and cuts at least 50% of source lines |
| `sub5kb` | A bundle under 5,120 bytes and at least 5% smaller |
| `bench-5x` | A benchmark that prints `opsPerSec` and at least 10,000 iterations, at least 5x the baseline |
| `redteam` | A hostile-input suite with at least 6 net-new passing tests |

A commit is accepted only if it shows a measurable gain: a new verified package, more passing tests, a bundle at least 5% smaller, at least 50% fewer lines, or at least 5x more operations per second.

## How specifications are checked

The OpenAPI documents in `specs/valid/` are the descriptions that passed validation. The package gate reads one of them and compares its operations with the SDK and MCP surfaces. That comparison is about coverage of the document: every operation the document declares is represented in both places.

There is also a check for the project's own [SPEC.md](SPEC.md). `scripts/verify_spec.py` checks that it contains required facts, no longer contains old claims, and is the expected size. This is a check of the project description, not of an OpenAPI document.

## How documentation is checked

Package documentation is written in two files: `README.md` for people and `SKILL.md` for AI assistants. `scripts/gen_package_docs.py` writes a baseline from the OpenAPI document, including the title, version, base URL, authentication and operation list. It is deterministic, and it does not overwrite a file that no longer carries the baseline marker.

`scripts/verify_docs.py` is the acceptance gate for documentation work. Its targets include:

- **Package docs:** both files exist, are within the size limits, have a title or valid front matter, contain no placeholder text, and mention the real operation count. A polished package must also carry the polished marker, not the baseline marker, and its README must have a TypeScript example that imports something real and mention at least three real operations.
- **The root README:** it must start with a title, name Orchid, contain exactly one receipt block, mention the 5 / 50 / 5 targets and the catalog and AI index files, have several sections, and link only to files that exist.
- **AGENTS.md:** it needs headings that cover the overview, layout, commands, conventions and verification, plus working links.
- **llms.txt:** it must follow the expected index format, have sections and at least eight entries, and link to real paths.
- **The catalog:** `CATALOG.md` and its pages must list every promoted package exactly once, with no missing or extra rows, and state the package count.
- **The receipt:** the README block must contain the Shadow, Tokens and Commits lines, match the saved [docs/FACTORY_RECEIPT.md](docs/FACTORY_RECEIPT.md), and be recent enough.

The markers `<!-- orchid-docs: baseline -->` and `<!-- orchid-docs: polished -->` are signals to a reader or a tool. They are not placeholders. Baseline means the docs were generated from the specification and checked at that level; polished means a later pass edited and re-checked them.

## What the checks do not prove

- **They do not prove a package works against the real service.** The tests use stand-ins for the network and never need the real API.
- **Endpoint parity is coverage, not correctness.** It shows that every operation in the document appears in both surfaces. It does not show that a call has the right effect, handles every real response, or matches the live service.
- **A passing type check and test run do not prove the code is safe or complete.** They show that the code compiles and that the written tests pass. They do not replace a person's review.
- **The documentation gate checks the shape it can measure.** It checks required files, markers, counts, front matter and links. It does not mean a person read or approved every sentence.
- **A verified commit is machine-checked, not human-approved.** The history on `main` records what passed the gate, not what someone claimed.

## Known limits

- The project has no human audit. Do not use it in production without your own review. See [docs/EXPERIMENT.md](docs/EXPERIMENT.md).
- Not every package went through every later wave. A hard specification, or a gate that could not honestly be met, leaves a package at the last wave it passed.
- More API descriptions were collected than packages built: `specs/valid/` holds 10,000 files, while the repository has about 4,600 packages. The final receipt reports 4,582 promoted SDKs.
- Most package READMEs started as a machine-written baseline from the API description, and a smaller set was later checked by agents. The marker near the top of a README says which.
- The 5 / 50 / 5 figures are estimates from the run's own counters. Shadow spend is what the tokens would have cost at assumed list prices, not money paid. The run used promotional credits.
- About 81% of the tokens came from the audit sidecar, a second program that wrote attack examples, evaluation suites and audit notes. That material is not the shipped product and is not published here.
- The commit count includes documentation changes as well as package changes.
- The OpenAPI descriptions come from public sources and remain under their own licences. Orchid is not affiliated with, or endorsed by, the owners of those APIs. See [NOTICE.md](NOTICE.md) and [docs/REPO_MAP.md](docs/REPO_MAP.md).
- The run is over. No new work is being started, and the remaining board tickets are not a promise of future work.

For the final numbers, see [docs/FACTORY_RECEIPT.md](docs/FACTORY_RECEIPT.md). For the repository layout, see [docs/REPO_MAP.md](docs/REPO_MAP.md). For agent instructions, see [AGENTS.md](AGENTS.md).

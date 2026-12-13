---
title: "Overview"
description: "What Orchid is, what the repository holds, the headline numbers of the run, and where to start reading."
---

Orchid is a for-fun experiment. It asked one question: can a swarm of AI agents turn thousands of public API descriptions into small, tested software packages, with no human writing the code?

The answer is this repository. It holds 4,582 packages, each built from a public OpenAPI document (a machine-readable description of a web API) and accepted only after automated checks. Every package gives you two ways to call the same API:

- **An SDK** (software development kit): a TypeScript client library with one method per endpoint. It has no runtime dependencies and uses only the web-standard `fetch`, `URL`, `Headers` and `AbortController`.
- **An MCP server** (Model Context Protocol): a small tool interface that lets an AI assistant call the API, with strict input schemas and handlers wired to the SDK.

Each package is kept small: the minified, gzipped SDK is under 15 KB. Together the packages cover 128,097 API operations.

## The headline numbers

The run set three targets, called **5 / 50 / 5**, and finished above all three. The figures below are the final receipt, measured when the run stopped on Saturday 12 December 2026 at 7 PM Eastern time.

| Goal | Target | Final |
|---|---:|---:|
| Shadow compute | $5,000 | $6,141.61 |
| Tokens processed | 50 billion | 68.86 billion |
| Verified commits on `main` | 5,000 | 6,337 |

Two things to keep in mind when reading them:

- **Shadow compute is an estimate, not a bill.** It is what the tokens would have cost at assumed list prices ($0.10 per million fresh input tokens, $0.01 per million cached input tokens, $0.50 per million output tokens). Actual spend was $0.00, because the run used promotional credits. It is not an invoice.
- **Most tokens did not build packages.** About 81% came from an audit sidecar, a second program that wrote attack examples, evaluation suites and audit notes beside the builders. That output is test material, not product, and is not published here.

## How much to trust it

The code and these documents were produced by AI agents and checked by machines. They were not all reviewed by a person, and no person has audited the packages.

A package change had to pass an automated gate before it was merged: a strict type check, passing tests with none skipped, a size limit on the library, and a check that every operation in the API description appears in both the SDK and the MCP server. Passing the gate does not prove a package works against the real service: the tests use stand-ins for the network and never call the real API.

Do not use any of this in production without reviewing it yourself.

## Where the API descriptions come from

The input was about 10,000 public OpenAPI 3.x specifications collected from public sources, mainly Microsoft's Azure API descriptions and the APIs.guru directory. Each description stays under its own licence, which the MIT licence of Orchid's own code does not replace. Orchid is not affiliated with, or endorsed by, the owners of those APIs or by SubQ. [NOTICE.md](https://github.com/koryei/Orchid/blob/main/NOTICE.md) lists the sources and licences.

## Where to go next

- [Quickstart](quickstart.md) — install, run the tests and check one package yourself.
- [Packages](packages.md) — what is inside a package, and what the waves mean.
- [How it was built](how-it-was-built.md) — the ticket board, the workers and the acceptance gate.
- [Run tooling](run-tooling.md) — the programs that ran the factory and kept it healthy.
- [Run report](run-report.md) — the final numbers, what they mean and how much to trust them.
- [Verification](verification.md) — the quality rules a change had to pass.
- [Package catalog](catalog/index.md) — the full list of packages, split into pages.

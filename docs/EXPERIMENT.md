# About this experiment

Orchid was a for-fun experiment. It asked whether a group of AI agents could turn thousands of
public API descriptions into small software packages: an SDK (a code library for calling one web
API) and an MCP server (a plug that lets an AI assistant call it).

It used the SubQ Savant model (`subq-savant-1.4`, at api.subq.ai) during a period of free access,
which SubQ ends on 13 December 2026 at 11:59 PM Pacific time. The main run lasted about 68 hours,
from Wednesday 9 December to Saturday 12 December 2026.

## What the big numbers mean

The goal was called 5 / 50 / 5. This is the snapshot taken on Saturday at 7:03 PM Eastern time:

| Goal | Target | Snapshot |
|---|---:|---:|
| Shadow spend | $5,000 | $6,141.61 |
| Tokens (pieces of text the model processed) | 50 billion | 68.86 billion |
| Verified commits (saved changes that passed checks) | 5,000 | 6,337 |

Please read them with care:

- **"Shadow spend" is not money paid.** It is an estimate, worked out from token counts, of what
  the run would have cost at assumed prices: $0.10 per million new input tokens, $0.01 per million
  repeated input tokens and $0.50 per million output tokens. It is not an invoice.
- **Most of the tokens did not build packages.** About 81% came from an "audit sidecar", a second
  program that ran beside the builders. It wrote attack examples, evaluation suites and audit
  notes. That output is test material, not product, and it is not published here.
- The commit count includes documentation changes as well as package changes. Documentation work
  continued for a while after the snapshot.

The full receipt is in [FACTORY_RECEIPT.md](FACTORY_RECEIPT.md).

## How much to trust the code

- The packages are written by AI and checked by machines. **No person has audited them.**
- A package change had to pass an automated gate (`scripts/verify_milestone.mjs`) before it was
  merged: a strict type check, passing tests with none skipped, a size limit on the library, and a
  check that every operation in the API description appears in both the library and the server.
- Passing the gate does not prove a package works against the real service. The tests use
  stand-ins for the network and never need the real API.
- Not every package went through every later round of improvement.
- Not every package has its own README. Most of the READMEs that exist were generated straight
  from the API description, and a smaller set was then checked by agents. A hidden marker near the
  top of a README (`orchid-docs: baseline` or `orchid-docs: polished`) says which.

**Do not use any of this in production without reviewing it yourself.**

## No affiliation

This project is not affiliated with, or endorsed by, the owners of the APIs it describes, or by
SubQ. See [NOTICE.md](../NOTICE.md) for sources and licences.

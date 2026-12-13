# Repository map

What each part of the repository is for, in plain words.

```
README.md               start here
SPEC.md                 what Orchid is and the rules it ran under
CATALOG.md, catalog/    the list of packages
AGENTS.md               instructions for AI coding assistants
llms.txt                a short index for AI tools
LICENSE, NOTICE.md      terms, and credit for other people's material

packages/<name>/        one web API: library, MCP server, tests, benchmark
packages/core/          code shared by the packages
specs/valid/            the 10,000 API descriptions collected for the run

swarm/                  the job list (TASKS.jsonl) and worker settings
docs/                   the experiment note, final receipt, hourly health reports
scripts/                the programs that ran and checked the factory
receipt.py              counts tokens and commits and writes the receipt
replay_log.py           records the run for the time-lapse replay
sidecar_burner.py       the audit sidecar that wrote extra test material
launch.sh               starts everything on one computer
```

The run collected more API descriptions than it built: there are 10,000 files in `specs/valid/` and
about 4,600 packages.

## Inside `scripts/`

| File | What it does |
|---|---|
| `verify_milestone.mjs` | The gate package changes had to pass |
| `wave_feeder.py` | Kept the job list full, then switched the workers to documentation |
| `watchdog.py`, `ensure_watchdog.sh` | Restarted anything that stopped |
| `auto_push.py` | Sent finished work to GitHub, after checking it for keys |
| `stop_spending.sh` | Stops everything that calls the model before free access ends |
| `clean_worktrees.py` | Removed leftover working copies |
| `gen_package_docs.py`, `verify_docs.py`, `verify_spec.py` | Wrote and checked the documentation |
| `stamp_receipt.py`, `receipt.sh` | Printed and copied the run's numbers |
| `health_report.py`, `queue_health_ticket.py` | The hourly health check |
| `public_proxy.py`, `replay.html`, `public_assets/` | The read-only public viewer and replay |

The live dashboard page that `public_proxy.py` serves (`scripts/dashboard.html`) is not published
here.

## Created while running, and not stored in git

`node_modules/`, `.venv/`, `.atrui/` (the builder's state and logs), `TELEMETRY.json`,
`SIDECAR_LIVE.md`, `FINAL_RECEIPT.md`, `audits/`, `evals/`, `fixtures/`,
`packages/*/fixtures/`, `packages/_workflows/`, and the key files `.env` and `keys.env`.

## Possible later cleanup

These were left as they are because running programs start them by these paths.

- Move the factory programs into an `ops/` folder, away from the product.
- Move test material out of `packages/*/fixtures/` into one top-level `fixtures/` folder. On the
  machine that ran Orchid, about 80,000 folders under `packages/` hold only this material and are
  not part of the published repository.

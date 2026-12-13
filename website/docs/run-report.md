---
title: "What happened during the run"
description: "An honest post-mortem of the Orchid run, drawn from its logs, its ticket board and its commit history."
---

This page looks back at the 68-hour Orchid run and asks what actually went wrong, what was done about it, and what was never finished. Everything here comes from the repository's own records: the swarm log, the watchdog log, the feeder log, the push log, the sidecar log, the ticket board and the commit history. Where a number appears, it is copied from one of those files.

Orchid's code and documentation were written by AI agents and checked by machines. They were not all reviewed by a person, so treat this account as a summary of machine records, not as a human audit.

## The timeline in one glance

- **Wed 9 Dec, evening.** The project is staged, then renamed to Orchid. The 10,000 OpenAPI documents are added, the keys are configured, and the first packages start merging. The watchdog starts at 23:23 with 55 workers and a sidecar limit of 4 requests per key.
- **Thu 10 and Fri 11 Dec.** The long middle: packages, then deeper waves (chaos tests, bundle optimisation, line-count purges, sub-5 KB bundles, benchmarks, red-team tests) run in parallel. Rate limits, worktree leftovers and runaway runs are the constant background.
- **Sat 12 Dec, 17:00 Eastern.** The feeder switches from package work to documentation work. Waiting wave tickets are parked, not deleted.
- **Sat 12 Dec, 19:00 Eastern.** The hard stop. The feeder logs `phase -> STOPPED`. The final receipt records 4,582 packages covering 128,097 API operations, 6,337 commits, 68.86 billion tokens and $6,141.61 of shadow compute (an estimate at list prices, not a bill).

The collected specs were never all built: there are 10,000 documents in `specs/valid/` and about 4,600 packages. Many APIs failed validation, the acceptance gate, or simply ran out of time.

## Rate limits were the weather of the run

Every worker shared 13 API keys, so HTTP 429 ("too many requests") was everywhere. The swarm log is full of `account subq_N stopped (429 rate limit); continuing on account subq_N`, and the final receipt counts 10,526 rate-limit responses on the sidecar alone.

The interesting part is what the limit did to tuning. Early on, the watchdog reacted to pressure by throttling the sidecar: `adaptive sidecar limit: 4 -> 2 per key (atrui_429_60s=11)`. That protects the builder but starves the sidecar's dollar floor. Later the policy flipped: the watchdog kept the sidecar at a fixed level and only logged `429 pressure noted (atrui_429_60s=8) but holding sidecar at 7/key to protect the floor` (158 such lines in the log).

One experiment failed cleanly and was undone. On 11 Dec the limit was raised to 12 per key (`adaptive sidecar limit: 7 -> 12 per key (atrui_429_60s=0)`), and within six minutes the floor monitor reported `FLOOR BREACH: last 300s = 148,733 tok/s, $56.02/hr (floors 230,000 tok/s, $95/hr)`. The run was restarted with 7 per key. More concurrency produced more errors, not more throughput.

## The worktree leak

Atrui gives each ticket its own private copy of the repository, called a worktree. When a run was interrupted, the copy and its branch were left behind, and the next attempt died with `could not prepare a workspace: environment already exists for this ticket`. This single error is behind a large share of the board's blocked tickets, for example `docs-smoke-test-1`.

Two defences were added. A cleanup script, `scripts/clean_worktrees.py`, removes leftover worktrees but refuses to touch a ticket that is in progress or a folder a running program is using. The watchdog also prunes orphaned worktrees on a timer; its log shows 60 rounds of `pruned N stale orphaned worktree(s)`. The error still appears late in the run, so the fix reduced it rather than eliminating it.

## Runs that ran away, and replies that were cut off

Many tickets failed with `the run used more than 40 turns (41 requests, $0.0941) and was stopped by the safety limit`. An agent that kept circling a stubborn verifier error burned its whole turn budget and was discarded.

Two changes followed. The turn cap for the watchdog's launch was raised (`--max-turns`, default 80, with the note that the hardest tickets need more than Atrui's default 40), and the feeder started writing explicit instructions into every ticket: write files early and small, because one reply is capped at about 16K tokens, and finish by turn 30.

That instruction came from evidence: the feeder's own notes record that 98% of small specs passed first time, but only 57% of specs over 400 KB did, because the agent tried to write one huge file in a single reply and the reply was truncated. Even after the changes, `the run used more than 80 turns` appears near the end, so the cap was raised, not removed.

## Two writers on one board

The feeder adds tickets while Atrui rewrites `swarm/TASKS.jsonl` for every status change, and Atrui holds no lock across processes. The log shows the collision plainly: `ERROR: could not update TASKS.jsonl: Atrui kept overwriting the change` and `board update #7: Atrui overwrote 1 change(s); retrying`.

The repair was a careful writer: take a file lock, prepare the new board, check that the board has not changed in the meantime, swap it in, then wait and verify that every added or parked ticket survived. If Atrui overwrote the change, it retries (up to 10 attempts). After that, the feeder reports retries instead of losing tickets.

## When Atrui itself hung

The builder occasionally stopped answering on its status endpoint. The watchdog log records 40 lines of `SELF-HEAL: Atrui unhealthy (http_failures=4) — restarting atrui cleanly`, followed by force-killing stubborn processes 39 times. Later the trigger changed to a quiet log (`swarm_log_stalled=600s`), which caused restarts every ~11 minutes on Saturday evening once the board was empty. This is a watchdog doing its job and also a watchdog with nothing left to watch: it was eventually stopped.

## The sidecar floors

The sidecar was required to stay above 230,000 tokens per second and $95 per hour. The watchdog log shows 22 floor breaches and 19 recoveries. The dollar floor was usually the binding one (for example `$89.66/hr`, `$92.67/hr`), and one outage lasted 6,332 seconds before recovery. Once the sidecar was alive but frozen: `SELF-HEAL: sidecar stuck (no new tokens for 167s, state file age 5s) — restarting it`.

Hourly health reports recorded the same story: verdicts of ACTION when the sidecar sat below its floors, and OK later once it recovered.

## Wasted sidecar output

Most tokens went to the sidecar (about 81% according to [the experiment note](EXPERIMENT.md)), and a large share of its batches failed to parse: `parse/persist failed: Expecting ',' delimiter`, `Unterminated string starting at`, `Model response did not contain a valid JSON object`, plus socket timeouts. These are truncated or malformed model outputs, and each one is paid for but unusable. The sidecar's product was test material, and it is not shipped, which is why this waste inflates the token count without adding packages.

The builder's own ledger produced a related alert: in 24 hours, $64.98 of $188.88 (34%) went on work that did not merge, most often ordinary failed attempts. Those are the builder's ledger figures, not the shadow estimate on the receipt.

## Pushes, and a script that would not run

The push daemon failed repeatedly at first (`push FAILED ... error: failed to push some refs`) because the remote had diverged. Worse, an edit left a syntax error, and the log shows the traceback twice: `File ".../auto_push.py", line 91 ... SyntaxError: invalid syntax`. It was fixed and restarted at 17:47, after which the log is a run of `pushed +N commit(s) to origin/main`.

## Scope violations and shared files

The gate records `changed files outside the file scope: node_modules` and `packages/.tmp-keepalive` when an agent installs something or leaves scratch files. Those tickets fail even if their tests pass. The other recurring collision is `back on the queue (its files are in use by another ticket; will retry)`, which happened hundreds of times for packages such as the Azure resources specs, where several wave tickets share a package and `loc-purge` tickets also share `packages/core/`. The feeder tries not to run two tickets on one package, and the shared-code rule confines each purge agent to its own folder inside `packages/core/src/kits/`.

## The final documentation phase

The documentation phase started at 17:00 rather than the earlier planned 16:00, because the owner asked for open tickets to finish first (`schedule: Final Polish & Docs begins Sat 2026-12-12 05:00 PM EST`).

It exposed its own failure modes. The docs generator never overwrites an existing file, so many batch tickets had nothing to write, and the agent was then failed for `unresolved blocker: nothing to commit` even though its check had passed. Several batches lost three attempts to leftover worktrees. The receipt-refresh tickets collided with the polish tickets that edit the same README: `docs-receipt-stamp-2` failed three times with `merge conflict: git rebase: error: cannot rebase: You have unstaged changes.`, while `docs-receipt-stamp-3` merged as `149bbc7`.

## What was left unfinished

At the end the board held 6,590 tickets: 6,403 done, 93 blocked, 94 still waiting. The blocked ones fall into a few honest groups:

- Benchmark tickets, parked by decision: `parked: 5x benchmark tickets rarely merge; stopped by owner decision 2026-12-12`.
- Wave tickets that never started: `deferred: the Final Polish and Docs phase began`.
- Three-attempt failures: runaway runs, timeouts, leftover worktrees, merge conflicts.
- A few hard APIs, such as the rescue ticket for the Adobe AEM package, which never passed.

Many packages never reached the later waves. No package was checked against the real service: its tests use stand-ins for the network. And because the stop was a deadline, the documentation polish that continued after the snapshot is not reflected in the receipt's commit count.

## What the run teaches

The queue was rarely the problem; contention was. Rate limits, shared files and half-deleted worktrees cost more than any hard API. The fixes that worked were the boring ones: verify after writing, lock the board, clean up before starting, and stop raising concurrency once errors climb. The fixes that only half worked were the ones that depended on an agent's own judgement about when to stop writing.

See also [the final receipt](FACTORY_RECEIPT.md) and [the repository map](REPO_MAP.md).

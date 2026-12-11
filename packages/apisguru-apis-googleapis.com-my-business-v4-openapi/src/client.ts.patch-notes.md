Notes for the chaos-test hardening pass.

1. src/body.ts decodes empty response bodies (204 No Content) to `null`, so a
   successful result is always valid JSON when forwarded through an MCP tool.
2. src/client.ts tracks the caller's AbortSignal: once it is aborted the retry
   loop stops immediately instead of starting an attempt with a dead signal.

Chaos suites live in test/chaos-http.test.ts and test/chaos-oauth.test.ts and
run against a stateful local Bun.serve mock (test/chaos-helpers.ts).
bench/bench.ts measures SDK/MCP dispatch throughput over 10000 iterations.

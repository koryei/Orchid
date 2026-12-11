Chaos matrix for apisguru-apis-azure.com-network-virtualnetworkgateway-2018-02-01-swagger
(implemented by test/chaos.test.ts and test/chaos-retry.test.ts)

  429 rate limit + Retry-After   retry then succeed, honour delay, cap at 2s, surface ApiError, redact body
  502 / 503 / 504 transient     retry, exhaust budget, no retry on 4xx, budget per call, recover after mix
  AbortController              timeout abort, retry after timeout, caller abort, pre-aborted signal
  Malformed / empty payloads   bad JSON on 200, bad JSON on error, non-JSON text, 204, empty 200, 202 headers
  OAuth refresh race           single-flight, re-refresh, failed refresh not cached, no stale token per retry
  Stateful ARM mock            CRUD lifecycle, shared key, ETag 409, nextLink pagination, concurrent writes
  MCP under fault injection    stateful tool calls, 503 recovery, schema rejection, 504 exhaustion

Benchmark: bench/bench.ts runs 20,000 real SDK/MCP dispatch iterations and prints
{"opsPerSec": N, "iterations": 20000} as its final line.

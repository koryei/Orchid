/**
 * Replays one recorded chaos scenario (a sequence of HTTP outcomes) against the
 * SDK and reports the resulting call count, so flaky retry behaviour can be
 * reproduced outside the test runner:
 *
 *   bun packages/<slug>/tmp_patch.ts
 */

import { OrchidClient, type FetchLike } from "./src/client";

type Outcome =
  | { kind: "status"; status: number; retryAfter?: string }
  | { kind: "json"; body: unknown }
  | { kind: "network-error" };

const scenario: Outcome[] = [
  { kind: "status", status: 429, retryAfter: "0" },
  { kind: "status", status: 503 },
  { kind: "network-error" },
  { kind: "json", body: { value: [{ name: "recovered" }] } },
];

let call = 0;
const fetch: FetchLike = async () => {
  const outcome = scenario[Math.min(call, scenario.length - 1)];
  call += 1;
  if (!outcome) {
    throw new Error("empty scenario");
  }
  switch (outcome.kind) {
    case "status":
      return new Response(JSON.stringify({ error: { code: `Status${outcome.status}` } }), {
        status: outcome.status,
        headers: outcome.retryAfter ? { "Retry-After": outcome.retryAfter } : {},
      });
    case "network-error":
      throw new TypeError("fetch failed");
    default:
      return new Response(JSON.stringify(outcome.body), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
  }
};

const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 4 });
const result = await client.call("Operations_List");
process.stdout.write(`${JSON.stringify({ calls: call, result })}\n`);

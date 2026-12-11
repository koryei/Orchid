/**
 * Deterministic micro-benchmark for the Amplify SDK and MCP dispatch path.
 *
 * Every iteration performs one real SDK call (URL building, header assembly,
 * path filling, query encoding, body sanitising, JSON round-trip) and one real
 * MCP tool invocation (bounded input check, Zod parse, handler) against an
 * in-process fetch stub, so the number reflects the library work and not the
 * network. The last line is the machine-readable result:
 *
 *   {"opsPerSec": N, "iterations": M}
 */
import { AmplifyClient } from "../src/client";
import { callTool } from "../src/mcp";

const ITERATIONS = 20_000;
const APP_ID = "d1abcdefghijkl";

const payload = { app: { appId: APP_ID, name: "bench", tags: { env: "bench" } } };

const fetchStub = (async (): Promise<Response> =>
  new Response(JSON.stringify(payload), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  })) as unknown as typeof globalThis.fetch;

const client = new AmplifyClient({
  fetch: fetchStub,
  headers: { Authorization: "AWS4-HMAC-SHA256 Credential=bench" },
  maxRetries: 0,
});

/**
 * Runs `task` `ITERATIONS` times, awaiting each call so the event loop is not
 * flooded, and returns the measured throughput.
 */
async function measure(task: (index: number) => Promise<unknown>): Promise<number> {
  const started = performance.now();
  for (let i = 0; i < ITERATIONS; i += 1) {
    await task(i);
  }
  const elapsedMs = performance.now() - started;
  return Math.round((ITERATIONS / Math.max(elapsedMs, 0.001)) * 1000);
}

const sdk = await measure((i) =>
  i % 2 === 0
    ? client.getBranch(APP_ID, `main-${i % 7}`)
    : client.createApp({ name: `app-${i % 5}`, tags: { run: String(i % 3) } })
);

const mcp = await measure((i) =>
  i % 2 === 0
    ? callTool("GetApp", { appId: APP_ID }, client)
    : callTool("ListBranches", { appId: APP_ID, maxResults: 10 }, client)
);

const opsPerSec = Math.round((sdk + mcp) / 2);

console.log(
  JSON.stringify({
    opsPerSec,
    iterations: ITERATIONS * 2,
    sdkOpsPerSec: sdk,
    mcpOpsPerSec: mcp,
  })
);

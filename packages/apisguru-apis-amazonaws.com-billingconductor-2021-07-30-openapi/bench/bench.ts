/**
 * Deterministic micro-benchmark for the Billing Conductor SDK and MCP server.
 *
 * Every iteration dispatches one real SDK request (URL building, payload
 * sanitization, header handling, token refresh, response parsing) against an
 * in-process fetch stub, then one real MCP tool handler over the same client.
 * The last line printed is JSON: {"opsPerSec": number, "iterations": number}.
 */
import { BillingConductorClient, SDK_ENDPOINTS, appendQuery } from "../src/client";
import { callTool } from "../src/mcp";

const ITERATIONS = 20_000;
const BASE = "https://billingconductor.us-east-1.amazonaws.com";

let fetchCalls = 0;

/** In-process fetch stub: no sockets, no timers, deterministic JSON payloads. */
async function stubFetch(input: string | URL | Request, init?: RequestInit): Promise<Response> {
  fetchCalls += 1;
  const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
  if (!url.startsWith(BASE)) {
    throw new Error(`unexpected origin ${url}`);
  }
  const method = init?.method ?? "GET";
  const body = method === "GET" || method === "DELETE" ? "" : JSON.stringify({ Arn: "arn-bench" });
  return new Response(body, { status: 200, headers: { "Content-Type": "application/json" } });
}

async function run(): Promise<number> {
  const client = new BillingConductorClient({
    fetch: stubFetch as typeof globalThis.fetch,
    maxRetries: 0,
    tokenProvider: () => Promise.resolve("bench-token"),
  });

  // Warm up both code paths so the first iteration does not skew the measurement.
  for (let i = 0; i < 200; i += 1) {
    await client.listBillingGroups({ BillingPeriod: "2024-01" }, { MaxResults: 5 });
    await callTool("ListBillingGroups", { BillingPeriod: "2024-01" }, client);
  }
  client.invalidateToken();

  const started = performance.now();
  for (let i = 0; i < ITERATIONS; i += 1) {
    const endpoint = SDK_ENDPOINTS[i % SDK_ENDPOINTS.length];
    if (endpoint === undefined) {
      throw new Error("SDK_ENDPOINTS is empty");
    }
    await client.listBillingGroups({ BillingPeriod: "2024-01" }, { MaxResults: 5 });
    await callTool("ListBillingGroups", { BillingPeriod: "2024-01", QueryMaxResults: "7" }, client);
    appendQuery(endpoint.path, { probe: i });
  }
  const elapsedMs = performance.now() - started;
  if (fetchCalls === 0) {
    throw new Error("benchmark dispatched no requests");
  }
  const dispatches = ITERATIONS * 2;
  return (dispatches / elapsedMs) * 1000;
}

const opsPerSec = Math.round(await run());
console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));

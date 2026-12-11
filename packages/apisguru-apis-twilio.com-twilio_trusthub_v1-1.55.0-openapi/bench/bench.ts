/**
 * Deterministic micro-benchmark for the Trusthub SDK and MCP dispatch layer.
 * Prints JSON {"opsPerSec": number, "iterations": number} as its last line.
 */
import { SDK_ENDPOINTS, buildUrl, createClient, encodeForm } from "../src/client.js";
import { MCP_TOOLS, callTool, createToolContext } from "../src/mcp.js";

const ITERATIONS = 10_000;
const BASE = "https://trusthub.sandbox.test";

function okResponse(): Response {
  return new Response(JSON.stringify({ sid: "BU1", status: "draft" }), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}

async function runSdkDispatch(): Promise<void> {
  const client = createClient({ baseUrl: BASE, fetch: async () => okResponse(), maxRetries: 0 });
  for (let index = 0; index < ITERATIONS; index += 1) {
    const endpoint = SDK_ENDPOINTS[index % SDK_ENDPOINTS.length];
    if (!endpoint) continue;
    buildUrl(BASE, endpoint.path, pathParamsFor(endpoint.path), { PageSize: 50, Page: index % 7 });
    await client.fetchCustomerProfile("BU1");
  }
}

function pathParamsFor(path: string): Record<string, string> {
  const params: Record<string, string> = {};
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const key = match[1];
    if (key) params[key] = key === "Sid" ? "BU1" : `BU${"0".repeat(32)}`;
  }
  return params;
}

async function runMcpDispatch(): Promise<void> {
  const context = createToolContext({ baseUrl: BASE, fetch: async () => okResponse(), maxRetries: 0 });
  const tool = MCP_TOOLS.find((candidate) => candidate.name === "trusthub_FetchCustomerProfile");
  if (!tool) throw new Error("missing trusthub_FetchCustomerProfile tool");
  for (let index = 0; index < ITERATIONS; index += 1) {
    encodeForm({ FriendlyName: `bench-${index}`, PageSize: index });
    await callTool(tool.name, { sid: "BU1" }, context);
  }
}

const started = performance.now();
await runSdkDispatch();
await runMcpDispatch();
const elapsedMs = Math.max(performance.now() - started, 0.001);
const iterations = ITERATIONS * 2;

console.log(
  JSON.stringify({ opsPerSec: Math.round((iterations / elapsedMs) * 1000), iterations })
);

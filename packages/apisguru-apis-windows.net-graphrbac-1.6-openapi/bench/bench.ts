import { GraphClient, SDK_ENDPOINTS, type FetchLike, type PathParams } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";

/**
 * Deterministic micro-benchmark of real SDK and MCP dispatch.
 *
 * Every iteration performs one SDK dispatch through `GraphClient.request`
 * against an in-process fetch stub, and one MCP tool handler invocation, so
 * the measured path includes URL building, header assembly, JSON encoding,
 * response parsing and the Zod schema validation of the MCP tool.
 */

const TENANT = "contoso.onmicrosoft.com";
const ITERATIONS = 12_000;

const payload = new TextEncoder().encode(
  JSON.stringify({ value: [{ objectId: "o-1", displayName: "Contoso" }] })
);

const fetchStub: FetchLike = async () =>
  new Response(payload, { status: 200, headers: { "Content-Type": "application/json" } });

const client = new GraphClient({
  fetch: fetchStub,
  tenantId: TENANT,
  accessToken: "bench-token",
  maxRetries: 0,
});

/** Placeholder values so every route can be dispatched without a real tenant. */
function paramsFor(path: string): PathParams {
  const params: Record<string, string> = {};
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1] ?? "";
    if (name.length > 0 && name !== "tenantID") {
      params[name] = "bench-id";
    }
  }
  return params;
}

const endpoints = SDK_ENDPOINTS.map((endpoint) => ({
  operationId: endpoint.operationId,
  pathParams: paramsFor(endpoint.path),
}));

const tool = MCP_TOOLS.find((entry) => entry.name === "users_list");
if (!tool) {
  throw new Error("users_list tool missing");
}

async function run(): Promise<number> {
  const started = performance.now();
  for (let index = 0; index < ITERATIONS; index += 1) {
    const endpoint = endpoints[index % endpoints.length];
    if (endpoint === undefined) {
      throw new Error("no endpoint to dispatch");
    }
    await client.request(endpoint.operationId, { pathParams: endpoint.pathParams });
    await tool.handler({});
  }
  const elapsedMs = performance.now() - started;
  return Math.round((ITERATIONS / elapsedMs) * 1000);
}

const opsPerSec = await run();
console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));

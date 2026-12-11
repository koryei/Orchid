import { OrchidClient, SDK_ENDPOINTS, type FetchLike, type JsonValue } from "../src/client";
import { createMcpServer, type McpTool } from "../src/mcp";

const SUBSCRIPTION = "sub-bench";
const ITERATIONS = 12000;

const fetchStub: FetchLike = async () =>
  new Response(JSON.stringify({ ok: true, value: [] }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

const client = new OrchidClient({
  baseUrl: "http://localhost:1",
  subscriptionId: SUBSCRIPTION,
  token: "bench-token",
  maxRetries: 0,
  fetch: fetchStub,
});

const mcp = createMcpServer(client);
const tools: readonly McpTool[] = mcp.tools;

/** Fill every placeholder of a path template with a safe sample value. */
function pathParamsOf(path: string): Record<string, string> {
  const params: Record<string, string> = {};
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1] ?? "";
    if (name !== "subscriptionId") {
      params[name] = `sample-${name}`;
    }
  }
  return params;
}

const sdkInputs = SDK_ENDPOINTS.map((endpoint) => ({
  operationId: endpoint.operationId,
  pathParams: pathParamsOf(endpoint.path),
  body: endpoint.method === "GET" || endpoint.method === "DELETE" ? undefined : { sample: true },
}));

const mcpInputs = tools.map((tool) => {
  const input: Record<string, unknown> = {};
  for (const match of tool.path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1] ?? "";
    if (name !== "subscriptionId") {
      input[name] = `sample-${name}`;
    }
  }
  if (tool.method !== "GET" && tool.method !== "DELETE") {
    input.body = { sample: true };
  }
  return { name: tool.name, input };
});

async function dispatchSdk(index: number): Promise<void> {
  const entry = sdkInputs[index % sdkInputs.length];
  if (!entry) {
    throw new Error("empty SDK input table");
  }
  const result = await client.invoke<JsonValue>(entry.operationId, {
    pathParams: entry.pathParams,
    body: entry.body,
  });
  if (!result) {
    throw new Error("SDK dispatch returned no result");
  }
}

async function dispatchMcp(index: number): Promise<void> {
  const entry = mcpInputs[index % mcpInputs.length];
  if (!entry) {
    throw new Error("empty MCP input table");
  }
  const result = await mcp.callTool(entry.name, entry.input);
  if (result.isError) {
    throw new Error(`MCP dispatch failed for ${entry.name}`);
  }
}

async function run(): Promise<void> {
  // Warm up so timers, promise scheduling and JIT are settled before timing.
  for (let i = 0; i < 200; i += 1) {
    await dispatchSdk(i);
    await dispatchMcp(i);
  }

  const started = Bun.nanoseconds();
  for (let i = 0; i < ITERATIONS; i += 1) {
    await dispatchSdk(i);
    await dispatchMcp(i);
  }
  const elapsedNs = Bun.nanoseconds() - started;
  const elapsedSec = elapsedNs / 1e9;
  const opsPerSec = Math.round((ITERATIONS * 2) / (elapsedSec > 0 ? elapsedSec : 1));

  console.log(
    `bench: ${ITERATIONS} SDK + ${ITERATIONS} MCP dispatches in ${elapsedSec.toFixed(3)}s over ${SDK_ENDPOINTS.length} endpoints`
  );
  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
}

await run();

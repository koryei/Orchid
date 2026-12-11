/**
 * Deterministic micro-benchmark of real SDK and MCP dispatch.
 *
 * Each iteration builds a URL through `KafkaClient.buildUrl`, dispatches one
 * endpoint through the transport against an in-memory mock fetch, and then
 * dispatches one MCP tool through its Zod schema and handler. The last line of
 * stdout is the JSON metrics object.
 */
import {
  KafkaClient,
  SDK_ENDPOINTS,
  type JsonObject,
  type OperationId,
} from "../src/client";
import { MCP_TOOLS, callTool } from "../src/mcp";

const ITERATIONS = 10_000;
const CLUSTER = "arn:aws:kafka:us-east-1:123456789012:cluster/bench/abc";

const fetchImpl = async (): Promise<Response> =>
  new Response(JSON.stringify({ ClusterInfo: { ClusterName: "bench" } }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

const client = new KafkaClient({ fetch: fetchImpl as typeof globalThis.fetch });

async function dispatchSdk(index: number): Promise<void> {
  const endpoint = SDK_ENDPOINTS[index % SDK_ENDPOINTS.length];
  if (endpoint === undefined) {
    throw new Error("no endpoint to dispatch");
  }
  const pathParams: Record<string, string | number> = {};
  for (const match of endpoint.path.matchAll(/\{([^}]+)\}/g)) {
    const key = match[1];
    if (key !== undefined) {
      pathParams[key] = key === "revision" ? 1 : CLUSTER;
    }
  }
  const query = { maxResults: 10, nextToken: "tok" };
  client.buildUrl(endpoint.path, pathParams, query);
  const operationId = endpoint.operationId as OperationId;
  const body = endpoint.method === "GET" || endpoint.method === "DELETE" ? undefined : { tags: {} };
  await client.call(operationId, {}, pathParams, query, body);
}

async function dispatchMcp(index: number): Promise<void> {
  const tool = MCP_TOOLS[index % MCP_TOOLS.length];
  if (tool === undefined) {
    throw new Error("no tool to dispatch");
  }
  const input: JsonObject = { clusterArn: CLUSTER };
  if (tool.inputSchema.safeParse(input).success) {
    await callTool(tool.name, input, client);
    return;
  }
  let rejected = false;
  try {
    await callTool(tool.name, input, client);
  } catch {
    rejected = true;
  }
  if (!rejected) {
    throw new Error(`tool ${tool.name} accepted an input its schema rejects`);
  }
}

const started = performance.now();
for (let i = 0; i < ITERATIONS; i += 1) {
  await dispatchSdk(i);
  await dispatchMcp(i);
}
const elapsedMs = performance.now() - started;
const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);

console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));

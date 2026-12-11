/**
 * Deterministic micro-benchmark for the Things Graph SDK and MCP dispatch.
 *
 * Measures the in-process cost of building a request (URL resolution, query
 * merging, header construction) plus MCP tool lookup and Zod validation, using
 * an in-memory transport so no sockets are involved. Prints one JSON line:
 * {"opsPerSec": number, "iterations": number}
 */
import { OPERATION_IDS, ThingsGraphClient, appendQuery, resolveSameOrigin } from "../src/client";
import { callTool, findTool } from "../src/mcp";

const ITERATIONS = 12_000;
const BASE = "https://iotthingsgraph.us-east-1.amazonaws.com";
const DEVICE_URN = "urn:tdm:us-east-1/123456789012/default:device:LightBulb";

const fetchStub = (async (
  _input: RequestInfo | URL,
  _init?: RequestInit
): Promise<Response> =>
  new Response(JSON.stringify({ descriptions: [], things: [] }), {
    status: 200,
    headers: { "Content-Type": "application/x-amz-json-1.1" },
  })) as typeof globalThis.fetch;

const client = new ThingsGraphClient({ fetch: fetchStub, maxRetries: 0 });

async function dispatch(index: number): Promise<void> {
  const operationId = OPERATION_IDS[index % OPERATION_IDS.length] ?? "GetEntities";
  const path = appendQuery(client.operationPath(operationId), { maxResults: 10 });
  const url = resolveSameOrigin(BASE, path);
  if (!url.startsWith(BASE)) {
    throw new Error("origin escaped");
  }
  const tool = findTool(operationId);
  if (tool === undefined) {
    throw new Error(`missing MCP tool for ${operationId}`);
  }
  tool.inputSchema.safeParse({ ids: [DEVICE_URN], entityId: DEVICE_URN, maxResults: 10 });
  await client.searchThings({ entityId: DEVICE_URN, maxResults: 10 });
  await callTool("GetEntities", { ids: [DEVICE_URN] }, client);
}

async function main(): Promise<void> {
  // Warm-up keeps the first-call JIT/alloc cost out of the measured window.
  for (let i = 0; i < 200; i += 1) {
    await dispatch(i);
  }
  const started = performance.now();
  for (let i = 0; i < ITERATIONS; i += 1) {
    await dispatch(i);
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);
  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
}

await main();

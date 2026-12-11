/**
 * Deterministic micro-benchmark for real SDK and MCP dispatch.
 *
 * The transport is an in-process responder (no sockets, no timers), so the
 * numbers only measure Orchid's own URL building, header handling, body
 * serialisation, JSON parsing, MCP Zod validation and tool dispatch.
 */
import { ApiGatewayV2Client, SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS, type McpTool } from "../src/mcp";

const ITERATIONS = 12_000;
const WARMUP = 1_000;

const RESPONSES: Record<string, string> = {
  "GET /v2/apis/{apiId}": '{"ApiId":"a1","Name":"bench"}',
  "GET /v2/apis": '{"Items":[{"ApiId":"a1"}],"NextToken":"t1"}',
  "POST /v2/apis": '{"ApiId":"a2"}',
  "GET /v2/apis/{apiId}/routes/{routeId}": '{"RouteId":"r1","RouteKey":"GET /items"}',
  "GET /v2/tags/{resource-arn}": '{"Tags":{"env":"bench"}}',
};

function respond(url: string, method: string): Response {
  const path = new URL(url).pathname;
  for (const [key, body] of Object.entries(RESPONSES)) {
    const [verb, template] = key.split(" ");
    if (verb !== method || template === undefined) {
      continue;
    }
    const pattern = new RegExp(`^${template.replace(/\{[^}]+\}/g, "[^/]+")}$`);
    if (pattern.test(path)) {
      return new Response(body, { headers: { "Content-Type": "application/json" } });
    }
  }
  return new Response("{}", { headers: { "Content-Type": "application/json" } });
}

const fetchImpl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
  return respond(url, init?.method ?? "GET");
};

function requireTool(name: string): McpTool {
  const tool = MCP_TOOLS.find((candidate) => candidate.name === name);
  if (tool === undefined) {
    throw new Error(`benchmark requires the ${name} MCP tool`);
  }
  return tool;
}

const client = new ApiGatewayV2Client({ fetch: fetchImpl as typeof globalThis.fetch, maxRetries: 0 });
const getApiTool = requireTool("GetApi");
const getApisTool = requireTool("GetApis");

async function dispatch(index: number): Promise<void> {
  const endpoint = SDK_ENDPOINTS[index % SDK_ENDPOINTS.length];
  if (endpoint === undefined) {
    throw new Error("SDK_ENDPOINTS is empty");
  }
  switch (index % 5) {
    case 0:
      await client.getApi("a1");
      break;
    case 1:
      await client.getApis({ maxResults: "5", nextToken: "t1" });
      break;
    case 2:
      await client.createApi({ name: "bench", protocolType: "HTTP" });
      break;
    case 3:
      await client.getRoute("a1", "r1");
      break;
    default:
      await client.getTags("arn:aws:apigateway:us-east-1::/apis/a1");
      break;
  }
  await getApiTool.handler({ apiId: "a1" }, client);
  await getApisTool.handler({ maxResults: "1" }, client);
}

async function run(iterations: number): Promise<void> {
  for (let i = 0; i < iterations; i += 1) {
    await dispatch(i);
  }
}

await run(WARMUP);

const started = performance.now();
await run(ITERATIONS);
const elapsedMs = performance.now() - started;

const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);

console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));

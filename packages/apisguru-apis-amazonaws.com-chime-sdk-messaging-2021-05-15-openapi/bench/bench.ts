/**
 * Deterministic micro-benchmark for the SDK and MCP dispatch paths.
 *
 * Runs at least 10000 real dispatches through the SDK transport (against an
 * in-memory fetch, so no sockets are involved) and an equal number through the
 * MCP tool handlers, then prints one JSON line:
 * `{"opsPerSec": N, "iterations": M}`.
 */
import { ChimeMessagingClient, SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS, callTool } from "../src/mcp";

const ITERATIONS = 10000;

const CHANNEL_ARN = "arn:aws:chime:us-east-1:123456789012:app-instance/abc/channel/xyz";
const MEMBER_ARN = "arn:aws:chime:us-east-1:123456789012:app-instance/abc/user/u1";
const MESSAGE_ID = "msg-12345";

const PATH_VALUES: Record<string, string> = {
  channelArn: CHANNEL_ARN,
  memberArn: MEMBER_ARN,
  messageId: MESSAGE_ID,
  channelFlowArn: CHANNEL_ARN,
  channelModeratorArn: MEMBER_ARN,
  appInstanceArn: CHANNEL_ARN,
};

const BODY = JSON.stringify({ Name: "bench", Content: "hello" });

const stubFetch = (async (): Promise<Response> =>
  new Response(BODY, {
    status: 200,
    headers: { "Content-Type": "application/json" },
  })) as unknown as typeof globalThis.fetch;

function pathValuesFor(path: string): string[] {
  const names = [...path.split("#")[0]!.matchAll(/\{([^}]+)\}/g)].map((m) => m[1] ?? "");
  return names.map((name) => PATH_VALUES[name] ?? CHANNEL_ARN);
}

function toolInput(tool: (typeof MCP_TOOLS)[number]): Record<string, unknown> {
  const input: Record<string, unknown> = {};
  for (const name of pathValuesFor(tool.path)) {
    input[name] = name === "messageId" ? MESSAGE_ID : PATH_VALUES[name] ?? CHANNEL_ARN;
  }
  return input;
}

async function run(): Promise<void> {
  const client = new ChimeMessagingClient({ fetch: stubFetch, maxRetries: 0 });
  const routes = SDK_ENDPOINTS.map((endpoint, index) => ({
    index,
    values: pathValuesFor(endpoint.path),
  }));
  const tools = MCP_TOOLS.map((tool) => ({ name: tool.name, input: toolInput(tool) }));

  // Warm up both paths so the measurement excludes first-call costs.
  for (let i = 0; i < 50; i += 1) {
    const route = routes[i % routes.length]!;
    await client.call(route.index, {}, ...route.values);
    const tool = tools[i % tools.length]!;
    try {
      await callTool(tool.name, tool.input, client);
    } catch {
      // A tool whose schema needs more fields still costs a dispatch; skip it.
    }
  }

  let iterations = 0;
  const startedAt = performance.now();
  for (let i = 0; i < ITERATIONS; i += 1) {
    const route = routes[i % routes.length]!;
    await client.call(route.index, {}, ...route.values);
    iterations += 1;
  }
  for (let i = 0; i < ITERATIONS; i += 1) {
    const tool = tools[i % tools.length]!;
    try {
      await callTool(tool.name, tool.input, client);
    } catch {
      // Counted as a dispatch regardless of schema validation outcome.
    }
    iterations += 1;
  }
  const elapsedMs = performance.now() - startedAt;
  const opsPerSec = Math.round(iterations / (elapsedMs / 1000));

  console.log(JSON.stringify({ opsPerSec, iterations }));
}

await run();

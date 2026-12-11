/**
 * Deterministic micro-benchmark for the WorkSpaces Web SDK + MCP dispatch.
 *
 * Every iteration builds a real request URL from an MCP tool path template and
 * dispatches one MCP tool handler through the SDK client against an in-memory
 * mock transport, so the measurement covers URL building, header shaping, the
 * single-flight auth lock, JSON parsing and MCP result wrapping.
 *
 * The last line printed is `{"opsPerSec": number, "iterations": number}`.
 */
import { WorkSpacesWebClient, type FetchLike } from "../src/client";
import { createMcpTools } from "../src/mcp";

const ITERATIONS = 12_000;
const WARMUP = 500;

const portalArn =
  "arn:aws:workspaces-web:us-east-1:123456789012:portal/11111111-2222-3333-4444-555555555555";

const mockFetch: FetchLike = async () =>
  new Response(JSON.stringify({ tags: [{ Key: "team", Value: "search" }], nextToken: "next" }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

const client = new WorkSpacesWebClient({
  fetch: mockFetch,
  baseUrl: "https://workspaces-web.us-east-1.amazonaws.com",
  getAuthHeader: () => "AWS4-HMAC-SHA256 Credential=bench",
  maxRetries: 0,
});
const tools = createMcpTools(client);
const dispatchTool = tools.find((tool) => tool.name === "list_tags_for_resource");
if (!dispatchTool) {
  throw new Error("list_tags_for_resource tool missing");
}

/** Synthetic path parameter values for every placeholder used by the spec. */
const PARAM_VALUES: Readonly<Record<string, string>> = {
  portalArn,
  browserSettingsArn:
    "arn:aws:workspaces-web:us-east-1:123456789012:browserSettings/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
  identityProviderArn:
    "arn:aws:workspaces-web:us-east-1:123456789012:identityProvider/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
  ipAccessSettingsArn:
    "arn:aws:workspaces-web:us-east-1:123456789012:ipAccessSettings/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
  networkSettingsArn:
    "arn:aws:workspaces-web:us-east-1:123456789012:networkSettings/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
  trustStoreArn: "arn:aws:workspaces-web:us-east-1:123456789012:trustStore/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
  userAccessLoggingSettingsArn:
    "arn:aws:workspaces-web:us-east-1:123456789012:userAccessLoggingSettings/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
  userSettingsArn:
    "arn:aws:workspaces-web:us-east-1:123456789012:userSettings/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
  resourceArn: portalArn,
  thumbprint: "a".repeat(64),
};

function pathParams(template: string): Record<string, string> {
  const params: Record<string, string> = {};
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1] ?? "";
    params[name] = PARAM_VALUES[name] ?? "x".repeat(20);
  }
  return params;
}

let sink = 0;

async function dispatch(): Promise<void> {
  for (let i = 0; i < ITERATIONS; i += 1) {
    const tool = tools[i % tools.length];
    if (!tool) {
      throw new Error("tool table is empty");
    }
    sink += client.buildUrl(tool.path, pathParams(tool.path)).pathname.length;
    const result = await dispatchTool.handler({ resourceArn: portalArn });
    if (result.isError) {
      throw new Error("dispatch failed");
    }
    sink += result.content[0]?.text.length ?? 0;
  }
}

await dispatch();
const warmStart = performance.now();
for (let i = 0; i < WARMUP; i += 1) {
  const tool = tools[i % tools.length];
  if (tool) {
    sink += client.buildUrl(tool.path, pathParams(tool.path)).pathname.length;
  }
}
sink += Math.round(performance.now() - warmStart);

const started = performance.now();
await dispatch();
const elapsedMs = performance.now() - started;

// Keep the accumulator observable so the loop cannot be optimised away.
if (sink <= 0) {
  throw new Error("benchmark accumulator was not updated");
}

const opsPerSec = Math.round(ITERATIONS / (elapsedMs / 1000));
console.log(`# iterations=${ITERATIONS} elapsedMs=${elapsedMs.toFixed(2)}`);
console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));

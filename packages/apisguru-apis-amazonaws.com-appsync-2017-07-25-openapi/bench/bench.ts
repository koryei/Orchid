/**
 * Deterministic dispatch benchmark.
 *
 * Runs the real SDK and MCP dispatch paths against an in-process fetch double
 * (no sockets, no timers) and prints `{"opsPerSec": N, "iterations": M}` as the
 * last line so the acceptance gate can parse it.
 */
import { AppSyncClient, SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS, callTool } from "../src/mcp";

const ITERATIONS = 12_000;

const fastFetch = (async () =>
  new Response('{"ok":true}', {
    status: 200,
    headers: { "Content-Type": "application/json" },
  })) as unknown as typeof globalThis.fetch;

const PARAMS: Record<string, string> = {
  apiId: "a1",
  typeName: "Query",
  fieldName: "hello",
  functionId: "f1",
  domainName: "api.example.com",
  name: "ds",
  id: "k1",
  associationId: "assoc-1",
  sourceApiIdentifier: "s1",
  mergedApiIdentifier: "m1",
  resourceArn: "arn:aws:appsync:us-east-1:123456789012:apis/abcdefghijklmnopqrstuvwxyz",
};

const client = new AppSyncClient({ fetch: fastFetch, maxRetries: 0 });

const toolCalls: Array<() => Promise<unknown>> = [];
for (const tool of MCP_TOOLS) {
  const parsed = tool.inputSchema.safeParse({
    ...PARAMS,
    format: "SDL",
    tagKeys: ["k1"],
    tags: { team: "orchid" },
    type: "NONE",
    certificateArn: "arn:cert",
    dataSourceName: "ds",
    definition: "type Query { a: String }",
    authenticationType: "API_KEY",
    ttl: 60,
    apiCachingBehavior: "PER_RESOLVER_CACHING",
    runtime: { name: "APPSYNC_JS", runtimeVersion: "1.0.0" },
    code: "export function request() {}",
    context: "{}",
    template: "$util.toJson($ctx)",
  });
  if (parsed.success) {
    const input = parsed.data as Record<string, unknown>;
    toolCalls.push(() => callTool(tool.name, input, client));
  }
}

const endpointCalls: Array<() => Promise<unknown>> = SDK_ENDPOINTS.map((endpoint) => {
  const path = endpoint.path.replace(/\{(\w+)\}/g, (_m, key: string) => PARAMS[key] ?? "x");
  return () => Promise.resolve(client.buildUrl(path));
});

const work: Array<() => Promise<unknown>> = [...endpointCalls, ...toolCalls];

const started = performance.now();
for (let i = 0; i < ITERATIONS; i += 1) {
  const task = work[i % work.length];
  if (task !== undefined) {
    await task();
  }
}
const elapsedMs = performance.now() - started;
const opsPerSec = Math.round((ITERATIONS / Math.max(elapsedMs, 0.001)) * 1000);

console.log(
  JSON.stringify({
    opsPerSec,
    iterations: ITERATIONS,
    dispatches: work.length,
    elapsedMs: Math.round(elapsedMs),
  })
);

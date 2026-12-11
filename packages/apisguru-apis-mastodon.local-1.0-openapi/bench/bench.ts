/**
 * Deterministic micro-benchmark: real SDK request dispatch plus MCP tool dispatch.
 * Prints a single JSON line as its last output: {"opsPerSec": number, "iterations": number}.
 *
 * Every endpoint row is turned into a dispatch closure once. Required arguments
 * are discovered by probing the tool's own Zod schema, so each iteration is a
 * genuine validated MCP call that reaches the SDK client, never a rejection.
 */
import { MastodonClient, SDK_ENDPOINTS, withPath } from "../src/client";
import { createMastodonMcpTools, type McpTool } from "../src/mcp";

const ITERATIONS = 12_000;
const MAX_ARG_PROBES = 8;

const payload = JSON.stringify({ id: "1", content: "<p>bench</p>", account: { id: "9" } });

const benchFetch = async (): Promise<Response> =>
  new Response(payload, { status: 200, headers: { "Content-Type": "application/json" } });

const client = new MastodonClient({
  baseUrl: "http://bench.local",
  accessToken: "bench-token",
  fetch: benchFetch as unknown as typeof fetch,
});

const pathParamsOf = (path: string): ReadonlyArray<string> =>
  Array.from(path.matchAll(/\{([^}]+)\}/g), (match) => match[1] ?? "");

const setAt = (target: Record<string, unknown>, keys: ReadonlyArray<string>): void => {
  let cursor = target;
  for (let index = 0; index < keys.length; index += 1) {
    const key = keys[index] ?? "";
    const last = index === keys.length - 1;
    if (last) {
      cursor[key] = "1";
      return;
    }
    const existing = cursor[key];
    if (existing === null || typeof existing !== "object" || Array.isArray(existing)) {
      const next: Record<string, unknown> = {};
      cursor[key] = next;
      cursor = next;
    } else {
      cursor = existing as Record<string, unknown>;
    }
  }
};

/** Builds the smallest argument object the tool's strict schema accepts. */
const argsFor = (tool: McpTool): unknown => {
  const args: Record<string, unknown> = {};
  for (const key of pathParamsOf(tool.path)) args[key] = "1";
  for (let probe = 0; probe < MAX_ARG_PROBES; probe += 1) {
    const parsed = tool.inputSchema.safeParse(args);
    if (parsed.success) return args;
    const issue = parsed.error.issues[0];
    if (!issue || issue.path.length === 0) return args;
    setAt(args, issue.path.map((segment) => String(segment)));
  }
  return args;
};

const toolsByName = new Map(createMastodonMcpTools(() => client).map((tool) => [tool.name, tool]));

const dispatchers: ReadonlyArray<() => Promise<unknown>> = SDK_ENDPOINTS.map((row) => {
  const tool = toolsByName.get(row.operationId);
  const path = withPath(row.path, Object.fromEntries(pathParamsOf(row.path).map((key) => [key, "1"])));
  if (tool === undefined) return () => client.request(row.method, path);
  const args = argsFor(tool);
  return () => tool.handler(args);
});

const run = async (): Promise<void> => {
  const total = dispatchers.length;
  for (let warm = 0; warm < Math.min(500, total); warm += 1) {
    await dispatchers[warm % total]?.();
  }
  const started = performance.now();
  for (let index = 0; index < ITERATIONS; index += 1) {
    await dispatchers[index % total]?.();
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);
  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
};

await run();

/**
 * Deterministic micro-benchmark for the Azure VirtualWAN SDK and MCP server.
 *
 * Dispatches every route row through the SDK and every MCP tool through its
 * Zod schema + handler against an in-memory mock, then prints, as its last
 * line, `{"opsPerSec": N, "iterations": M}`.
 */
import { performance } from "node:perf_hooks";
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer, type McpTool } from "../src/mcp";
import { ROUTES } from "../src/routes";

const ROUNDS = 12_000;
const SUB = "sub-bench";
const BENCH_BODY: Record<string, unknown> = {
  location: "bench",
  outputBlobSasUrl: "https://bench.invalid/blob",
  vpnSites: [],
  authenticationMethod: "EAPTLS",
  tags: { env: "bench" },
  name: "bench",
};

const mockFetch: FetchLike = async (input) => {
  const url = new URL(input instanceof Request ? input.url : String(input));
  return new Response(JSON.stringify({ name: url.pathname.split("/").pop() ?? "bench", value: [] }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
};

const client = new OrchidClient({ fetch: mockFetch, subscriptionId: SUB, maxRetries: 0 });
const server = createMcpServer(client);

type Callable = (...args: unknown[]) => Promise<unknown>;

interface Case {
  readonly sdk: Callable;
  readonly sdkArgs: readonly unknown[];
  readonly tool: McpTool;
  readonly toolInput: Record<string, unknown>;
}

/**
 * Build the MCP input for one route: path values for every placeholder plus a
 * body that the tool's own Zod schema accepts (so the handler performs a real
 * SDK dispatch instead of short-circuiting on validation).
 */
function toolInput(tool: McpTool, path: string, hasBody: boolean): Record<string, unknown> {
  const base: Record<string, unknown> = { subscriptionId: SUB };
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const key = match[1];
    if (key && key !== "subscriptionId") base[key] = `value-${key.length % 4}`;
  }
  if (!hasBody) return base;
  const withBody = { ...base, body: BENCH_BODY };
  return tool.inputSchema.safeParse(withBody).success ? withBody : base;
}

const cases: Case[] = ROUTES.map(([name, , path, count, hasBody], index) => {
  const sdk = (client as unknown as Record<string, Callable | undefined>)[name];
  const tool = server.tools[index];
  if (!sdk) throw new Error(`missing SDK method ${name}`);
  if (!tool) throw new Error(`missing MCP tool for ${name}`);

  const sdkArgs: unknown[] = [];
  for (let i = 0; i < count; i += 1) sdkArgs.push(`value-${i}`);
  if (hasBody) sdkArgs.push({ location: "bench" });
  sdkArgs.push({ subscriptionId: SUB });

  return { sdk: sdk.bind(client), sdkArgs, tool, toolInput: toolInput(tool, path, hasBody) };
});

async function run(rounds: number): Promise<number> {
  let completed = 0;
  for (let i = 0; i < rounds; i += 1) {
    const entry = cases[i % cases.length];
    if (!entry) break;
    await entry.sdk(...entry.sdkArgs);
    const result = await entry.tool.handler(entry.toolInput);
    if (result.isError) throw new Error(`MCP dispatch failed for ${entry.tool.name}`);
    completed += 2;
  }
  return completed;
}

await run(500);
const start = performance.now();
const iterations = await run(ROUNDS);
const elapsedMs = performance.now() - start;
const opsPerSec = Math.round((iterations / elapsedMs) * 1000);

if (iterations < 10_000) throw new Error("benchmark did not dispatch enough operations");
if (server.tools.length !== ROUTES.length) throw new Error("MCP catalogue is out of sync with the route table");

console.log(`dispatched ${iterations} operations in ${elapsedMs.toFixed(1)}ms`);
console.log(JSON.stringify({ opsPerSec, iterations }));

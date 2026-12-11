/**
 * Deterministic micro-benchmark for the Apigee Registry SDK and MCP server.
 *
 * Runs real dispatch work (URL building, header validation, body sanitizing,
 * JSON parsing, MCP Zod parsing and handler wiring) with an in-memory fetch,
 * then prints the measured throughput as the last line:
 *   {"opsPerSec": N, "iterations": M}
 */
import { OrchidClient } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 12_000;
const BASE = "https://registry.example.com";
const PARENT = "projects/p/locations/global";

type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

const payload = JSON.stringify({
  apis: [{ name: "projects/p/locations/global/apis/a", displayName: "demo" }],
  nextPageToken: "n1",
});

const inMemoryFetch: FetchLike = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
  const url = String(input);
  if (!url.startsWith(BASE)) {
    throw new Error("unexpected origin");
  }
  const method = init?.method ?? "GET";
  const headers = new Headers(init?.headers);
  if (headers.get("Accept") !== "application/json") {
    throw new Error("missing Accept header");
  }
  if (method !== "GET" && init?.body !== undefined) {
    JSON.parse(String(init.body));
  }
  return new Response(payload, { status: 200, headers: { "Content-Type": "application/json" } });
};

const client = new OrchidClient({ baseUrl: BASE, fetch: inMemoryFetch, maxRetries: 0, baseDelayMs: 1 });
const mcp = createMcpServer(client);

async function runSdk(): Promise<void> {
  const page = await client.listApis({ parent: PARENT }, { pageSize: 10, filter: "displayName=demo" });
  if (page.apis?.length !== 1) {
    throw new Error("unexpected SDK result");
  }
}

async function runMcp(): Promise<void> {
  const result = await mcp.callTool("list_apis", { parent: PARENT, pageSize: 10 });
  if (result.isError === true) {
    throw new Error("unexpected MCP error");
  }
}

async function measure(run: () => Promise<void>, iterations: number): Promise<number> {
  const started = performance.now();
  for (let index = 0; index < iterations; index += 1) {
    await run();
  }
  const elapsedMs = performance.now() - started;
  return Math.round((iterations / Math.max(elapsedMs, 0.001)) * 1000);
}

const sdkOps = await measure(runSdk, ITERATIONS);
const mcpOps = await measure(runMcp, ITERATIONS);
const opsPerSec = Math.round((sdkOps + mcpOps) / 2);

console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));

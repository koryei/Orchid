/**
 * Deterministic micro-benchmark for the Wikimedia SDK + MCP dispatch layer.
 *
 * Runs >= 10000 real dispatches (SDK request building/sending against an
 * in-memory mock transport plus MCP tool schema validation and handler
 * execution) and prints `{"opsPerSec": number, "iterations": number}` as JSON.
 */
import { OrchidClient, SDK_ENDPOINTS, type FetchLike } from "../src/client";
import { createMcpTools, type McpTool } from "../src/mcp";

const ITERATIONS = 12_000;

const payload = JSON.stringify({ items: [{ project: "en.wikipedia", devices: 42 }] });

const mockFetch: FetchLike = async () =>
  new Response(payload, { status: 200, headers: { "Content-Type": "application/json" } });

const client = new OrchidClient({ fetch: mockFetch, maxRetries: 0 });
const tools = createMcpTools(client);

function tool(name: string): McpTool {
  const found = tools.find((entry) => entry.name === name);
  if (!found) {
    throw new Error(`benchmark requires the ${name} tool`);
  }
  return found;
}

const uniqueDevicesTool = tool("get_unique_devices");
const transformTool = tool("get_transform_word");
const endpointCount = SDK_ENDPOINTS.length;

async function dispatch(iteration: number): Promise<number> {
  const endpoint = SDK_ENDPOINTS[iteration % endpointCount];
  if (!endpoint) {
    throw new Error("endpoint manifest is empty");
  }
  const url = client.buildUrl(endpoint.path.replace(/\{[^}]+\}/g, "en.wikipedia"));
  if (!url.pathname.startsWith("/")) {
    throw new Error("invalid url");
  }
  const result = await uniqueDevicesTool.handler({
    project: "en.wikipedia",
    accessSite: "all-sites",
    granularity: "daily",
    start: "20200101",
    end: "20200102",
  });
  if (result.isError) {
    throw new Error("tool handler failed");
  }
  const invalid = transformTool.inputSchema.safeParse({ fromLang: "en", toLang: "fr" });
  if (invalid.success) {
    throw new Error("schema accepted an incomplete payload");
  }
  return url.pathname.length;
}

async function main(): Promise<void> {
  let checksum = 0;
  for (let warmup = 0; warmup < 200; warmup += 1) {
    checksum += await dispatch(warmup);
  }
  const started = performance.now();
  for (let iteration = 0; iteration < ITERATIONS; iteration += 1) {
    checksum += await dispatch(iteration);
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = elapsedMs > 0 ? (ITERATIONS / elapsedMs) * 1000 : ITERATIONS * 1000;
  if (checksum <= 0) {
    throw new Error("benchmark checksum was not accumulated");
  }
  console.log(JSON.stringify({ opsPerSec: Math.round(opsPerSec), iterations: ITERATIONS }));
}

await main();

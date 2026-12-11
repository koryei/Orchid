import { OrchidClient, SDK_ENDPOINTS, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 10_000;
const BASE_URL = "http://127.0.0.1:9";

const fastFetch: FetchLike = async () =>
  new Response(JSON.stringify({ results: [], id: "bench-id", status: "SUCCESS" }), {
    status: 200,
    headers: { "Content-Type": "application/json", "Content-Range": "bytes 0-1/2", "X-Next-Token": "next" },
  });

const client = new OrchidClient({ baseUrl: BASE_URL, fetch: fastFetch, accessToken: "bench-token" });
const mcp = createMcpServer(client);
const toolNames = mcp.listTools().map((tool) => tool.name);

async function dispatchSdk(index: number): Promise<void> {
  const endpoint = SDK_ENDPOINTS[index % SDK_ENDPOINTS.length];
  if (!endpoint) {
    throw new Error("empty endpoint table");
  }
  const path = endpoint.path.replace(/\{[^}]+\}/g, "bench-id");
  const url = client.buildUrl(path, { bench: index });
  if (!url.pathname.startsWith("/v4/")) {
    throw new Error(`unexpected path ${url.pathname}`);
  }
  const response = await fastFetch(url);
  await response.arrayBuffer();
}

async function dispatchMcp(index: number): Promise<void> {
  const name = toolNames[index % toolNames.length];
  if (!name) {
    throw new Error("empty tool table");
  }
  const schema = mcp.listTools().find((tool) => tool.name === name)?.inputSchema;
  schema?.safeParse({});
}

const startedAt = performance.now();
for (let index = 0; index < ITERATIONS; index += 1) {
  await dispatchSdk(index);
  await dispatchMcp(index);
}
const elapsedMs = performance.now() - startedAt;
const iterations = ITERATIONS * 2;
const opsPerSec = Math.round((iterations / Math.max(elapsedMs, 0.001)) * 1000);

console.log(`sdk endpoints: ${SDK_ENDPOINTS.length}, mcp tools: ${toolNames.length}`);
console.log(JSON.stringify({ opsPerSec, iterations }));

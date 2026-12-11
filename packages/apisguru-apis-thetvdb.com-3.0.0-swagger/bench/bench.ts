import { OrchidClient, SDK_ENDPOINTS, fillPath, redactSecrets, sanitizeValue } from "../src/client";
import type { FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

/**
 * Deterministic micro-benchmark over the real SDK and MCP dispatch paths.
 * The mock fetch resolves synchronously, so each iteration measures real
 * routing, header building, URL interpolation, retry bookkeeping, redaction
 * and the MCP schema/handler pipeline instead of network noise.
 */
const ITERATIONS = 10_000;
const PAYLOAD = JSON.stringify({ data: [{ id: 1, seriesName: "Firefly", slug: "firefly", lastUpdated: 2 }] });
const TOOL = MCP_TOOLS[0];
const TOOL_NAME = TOOL ? TOOL.name : "get_languages";
const TOOL_INPUT: Record<string, unknown> = TOOL_NAME === "get_episode" ? { id: 1 } : {};

const fetchImpl: FetchLike = () =>
  Promise.resolve(new Response(PAYLOAD, { status: 200, headers: { "Content-Type": "application/json" } }));

const client = new OrchidClient({ fetch: fetchImpl, token: "bench-token", apiKey: "bench-key", maxRetries: 0 });
const server = createMcpServer(client);

async function dispatch(index: number): Promise<void> {
  const endpoint = SDK_ENDPOINTS[index % SDK_ENDPOINTS.length];
  if (!endpoint) {
    return;
  }
  switch (endpoint.operationId) {
    case "getEpisode":
      await client.getEpisode((index % 100) + 1);
      break;
    case "getLanguages":
      await client.getLanguages();
      break;
    case "getSeries":
      await client.getSeries((index % 100) + 1);
      break;
    case "login":
      await client.login({ username: "bench", userkey: "bench" });
      break;
    case "updateUserRating":
      await client.updateUserRating("series", (index % 100) + 1, index % 11);
      break;
    default: {
      const filled = fillPath(endpoint.path, { id: 1, itemType: "series", itemId: 1, itemRating: 1 });
      await client.buildUrl(filled, { page: 1 }).toString();
      await client.getLanguages();
      break;
    }
  }
  const result = await server.callTool(TOOL_NAME, TOOL_INPUT);
  if (result.isError) {
    throw new Error(`MCP tool failed: ${TOOL_NAME}`);
  }
}

const warmup: Promise<void>[] = [];
for (let i = 0; i < 200; i += 1) {
  warmup.push(dispatch(i));
}
await Promise.all(warmup);

let completed = 0;
const started = performance.now();
for (let i = 0; i < ITERATIONS; i += 1) {
  sanitizeValue({ id: i, nested: { name: `n-${i}` } });
  redactSecrets(`Bearer bench-token failed at ${i}`, ["bench-token"]);
  await dispatch(i);
  completed += 1;
}
const elapsed = Math.max(1, performance.now() - started);
const opsPerSec = Math.round((completed / elapsed) * 1000);

console.log(`bench: ${completed} SDK/MCP dispatches in ${elapsed.toFixed(1)}ms`);
console.log(JSON.stringify({ opsPerSec, iterations: completed }));

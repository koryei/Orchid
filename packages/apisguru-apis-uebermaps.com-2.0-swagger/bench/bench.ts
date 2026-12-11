/**
 * Deterministic micro-benchmark over real SDK and MCP dispatch paths.
 * Serves a local in-process HTTP mock and prints, as its last line,
 * {"opsPerSec": number, "iterations": number}.
 */
import { UebermapsClient } from "../src/client";
import { createMcpTools } from "../src/mcp";

const ITERATIONS = 10_000;
const WARMUP = 500;

const server = Bun.serve({
  port: 0,
  fetch: (request: Request): Response => {
    const url = new URL(request.url);
    const payload = url.pathname.endsWith("/3")
      ? { id: 3, title: "Map 3", visibility: "public" }
      : { id: 1, title: "Map 1", relation: { access_group: "admin" } };
    return new Response(JSON.stringify(payload), {
      headers: { "Content-Type": "application/json" },
    });
  },
});

const baseUrl = `http://127.0.0.1:${server.port}/api/v2`;
const client = new UebermapsClient({ baseUrl, authToken: "bench-token", maxRetries: 0 });
const tools = createMcpTools(client);
const getMapTool = tools.find((tool) => tool.name === "get_map");
const listMapsTool = tools.find((tool) => tool.name === "list_my_maps");

if (getMapTool === undefined || listMapsTool === undefined) {
  throw new Error("benchmark requires the get_map and list_my_maps MCP tools");
}

async function dispatch(index: number): Promise<void> {
  const id = (index % 4) + 1;
  if (index % 3 === 0) {
    const maps = await client.listMyMaps();
    if (!Array.isArray(maps)) {
      throw new Error("unexpected SDK response");
    }
    return;
  }
  if (index % 3 === 1) {
    const map = await client.getMap(id);
    if (typeof map !== "object" || map === undefined) {
      throw new Error("unexpected empty SDK response");
    }
    return;
  }
  const result = await getMapTool.handler({ id });
  if (result.isError === true) {
    throw new Error(result.content[0]?.text ?? "MCP dispatch failed");
  }
}

for (let index = 0; index < WARMUP; index += 1) {
  await dispatch(index);
}

const started = performance.now();
for (let index = 0; index < ITERATIONS; index += 1) {
  await dispatch(index);
}
const elapsedMs = performance.now() - started;

await server.stop(true);

const opsPerSec = Math.round((ITERATIONS / Math.max(elapsedMs, 0.001)) * 1000);
console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));

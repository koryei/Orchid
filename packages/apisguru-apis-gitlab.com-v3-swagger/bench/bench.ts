import { OrchidClient, SDK_ENDPOINTS, type FetchLike } from "../src/client";
import { createMcpTools } from "../src/mcp";

const ITERATIONS = 12_000;

const okFetch: FetchLike = async () =>
  new Response(JSON.stringify({ id: 1, name: "bench" }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

function pathParamsOf(pathTemplate: string, seed: number): Record<string, number> {
  const params: Record<string, number> = {};
  for (const match of pathTemplate.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name) {
      params[name] = seed;
    }
  }
  return params;
}

async function runBench(): Promise<void> {
  const client = new OrchidClient({ fetch: okFetch, maxRetries: 0 });
  const tools = createMcpTools(client);
  const tool = tools.find((entry) => entry.operationId === "getV3ProjectsId");
  if (!tool) {
    throw new Error("getV3ProjectsId tool missing");
  }
  const iterations = ITERATIONS;
  const started = performance.now();
  for (let index = 0; index < iterations; index += 1) {
    const endpoint = SDK_ENDPOINTS[index % SDK_ENDPOINTS.length];
    if (!endpoint) {
      throw new Error("empty endpoint manifest");
    }
    client.buildUrl(endpoint.path, pathParamsOf(endpoint.path, index + 1));
    const parsed = tool.inputSchema.safeParse({ id: index + 1, query: { per_page: 20 } });
    if (!parsed.success) {
      throw new Error("bench input failed schema validation");
    }
    await tool.handler({ id: index + 1 });
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((iterations / elapsedMs) * 1_000);
  console.log(JSON.stringify({ opsPerSec, iterations }));
}

await runBench();

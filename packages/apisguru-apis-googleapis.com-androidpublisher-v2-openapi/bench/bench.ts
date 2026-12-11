import { AndroidPublisherClient, SDK_ENDPOINTS } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 20_000;

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

const fetchImpl = async (): Promise<Response> => jsonResponse({ id: "bench", ok: true });

const client = new AndroidPublisherClient({ fetch: fetchImpl, accessToken: "bench-token", apiKey: "bench-key" });
const mcp = createMcpServer(client);
const tools = mcp.listTools();
const endpointCount = SDK_ENDPOINTS.length;

async function dispatch(iteration: number): Promise<void> {
  const endpoint = SDK_ENDPOINTS[iteration % endpointCount];
  if (endpoint === undefined) {
    throw new Error("empty endpoint table");
  }
  const path = endpoint.path.replace(/\{[^}]+\}/g, "p1");
  await client.call(endpoint.method, path, { packageName: "com.example.app", editId: "e1" }, { probe: iteration });
  if (iteration % 2 === 0) {
    const tool = tools[iteration % tools.length];
    if (tool !== undefined) {
      await tool.inputSchema.safeParse({});
    }
  }
}

async function main(): Promise<void> {
  await dispatch(0);
  const started = performance.now();
  for (let i = 0; i < ITERATIONS; i += 1) {
    await dispatch(i);
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);
  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
}

await main();

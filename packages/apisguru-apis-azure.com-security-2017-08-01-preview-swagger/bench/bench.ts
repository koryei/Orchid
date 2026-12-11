import { SecurityCenterClient, SDK_ENDPOINTS } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";

const ITERATIONS = 20_000;

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

async function main(): Promise<void> {
  let handled = 0;
  const client = new SecurityCenterClient({
    token: "bench-token",
    fetch: async () => {
      handled += 1;
      return jsonResponse({ value: [{ name: "default", properties: { pricingTier: "Standard" } }] });
    },
  });
  const tools = createMcpTools(client);
  const server = createMcpServer(client);
  const tool = tools.find((entry) => entry.name === "pricings_list");
  if (!tool) {
    throw new Error("pricings_list tool missing");
  }

  const started = performance.now();
  for (let i = 0; i < ITERATIONS; i += 1) {
    const endpoint = SDK_ENDPOINTS[i % SDK_ENDPOINTS.length];
    if (!endpoint) {
      throw new Error("endpoint manifest empty");
    }
    client.buildUrl(endpoint.path.replace(/\{[^}]+\}/g, "bench"), { "api-version": client.apiVersion });
    const parsed = tool.inputSchema.safeParse({ subscriptionId: "bench-subscription" });
    if (!parsed.success) {
      throw new Error("bench input rejected");
    }
    await tool.handler({ subscriptionId: "bench-subscription" });
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);
  const listed = server.listTools().length;
  if (listed !== SDK_ENDPOINTS.length || handled !== ITERATIONS) {
    throw new Error("benchmark dispatch mismatch");
  }
  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
}

await main();

import { OrchidClient, createClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 10_000;

const fetchStub: FetchLike = async () =>
  new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

const client: OrchidClient = createClient({ fetch: fetchStub, apiKey: "bench" });
const server = createMcpServer(client);
const tools = server.tools;
const total = Math.min(tools.length, 334);

async function main(): Promise<void> {
  for (let i = 0; i < 100; i += 1) {
    await client.request("GET", "/stats", { query: { warmup: i } });
  }

  let dispatched = 0;
  const started = performance.now();
  for (let i = 0; i < ITERATIONS; i += 1) {
    const tool = tools[i % total];
    if (!tool) {
      throw new Error("tool catalogue is empty");
    }
    const parsed = tool.inputSchema.safeParse({ query: { offset: i } });
    if (!parsed.success) {
      throw new Error("benchmark input failed schema validation");
    }
    const result = await tool.handler(parsed.data);
    if (result.isError) {
      throw new Error("benchmark dispatch returned an error result");
    }
    dispatched += 1;
    if (dispatched % 1_000 === 0) {
      await client.request("GET", "/ips", { query: { page: dispatched } });
    }
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((dispatched / elapsedMs) * 1000);
  console.log(JSON.stringify({ opsPerSec, iterations: dispatched }));
}

await main();

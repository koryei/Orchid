import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { benchmark } from "../src/retro";

/** Instant mock transport: keeps the benchmark focused on SDK/MCP dispatch. */
const fetchImpl: FetchLike = async () =>
  new Response("[]", { status: 200, headers: { "Content-Type": "application/json" } });

const client = new OrchidClient({ fetch: fetchImpl, accessToken: "bench-token", maxRetries: 0 });
const server = createMcpServer(client);

const result = await benchmark(
  async (iteration: number): Promise<void> => {
    if (iteration % 2 === 0) {
      await client.getSites({ limit: 10, limitstart: iteration % 100 });
    } else {
      const toolResult = await server.callTool("getTags", {});
      if (toolResult.isError === true) throw new Error("MCP dispatch failed");
    }
  },
  { iterations: 10_000, warmup: 500, maxMs: 30_000 }
);

console.log(JSON.stringify({ opsPerSec: result.opsPerSec, iterations: result.iterations }));

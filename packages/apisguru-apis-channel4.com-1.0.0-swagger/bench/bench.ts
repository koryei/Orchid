import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ATOM = '<?xml version="1.0"?><feed><title>Channel 4</title></feed>';
const ITERATIONS = 10_000;

const fetchImpl: FetchLike = async () =>
  new Response(ATOM, {
    status: 200,
    headers: { "Content-Type": "application/atom+xml" },
  });

const client = new OrchidClient({ fetch: fetchImpl, apiKey: "bench-key" });
const server = createMcpServer(new OrchidClient({ fetch: fetchImpl, apiKey: "bench-key" }));

async function dispatch(index: number): Promise<void> {
  if (index % 2 === 0) {
    await client.request("/categories/{category}/channel/{channel}/page-{pageno}.atom", {
      category: "comedy",
      channel: "e4",
      pageno: (index % 9) + 1,
      platform: "c4",
    });
    return;
  }
  const result = await server.callTool("category_channel_page", {
    category: "comedy",
    channel: "e4",
    pageno: (index % 9) + 1,
  });
  if (result.isError === true) {
    throw new Error("benchmark dispatch failed");
  }
}

const started = performance.now();
for (let index = 0; index < ITERATIONS; index += 1) {
  await dispatch(index);
}
const elapsedMs = performance.now() - started;
const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);

console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));

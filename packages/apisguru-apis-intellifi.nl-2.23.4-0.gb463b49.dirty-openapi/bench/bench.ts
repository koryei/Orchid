import { describe, expect, test } from "bun:test";
import { BrainClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 10_000;

const payload = JSON.stringify({ results: [{ _id: "a", label: "Door" }], count: 1 });
const responseInit: ResponseInit = {
  status: 200,
  headers: { "Content-Type": "application/json" },
};

const fetchImpl: FetchLike = async () => new Response(payload, responseInit);

const client = new BrainClient({ fetch: fetchImpl, maxRetries: 0 });
const server = createMcpServer(client);

async function dispatch(index: number): Promise<void> {
  const id = `item-${index}`;
  if (index % 4 === 0) {
    await client.getItems({ limit: 1, sort: "-time_created" });
  } else if (index % 4 === 1) {
    await client.getItemById(id);
  } else if (index % 4 === 2) {
    await client.updateItem(id, { label: "Door" });
  } else {
    await server.callTool("get_item", { id });
  }
}

async function main(): Promise<void> {
  for (let warmup = 0; warmup < 500; warmup += 1) {
    await dispatch(warmup);
  }
  const started = performance.now();
  for (let index = 0; index < ITERATIONS; index += 1) {
    await dispatch(index);
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);
  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
}

await main();

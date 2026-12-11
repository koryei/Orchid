/**
 * Deterministic micro-benchmark for the SDK/MCP dispatch path.
 *
 * Measures real client request dispatch plus MCP tool handler dispatch against
 * an in-memory fetch, and prints the metrics as JSON on the last line.
 */
import { ProductClient, type FetchLike } from "../src/client";
import { createMcpTools } from "../src/mcp";

const ITERATIONS = 10_000;
const SERVICE = { resourceGroupName: "rg1", serviceName: "apimService1" };
const BASE = { ...SERVICE, productId: "testproduct" };

const PRODUCTS_PAYLOAD = JSON.stringify({
  value: [{ id: "/products/testproduct", name: "testproduct" }],
  nextLink: "",
});

const fetchImpl: FetchLike = async (input, init) => {
  const url = new URL(input instanceof Request ? input.url : String(input));
  if (url.pathname.endsWith("/products/testproduct") && init?.method === "GET") {
    return new Response(JSON.stringify({ id: "/products/testproduct" }), {
      status: 200,
      headers: { "Content-Type": "application/json", ETag: "etag-1" },
    });
  }
  return new Response(PRODUCTS_PAYLOAD, {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
};

const client = new ProductClient({ fetch: fetchImpl, subscriptionId: "subid" });
const tools = createMcpTools(client);
const getTool = tools.find((tool) => tool.name === "product_get");
const listTool = tools.find((tool) => tool.name === "product_list_by_service");

if (getTool === undefined || listTool === undefined) {
  throw new Error("bench requires the product_get and product_list_by_service MCP tools");
}

async function run(): Promise<void> {
  for (let i = 0; i < 50; i += 1) {
    await client.productGet(BASE);
    await listTool.handler(SERVICE);
  }

  const startedAt = performance.now();
  for (let i = 0; i < ITERATIONS; i += 1) {
    const product = await client.productGet(BASE);
    if (product.id !== "/products/testproduct") {
      throw new Error("unexpected product payload during benchmark");
    }
    const listed = await listTool.handler(SERVICE);
    if (listed.isError === true) {
      throw new Error("MCP list handler failed during benchmark");
    }
    const got = await getTool.handler(BASE);
    if (got.isError === true) {
      throw new Error("MCP get handler failed during benchmark");
    }
  }
  const elapsedMs = performance.now() - startedAt;
  const operations = ITERATIONS * 3;
  const opsPerSec = Math.round(operations / (elapsedMs / 1000));
  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
}

await run();

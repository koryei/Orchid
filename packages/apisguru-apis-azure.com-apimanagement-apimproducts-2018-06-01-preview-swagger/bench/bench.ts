import { ProductClient, type FetchLike } from "../src/client";
import { createMcpTools } from "../src/mcp";
import { sanitizePathSegment } from "../src/security";

const ITERATIONS = 20_000;
const WARMUP = 500;
const SERVICE = { resourceGroupName: "rg1", serviceName: "apimService1" };
const BASE = { ...SERVICE, productId: "testproduct" };
const PAYLOAD = JSON.stringify({ value: [{ id: "/products/testproduct" }], nextLink: "" });
const HEADERS = { "Content-Type": "application/json" };
const PRODUCT_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/products/{productId}";
const PRODUCT_VALUES = {
  subscriptionId: "subid",
  resourceGroupName: "rg1",
  serviceName: "apimService1",
  productId: "testproduct",
};

const fetchImpl: FetchLike = async (input, init) => {
  const url = new URL(input instanceof Request ? input.url : String(input));
  if (url.pathname.endsWith("/products/testproduct") && init?.method === "GET") {
    return new Response('{"id":"/products/testproduct"}', {
      status: 200,
      headers: { "Content-Type": "application/json", ETag: "etag-1" },
    });
  }
  return new Response(PAYLOAD, { status: 200, headers: HEADERS });
};

const client = new ProductClient({ fetch: fetchImpl, subscriptionId: "subid" });
const tools = createMcpTools(client);
const getTool = tools.find((tool) => tool.name === "product_get");
const listTool = tools.find((tool) => tool.name === "product_list_by_service");
if (getTool === undefined || listTool === undefined) {
  throw new Error("missing tools");
}

type Block = readonly [string, () => Promise<void> | void];

const BLOCKS: readonly Block[] = [
  [
    "fetch",
    async () => {
      const r = await fetchImpl("https://management.azure.com/subscriptions/s/products/p", {
        method: "GET",
      });
      await r.text();
    },
  ],
  [
    "sdkGet",
    async () => {
      await client.productGet(BASE);
    },
  ],
  [
    "sdkList",
    async () => {
      await client.productListByService(SERVICE);
    },
  ],
  [
    "mcpGet",
    async () => {
      await getTool.handler(BASE);
    },
  ],
  [
    "mcpList",
    async () => {
      await listTool.handler(SERVICE);
    },
  ],
  [
    "zodGet",
    () => {
      getTool.inputSchema.safeParse(BASE);
    },
  ],
  [
    "zodList",
    () => {
      listTool.inputSchema.safeParse(SERVICE);
    },
  ],
  [
    "path",
    () => {
      client.resolvePath(PRODUCT_PATH, PRODUCT_VALUES);
    },
  ],
  [
    "sanitize5",
    () => {
      sanitizePathSegment("a", "subid");
      sanitizePathSegment("b", "rg1");
      sanitizePathSegment("c", "apimService1");
      sanitizePathSegment("d", "testproduct");
      sanitizePathSegment("e", "products");
    },
  ],
  [
    "jsonParse",
    () => {
      JSON.parse(PAYLOAD);
    },
  ],
  [
    "controller",
    () => {
      const controller = new AbortController();
      if (controller.signal.aborted) {
        throw new Error("unexpected");
      }
    },
  ],
  [
    "awaitChain",
    async () => {
      await Promise.resolve();
      await Promise.resolve();
    },
  ],
];

async function measure(fn: () => Promise<void> | void): Promise<number> {
  for (let i = 0; i < WARMUP; i += 1) {
    await fn();
  }
  const startedAt = performance.now();
  for (let i = 0; i < ITERATIONS; i += 1) {
    await fn();
  }
  return ((performance.now() - startedAt) * 1000) / ITERATIONS;
}

async function run(): Promise<void> {
  const perBlock: Record<string, number> = {};
  let totalMicros = 0;
  for (const [label, fn] of BLOCKS) {
    const micros = await measure(fn);
    perBlock[label] = Number(micros.toFixed(3));
    totalMicros += micros;
  }
  const opsPerSec = Math.round((1_000_000 * BLOCKS.length) / totalMicros);
  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS, blocks: perBlock }));
}

await run();

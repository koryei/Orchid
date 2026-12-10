import { describe, expect, test } from "bun:test";
import {
  ApiError,
  InventoryClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import {
  GetInventoryInput,
  MCP_TOOLS,
  UpdateInventoryInput,
  createGetInventoryTool,
  createUpdateBulkInventoryTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

const AUTH = {
  accessToken: "token-value",
  correlationId: "b3261d2d-028a-4ef7-8602-633c23200af6",
  svcName: "Walmart Marketplace",
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS and MCP_TOOLS cover all seven operations", () => {
    const sdkKeys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(sdkKeys).toEqual([
      "GET /v3/fulfillment/inventory",
      "GET /v3/inventories",
      "GET /v3/inventories/{sku}",
      "GET /v3/inventory",
      "POST /v3/feeds",
      "PUT /v3/inventories/{sku}",
      "PUT /v3/inventory",
    ]);
    for (const endpoint of SDK_ENDPOINTS) {
      const tool = MCP_TOOLS.find(
        (entry) => entry.method === endpoint.method && entry.path === endpoint.path,
      );
      expect(tool).toBeDefined();
      expect(tool?.operationId).toBe(endpoint.operationId);
      expect(typeof tool?.handler).toBe("function");
      expect(typeof tool?.inputSchema.safeParse).toBe("function");
    }
    expect(MCP_TOOLS.length).toBe(7);
    expect(findTool("get_inventory")?.path).toBe("/v3/inventory");
  });
});

describe("InventoryClient", () => {
  test("GET /v3/inventory sends sku, shipNode and required Walmart headers", async () => {
    const mock = makeFetch([jsonResponse({ sku: "97964_KFTest", quantity: { amount: 10, unit: "EACH" } })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getInventory({ ...AUTH, sku: "97964_KFTest", shipNode: "100009" });

    expect(result.quantity?.amount).toBe(10);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://marketplace.walmartapis.com");
    expect(url.pathname).toBe("/v3/inventory");
    expect(url.searchParams.get("sku")).toBe("97964_KFTest");
    expect(url.searchParams.get("shipNode")).toBe("100009");
    expect(call?.headers.get("WM_SEC.ACCESS_TOKEN")).toBe("token-value");
    expect(call?.headers.get("WM_QOS.CORRELATION_ID")).toBe(AUTH.correlationId);
    expect(call?.headers.get("WM_SVC.NAME")).toBe("Walmart Marketplace");
    expect(call?.headers.get("Accept")).toBe("application/json");
  });

  test("GET /v3/inventories/{sku} encodes the SKU into the path", async () => {
    const mock = makeFetch([jsonResponse({ sku: "AR/CTIX 0092", nodes: [] })]);
    const client = new InventoryClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    await client.getMultiNodeInventoryForSkuAndAllShipnodes({ ...AUTH, sku: "AR/CTIX 0092" });

    const call = mock.calls[0];
    const url = new URL(call?.url ?? "");
    expect(url.pathname).toBe("/v3/inventories/AR%2FCTIX%200092");
    expect(call?.method).toBe("GET");
  });

  test("GET /v3/inventories passes the pagination cursor", async () => {
    const mock = makeFetch([jsonResponse({ elements: { inventories: [] }, meta: { totalCount: 0 } })]);
    const client = createClient({ fetch: mock.fetch });
    await client.getMultiNodeInventoryForAllSkuAndAllShipNodes({
      ...AUTH,
      limit: "50",
      nextCursor: "NTVmZjIxOWEt",
    });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v3/inventories");
    expect(url.searchParams.get("limit")).toBe("50");
    expect(url.searchParams.get("nextCursor")).toBe("NTVmZjIxOWEt");
  });

  test("GET /v3/fulfillment/inventory returns the WFS payload", async () => {
    const mock = makeFetch([
      jsonResponse({
        headers: { limit: 10, offset: 0, totalCount: 1 },
        payload: { inventory: [{ sku: "ABC", shipNodes: [{ availToSellQty: 5, onHandQty: 7 }] }] },
      }),
    ]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getWfsInventory({ ...AUTH, sku: "ABC", limit: "10" });

    expect(result.payload?.inventory?.[0]?.sku).toBe("ABC");
    expect(result.payload?.inventory?.[0]?.shipNodes?.[0]?.onHandQty).toBe(7);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("sku")).toBe("ABC");
  });

  test("PUT /v3/inventories/{sku} sends the JSON body", async () => {
    const mock = makeFetch([jsonResponse({ sku: "SKU-1", nodes: [{ shipNode: "100009", status: "Success" }] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.updateMultiNodeInventory({
      ...AUTH,
      sku: "SKU-1",
      body: { inventories: { nodes: [{ shipNode: "100009", inputQty: { amount: 88, unit: "EACH" } }] } },
    });

    expect(result.nodes?.[0]?.status).toBe("Success");
    const call = mock.calls[0];
    expect(call?.method).toBe("PUT");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(call?.body))).toEqual({
      inventories: { nodes: [{ shipNode: "100009", inputQty: { amount: 88, unit: "EACH" } }] },
    });
  });

  test("PUT /v3/inventory supports an XML payload", async () => {
    const mock = makeFetch([jsonResponse({ sku: "SKU-1", quantity: { amount: 3, unit: "EACH" } })]);
    const client = createClient({ fetch: mock.fetch });
    await client.updateInventoryForAnItem({
      ...AUTH,
      sku: "SKU-1",
      body: "<inventory><sku>SKU-1</sku></inventory>",
    });

    const call = mock.calls[0];
    expect(call?.headers.get("Content-Type")).toBe("application/xml");
    expect(call?.headers.get("Accept")).toBe("application/xml");
    expect(String(call?.body)).toContain("<sku>SKU-1</sku>");
  });

  test("POST /v3/feeds uploads the multipart inventory feed", async () => {
    const mock = makeFetch([jsonResponse({ feedId: "FFE538D9B25A4000AD2A067ACEDCF4C4@AUoBAQA" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.updateBulkInventory({
      ...AUTH,
      feedType: "MP_INVENTORY",
      shipNode: "100009",
      file: new Blob(["<InventoryFeed/>"], { type: "application/xml" }),
      fileName: "inventory.xml",
    });

    expect(result.feedId).toContain("AUoBAQA");
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    const url = new URL(call?.url ?? "");
    expect(url.pathname).toBe("/v3/feeds");
    expect(url.searchParams.get("feedType")).toBe("MP_INVENTORY");
    expect(url.searchParams.get("shipNode")).toBe("100009");
    expect(call?.body).toBeInstanceOf(FormData);
  });

  test("retries a 429 response honoring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse({ sku: "SKU-1", quantity: { amount: 1, unit: "EACH" } }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getInventory({ ...AUTH, sku: "SKU-1" });

    expect(result.sku).toBe("SKU-1");
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ sku: "SKU-1", quantity: { amount: 2, unit: "EACH" } }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getInventory({ ...AUTH, sku: "SKU-1" });

    expect(result.quantity?.amount).toBe(2);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getInventory({ ...AUTH, sku: "SKU-1" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("rejects CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });
    await expect(
      client.getInventory({ ...AUTH, sku: "SKU-1", channelType: "a\r\nX-Injected: 1" }),
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a missing access token before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });
    await expect(client.getInventory({ ...AUTH, accessToken: "", sku: "SKU-1" })).rejects.toThrow(
      "accessToken is required",
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a non-http base URL", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });
    await expect(client.getInventory({ ...AUTH, sku: "SKU-1" })).rejects.toThrow("Unsupported protocol");
  });
});

describe("MCP tool handlers", () => {
  test("get_inventory handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse({ sku: "SKU-9", quantity: { amount: 4, unit: "EACH" } })]);
    const tool = createGetInventoryTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ ...AUTH, sku: "SKU-9" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.sku).toBe("SKU-9");
    expect(mock.calls.length).toBe(1);
  });

  test("update_bulk_inventory handler posts the feed", async () => {
    const mock = makeFetch([jsonResponse({ feedId: "abc@AUoBAQA" })]);
    const tool = createUpdateBulkInventoryTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({
      ...AUTH,
      feedType: "inventory",
      file: new Blob(["<InventoryFeed/>"]),
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.feedId).toBe("abc@AUoBAQA");
    expect(mock.calls[0]?.method).toBe("POST");
  });

  test("get_inventory schema rejects unknown properties", () => {
    const parsed = GetInventoryInput.safeParse({ ...AUTH, sku: "SKU-1", unexpected: true });
    expect(parsed.success).toBe(false);
  });

  test("get_inventory schema rejects a missing sku", () => {
    const parsed = GetInventoryInput.safeParse({ ...AUTH });
    expect(parsed.success).toBe(false);
  });

  test("update_inventory schema rejects an invalid unit", () => {
    const parsed = UpdateInventoryInput.safeParse({
      ...AUTH,
      sku: "SKU-1",
      quantity: { amount: 1, unit: "CASE" },
    });
    expect(parsed.success).toBe(false);
  });

  test("update_inventory schema accepts a valid quantity", () => {
    const parsed = UpdateInventoryInput.safeParse({
      ...AUTH,
      sku: "SKU-1",
      quantity: { amount: 12, unit: "EACH" },
    });
    expect(parsed.success).toBe(true);
  });
});

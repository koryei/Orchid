import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : null,
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const OPERATIONS: string[] = [
  "GET /api/v3/Customers",
  "GET /api/v3/Customers/{customerId}/locations",
  "GET /api/v3/Inventory",
  "GET /api/v3/SalesOrders",
  "POST /api/v3/SalesOrders",
  "GET /api/v3/SalesOrders/{type}",
  "DELETE /api/v3/SalesOrders/{type}/{orderId}",
  "GET /api/v3/SalesOrders/{type}/{orderId}",
  "PATCH /api/v3/SalesOrders/{type}/{orderId}",
  "GET /api/v3/SalesOrders/{type}/{orderId}/commissions",
  "GET /api/v3/SalesOrders/{type}/{orderId}/discounts",
  "DELETE /api/v3/SalesOrders/{type}/{orderId}/lines",
  "GET /api/v3/SalesOrders/{type}/{orderId}/lines",
  "PATCH /api/v3/SalesOrders/{type}/{orderId}/lines",
  "POST /api/v3/SalesOrders/{type}/{orderId}/lines",
  "GET /api/v3/SalesOrders/{type}/{orderId}/lines/{lineId}",
  "GET /api/v3/SalesOrders/{type}/{orderId}/rotrut",
  "GET /api/v3/SalesOrders/{type}/{orderId}/shipment",
  "GET /api/v3/SalesOrders/{type}/{orderId}/tax",
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual(OPERATIONS);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("getCustomers sends paging query parameters and decodes the paged envelope", async () => {
    const payload = { value: [{ id: "10000", name: "Acme" }], totalCount: 1, nextPage: null };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const result = await client.getCustomers({ filter: "acme", pageSize: 10, pageIndex: 2 });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v3/Customers");
    expect(url.searchParams.get("filter")).toBe("acme");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("pageIndex")).toBe("2");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getCustomerLocations encodes the path parameter and returns an array", async () => {
    const locations = [{ id: "L1", name: "Main", warehouseId: "MAIN" }];
    const { fetch, calls } = mockFetch(() => json(locations));
    const client = createClient({ fetch, baseUrl: "https://example.test/" });
    const result = await client.getCustomerLocations("100 00/1");
    expect(result).toEqual(locations);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v3/Customers/100%2000%2F1/locations");
  });

  test("getInventory repeats array query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [], totalCount: 0 }));
    const client = new OrchidClient({ fetch });
    await client.getInventory({
      inventoryId: ["Item1", "Item2"],
      expand: ["Location", "Attribute"],
      attributeFilter: ["WEBSHOP:1"],
      modifiedSince: "2021-08-01T12:00:00Z",
      pageSize: 1000,
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v3/Inventory");
    expect(url.searchParams.getAll("inventoryId")).toEqual(["Item1", "Item2"]);
    expect(url.searchParams.getAll("expand")).toEqual(["Location", "Attribute"]);
    expect(url.searchParams.getAll("attributeFilter")).toEqual(["WEBSHOP:1"]);
    expect(url.searchParams.get("modifiedSince")).toBe("2021-08-01T12:00:00Z");
    expect(url.searchParams.get("pageSize")).toBe("1000");
  });

  test("createSalesOrder posts JSON with the content type header", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 201 }));
    const client = new OrchidClient({ fetch });
    const result = await client.createSalesOrder({
      type: "SO",
      customer: { id: "10000" },
      orderLines: [{ inventoryId: "StockItem1", quantity: 4, unitPrice: 101.25 }],
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      type: "SO",
      customer: { id: "10000" },
      orderLines: [{ inventoryId: "StockItem1", quantity: 4, unitPrice: 101.25 }],
    });
  });

  test("patchSalesOrder forwards the If-Match order version", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    await client.patchSalesOrder("SO", "000101", { status: "Open" }, { ifMatch: "abc==" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("abc==");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v3/SalesOrders/SO/000101");
  });

  test("deleteSalesOrderLines joins line ids with commas", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    await client.deleteSalesOrderLines("SO", "000101", { ids: [1, 2, 3] });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("DELETE");
    expect(url.searchParams.get("ids")).toBe("1,2,3");
  });

  test("getSalesOrderLine encodes numeric path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ lineId: 7, quantity: 2 }));
    const client = new OrchidClient({ fetch });
    const line = await client.getSalesOrderLine("SO", "000101", 7);
    expect(line.lineId).toBe(7);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v3/SalesOrders/SO/000101/lines/7");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([{ taxId: "T1" }])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const taxes = await client.getSalesOrderTax("SO", "000101");
    expect(taxes).toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getSalesOrderShipment("SO", "000101").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "forbidden" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getSalesOrderCommissions("SO", "000101")).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getSalesOrderRotRut("SO", "000101")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getSalesOrderDiscounts("SO", "000101", { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("builds same-origin URLs and rejects unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/api/v3/Customers")).toThrow("Unsupported protocol");
    const httpsClient = new OrchidClient({});
    const url = httpsClient.buildUrl("/api/v3/Customers", { filter: "acme", pageIndex: 0 });
    expect(url.origin).toBe("https://salesorder.visma.net");
    expect(url.searchParams.get("filter")).toBe("acme");
    expect(url.searchParams.get("pageIndex")).toBe("0");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas and handlers", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(OPERATIONS);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_customers handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ id: "10000" }], totalCount: 1 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_customers");
    if (!tool) {
      throw new Error("get_customers tool missing");
    }
    const result = await tool.handler({ pageSize: 5 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ value: [{ id: "10000" }], totalCount: 1 });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("pageSize")).toBe("5");
  });

  test("get_sales_order validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "not found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_sales_order", { type: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_sales_order", { type: "SO", orderId: "000101" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("create_sales_order posts the mapped command body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 201 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("create_sales_order", {
      type: "SO",
      customer: { id: "10001" },
      orderLines: [{ inventoryId: "StockItem1", quantity: 4 }],
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      type: "SO",
      customer: { id: "10001" },
      orderLines: [{ inventoryId: "StockItem1", quantity: 4 }],
    });
  });

  test("unknown tools return an error result and listTools covers every operation", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(OPERATIONS.length);
  });
});

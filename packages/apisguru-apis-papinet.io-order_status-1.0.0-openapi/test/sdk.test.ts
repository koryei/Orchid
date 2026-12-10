import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type ListOfOrders,
  type Order,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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

const ORDER_ID = "3f6a2b1c-8d4e-4a51-9c2f-1b7e5a0d4c33";

const orderFixture: Order = {
  id: ORDER_ID,
  orderNumber: "PO-2024-0042",
  orderStatus: "Active",
  numberOfLineItems: 1,
  links: { next: { href: "https://papinet.papinet.io/orders?offset=1" } },
  orderLineItems: [
    {
      id: "b1d0f7f8-2c47-4c8e-9a6c-8f5e1d2a3b90",
      orderLineItemNumber: 1,
      orderLineItemStatus: "Confirmed",
      changeable: true,
      quantities: [
        { quantityContext: "Ordered", quantityType: "Count", quantityUOM: "Piece", quantityValue: 250 },
      ],
    },
  ],
};

const listFixture: ListOfOrders = {
  orders: [{ id: ORDER_ID, orderNumber: "PO-2024-0042", orderStatus: "Active", numberOfLineItems: 1 }],
  links: { next: { href: "https://papinet.papinet.io/orders?offset=1" } },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /orders",
      "GET /orders/{orderId}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listOrders hits /orders and decodes the paginated payload", async () => {
    const { fetch, calls } = mockFetch(() => json(listFixture));
    const client = new OrchidClient({ fetch });
    const result = await client.listOrders();
    expect(result).toEqual(listFixture);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://papinet.papinet.io/orders");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listOrders forwards orderStatus, offset and limit as query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ orders: [] }));
    const client = createClient({ fetch });
    await client.listOrders({ orderStatus: "Completed", offset: "20", limit: "5" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/orders");
    expect(url.searchParams.get("orderStatus")).toBe("Completed");
    expect(url.searchParams.get("offset")).toBe("20");
    expect(url.searchParams.get("limit")).toBe("5");
  });

  test("listOrders rejects an invalid orderStatus before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({ orders: [] }));
    const client = new OrchidClient({ fetch });
    const invalid = "Pending" as unknown as "Active";
    await expect(client.listOrders({ orderStatus: invalid })).rejects.toThrow("Invalid orderStatus: Pending");
    expect(calls).toHaveLength(0);
  });

  test("getOrder encodes the path parameter and decodes the order", async () => {
    const { fetch, calls } = mockFetch(() => json(orderFixture));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    const order = await client.getOrder(ORDER_ID);
    expect(order.orderNumber).toBe("PO-2024-0042");
    expect(order.orderLineItems?.[0]?.quantities?.[0]?.quantityUOM).toBe("Piece");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(`/api/orders/${ORDER_ID}`);
  });

  test("getOrder rejects an empty path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(orderFixture));
    const client = new OrchidClient({ fetch });
    await expect(client.getOrder("")).rejects.toThrow("Path parameter must not be empty");
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(orderFixture)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getOrder(ORDER_ID)).resolves.toEqual(orderFixture);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listOrders().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getOrder(ORDER_ID)).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listOrders()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listOrders({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/orders")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["GET /orders", "GET /orders/{orderId}"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_orders handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ orders: [], links: { next: { href: "/orders?offset=0" } } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_orders");
    if (!tool) {
      throw new Error("list_orders tool missing");
    }
    const result = await tool.handler({ orderStatus: "Active" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"orders":[],"links":{"next":{"href":"/orders?offset=0"}}}');
  });

  test("get_order handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "not found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_order", { orderId: "not-a-uuid" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_order", { orderId: ORDER_ID });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});

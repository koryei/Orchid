import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type Cart,
  type Customer,
  type FetchLike,
  type Product,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string;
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
      body: typeof init?.body === "string" ? init.body : "",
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

const customer: Customer = {
  id: "cust-1",
  create_date: "2024-01-01T00:00:00Z",
  change_date: "2024-01-02T00:00:00Z",
  email: "buyer@example.com",
};

const product: Product = {
  id: "prod-1",
  is_order: true,
  is_sku: true,
  code: "SKU-1",
  create_date: "2024-01-01T00:00:00Z",
  change_date: "2024-01-02T00:00:00Z",
  name: "Running shoe",
};

const cart: Cart = {
  id: "cart-1",
  create_date: "2024-01-01T00:00:00Z",
  change_date: "2024-01-02T00:00:00Z",
  subtotal: 10,
  total: 12,
  total_tax: 1,
  total_shipping: 1,
  total_payment_cost: 0,
  total_discounts: 0,
  currency: "USD",
  customer,
  items: [],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "POST /{siteId}/batch",
      "POST /{siteId}/cart",
      "POST /{siteId}/category",
      "POST /{siteId}/customer",
      "POST /{siteId}/order",
      "POST /{siteId}/product",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("postCategory posts the JSON body to the resolved site path", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch, accessToken: "secret-token" });
    const result = await client.postCategory("site-1", { id: "cat-1", name: "Shoes" });
    expect(result).toEqual({ ok: true });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://event.jirafe.com/v2/site-1/category");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ id: "cat-1", name: "Shoes" });
  });

  test("postCustomer percent-encodes the siteId path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(null));
    const client = createClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.postCustomer("site 1/ü", customer);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/site%201%2F%C3%BC/customer");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(customer);
  });

  test("postBatch, postCart, postOrderCancelled and postProduct hit their own paths", async () => {
    const { fetch, calls } = mockFetch(() => json(undefined));
    const client = new OrchidClient({ fetch });
    await client.postBatch("site-1", { category: [{ id: "cat-1", name: "Shoes" }] });
    await client.postCart("site-1", cart);
    await client.postOrderCancelled("site-1", {
      order_number: "ord-1",
      cancel_date: "2024-01-03T00:00:00Z",
      status: "cancelled",
    });
    await client.postProduct("site-1", product);
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/v2/site-1/batch",
      "/v2/site-1/cart",
      "/v2/site-1/order",
      "/v2/site-1/product",
    ]);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ category: [{ id: "cat-1", name: "Shoes" }] });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ accepted: true })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.postCategory("site-1", { id: "cat-1", name: "Shoes" })).resolves.toEqual({
      accepted: true,
    });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.postProduct("site-1", product).catch((thrown: unknown) => thrown);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 403 authorization errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "forbidden" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.postCart("site-1", cart)).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.postCategory("site-1", { id: "cat-1", name: "Shoes" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.postCustomer("site-1", customer, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/site-1/cart")).toThrow("Unsupported protocol");
  });

  test("rejects an empty siteId path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(null));
    const client = new OrchidClient({ fetch });
    await expect(client.postCategory("", { id: "cat-1", name: "Shoes" })).rejects.toThrow(
      "Missing path parameter: siteId"
    );
    expect(calls).toHaveLength(0);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "POST /{siteId}/batch",
      "POST /{siteId}/cart",
      "POST /{siteId}/category",
      "POST /{siteId}/customer",
      "POST /{siteId}/order",
      "POST /{siteId}/product",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("post_product handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ accepted: true }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "post_product");
    if (!tool) {
      throw new Error("post_product tool missing");
    }
    const result = await tool.handler({ siteId: "site-1", body: product });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"accepted":true}');
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v2/site-1/product");
  });

  test("post_category handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("post_category", { siteId: "site-1", body: { id: "cat-1" } });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("post_category", {
      siteId: "site-1",
      body: { id: "cat-1", name: "Shoes" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("post_cart handler rejects payloads missing required cart fields", async () => {
    const { fetch, calls } = mockFetch(() => json(null));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "post_cart");
    if (!tool) {
      throw new Error("post_cart tool missing");
    }
    const result = await tool.handler({ siteId: "site-1", body: { id: "cart-1" } });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("unknown tools return an error result and listTools reports every operation", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(null)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
    expect(server.tools).toHaveLength(6);
    expect(server.version).toBe("2.0.0");
  });
});

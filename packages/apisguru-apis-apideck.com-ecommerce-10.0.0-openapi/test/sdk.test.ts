import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

const CUSTOMERS = {
  status_code: 200,
  status: "OK",
  service: "shopify",
  resource: "customers",
  operation: "all",
  data: [{ id: "cus_1", name: "John Doe", emails: [{ email: "john@example.com" }] }],
  meta: { cursors: { next: "cursor-2" }, items_on_page: 1 },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /ecommerce/customers",
      "GET /ecommerce/customers/{id}",
      "GET /ecommerce/orders",
      "GET /ecommerce/orders/{id}",
      "GET /ecommerce/products",
      "GET /ecommerce/products/{id}",
      "GET /ecommerce/store",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("customersAll sends auth and apideck headers and encodes deep-object filters", async () => {
    const { fetch, calls } = mockFetch(() => json(CUSTOMERS));
    const client = new OrchidClient({
      fetch,
      apiKey: "secret-key",
      appId: "app-1",
      consumerId: "consumer-1",
      serviceId: "shopify",
    });
    const result = await client.customersAll({
      limit: 50,
      cursor: "abc",
      fields: "id,name",
      filter: { email: "john@example.com" },
      passThrough: { search: "leads" },
    });
    expect(result.data?.[0]?.name).toBe("John Doe");
    const call = calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-key");
    expect(call?.headers.get("x-apideck-app-id")).toBe("app-1");
    expect(call?.headers.get("x-apideck-consumer-id")).toBe("consumer-1");
    expect(call?.headers.get("x-apideck-service-id")).toBe("shopify");
    expect(call?.headers.get("Accept")).toBe("application/json");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://unify.apideck.com");
    expect(url.pathname).toBe("/ecommerce/customers");
    expect(url.searchParams.get("limit")).toBe("50");
    expect(url.searchParams.get("cursor")).toBe("abc");
    expect(url.searchParams.get("fields")).toBe("id,name");
    expect(url.searchParams.get("filter[email]")).toBe("john@example.com");
    expect(url.searchParams.get("pass_through[search]")).toBe("leads");
  });

  test("customersOne interpolates and encodes the path id", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ status_code: 200, operation: "one", data: { id: "a/b", name: "Acme" } })
    );
    const client = createClient({ fetch, baseUrl: "https://unify.apideck.com/" });
    const result = await client.customersOne("a/b", { fields: "id" });
    expect(result.data?.name).toBe("Acme");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/ecommerce/customers/a%2Fb");
    expect(url.searchParams.get("fields")).toBe("id");
  });

  test("ordersAll and ordersOne hit their endpoints", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/orders")
        ? json({ data: [{ id: "o_1", total_amount: "50.17" }] })
        : json({ data: { id: "o_1", total_amount: "50.17" } })
    );
    const client = new OrchidClient({ fetch });
    const list = await client.ordersAll({ filter: { email: "john@example.com" } });
    const one = await client.ordersOne("o_1");
    expect(list.data?.[0]?.id).toBe("o_1");
    expect(one.data?.total_amount).toBe("50.17");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("filter[email]")).toBe("john@example.com");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/ecommerce/orders/o_1");
  });

  test("productsAll and productsOne hit their endpoints", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/products")
        ? json({ data: [{ id: "p_1", name: "MacBook Pro" }] })
        : json({ data: { id: "p_1", name: "MacBook Pro", price: "1999.99" } })
    );
    const client = new OrchidClient({ fetch });
    const list = await client.productsAll({ limit: 10 });
    const one = await client.productsOne("p_1", { raw: true });
    expect(list.data?.[0]?.name).toBe("MacBook Pro");
    expect(one.data?.price).toBe("1999.99");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("limit")).toBe("10");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("raw")).toBe("true");
  });

  test("storesOne hits /ecommerce/store", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: { id: "s_1", name: "My Store" } }));
    const client = new OrchidClient({ fetch });
    const result = await client.storesOne();
    expect(result.data?.name).toBe("My Store");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/ecommerce/store");
  });

  test("per-call header overrides win over constructor defaults", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: [] }));
    const client = new OrchidClient({ fetch, serviceId: "shopify" });
    await client.productsAll({}, { headers: { serviceId: "woocommerce" } });
    expect(calls[0]?.headers.get("x-apideck-service-id")).toBe("woocommerce");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ data: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.ordersAll()).resolves.toEqual({ data: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.productsAll().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.storesOne()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.storesOne()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.storesOne({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/ecommerce/store")).toThrow("Unsupported protocol");
    const injected = new OrchidClient({ fetch: mockFetch(() => json({})).fetch, apiKey: "key\r\nX-Evil: 1" });
    await expect(injected.storesOne()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("rejects empty path ids", () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.ordersOne("")).toThrow("must not be empty");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /ecommerce/customers",
      "GET /ecommerce/customers/{id}",
      "GET /ecommerce/orders",
      "GET /ecommerce/orders/{id}",
      "GET /ecommerce/products",
      "GET /ecommerce/products/{id}",
      "GET /ecommerce/store",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("ecommerce_customers_all handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(CUSTOMERS));
    const tools = createMcpTools(new OrchidClient({ fetch, serviceId: "shopify" }));
    const tool = tools.find((entry) => entry.name === "ecommerce_customers_all");
    if (!tool) {
      throw new Error("ecommerce_customers_all tool missing");
    }
    const result = await tool.handler({ limit: 5, filterEmail: "john@example.com" });
    expect(result.isError).toBeUndefined();
    const payload = JSON.parse(result.content[0]?.text ?? "{}") as { data: { id: string }[] };
    expect(payload.data[0]?.id).toBe("cus_1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("filter[email]")).toBe("john@example.com");
    expect(calls[0]?.headers.get("x-apideck-service-id")).toBe("shopify");
  });

  test("detail handlers validate input and forward ids", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: { id: "p_1" } }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const missingId = await server.callTool("ecommerce_products_one", {});
    expect(missingId.isError).toBe(true);
    const ok = await server.callTool("ecommerce_products_one", { id: "p_1" });
    expect(ok.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/ecommerce/products/p_1");
    const store = await server.callTool("ecommerce_store_one", {});
    expect(store.isError).toBeUndefined();
  });

  test("handlers report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("ecommerce_orders_all", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(7);
  });
});

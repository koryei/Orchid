import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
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

describe("SDK endpoint manifest", () => {
  test("exposes a unique operation per OpenAPI path", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThanOrEqual(147);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    expect(keys.has("GET /cart.info.json")).toBe(true);
    expect(keys.has("DELETE /webhook.delete.json")).toBe(true);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("call() resolves an operation id and issues the matching request", async () => {
    const { fetch, calls } = mockFetch(() => json({ return_code: 0, result: { carts_count: 1 } }));
    const client = new OrchidClient({ fetch, apiKey: "key-1", storeKey: "store-1" });
    const result = await client.call<{ result: { carts_count: number } }>("AccountCartList", {
      query: { count: 5 },
    });
    expect(result.result.carts_count).toBe(1);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.api2cart.com");
    expect(url.pathname).toBe("/v1.1/account.cart.list.json");
    expect(url.searchParams.get("count")).toBe("5");
    expect(url.searchParams.get("api_key")).toBe("key-1");
    expect(url.searchParams.get("store_key")).toBe("store-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("call() serialises a JSON body for POST operations", async () => {
    const { fetch, calls } = mockFetch(() => json({ return_code: 0, result: { product_id: "42" } }));
    const client = createClient({ fetch });
    const payload = { sku: "ABC", price: 9.5, name: "Widget" };
    await client.call("ProductAdd", { body: payload });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1.1/product.add.json");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(payload);
  });

  test("array query values are comma-joined and empty values dropped", async () => {
    const { fetch, calls } = mockFetch(() => json({ return_code: 0 }));
    const client = new OrchidClient({ fetch });
    await client.call("OrderList", {
      query: { order_status_ids: ["1", "2"], customer_id: "", start: 0 },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("order_status_ids")).toBe("1,2");
    expect(url.searchParams.has("customer_id")).toBe(false);
    expect(url.searchParams.get("start")).toBe("0");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ return_code: 0 })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.call("CartMethods")).resolves.toEqual({ return_code: 0 });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ return_message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.call("CartMethods").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ return_message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ return_code: 401 }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.call("AccountCartList")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{broken", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.call("CartMethods")).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unknown operation ids and cross-origin base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/cart.methods.json")).toThrow("Unsupported protocol");
    const httpClient = new OrchidClient();
    expect(() => httpClient.endpoint("DoesNotExist")).toThrow("Unknown operation");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.call("CartMethods", { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({}).success).toBe(true);
    }
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    expect(names).toContain("cart_info");
  });

  test("handler executes the SDK call and returns text content", async () => {
    const { fetch, calls } = mockFetch(() => json({ return_code: 0, result: { store_name: "Demo" } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "cart_info");
    if (!tool) {
      throw new Error("cart_info tool missing");
    }
    const result = await tool.handler({ query: { store_id: "7" } });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      return_code: 0,
      result: { store_name: "Demo" },
    });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("store_id")).toBe("7");
  });

  test("HTTP failures and invalid input are reported as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ return_message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("cart_info", { query: { store_id: { nested: true } } });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("cart_info", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers every tool", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});

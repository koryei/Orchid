import { describe, expect, test } from "bun:test";
import {
  ApiError,
  BrainbiClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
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

function parse(text: string): unknown {
  return JSON.parse(text);
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /api/analyze/pricing",
      "GET /api/customers",
      "POST /api/login",
      "POST /api/logout",
      "GET /api/orders",
      "DELETE /api/orders/1137",
      "GET /api/products",
      "DELETE /api/products/1137",
      "POST /api/register",
      "POST /api/register_woocommerce",
      "GET /api/rule",
      "GET /api/rule/ruleData/1",
      "GET /api/rule/ruleData/1/latest",
      "GET /api/seo/ranking/latest",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("BrainbiClient", () => {
  test("login stores the bearer token for later calls", async () => {
    const { fetch, calls } = mockFetch(() => json({ token: "tok-123", email: "a@b.co" }));
    const client = new BrainbiClient({ fetch });
    const session = await client.login({ email: "a@b.co", password: "pw" });
    expect(session.token).toBe("tok-123");
    expect(client.getToken()).toBe("tok-123");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/login");
    expect(url.searchParams.get("email")).toBe("a@b.co");
    expect(url.searchParams.get("password")).toBe("pw");
    expect(calls[0]?.method).toBe("POST");
    await client.listProducts();
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer tok-123");
    expect(calls[1]?.headers.get("Accept")).toBe("application/json");
    await expect(client.login({ email: "", password: "pw" })).rejects.toThrow(
      "Login requires an email and a password"
    );
  });

  test("list resources hit their documented paths with filters", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: [] }));
    const client = createClient({ fetch });
    await client.listCustomers({ filter: "vip" });
    await client.listOrders();
    await client.listProducts({ page: 2 });
    await client.listRules();
    await client.ruleData();
    await client.ruleDataLatest();
    await client.seoLatestRankings({ limit: 5 });
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      "GET /api/customers",
      "GET /api/orders",
      "GET /api/products",
      "GET /api/rule",
      "GET /api/rule/ruleData/1",
      "GET /api/rule/ruleData/1/latest",
      "GET /api/seo/ranking/latest",
    ]);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("filter")).toBe("vip");
    expect(new URL(calls[2]?.url ?? "").searchParams.get("page")).toBe("2");
    expect(new URL(calls[6]?.url ?? "").searchParams.get("limit")).toBe("5");
  });

  test("delete order and product send DELETE and tolerate empty bodies", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new BrainbiClient({ fetch });
    await expect(client.deleteOrder()).resolves.toBeUndefined();
    await expect(client.deleteProduct()).resolves.toBeUndefined();
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      "DELETE /api/orders/1137",
      "DELETE /api/products/1137",
    ]);
  });

  test("register and woo-commerce registration send the documented query", async () => {
    const { fetch, calls } = mockFetch(() => json({ created: true }));
    const client = new BrainbiClient({ fetch });
    const account = {
      first_name: "Felix",
      last_name: "Weber",
      company_name: "Fiverr",
      shop_url: "https://www.fiverr.de",
      email: "fiverr2@fiverr.de",
      store_name: "Fiverr Store",
      store_url: "https://www.fiverr.de",
      password: "12345678",
    };
    await client.register(account);
    await client.registerWooCommerce({
      ...account,
      api_url: "https://woo.example.com/",
      consumer_key: "ck_123",
      consumer_secret: "cs_456",
    });
    const first = new URL(calls[0]?.url ?? "");
    expect(first.pathname).toBe("/api/register");
    expect(first.searchParams.get("fromuser")).toBe("1");
    expect(first.searchParams.get("company_name")).toBe("Fiverr");
    const second = new URL(calls[1]?.url ?? "");
    expect(second.pathname).toBe("/api/register_woocommerce");
    expect(second.searchParams.get("api_url")).toBe("https://woo.example.com/");
    expect(second.searchParams.get("consumer_key")).toBe("ck_123");
    expect(second.searchParams.get("consumer_secret")).toBe("cs_456");
  });

  test("scrapeProductCopy validates the url and logout clears the token", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new BrainbiClient({ fetch, token: "tok" });
    await client.scrapeProductCopy("https://www.apple.com/de/shop/buy-homepod");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/analyze/pricing");
    await expect(client.scrapeProductCopy("not-a-url")).rejects.toThrow("Invalid product URL");
    await client.logout("a@b.co");
    expect(client.getToken()).toBeUndefined();
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/api/analyze/pricing",
      "/api/logout",
    ]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ data: [] })
    );
    const client = new BrainbiClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listOrders()).resolves.toEqual({ data: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new BrainbiClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listProducts().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "missing" }, 404));
    const client = new BrainbiClient({ fetch, maxRetries: 3 });
    await expect(client.listRules()).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects unsupported protocols and keeps the origin", () => {
    expect(() => new BrainbiClient({ baseUrl: "ftp://example.test" }).buildUrl("/api/rule")).toThrow(
      "Unsupported protocol"
    );
    const client = new BrainbiClient({ baseUrl: "https://example.test/v1/" });
    expect(client.buildUrl("/api/rule").toString()).toBe("https://example.test/v1/api/rule");
    expect(client.buildUrl("/api/rule", { limit: 3, empty: "", missing: undefined }).toString()).toBe(
      "https://example.test/v1/api/rule?limit=3"
    );
  });

  test("rejects CRLF header injection and forwards aborts", async () => {
    const controller = new AbortController();
    const seen: Headers[] = [];
    const fetchImpl: FetchLike = (_input, init) => {
      seen.push(new Headers(init?.headers));
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    };
    const client = new BrainbiClient({
      fetch: fetchImpl,
      headers: { "X-Trace": "abc" },
      maxRetries: 0,
    });
    await expect(client.listCustomers({}, { signal: controller.signal })).rejects.toThrow("aborted");
    expect(seen[0]?.get("X-Trace")).toBe("abc");
    const injected = new BrainbiClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(injected.listCustomers()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("products handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ products: [{ id: 1137 }] }));
    const tools = createMcpTools(new BrainbiClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "products");
    if (!tool) {
      throw new Error("products tool missing");
    }
    const result = await tool.handler({ filter: "shoes" });
    expect(result.isError).toBeUndefined();
    expect(parse(result.content[0]?.text ?? "{}")).toEqual({ products: [{ id: 1137 }] });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("filter")).toBe("shoes");
  });

  test("login validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "nope" }, 401));
    const server = createMcpServer(new BrainbiClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("login_and_get_bearer_token", { email: "nope" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("login_and_get_bearer_token", {
      email: "a@b.co",
      password: "pw",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("delete and register handlers run end to end", async () => {
    const { fetch, calls } = mockFetch(() => json({ created: true }));
    const server = createMcpServer(new BrainbiClient({ fetch }));
    const removed = await server.callTool("orders1", {});
    expect(removed.content[0]?.text).toBe("{\"deleted\":\"order/1137\"}");
    const registered = await server.callTool("register", {
      first_name: "Felix",
      last_name: "Weber",
      company_name: "Fiverr",
      shop_url: "https://www.fiverr.de",
      email: "fiverr2@fiverr.de",
      store_name: "Fiverr Store",
      store_url: "https://www.fiverr.de",
      password: "12345678",
    });
    expect(registered.isError).toBeUndefined();
    expect(parse(registered.content[0]?.text ?? "{}")).toEqual({ created: true });
    expect(calls.map((call) => call.method)).toEqual(["DELETE", "POST"]);
    const invalid = await server.callTool("register", { email: "fiverr2@fiverr.de" });
    expect(invalid.isError).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(
      new BrainbiClient({ fetch: mockFetch(() => json({})).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-brainbi.net-1.0.0-openapi");
    expect(server.version).toBe("1.0.0");
  });
});

import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  findEndpoint,
  type FetchLike,
} from "../src/client";
import { fillPathTemplate, toSearchParams } from "../src/query";
import { MCP_TOOLS, buildInputSchema, createMcpServer, createMcpTools } from "../src/mcp";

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
    const body = typeof init?.body === "string" ? init.body : null;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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
  test("declares every endpoint with a unique operationId", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(100);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("GET /listings/{slug}");
    expect(keys).toContain("POST /webhooks/registrations");
  });

  test("findEndpoint resolves by operationId", () => {
    expect(findEndpoint("getOrdersOrderIdFeedbackSeller")?.path).toBe("/orders/{order_id}/feedback/seller");
    expect(findEndpoint("doesNotExist")).toBeUndefined();
  });
});

describe("query helpers", () => {
  test("toSearchParams joins arrays and skips empty values", () => {
    const params = toSearchParams({ conditions: ["used", "mint"], page: 2, handmade: true, skipped: undefined });
    expect(params.get("conditions")).toBe("used,mint");
    expect(params.get("page")).toBe("2");
    expect(params.get("handmade")).toBe("true");
    expect(params.has("skipped")).toBe(false);
  });

  test("fillPathTemplate encodes values and rejects missing ones", () => {
    expect(fillPathTemplate("/listings/{slug}", { slug: "a b/c" })).toBe("/listings/a%20b%2Fc");
    expect(() => fillPathTemplate("/listings/{slug}", {})).toThrow("Missing required path parameter: slug");
  });
});

describe("OrchidClient", () => {
  test("GET requests hit the documented path with Accept and Bearer headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ categories: [] }));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.get("/categories");
    expect(result).toEqual({ categories: [] });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.reverb.com/api/categories");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("path placeholders are filled and encoded", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "abc" }));
    const client = createClient({ fetch });
    await client.get("/listings/{slug}", { path: { slug: "fender strat/lefty" } });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/listings/fender%20strat%2Flefty");
  });

  test("missing path parameters are rejected before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.get("/shops/{slug}/feedback")).rejects.toThrow("Missing required path parameter: slug");
    expect(calls).toHaveLength(0);
  });

  test("query parameters support arrays (comma joined), booleans and numbers", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await client.get("/listings", {
      query: { conditions: ["used", "mint"], page: 2, handmade: true, skipped: undefined },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("conditions")).toBe("used,mint");
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.get("handmade")).toBe("true");
    expect(url.searchParams.has("skipped")).toBe(false);
  });

  test("POST serialises the JSON body and sets Content-Type", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }, 201));
    const client = new OrchidClient({ fetch });
    const payload = { title: "Gibson SG", price: { amount: "100.00", currency: "USD" } };
    await client.post("/listings", { body: payload });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(payload);
  });

  test("call() dispatches by operationId including DELETE and PUT", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.call("deleteMyWishlistId", { path: { id: "42" } });
    await client.call("putShop", { body: { name: "My shop" } });
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/my/wishlist/42");
    expect(calls[1]?.method).toBe("PUT");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/api/shop");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ name: "My shop" });
    await expect(client.call("nope")).rejects.toThrow("Unknown operationId: nope");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ id: 1 })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.get("/my/account")).resolves.toEqual({ id: 1 });
    expect(calls).toHaveLength(2);
  });

  test("retries 502 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "upstream" }, 502));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.get("/my/account").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(502);
      expect(error.body).toEqual({ message: "upstream" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.get("/my/orders/buying/all")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.get("/countries")).rejects.toThrow("Malformed JSON response");
  });

  test("timeouts abort the underlying fetch", async () => {
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted by timeout")));
      });
    const client = new OrchidClient({ fetch: fetchImpl, timeoutMs: 5, maxRetries: 0 });
    await expect(client.get("/countries")).rejects.toThrow("aborted by timeout");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.get("/countries", { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("CRLF header injection is rejected", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nInjected: 1" } });
    await expect(client.get("/countries")).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("rejects unsupported protocols in the base URL", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/countries")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas and handlers", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.description.length).toBeGreaterThan(10);
    }
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(names).toContain("get_listings_slug");
    expect(names).toContain("post_my_follows_search");
    expect(new Set(names).size).toBe(names.length);
  });

  test("path schemas require exactly the template placeholders", () => {
    const endpoint = SDK_ENDPOINTS.find((entry) => entry.path === "/my/follows/categories/{category}/{subcategory}");
    if (!endpoint) throw new Error("endpoint missing");
    const schema = buildInputSchema(endpoint);
    expect(schema.safeParse({ path: { category: "guitars", subcategory: "electric" } }).success).toBe(true);
    expect(schema.safeParse({ path: { category: "guitars" } }).success).toBe(false);
    expect(schema.safeParse({ path: { category: "guitars", subcategory: "electric", extra: "x" } }).success).toBe(false);
    expect(schema.safeParse({ body: {} }).success).toBe(false);
  });

  test("GET tools do not accept a body field", () => {
    const endpoint = SDK_ENDPOINTS.find((entry) => entry.method === "GET" && entry.path === "/countries");
    if (!endpoint) throw new Error("endpoint missing");
    const schema = buildInputSchema(endpoint);
    expect(schema.safeParse({ body: { a: 1 } }).success).toBe(false);
    expect(schema.safeParse({ query: { page: 1 } }).success).toBe(true);
  });

  test("handler executes the SDK call and returns text content", async () => {
    const { fetch, calls } = mockFetch(() => json({ slug: "reverb" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "getShopsSlug");
    if (!tool) throw new Error("getShopsSlug tool missing");
    const result = await tool.handler({ path: { slug: "reverb" }, query: { include_listing_count: true } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"slug\":\"reverb\"}");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/shops/reverb");
    expect(url.searchParams.get("include_listing_count")).toBe("true");
  });

  test("POST tool forwards the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ registered: true }, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("post_webhooks_registrations", {
      body: { url: "https://example.test/hook", topic: "listings/update" },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      url: "https://example.test/hook",
      topic: "listings/update",
    });
  });

  test("invalid input and HTTP failures become tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad token" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_shops_slug", { path: {} });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_shops_slug", { path: { slug: "reverb" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools mirrors tools", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-reverb.com-3.0-openapi");
  });
});

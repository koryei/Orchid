import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ContentClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const BASE = "https://shoppingcontent.googleapis.com/content/v2.1";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(SDK_ENDPOINTS.length);
    expect(keys).toContain("GET /accounts/authinfo");
    expect(keys).toContain("POST /{merchantId}/products");
    expect(keys).toContain(
      "POST /{merchantId}/orders/{orderId}/captureOrder"
    );
    expect(keys).toContain("POST /{merchantId}/conversionsources/{conversionSourceId}:undelete");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.startsWith("content."))).toBe(true);
  });
});

describe("ContentClient", () => {
  test("defaults to the Content API base URL and builds same-origin URLs", () => {
    const client = createClient();
    expect(client.baseUrl).toBe(BASE);
    expect(client.buildUrl("/accounts/authinfo", {}, { prettyPrint: true }).toString()).toBe(
      `${BASE}/accounts/authinfo?prettyPrint=true`
    );
    expect(client.buildUrl("/{merchantId}/products", { merchantId: 123 }).pathname).toBe(
      "/content/v2.1/123/products"
    );
  });

  test("authinfo issues a GET without a body", async () => {
    const { fetch, calls } = mockFetch(() => json({ kind: "content#accountsAuthInfoResponse" }));
    const client = new ContentClient({ fetch });
    const result = await client.call("content.accounts.authinfo");
    expect(result).toEqual({ kind: "content#accountsAuthInfoResponse" });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(`${BASE}/accounts/authinfo`);
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.body).toBeUndefined();
  });

  test("insert serialises the JSON body and forwards query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "42" }));
    const client = new ContentClient({ fetch, headers: { "X-Trace": "abc" } });
    await client.ops.productsInsert({
      pathParams: { merchantId: "1001" },
      query: { feedId: "77", empty: undefined },
      body: { offerId: "sku-1", title: "Kettle" },
    });
    const call = calls[0];
    const url = new URL(call?.url ?? "");
    expect(url.pathname).toBe("/content/v2.1/1001/products");
    expect(url.searchParams.get("feedId")).toBe("77");
    expect(url.searchParams.get("empty")).toBeNull();
    expect(call?.method).toBe("POST");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(call?.headers.get("X-Trace")).toBe("abc");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ offerId: "sku-1", title: "Kettle" });
  });

  test("delete and patch use their OpenAPI verbs", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ContentClient({ fetch });
    await client.ops.productsDelete({ pathParams: { merchantId: "1", productId: "online:en:US:1" } });
    await client.ops.productsUpdate({ pathParams: { merchantId: "1", productId: "p" }, body: {} });
    expect(calls.map((call) => call.method)).toEqual(["DELETE", "PATCH"]);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/content/v2.1/1/products/p");
  });

  test("rejects path traversal and missing path parameters", async () => {
    const client = new ContentClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.ops.productsGet({ pathParams: { merchantId: "1", productId: "../secret" } })
    ).rejects.toThrow("Unsafe path parameter");
    await expect(
      client.ops.productsGet({ pathParams: { merchantId: "1", productId: "a/b" } })
    ).rejects.toThrow("Unsafe path parameter");
    await expect(client.ops.productsGet({ pathParams: { merchantId: "1" } })).rejects.toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects unsupported protocols", () => {
    const client = new ContentClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/accounts/authinfo")).toThrow("Unsupported protocol");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "slow down" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new ContentClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.ops.accountsAuthinfo()).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new ContentClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.ops.accountsAuthinfo().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "missing" }, 404));
    const client = new ContentClient({ fetch, maxRetries: 3 });
    await expect(client.ops.accountsAuthinfo()).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new ContentClient({ fetch, maxRetries: 0 });
    await expect(client.ops.accountsAuthinfo()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new ContentClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.ops.accountsAuthinfo({ signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects CRLF header injection", async () => {
    const client = new ContentClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.ops.accountsAuthinfo()).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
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

  test("path parameters are required by the tool schema", () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "content.products.get");
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ merchantId: "1", productId: "p" }).success).toBe(true);
  });

  test("handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "1", name: "Shop" }));
    const tools = createMcpTools(new ContentClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "content.accounts.get");
    if (!tool) {
      throw new Error("accounts.get tool missing");
    }
    const result = await tool.handler({ merchantId: "9", accountId: "9", query: { view: "MERCHANT" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"id\":\"1\",\"name\":\"Shop\"}");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("view")).toBe("MERCHANT");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "nope" }, 401));
    const server = createMcpServer(new ContentClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("products_get", { merchantId: "1" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("products_get", { merchantId: "1", productId: "p" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new ContentClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-content-v2.1-openapi");
  });
});

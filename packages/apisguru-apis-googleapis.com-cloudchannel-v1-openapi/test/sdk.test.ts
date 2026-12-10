import { describe, expect, test } from "bun:test";
import {
  ApiError,
  CloudChannelClient,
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
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : undefined;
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
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys.length).toBe(43);
    expect(new Set(keys).size).toBe(43);
    expect(keys).toContain("GET /v1/products");
    expect(keys).toContain("DELETE /v1/{name}");
    expect(keys).toContain("PATCH /v1/{name}");
    expect(keys).toContain("POST /v1/{reportJob}:fetchReportResults");
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("CloudChannelClient", () => {
  test("listProducts encodes query parameters and defaults to the Google API origin", async () => {
    const { fetch, calls } = mockFetch(() => json({ products: [{ name: "products/p1" }] }));
    const client = new CloudChannelClient({ fetch });
    const result = await client.listProducts({ account: "accounts/A1", pageSize: 10, languageCode: "en-US" });
    expect(result).toEqual({ products: [{ name: "products/p1" }] });
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://cloudchannel.googleapis.com");
    expect(url.pathname).toBe("/v1/products");
    expect(url.searchParams.get("account")).toBe("accounts/A1");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("languageCode")).toBe("en-US");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("path parameters are substituted and unsafe segments are rejected", async () => {
    const { fetch, calls } = mockFetch(() => json({ operations: [] }));
    const client = createClient({ fetch });
    await client.listOperations({ name: "accounts/A1/customers/C1/entitlements/E1", filter: "BASIC" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/accounts/A1/customers/C1/entitlements/E1");
    expect(url.searchParams.get("filter")).toBe("BASIC");
    expect(() => client.buildUrl("/v1/{name}", { name: "../etc/passwd" })).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/v1/{name}", {})).toThrow("Missing required path parameter");
  });

  test("post bodies are serialized and the bearer token is attached", async () => {
    const { fetch, calls } = mockFetch(() => json({ done: true }));
    const client = new CloudChannelClient({ fetch, accessToken: "secret-token" });
    await client.createCustomer({ parent: "accounts/A1", body: { orgDisplayName: "Acme" } });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ orgDisplayName: "Acme" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/accounts/A1/customers");
  });

  test("array query parameters are comma joined and the API key is injected", async () => {
    const { fetch, calls } = mockFetch(() => json({ skuPurchaseGroups: [] }));
    const client = new CloudChannelClient({ fetch, apiKey: "api-key" });
    await client.queryEligibleBillingAccounts({ customer: "accounts/A1/customers/C1", skus: ["products/p1/skus/s1", "products/p2/skus/s2"] });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("skus")).toBe("products/p1/skus/s1,products/p2/skus/s2");
    expect(url.searchParams.get("key")).toBe("api-key");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate" }, 429, { "Retry-After": "0" }) : json({ products: [] })
    );
    const client = new CloudChannelClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listProducts()).resolves.toEqual({ products: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new CloudChannelClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listOffers({ parent: "accounts/A1" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "denied" }, 403));
    const client = new CloudChannelClient({ fetch, maxRetries: 3 });
    await expect(client.listCustomers({ parent: "accounts/A1" })).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new CloudChannelClient({ fetch, maxRetries: 0 });
    await expect(client.listSkuGroups({ parent: "accounts/A1" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new CloudChannelClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listReports({ parent: "accounts/A1" }, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs and CRLF header injection", () => {
    expect(() => new CloudChannelClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1/products")).toThrow(
      "Unsupported protocol"
    );
    const { fetch } = mockFetch(() => json({}));
    const client = new CloudChannelClient({ fetch, headers: { "X-Bad": "a\r\nb" } });
    expect(() => client.buildUrl("/v1/products")).not.toThrow();
    return expect(client.listProducts()).rejects.toThrow("CRLF");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation with executable handlers", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_products handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json({ products: [{ name: "products/p1" }] }));
    const tools = createMcpTools(new CloudChannelClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_products");
    if (!tool) {
      throw new Error("list_products tool missing");
    }
    const result = await tool.handler({ account: "accounts/A1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"products\":[{\"name\":\"products/p1\"}]}");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("account")).toBe("accounts/A1");
  });

  test("path parameters flow from the schema into the request URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ entitlements: [] }));
    const server = createMcpServer(new CloudChannelClient({ fetch }));
    const result = await server.callTool("list_entitlements", { parent: "/accounts/A1/customers/C1" });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/accounts/A1/customers/C1/entitlements");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "denied" }, 401));
    const server = createMcpServer(new CloudChannelClient({ fetch }));
    const invalid = await server.callTool("create_customer", { parent: "accounts/A1", unexpected: true });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("create_customer", { parent: "accounts/A1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and the catalogue is complete", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new CloudChannelClient({ fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});

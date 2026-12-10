import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ApiManagementClient,
  DEFAULT_API_VERSION,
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

const baseScope = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  serviceName: "apim-1",
  productId: "prod-1",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/products");
    expect(keys).toContain("DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/products/{productId}/tags/{tagId}");
    expect(SDK_ENDPOINTS).toHaveLength(25);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("ApiManagementClient", () => {
  test("listProducts builds the ARM URL with api-version, filter and paging", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "prod-1" }] }));
    const client = new ApiManagementClient({ fetch });
    const result = await client.listProducts(
      { subscriptionId: "sub-1", resourceGroupName: "rg-1", serviceName: "apim-1" },
      { $filter: "state eq 'published'", $top: 5, $skip: 10, tags: "blue", expandGroups: true }
    );
    expect(result).toEqual({ value: [{ name: "prod-1" }] });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/products"
    );
    expect(url.searchParams.get("api-version")).toBe(DEFAULT_API_VERSION);
    expect(url.searchParams.get("$filter")).toBe("state eq 'published'");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$skip")).toBe("10");
    expect(url.searchParams.get("tags")).toBe("blue");
    expect(url.searchParams.get("expandGroups")).toBe("true");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("sends the bearer token and If-Match header for conditional writes", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "prod-1" }));
    const client = createClient({ fetch, accessToken: "token-value" });
    await client.createOrUpdateProduct(baseScope, { properties: { displayName: "Starter" } }, { ifMatch: "W/\"etag-1\"" });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("If-Match")).toBe("W/\"etag-1\"");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify({ properties: { displayName: "Starter" } }));
  });

  test("URL-encodes path parameters and rejects missing ones", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "tag" }));
    const client = new ApiManagementClient({ fetch, baseUrl: "https://management.azure.com/" });
    await client.getProductTag({ ...baseScope, productId: "prod/with slash", tagId: "tag 1" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toContain("/products/prod%2Fwith%20slash/tags/tag%201");
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/x", {
        subscriptionId: "",
        resourceGroupName: "rg",
        serviceName: "svc",
      })
    ).toThrow("Missing required path parameter: subscriptionId");
  });

  test("HEAD operations return the entity tag and status", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 200, headers: { ETag: "W/\"abc\"" } })
    );
    const client = new ApiManagementClient({ fetch });
    const tag = await client.getProductEntityTag(baseScope);
    expect(tag).toEqual({ status: 200, etag: "W/\"abc\"" });
    expect(calls[0]?.method).toBe("HEAD");
  });

  test("deleteProduct forwards deleteSubscriptions and If-Match", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new ApiManagementClient({ fetch });
    await client.deleteProduct(baseScope, { deleteSubscriptions: true }, { ifMatch: "etag-9" });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("DELETE");
    expect(url.searchParams.get("deleteSubscriptions")).toBe("true");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-9");
  });

  test("retries 429 honouring Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "throttled" }, 429, { "Retry-After": "0" }) : json({ name: "prod-1" })
    );
    const client = new ApiManagementClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getProduct(baseScope)).resolves.toEqual({ name: "prod-1" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new ApiManagementClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getProduct(baseScope).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 and exposes the parsed error body", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = new ApiManagementClient({ fetch, maxRetries: 3 });
    const error = await client.getProduct(baseScope).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ error: { code: "NotFound" } });
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new ApiManagementClient({ fetch, maxRetries: 0 });
    await expect(client.getProduct(baseScope)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new ApiManagementClient({ fetch, headers: { "X-Trace": "a\r\nX-Evil: 1" } });
    await expect(client.getProduct(baseScope)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("rejects non-http base URLs (SSRF guard)", () => {
    const client = new ApiManagementClient({ baseUrl: "ftp://management.azure.com" });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}", baseScope)).toThrow("Unsupported protocol");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new ApiManagementClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getProduct(baseScope, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({}).success).toBe(false);
    }
  });

  test("product_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "prod-1", properties: { displayName: "Starter" } }));
    const tools = createMcpTools(new ApiManagementClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "product_get");
    if (!tool) {
      throw new Error("product_get tool missing");
    }
    const result = await tool.handler(baseScope);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ name: "prod-1", properties: { displayName: "Starter" } }));
    expect(calls[0]?.method).toBe("GET");
  });

  test("product_create_or_update forwards the body and validates input", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "prod-1" }));
    const server = createMcpServer(new ApiManagementClient({ fetch }));
    const invalid = await server.callTool("product_create_or_update", baseScope);
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("product_create_or_update", {
      ...baseScope,
      body: { properties: { displayName: "Starter" } },
    });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.body).toBe(JSON.stringify({ properties: { displayName: "Starter" } }));
  });

  test("HTTP failures are reported as tool errors with status prefix", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new ApiManagementClient({ fetch }));
    const failure = await server.callTool("product_get", baseScope);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("tag tools map to their own endpoints and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new ApiManagementClient({ fetch }));
    const detached = await server.callTool("tag_detach_from_product", { ...baseScope, tagId: "t-1" });
    expect(detached.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/products/prod-1/tags/t-1")).toBe(true);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
  });
});

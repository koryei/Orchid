import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type ProductScope,
  type ServiceScope,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

const scope: ServiceScope = {
  subscriptionId: "00000000-0000-0000-0000-000000000000",
  resourceGroupName: "rg-orchid",
  serviceName: "apim-orchid",
};

const productScope: ProductScope = { ...scope, productId: "unlimited" };

const SERVICE_BASE =
  "/subscriptions/00000000-0000-0000-0000-000000000000/resourceGroups/rg-orchid" +
  "/providers/Microsoft.ApiManagement/service/apim-orchid";

const SPEC_PREFIX =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
  "/providers/Microsoft.ApiManagement/service/{serviceName}";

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
  test("covers all 39 OpenAPI operations exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(39);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(39);
    expect(keys).toContain(`GET ${SPEC_PREFIX}/products`);
    expect(keys).toContain(`PUT ${SPEC_PREFIX}/products/{productId}/groupLinks/{groupLinkId}`);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listProducts encodes path parameters and list query options", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "unlimited" }], count: 1 }));
    const client = createClient({ fetch, accessToken: "token-value" });
    const result = await client.listProducts(scope, { filter: "name eq 'unlimited'", top: 5, skip: 1 });
    expect(result.count).toBe(1);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    const url = new URL(call?.url ?? "");
    expect(call?.method).toBe("GET");
    expect(url.pathname).toBe(`${SERVICE_BASE}/products`);
    expect(url.searchParams.get("api-version")).toBe("2023-03-01-preview");
    expect(url.searchParams.get("$filter")).toBe("name eq 'unlimited'");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$skip")).toBe("1");
    expect(call?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(call?.headers.get("Accept")).toBe("application/json");
  });

  test("getProductEntityTag returns the ETag from a HEAD response", async () => {
    const { fetch, calls } = mockFetch(() => json(undefined, 200, { ETag: '"abc123"' }));
    const client = new OrchidClient({ fetch });
    const result = await client.getProductEntityTag(productScope);
    expect(calls[0]?.method).toBe("HEAD");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${SERVICE_BASE}/products/unlimited`);
    expect(result).toEqual({ exists: true, etag: '"abc123"', status: 200 });
  });

  test("createOrUpdateProduct sends a JSON body and If-Match header", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "unlimited" }, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.createOrUpdateProduct(
      productScope,
      { properties: { displayName: "Unlimited" } },
      { ifMatch: '"etag-1"' }
    );
    expect(created).toEqual({ name: "unlimited" });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe('"etag-1"');
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { displayName: "Unlimited" } });
  });

  test("deleteProduct returns void and forwards deleteSubscriptions", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.deleteProduct(productScope, { ifMatch: '"e"', deleteSubscriptions: true })
    ).resolves.toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe('"e"');
    expect(url.searchParams.get("deleteSubscriptions")).toBe("true");
  });

  test("nested child paths use the encoded child identifier", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "tag-1" }));
    const client = new OrchidClient({ fetch });
    await client.getProductTag({ ...productScope, childId: "tag 1" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${SERVICE_BASE}/products/unlimited/tags/tag%201`);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listProductPolicies(productScope)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getProduct(productScope).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getProduct(productScope)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getProductWiki(productScope)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getProductWiki(productScope, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and empty path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/products")).toThrow("Unsupported protocol");
    expect(() => client.listProducts({ ...scope, serviceName: "" })).toThrow("Path parameter must not be empty");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, accessToken: "bad\r\nInjected: 1", maxRetries: 0 });
    await expect(client.getProduct(productScope)).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(39);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(39);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("product_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "unlimited", id: "/products/unlimited" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "product_get");
    if (!tool) {
      throw new Error("product_get tool missing");
    }
    const result = await tool.handler(productScope);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ name: "unlimited", id: "/products/unlimited" });
    expect(calls).toHaveLength(1);
  });

  test("product_delete handler performs a DELETE and reports success", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("product_delete", { ...productScope, ifMatch: '"e1"' });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("deleted");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("handlers validate input and surface HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad request" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("product_get", { productId: "unlimited" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("product_get", productScope);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("every tool rejects missing scope fields", () => {
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({}).success).toBe(false);
    }
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(39);
  });
});

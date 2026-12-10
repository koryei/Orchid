import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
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
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers) });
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

const SCOPE = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  serviceName: "apim-1",
};

const COLLECTION = {
  value: [
    { id: "/products/starter", name: "starter", tag: "public" },
    { id: "/products/unlimited", name: "unlimited", tag: "internal" },
  ],
  count: 2,
  nextLink: "https://management.azure.com/next",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/productsByTags",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listProductsByTags hits the ARM path and returns the collection", async () => {
    const { fetch, calls } = mockFetch(() => json(COLLECTION));
    const client = new OrchidClient({ fetch, ...SCOPE });
    const page = await client.listProductsByTags();
    expect(page).toEqual(COLLECTION);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/productsByTags"
    );
    expect(url.searchParams.get("api-version")).toBe("2018-06-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("forwards OData filters, paging and includeNotTaggedProducts as query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, ...SCOPE, apiVersion: "2019-01-01" });
    await client.listProductsByTags({
      $filter: "name eq 'starter'",
      $top: 10,
      $skip: 5,
      includeNotTaggedProducts: true,
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$filter")).toBe("name eq 'starter'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(url.searchParams.get("includeNotTaggedProducts")).toBe("true");
    expect(url.searchParams.get("api-version")).toBe("2019-01-01");
  });

  test("per-call scope overrides and bearer token header are applied", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, accessToken: "token-abc" });
    await client.listProductsByTags({}, { ...SCOPE, subscriptionId: "sub-2" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.startsWith("/subscriptions/sub-2/")).toBe(true);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(COLLECTION)
    );
    const client = new OrchidClient({ fetch, ...SCOPE, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listProductsByTags()).resolves.toEqual(COLLECTION);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, ...SCOPE, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listProductsByTags().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad token" }, 401));
    const client = new OrchidClient({ fetch, ...SCOPE, maxRetries: 3 });
    await expect(client.listProductsByTags()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, ...SCOPE, maxRetries: 0 });
    await expect(client.listProductsByTags()).rejects.toThrow("Malformed JSON response");
  });

  test("requires the ARM scope parameters", async () => {
    const { fetch } = mockFetch(() => json(COLLECTION));
    const client = new OrchidClient({ fetch });
    await expect(client.listProductsByTags()).rejects.toThrow("subscriptionId is required");
    await expect(client.listProductsByTags({}, { subscriptionId: "sub-1" })).rejects.toThrow(
      "resourceGroupName is required"
    );
    await expect(
      client.listProductsByTags({}, { subscriptionId: "sub-1", resourceGroupName: "rg-1" })
    ).rejects.toThrow("serviceName is required");
  });

  test("blocks path traversal and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://management.azure.com" });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}", { subscriptionId: "sub-1" })).toThrow(
      "Unsupported protocol"
    );
    const httpsClient = new OrchidClient();
    expect(() =>
      httpsClient.buildUrl("/subscriptions/{subscriptionId}", { subscriptionId: "../evil" })
    ).toThrow("Unsafe path parameter");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, ...SCOPE, maxRetries: 0 });
    await expect(client.listProductsByTags({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([`GET ${SDK_ENDPOINTS[0]?.path ?? ""}`]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("product_list_by_tags handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(COLLECTION));
    const tools = createMcpTools(new OrchidClient({ fetch, ...SCOPE }));
    const tool = tools.find((entry) => entry.name === "product_list_by_tags");
    if (!tool) {
      throw new Error("product_list_by_tags tool missing");
    }
    const result = await tool.handler({ top: 2 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(COLLECTION));
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad token" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, ...SCOPE }));
    const invalid = await server.callTool("product_list_by_tags", { top: -1 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("product_list_by_tags", { top: 1 });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch, ...SCOPE }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});

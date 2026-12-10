import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ApiManagementClient,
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

const scope = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  serviceName: "apim-1",
};

const typeScope = { ...scope, contentTypeId: "page" };
const itemScope = { ...typeScope, contentItemId: "item-1" };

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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/contentTypes",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/contentTypes/{contentTypeId}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/contentTypes/{contentTypeId}",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/contentTypes/{contentTypeId}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/contentTypes/{contentTypeId}/contentItems",
      "HEAD /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/contentTypes/{contentTypeId}/contentItems/{contentItemId}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/contentTypes/{contentTypeId}/contentItems/{contentItemId}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/contentTypes/{contentTypeId}/contentItems/{contentItemId}",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/contentTypes/{contentTypeId}/contentItems/{contentItemId}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("ApiManagementClient", () => {
  test("listContentTypes expands path parameters and sets api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "page" }], count: 1 }));
    const client = new ApiManagementClient({ fetch, bearerToken: "token-1" });
    const result = await client.listContentTypes(scope);
    expect(result.value).toEqual([{ name: "page" }]);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/contentTypes"
    );
    expect(url.searchParams.get("api-version")).toBe("2021-12-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });

  test("getContentType returns the body with the ETag header", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "page" }, 200, { ETag: "etag-7" }));
    const client = createClient({ fetch });
    const result = await client.getContentType(typeScope);
    expect(result.etag).toBe("etag-7");
    expect(result.data).toEqual({ name: "page" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith("/contentTypes/page")).toBe(true);
  });

  test("createOrUpdateContentType sends JSON body and If-Match", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "c-custom" }, 201, { ETag: "etag-8" }));
    const client = new ApiManagementClient({ fetch, headers: { "x-ms-client": "orchid" } });
    const result = await client.createOrUpdateContentType(
      { ...typeScope, contentTypeId: "c-custom" },
      { properties: { description: "custom" } },
      { ifMatch: "*" }
    );
    expect(result.etag).toBe("etag-8");
    expect(result.data).toEqual({ name: "c-custom" });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("x-ms-client")).toBe("orchid");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { description: "custom" } });
  });

  test("deleteContentType sends DELETE with the required If-Match", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new ApiManagementClient({ fetch });
    await client.deleteContentType(typeScope, "etag-9");
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-9");
  });

  test("listContentItems targets the nested contentItems path", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "item-1" }] }));
    const client = new ApiManagementClient({ fetch });
    const result = await client.listContentItems(typeScope);
    expect(result.value).toEqual([{ name: "item-1" }]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith("/contentTypes/page/contentItems")).toBe(true);
  });

  test("getContentItemEntityTag performs HEAD and exposes the ETag", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: "etag-item" } }));
    const client = new ApiManagementClient({ fetch });
    const etag = await client.getContentItemEntityTag(itemScope);
    expect(etag).toBe("etag-item");
    expect(calls[0]?.method).toBe("HEAD");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith("/contentTypes/page/contentItems/item-1")).toBe(true);
  });

  test("getContentItem decodes the content item contract", async () => {
    const { fetch } = mockFetch(() => json({ name: "item-1", properties: { title: "Hello" } }, 200, { ETag: "e1" }));
    const client = new ApiManagementClient({ fetch });
    const result = await client.getContentItem(itemScope);
    expect(result.etag).toBe("e1");
    expect(result.data.properties).toEqual({ title: "Hello" });
  });

  test("createOrUpdateContentItem and deleteContentItem round-trip", async () => {
    const { fetch, calls } = mockFetch((_url, init, call) =>
      call === 1
        ? json({ name: "item-1" }, 200, { ETag: "e2" })
        : new Response(null, { status: 200 })
    );
    const client = new ApiManagementClient({ fetch });
    const created = await client.createOrUpdateContentItem(itemScope, { properties: { title: "Hi" } });
    expect(created.data).toEqual({ name: "item-1" });
    await client.deleteContentItem(itemScope, "e2");
    expect(calls).toHaveLength(2);
    expect(calls[1]?.method).toBe("DELETE");
    expect(calls[1]?.headers.get("If-Match")).toBe("e2");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new ApiManagementClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listContentTypes(scope);
    expect(result.value).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new ApiManagementClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getContentType(typeScope).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new ApiManagementClient({ fetch, maxRetries: 3 });
    await expect(client.listContentTypes(scope)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new ApiManagementClient({ fetch, maxRetries: 0 });
    await expect(client.listContentItems(typeScope)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new ApiManagementClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listContentTypes(scope, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and missing path parameters", () => {
    const client = new ApiManagementClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/contentTypes", scope)).toThrow("Unsupported protocol");
    const ok = new ApiManagementClient({ baseUrl: "https://example.test" });
    expect(() => ok.buildUrl("/contentTypes/{contentTypeId}", {})).toThrow("Missing path parameter");
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new ApiManagementClient({ fetch, headers: { "x-bad": "value\r\ninjected" }, maxRetries: 0 });
    await expect(client.listContentTypes(scope)).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(9);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).size).toBe(9);
  });

  test("content_type_list_by_service handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "page" }] }));
    const tools = createMcpTools(new ApiManagementClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "content_type_list_by_service");
    if (!tool) {
      throw new Error("content_type_list_by_service tool missing");
    }
    const result = await tool.handler(scope);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"page\"}]}");
  });

  test("content_type_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new ApiManagementClient({ fetch }));
    const invalid = await server.callTool("content_type_get", { ...typeScope, extra: true });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("content_type_get", typeScope);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("content_item_get_entity_tag returns the ETag as JSON", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: "etag-x" } }));
    const server = createMcpServer(new ApiManagementClient({ fetch }));
    const result = await server.callTool("content_item_get_entity_tag", itemScope);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"etag\":\"etag-x\"}");
  });

  test("content_item_delete requires If-Match and deletes via the SDK", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new ApiManagementClient({ fetch }));
    const rejected = await server.callTool("content_item_delete", itemScope);
    expect(rejected.isError).toBe(true);
    const ok = await server.callTool("content_item_delete", { ...itemScope, ifMatch: "e3" });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe("deleted content item item-1");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("unknown tools return an error result and listTools covers all operations", async () => {
    const server = createMcpServer(new ApiManagementClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(9);
  });
});

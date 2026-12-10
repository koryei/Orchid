import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

const ids = {
  subscriptionId: "00000000-0000-0000-0000-000000000000",
  resourceGroupName: "rg-orchid",
  serviceName: "apim-orchid",
  documentationId: "doc-1",
};

const base = `https://management.azure.com/subscriptions/${ids.subscriptionId}/resourceGroups/${ids.resourceGroupName}/providers/Microsoft.ApiManagement/service/${ids.serviceName}/documentations`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/documentations`,
      `HEAD /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/documentations/{documentationId}`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/documentations/{documentationId}`,
      `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/documentations/{documentationId}`,
      `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/documentations/{documentationId}`,
      `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/documentations/{documentationId}`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listDocumentations sends OData paging params and the api-version", async () => {
    const page = { value: [{ name: "doc-1", properties: { title: "Docs" } }], count: 1 };
    const { fetch, calls } = mockFetch(() => json(page));
    const client = new OrchidClient({ fetch, accessToken: "token" });
    const result = await client.listDocumentations({
      subscriptionId: ids.subscriptionId,
      resourceGroupName: ids.resourceGroupName,
      serviceName: ids.serviceName,
      filter: "name eq 'doc-1'",
      top: 10,
      skip: 5,
    });
    expect(result).toEqual(page as never);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(new URL(base).pathname);
    expect(url.searchParams.get("api-version")).toBe("2022-09-01-preview");
    expect(url.searchParams.get("$filter")).toBe("name eq 'doc-1'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token");
  });

  test("getDocumentation returns the entity and getDocumentationEntityTag reads ETag", async () => {
    const entity = { id: "doc-1", name: "doc-1", properties: { title: "T", content: "C" } };
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "HEAD" ? new Response(null, { status: 200, headers: { ETag: "abc" } }) : json(entity)
    );
    const client = createClient({ fetch });
    const details = await client.getDocumentation(ids);
    const etag = await client.getDocumentationEntityTag(ids);
    expect(details).toEqual(entity as never);
    expect(etag).toBe("abc");
    expect(calls.map((call) => call.method)).toEqual(["GET", "HEAD"]);
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith("/documentations/doc-1")).toBe(true);
  });

  test("createOrUpdateDocumentation PUTs the body with If-Match when provided", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "doc-1" }, 201));
    const client = new OrchidClient({ fetch });
    await client.createOrUpdateDocumentation(ids, { properties: { title: "New" } }, { ifMatch: "*" });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { title: "New" } } as never);
  });

  test("updateDocumentation PATCHes and deleteDocumentation DELETEs with If-Match", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await client.updateDocumentation(ids, { properties: { content: "updated" } }, { ifMatch: "etag-1" });
    await client.deleteDocumentation(ids, { ifMatch: "etag-2" });
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-1");
    expect(calls[1]?.headers.get("If-Match")).toBe("etag-2");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listDocumentations(ids)).resolves.toEqual({ value: [] } as never);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getDocumentation(ids).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" } as never);
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors and rejects malformed JSON", async () => {
    const unauthorized = mockFetch(() => json({ message: "bad token" }, 401));
    const client = new OrchidClient({ fetch: unauthorized.fetch, maxRetries: 3 });
    await expect(client.getDocumentation(ids)).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const strictClient = new OrchidClient({ fetch: malformed.fetch, maxRetries: 0 });
    await expect(strictClient.getDocumentation(ids)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects path traversal in path parameters and cross-origin base URLs", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.expandPath("/documentations/{documentationId}", { documentationId: "../admin" })).toThrow(
      "forbidden path separator"
    );
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/documentations")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({}).success).toBe(false);
    }
  });

  test("list_documentations handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "doc-1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_documentations");
    if (!tool) {
      throw new Error("list_documentations tool missing");
    }
    const result = await tool.handler(ids);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"doc-1"}]}');
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad token" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("delete_documentation", ids);
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_documentation", ids);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("delete_documentation handler returns OK and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const deleted = await server.callTool("delete_documentation", { ...ids, ifMatch: "*" });
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("OK");
    expect(calls[0]?.method).toBe("DELETE");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});

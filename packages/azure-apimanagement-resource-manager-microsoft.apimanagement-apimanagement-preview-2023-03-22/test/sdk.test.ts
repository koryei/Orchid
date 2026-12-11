import { describe, expect, it } from "bun:test";
import {
  ApiError,
  ApiManagementContentClient,
  MCP_TOOLS,
  SDK_ENDPOINTS,
  callTool,
  createClient,
  createMcpServer,
} from "../src/index";

interface Recorded {
  method: string;
  url: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (req: Recorded, call: number) => Response | Promise<Response>;

function jsonResponse(body: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
    ...init,
  });
}

function mockFetch(responder: Responder): { fetch: typeof globalThis.fetch; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const req: Recorded = {
      method: init?.method ?? "GET",
      url: String(input),
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(req);
    return responder(req, calls.length);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

const hangingFetch = ((_input: RequestInfo | URL, init?: RequestInit): Promise<Response> =>
  new Promise<Response>((_resolve, reject) => {
    init?.signal?.addEventListener("abort", () => {
      reject(new DOMException("Aborted", "AbortError"));
    });
  })) as typeof globalThis.fetch;

const scope = {
  subscriptionId: "00000000-0000-0000-0000-000000000000",
  resourceGroupName: "rg-orchid",
  serviceName: "apim-orchid",
};

const contentType = "c-page";

const contentTypePage = {
  count: 1,
  value: [
    {
      id: `/contentTypes/${contentType}`,
      name: contentType,
      properties: { id: contentType, name: "Page", version: "1" },
    },
  ],
};

const contentItem = {
  id: `/contentTypes/${contentType}/contentItems/about`,
  name: "about",
  properties: { title: "About" },
};

describe("SDK_ENDPOINTS parity", () => {
  it("declares every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toEqual([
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
    expect(new Set(keys).size).toBe(keys.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });
});

describe("ApiManagementContentClient", () => {
  it("lists content types with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse(contentTypePage));
    const client = createClient({ baseUrl: "https://management.example.test", token: "aad-token", fetch });

    const page = await client.listContentTypes(scope);

    expect(page.count).toBe(1);
    expect(page.value?.[0]?.name).toBe(contentType);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.url).toBe(
      `https://management.example.test/subscriptions/${scope.subscriptionId}/resourceGroups/${scope.resourceGroupName}/providers/Microsoft.ApiManagement/service/${scope.serviceName}/contentTypes?api-version=2023-03-01-preview`,
    );
    expect(call?.headers.get("Authorization")).toBe("Bearer aad-token");
    expect(call?.headers.get("Accept")).toBe("application/json");
  });

  it("awaits an async token provider and sends If-Match on update", async () => {
    let issued = 0;
    const { fetch, calls } = mockFetch(() => jsonResponse({ name: contentType, properties: { version: "2" } }));
    const client = new ApiManagementContentClient({
      baseUrl: "https://management.example.test",
      token: async () => {
        issued += 1;
        return `token-${issued}`;
      },
      fetch,
    });

    const updated = await client.createOrUpdateContentType(
      { ...scope, contentTypeId: contentType },
      { properties: { name: "Page", version: "2" } },
      { ifMatch: "*" },
    );

    expect(updated.properties?.version).toBe("2");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { name: "Page", version: "2" } });
  });

  it("reads the ETag header from a HEAD entity-tag probe", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 200, headers: { ETag: "\"abc123\"" } }),
    );
    const client = createClient({ baseUrl: "https://management.example.test", fetch });

    const tag = await client.getContentItemEntityTag({ ...scope, contentTypeId: contentType, contentItemId: "about" });

    expect(tag.status).toBe(200);
    expect(tag.etag).toBe("\"abc123\"");
    expect(calls[0]?.method).toBe("HEAD");
  });

  it("returns the content item payload for GET", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse(contentItem));
    const client = createClient({ baseUrl: "https://management.example.test", fetch });

    const item = await client.getContentItem({ ...scope, contentTypeId: contentType, contentItemId: "about" });

    expect(item.name).toBe("about");
    expect(item.properties?.["title"]).toBe("About");
    expect(calls[0]?.url).toContain("/contentTypes/c-page/contentItems/about?api-version=2023-03-01-preview");
  });

  it("treats 204 No Content as an empty successful delete", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = createClient({ baseUrl: "https://management.example.test", fetch });

    await client.deleteContentItem(
      { ...scope, contentTypeId: contentType, contentItemId: "about" },
      { ifMatch: "*" },
    );

    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
  });

  it("retries a 503 and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_req, call) =>
      call === 1
        ? new Response(JSON.stringify({ error: { code: "ServiceUnavailable", message: "later" } }), { status: 503 })
        : jsonResponse({ value: [], count: 0 }),
    );
    const client = createClient({ baseUrl: "https://management.example.test", fetch, baseDelayMs: 1 });

    const page = await client.listContentItems({ ...scope, contentTypeId: contentType });

    expect(page.value).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  it("honours Retry-After on 429 and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_req, call) =>
      call === 1
        ? new Response("{}", { status: 429, headers: { "Retry-After": "0" } })
        : jsonResponse(contentItem),
    );
    const client = createClient({ baseUrl: "https://management.example.test", fetch, baseDelayMs: 1 });

    const item = await client.getContentItem({ ...scope, contentTypeId: contentType, contentItemId: "about" });

    expect(item.name).toBe("about");
    expect(calls).toHaveLength(2);
  });

  it("surfaces the ARM error code and message for non-retryable failures", async () => {
    const { fetch, calls } = mockFetch(() =>
      new Response(
        JSON.stringify({ error: { code: "ResourceNotFound", message: "content type not found" } }),
        { status: 404 },
      ),
    );
    const client = createClient({ baseUrl: "https://management.example.test", fetch, baseDelayMs: 1 });

    const error = await client.getContentType({ ...scope, contentTypeId: "nope" }).catch((err: unknown) => err);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(404);
    expect((error as ApiError).code).toBe("ResourceNotFound");
    expect((error as ApiError).message).toBe("content type not found");
    expect(calls).toHaveLength(1);
  });

  it("aborts a request that exceeds the timeout", async () => {
    const client = createClient({
      baseUrl: "https://management.example.test",
      fetch: hangingFetch,
      timeoutMs: 5,
      maxRetries: 0,
    });

    const error = await client.listContentTypes(scope).catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).name).toBe("AbortError");
  });

  it("rejects unsafe base URLs (SSRF guard)", async () => {
    const client = createClient({ baseUrl: "ftp://management.example.test" });

    const error = await client.listContentTypes(scope).catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toContain("Unsupported protocol");
  });

  it("rejects path traversal in path parameters", async () => {
    const client = createClient({ baseUrl: "https://management.example.test" });

    const error = await client
      .getContentType({ ...scope, contentTypeId: "../secrets" })
      .catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toContain("Unsafe path parameter");
  });

  it("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => jsonResponse({}));
    const client = createClient({
      baseUrl: "https://management.example.test",
      fetch,
      headers: { "x-trace": "abc\r\nX-Injected: 1" },
    });

    const error = await client.listContentTypes(scope).catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toContain("CRLF");
  });
});

describe("MCP_TOOLS", () => {
  it("covers every endpoint with a strict schema and handler", () => {
    const mcpKeys = MCP_TOOLS.map((t) => `${t.method} ${t.path}`);
    const sdkKeys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(mcpKeys.sort()).toEqual(sdkKeys.sort());
    expect(new Set(MCP_TOOLS.map((t) => t.name)).size).toBe(MCP_TOOLS.length);
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
  });

  it("invokes the SDK through a tool handler", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse(contentItem));
    const client = createClient({ baseUrl: "https://management.example.test", fetch });
    const server = createMcpServer(client);

    const result = await server.callTool("content_item_get", {
      ...scope,
      contentTypeId: contentType,
      contentItemId: "about",
    });

    expect(result).toEqual(contentItem);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
  });

  it("passes the create-or-update body through the tool handler", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ name: contentType, properties: { version: "3" } }));
    const client = createClient({ baseUrl: "https://management.example.test", fetch });

    const result = await callTool(client, "content_type_create_or_update", {
      ...scope,
      contentTypeId: contentType,
      ifMatch: "*",
      body: { properties: { name: "Page", version: "3" } },
    });

    expect(result).toEqual({ name: contentType, properties: { version: "3" } });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { name: "Page", version: "3" } });
  });

  it("rejects invalid arguments before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const client = createClient({ baseUrl: "https://management.example.test", fetch });

    const missing = await callTool(client, "content_type_get", scope).catch((err: unknown) => err);
    const extra = await callTool(client, "content_type_delete", {
      ...scope,
      contentTypeId: contentType,
      ifMatch: "*",
      bogus: true,
    }).catch((err: unknown) => err);

    expect(missing).toBeInstanceOf(Error);
    expect(extra).toBeInstanceOf(Error);
    expect(calls).toHaveLength(0);
  });

  it("rejects unknown tool names", async () => {
    const client = createClient({ baseUrl: "https://management.example.test" });
    const error = await callTool(client, "nope", {}).catch((err: unknown) => err);
    expect((error as Error).message).toBe("Unknown MCP tool: nope");
  });

  it("returns a deletion acknowledgement for delete tools", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 200 }));
    const client = createClient({ baseUrl: "https://management.example.test", fetch });
    const server = createMcpServer(client);

    const result = await server.callTool("content_type_delete", { ...scope, contentTypeId: contentType, ifMatch: "*" });

    expect(result).toEqual({ deleted: true, contentTypeId: contentType });
  });
});

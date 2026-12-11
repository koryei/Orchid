import { describe, expect, it } from "bun:test";
import {
  createClient,
  createMcpServer,
  MCP_TOOLS,
  SDK_ENDPOINTS,
  SdkError,
  type SdkResponse,
} from "../src/index";

interface RecordedRequest {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

const mockFetch = (
  responder: (request: RecordedRequest) => Response | Promise<Response>
): { fetch: typeof fetch; requests: RecordedRequest[] } => {
  const requests: RecordedRequest[] = [];
  const impl = (async (input: string | URL | Request, init?: RequestInit) => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const request: RecordedRequest = {
      url,
      method: (init?.method ?? "GET").toUpperCase(),
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    requests.push(request);
    return responder(request);
  }) as typeof fetch;
  return { fetch: impl, requests };
};

const json = (payload: unknown, status = 200, headers: Record<string, string> = {}): Response =>
  new Response(JSON.stringify(payload), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });

const basePath = {
  subscriptionId: "sub-id",
  resourceGroupName: "rg-1",
  serviceName: "apim-1",
};

const revisionPath = { ...basePath, portalRevisionId: "rev-1" };

describe("SDK client", () => {
  it("exposes an endpoint manifest with unique operation ids and method/path pairs", () => {
    expect(SDK_ENDPOINTS.length).toBe(5);
    const ids = SDK_ENDPOINTS.map((endpoint) => endpoint.operationId);
    expect(new Set(ids).size).toBe(ids.length);
    const pairs = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(pairs).size).toBe(pairs.length);
  });

  it("lists portal revisions with encoded path params and the api-version query", async () => {
    const { fetch, requests } = mockFetch(() =>
      json({ value: [{ id: "/portalRevisions/rev-1", name: "rev-1" }], nextLink: null })
    );
    const client = createClient({ baseUrl: "https://example.test/", fetch, token: "token-1" });
    const response = await client.PortalRevision_ListByService({
      path: basePath,
      query: { "$top": 5, "$skip": 2, "$filter": "isCurrent eq true" },
    });
    expect(response.status).toBe(200);
    expect((response.data as { value: unknown[] }).value).toHaveLength(1);
    const request = requests[0];
    expect(request?.method).toBe("GET");
    expect(request?.headers.get("authorization")).toBe("Bearer token-1");
    const url = new URL(request?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(
      "/subscriptions/sub-id/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/portalRevisions"
    );
    expect(url.searchParams.get("api-version")).toBe("2023-03-01-preview");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$skip")).toBe("2");
    expect(url.searchParams.get("$filter")).toBe("isCurrent eq true");
  });

  it("rejects a call with a missing path parameter", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = createClient({ fetch });
    await expect(
      client.call("PortalRevision_Get", {
        path: { ...basePath, portalRevisionId: "" },
      })
    ).rejects.toThrow(/Missing path parameter "portalRevisionId"/);
  });

  it("retries on 429 honoring Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, requests } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) return json({ error: "throttled" }, 429, { "retry-after": "0" });
      return json({ id: "/portalRevisions/rev-1", name: "rev-1" });
    });
    const client = createClient({ fetch, retryBaseMs: 1, maxRetries: 2 });
    const response = await client.PortalRevision_Get({ path: revisionPath });
    expect(response.ok).toBe(true);
    expect(requests).toHaveLength(2);
  });

  it("retries 503 responses and gives up after the retry budget", async () => {
    const { fetch, requests } = mockFetch(() => json({ error: "unavailable" }, 503));
    const client = createClient({ fetch, retryBaseMs: 1, maxRetries: 1 });
    await expect(client.PortalRevision_Get({ path: revisionPath })).rejects.toMatchObject({
      status: 503,
    });
    expect(requests).toHaveLength(2);
  });

  it("surfaces errors with status and retry-after metadata", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = createClient({ fetch });
    const failure = client.PortalRevision_GetEntityTag({ path: revisionPath });
    await expect(failure).rejects.toBeInstanceOf(SdkError);
    await expect(failure).rejects.toMatchObject({ status: 404, retryAfter: null });
  });

  it("sends JSON bodies and conditional headers for updates", async () => {
    const { fetch, requests } = mockFetch(() => new Response(null, { status: 202 }));
    const client = createClient({ fetch });
    const response = await client.PortalRevision_Update({
      path: revisionPath,
      headers: { "If-Match": "*" },
      body: { properties: { description: "current revision", isCurrent: true } },
    });
    expect(response.status).toBe(202);
    expect(response.data).toBeUndefined();
    const request = requests[0];
    expect(request?.method).toBe("PATCH");
    expect(request?.headers.get("if-match")).toBe("*");
    expect(request?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(request?.body ?? "{}")).toEqual({
      properties: { description: "current revision", isCurrent: true },
    });
  });

  it("creates a revision with PUT and parses the JSON response", async () => {
    const { fetch, requests } = mockFetch(() =>
      json({ name: "rev-2", properties: { isCurrent: false } }, 201, { etag: 'W/"2"' })
    );
    const client = createClient({ fetch });
    const response = await client.PortalRevision_CreateOrUpdate({
      path: { ...basePath, portalRevisionId: "rev-2" },
      body: { properties: { description: "second" } },
    });
    expect(response.status).toBe(201);
    expect(response.headers.get("etag")).toBe('W/"2"');
    expect((response.data as { name: string }).name).toBe("rev-2");
    expect(requests[0]?.method).toBe("PUT");
  });

  it("aborts requests that exceed the configured timeout", async () => {
    const hanging = (async (_input: string | URL | Request, init?: RequestInit) => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          const error = new Error("aborted");
          error.name = "AbortError";
          reject(error);
        });
      });
    }) as typeof fetch;
    const client = createClient({ fetch: hanging, timeoutMs: 5 });
    await expect(client.PortalRevision_Get({ path: revisionPath })).rejects.toThrow(
      /timed out after 5ms/
    );
  });

  it("resolves async token providers once per in-flight batch", async () => {
    let calls = 0;
    const { fetch, requests } = mockFetch(() => json({}));
    const client = createClient({
      fetch,
      token: async () => {
        calls += 1;
        return `token-${calls}`;
      },
    });
    await Promise.all([
      client.PortalRevision_Get({ path: revisionPath }),
      client.PortalRevision_Get({ path: revisionPath }),
    ]);
    expect(calls).toBe(1);
    expect(
      requests.every((request) => request.headers.get("authorization") === "Bearer token-1")
    ).toBe(true);
  });
});

describe("MCP server", () => {
  it("exposes one tool per endpoint with a strict schema and a handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.inputSchema.safeParse({ path: {} }).success).toBe(false);
    }
  });

  it("invokes a tool handler through the SDK client", async () => {
    const { fetch, requests } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer({ fetch, baseUrl: "https://example.test" });
    const response: SdkResponse = await server.callTool(
      "apimanagement_portal_revision_list_by_service",
      {
        path: basePath,
        query: { filter: "name eq 'x'", top: 3, skip: 0 },
      }
    );
    expect(response.status).toBe(200);
    const url = new URL(requests[0]?.url ?? "");
    expect(url.pathname.endsWith("/portalRevisions")).toBe(true);
    expect(url.searchParams.get("$filter")).toBe("name eq 'x'");
    expect(url.searchParams.get("$top")).toBe("3");
    expect(url.searchParams.get("$skip")).toBe("0");
  });

  it("forwards revision-scoped path parameters and conditional headers", async () => {
    const { fetch, requests } = mockFetch(() => json({}));
    const server = createMcpServer({ fetch, baseUrl: "https://example.test" });
    await server.callTool("apimanagement_portal_revision_update", {
      path: revisionPath,
      headers: { "If-Match": "*" },
      body: { properties: { isCurrent: true } },
    });
    const url = new URL(requests[0]?.url ?? "");
    expect(url.pathname.endsWith("/portalRevisions/rev-1")).toBe(true);
    expect(requests[0]?.method).toBe("PATCH");
    expect(requests[0]?.headers.get("if-match")).toBe("*");
  });

  it("rejects unknown tools and malformed tool input", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer({ fetch });
    await expect(server.callTool("does_not_exist", {})).rejects.toThrow(/Unknown MCP tool/);
    const getTool = MCP_TOOLS.find((tool) => tool.operationId === "PortalRevision_Get");
    expect(getTool).toBeDefined();
    await expect(
      getTool?.handler({ path: revisionPath, query: { top: "not-a-number" } })
    ).rejects.toThrow();
    const listTool = MCP_TOOLS.find((tool) => tool.operationId === "PortalRevision_ListByService");
    await expect(listTool?.handler({ path: basePath, unexpected: true })).rejects.toThrow();
  });

  it("keeps the ETag header available for entity-tag tools", async () => {
    const { fetch } = mockFetch(
      () => new Response(null, { status: 200, headers: { etag: 'W/"abc"' } })
    );
    const server = createMcpServer({ fetch });
    const response = await server.callTool("apimanagement_portal_revision_get_entity_tag", {
      path: revisionPath,
    });
    expect(response.status).toBe(200);
    expect(response.headers.get("etag")).toBe('W/"abc"');
    expect(response.data).toBeUndefined();
  });

  it("lists tool metadata for MCP discovery", () => {
    const server = createMcpServer();
    const listed = server.listTools();
    expect(listed).toHaveLength(SDK_ENDPOINTS.length);
    expect(listed[0]?.name.startsWith("apimanagement_")).toBe(true);
    expect(listed.every((tool) => tool.description.length > 0)).toBe(true);
  });
});

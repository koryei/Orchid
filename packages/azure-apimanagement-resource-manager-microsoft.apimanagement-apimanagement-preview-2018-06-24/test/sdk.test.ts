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

const apiPath = { ...basePath, apiId: "echo-api" };
const issuePath = { ...apiPath, issueId: "issue-1" };

describe("SDK client", () => {
  it("exposes a unique operation id for every manifest entry", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(50);
    const ids = SDK_ENDPOINTS.map((endpoint) => endpoint.operationId);
    expect(new Set(ids).size).toBe(ids.length);
    expect(SDK_ENDPOINTS.some((endpoint) => endpoint.operationId === "Api_ListByService")).toBe(
      true
    );
  });

  it("lists APIs with encoded path params and the api-version query", async () => {
    const { fetch, requests } = mockFetch(() =>
      json({ value: [{ id: "/apis/echo", name: "echo" }], nextLink: null })
    );
    const client = createClient({ baseUrl: "https://example.test/", fetch, token: "token-1" });
    const response = await client.Api_ListByService({
      path: basePath,
      query: { "$top": 5, tags: "tag-a" },
    });
    expect(response.status).toBe(200);
    expect((response.data as { value: unknown[] }).value).toHaveLength(1);
    const request = requests[0];
    expect(request?.method).toBe("GET");
    expect(request?.headers.get("authorization")).toBe("Bearer token-1");
    const url = new URL(request?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(
      "/subscriptions/sub-id/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/apis"
    );
    expect(url.searchParams.get("api-version")).toBe("2018-06-01-preview");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("tags")).toBe("tag-a");
  });

  it("rejects a call with a missing path parameter", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = createClient({ fetch });
    await expect(
      client.call("Api_Get", {
        path: { subscriptionId: "s", resourceGroupName: "r", serviceName: "n", apiId: "" },
      })
    ).rejects.toThrow(/Missing path parameter "apiId"/);
  });

  it("retries on 429 honoring Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, requests } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) return json({ error: "throttled" }, 429, { "retry-after": "0" });
      return json({ id: "/apis/echo", name: "echo" });
    });
    const client = createClient({ fetch, retryBaseMs: 1, maxRetries: 2 });
    const response = await client.Api_Get({ path: apiPath });
    expect(response.ok).toBe(true);
    expect(requests).toHaveLength(2);
  });

  it("retries 503 responses and gives up after the retry budget", async () => {
    const { fetch, requests } = mockFetch(() => json({ error: "unavailable" }, 503));
    const client = createClient({ fetch, retryBaseMs: 1, maxRetries: 1 });
    await expect(client.Api_Get({ path: apiPath })).rejects.toMatchObject({ status: 503 });
    expect(requests).toHaveLength(2);
  });

  it("surfaces errors with status and retry-after metadata", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = createClient({ fetch, maxRetries: 0 });
    const failure = client.Api_Delete({ path: apiPath, headers: { "If-Match": "*" } });
    await expect(failure).rejects.toBeInstanceOf(SdkError);
    await expect(failure).rejects.toMatchObject({ status: 404, retryAfter: null });
  });

  it("sends JSON bodies and conditional headers for updates", async () => {
    const { fetch, requests } = mockFetch(() => new Response(null, { status: 204 }));
    const client = createClient({ fetch });
    const response = await client.Api_Update({
      path: apiPath,
      headers: { "If-Match": "*" },
      body: { properties: { displayName: "Echo" } },
    });
    expect(response.status).toBe(204);
    expect(response.data).toBeUndefined();
    const request = requests[0];
    expect(request?.method).toBe("PATCH");
    expect(request?.headers.get("if-match")).toBe("*");
    expect(request?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(request?.body ?? "{}")).toEqual({ properties: { displayName: "Echo" } });
  });

  it("issues HEAD requests for entity-tag endpoints", async () => {
    const { fetch, requests } = mockFetch(
      () => new Response(null, { status: 200, headers: { etag: 'W/"etag-1"' } })
    );
    const client = createClient({ fetch });
    const response = await client.Api_GetEntityTag({ path: apiPath });
    expect(requests[0]?.method).toBe("HEAD");
    expect(response.headers.get("etag")).toBe('W/"etag-1"');
  });

  it("returns raw text for non-JSON content types", async () => {
    const { fetch } = mockFetch(
      () => new Response("<policies />", { status: 200, headers: { "content-type": "text/xml" } })
    );
    const client = createClient({ fetch });
    const response = await client.ApiPolicy_ListByApi({ path: apiPath });
    expect(response.data).toBe("<policies />");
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
    await expect(client.Api_Get({ path: apiPath })).rejects.toThrow(/timed out after 5ms/);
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
    await Promise.all([client.Api_Get({ path: apiPath }), client.Api_Get({ path: apiPath })]);
    expect(calls).toBe(1);
    expect(
      requests.every((request) => request.headers.get("authorization") === "Bearer token-1")
    ).toBe(true);
  });

  it("throws for unknown operation ids", () => {
    const client = createClient();
    expect(() => client.endpoint("Nope_Missing" as never)).toThrow(/Unknown operation/);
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
    const response: SdkResponse = await server.callTool("apimanagement_api_operation_list_by_api", {
      path: apiPath,
      query: { filter: "name eq 'x'", top: 3, skip: 0 },
    });
    expect(response.status).toBe(200);
    const url = new URL(requests[0]?.url ?? "");
    expect(url.pathname.endsWith("/apis/echo-api/operations")).toBe(true);
    expect(url.searchParams.get("$filter")).toBe("name eq 'x'");
    expect(url.searchParams.get("$top")).toBe("3");
    expect(url.searchParams.get("$skip")).toBe("0");
  });

  it("forwards operation-scoped path parameters and boolean flags", async () => {
    const { fetch, requests } = mockFetch(() => json({}));
    const server = createMcpServer({ fetch, baseUrl: "https://example.test" });
    await server.callTool("apimanagement_api_schema_delete", {
      path: { ...apiPath, schemaId: "schema-1" },
      query: { force: true },
      headers: { "If-Match": "*" },
    });
    const url = new URL(requests[0]?.url ?? "");
    expect(url.pathname.endsWith("/apis/echo-api/schemas/schema-1")).toBe(true);
    expect(url.searchParams.get("force")).toBe("true");
    expect(requests[0]?.method).toBe("DELETE");
    expect(requests[0]?.headers.get("if-match")).toBe("*");
  });

  it("serializes nested issue comment paths and JSON bodies", async () => {
    const { fetch, requests } = mockFetch(() => json({ id: "comment-1" }, 201));
    const server = createMcpServer({ fetch, baseUrl: "https://example.test" });
    const response = await server.callTool("apimanagement_api_issue_comment_create_or_update", {
      path: { ...issuePath, commentId: "comment-1" },
      body: { properties: { text: "hello" } },
    });
    expect(response.status).toBe(201);
    const url = new URL(requests[0]?.url ?? "");
    expect(url.pathname.endsWith("/issues/issue-1/comments/comment-1")).toBe(true);
    expect(requests[0]?.method).toBe("PUT");
    expect(JSON.parse(requests[0]?.body ?? "{}")).toEqual({ properties: { text: "hello" } });
  });

  it("rejects unknown tools and malformed tool input", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer({ fetch });
    await expect(server.callTool("does_not_exist", {})).rejects.toThrow(/Unknown MCP tool/);
    const schemaTool = MCP_TOOLS.find((tool) => tool.operationId === "ApiSchema_Delete");
    expect(schemaTool).toBeDefined();
    await expect(
      schemaTool?.handler({ path: { ...apiPath, schemaId: "s" }, query: { force: "yes" } })
    ).rejects.toThrow();
    const listTool = MCP_TOOLS.find((tool) => tool.operationId === "Api_ListByService");
    await expect(listTool?.handler({ path: basePath, unexpected: true })).rejects.toThrow();
  });

  it("keeps the ETag header available for entity-tag tools", async () => {
    const { fetch } = mockFetch(
      () => new Response(null, { status: 200, headers: { etag: 'W/"abc"' } })
    );
    const server = createMcpServer({ fetch });
    const response = await server.callTool("apimanagement_api_get_entity_tag", { path: apiPath });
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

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

const fragmentPath = { ...basePath, id: "frag-1" };

const FRAGMENT_BASE =
  "/subscriptions/sub-id/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/policyFragments";

const FRAGMENT_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
  "/providers/Microsoft.ApiManagement/service/{serviceName}/policyFragments";

describe("SDK client", () => {
  it("exposes an endpoint manifest with unique operation ids and method/path pairs", () => {
    expect(SDK_ENDPOINTS.length).toBe(6);
    const ids = SDK_ENDPOINTS.map((endpoint) => endpoint.operationId);
    expect(new Set(ids).size).toBe(ids.length);
    const pairs = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(pairs).size).toBe(pairs.length);
    expect(pairs).toContain(`POST ${FRAGMENT_TEMPLATE}/{id}/listReferences`);
    expect(pairs).toContain(`HEAD ${FRAGMENT_TEMPLATE}/{id}`);
    expect(pairs).toContain(`GET ${FRAGMENT_TEMPLATE}`);
  });

  it("lists policy fragments with encoded path params and the api-version query", async () => {
    const { fetch, requests } = mockFetch(() =>
      json({ value: [{ name: "frag-1", properties: { value: "<policies/>" } }], nextLink: null })
    );
    const client = createClient({ baseUrl: "https://example.test/", fetch, token: "token-1" });
    const response = await client.PolicyFragment_ListByService({
      path: basePath,
      query: { "$top": 5, "$filter": "name eq 'frag'", "$orderby": "name" },
    });
    expect(response.status).toBe(200);
    expect((response.data as { value: unknown[] }).value).toHaveLength(1);
    const request = requests[0];
    expect(request?.method).toBe("GET");
    expect(request?.headers.get("authorization")).toBe("Bearer token-1");
    const url = new URL(request?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(FRAGMENT_BASE);
    expect(url.searchParams.get("api-version")).toBe("2022-04-01-preview");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$filter")).toBe("name eq 'frag'");
    expect(url.searchParams.get("$orderby")).toBe("name");
  });

  it("rejects a call with a missing path parameter", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = createClient({ fetch });
    await expect(
      client.call("PolicyFragment_Get", {
        path: { ...basePath, id: "" },
      })
    ).rejects.toThrow(/Missing path parameter "id"/);
  });

  it("retries on 429 honoring Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, requests } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) return json({ error: "throttled" }, 429, { "retry-after": "0" });
      return json({ name: "frag-1" });
    });
    const client = createClient({ fetch, retryBaseMs: 1, maxRetries: 2 });
    const response = await client.PolicyFragment_Get({ path: fragmentPath });
    expect(response.ok).toBe(true);
    expect(requests).toHaveLength(2);
  });

  it("retries 503 responses and gives up after the retry budget", async () => {
    const { fetch, requests } = mockFetch(() => json({ error: "unavailable" }, 503));
    const client = createClient({ fetch, retryBaseMs: 1, maxRetries: 1 });
    await expect(client.PolicyFragment_Get({ path: fragmentPath })).rejects.toMatchObject({
      status: 503,
    });
    expect(requests).toHaveLength(2);
  });

  it("surfaces errors with status and retry-after metadata", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = createClient({ fetch });
    const failure = client.PolicyFragment_Delete({
      path: fragmentPath,
      headers: { "If-Match": "*" },
    });
    await expect(failure).rejects.toBeInstanceOf(SdkError);
    await expect(failure).rejects.toMatchObject({ status: 404, retryAfter: null });
  });

  it("sends JSON bodies and conditional headers for create-or-update", async () => {
    const { fetch, requests } = mockFetch(() => json({ name: "frag-1" }, 201));
    const client = createClient({ fetch });
    const response = await client.PolicyFragment_CreateOrUpdate({
      path: fragmentPath,
      headers: { "If-Match": "*" },
      body: { properties: { value: "<policies/>", format: "xml" } },
    });
    expect(response.status).toBe(201);
    const request = requests[0];
    expect(request?.method).toBe("PUT");
    expect(request?.headers.get("if-match")).toBe("*");
    expect(request?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(request?.body ?? "{}")).toEqual({
      properties: { value: "<policies/>", format: "xml" },
    });
  });

  it("issues HEAD entity-tag requests and keeps the ETag header", async () => {
    const { fetch, requests } = mockFetch(
      () => new Response(null, { status: 200, headers: { etag: 'W/"abc"' } })
    );
    const client = createClient({ fetch });
    const response = await client.PolicyFragment_GetEntityTag({ path: fragmentPath });
    expect(requests[0]?.method).toBe("HEAD");
    expect(response.headers.get("etag")).toBe('W/"abc"');
    expect(response.data).toBeUndefined();
  });

  it("posts to listReferences with paging query parameters", async () => {
    const { fetch, requests } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.PolicyFragment_ListReferences({ path: fragmentPath, query: { "$top": 2 } });
    const url = new URL(requests[0]?.url ?? "");
    expect(requests[0]?.method).toBe("POST");
    expect(url.pathname).toBe(`${FRAGMENT_BASE}/frag-1/listReferences`);
    expect(url.searchParams.get("$top")).toBe("2");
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
    await expect(client.PolicyFragment_Get({ path: fragmentPath })).rejects.toThrow(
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
      client.PolicyFragment_Get({ path: fragmentPath }),
      client.PolicyFragment_GetEntityTag({ path: fragmentPath }),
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
      "apimanagement_policy_fragment_list_by_service",
      {
        path: basePath,
        query: { filter: "name eq 'x'", top: 3, skip: 0 },
      }
    );
    expect(response.status).toBe(200);
    const url = new URL(requests[0]?.url ?? "");
    expect(url.pathname).toBe(FRAGMENT_BASE);
    expect(url.searchParams.get("$filter")).toBe("name eq 'x'");
    expect(url.searchParams.get("$top")).toBe("3");
    expect(url.searchParams.get("$skip")).toBe("0");
  });

  it("forwards the If-Match header and the request body on create-or-update", async () => {
    const { fetch, requests } = mockFetch(() => json({ name: "frag-1" }));
    const server = createMcpServer({ fetch, baseUrl: "https://example.test" });
    await server.callTool("apimanagement_policy_fragment_create_or_update", {
      path: fragmentPath,
      headers: { ifMatch: "*" },
      body: { properties: { value: "<policies/>" } },
    });
    const request = requests[0];
    expect(request?.method).toBe("PUT");
    expect(request?.headers.get("if-match")).toBe("*");
    expect(JSON.parse(request?.body ?? "{}")).toEqual({ properties: { value: "<policies/>" } });
  });

  it("rejects unknown tools and malformed tool input", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer({ fetch });
    await expect(server.callTool("does_not_exist", {})).rejects.toThrow(/Unknown MCP tool/);

    const deleteTool = MCP_TOOLS.find((tool) => tool.operationId === "PolicyFragment_Delete");
    expect(deleteTool).toBeDefined();
    await expect(deleteTool?.handler({ path: fragmentPath, headers: {} })).rejects.toThrow();

    const listTool = MCP_TOOLS.find((tool) => tool.operationId === "PolicyFragment_ListByService");
    await expect(listTool?.handler({ path: basePath, unexpected: true })).rejects.toThrow();
  });

  it("lists tool metadata for MCP discovery", () => {
    const server = createMcpServer();
    const listed = server.listTools();
    expect(listed).toHaveLength(SDK_ENDPOINTS.length);
    expect(listed[0]?.name.startsWith("apimanagement_")).toBe(true);
    expect(listed.every((tool) => tool.description.length > 0)).toBe(true);
  });
});

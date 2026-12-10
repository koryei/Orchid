import { describe, expect, it } from "bun:test";
import {
  createClient,
  createMcpServer,
  MCP_TOOLS,
  SDK_ENDPOINTS,
  SdkError,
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

const templatePath = { ...basePath, templateName: "newPasswordIdentityDefault" };

const servicePath =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

describe("SDK client", () => {
  it("exposes an endpoint manifest with unique operation ids and method/path pairs", () => {
    expect(SDK_ENDPOINTS.length).toBe(6);
    const ids = SDK_ENDPOINTS.map((endpoint) => endpoint.operationId);
    expect(new Set(ids).size).toBe(ids.length);
    const pairs = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(pairs).size).toBe(pairs.length);
    expect(pairs).toContain(`GET ${servicePath}/templates`);
    expect(pairs).toContain(`HEAD ${servicePath}/templates/{templateName}`);
    expect(pairs).toContain(`PUT ${servicePath}/templates/{templateName}`);
    expect(pairs).toContain(`PATCH ${servicePath}/templates/{templateName}`);
    expect(pairs).toContain(`DELETE ${servicePath}/templates/{templateName}`);
  });

  it("lists email templates with the api-version query and bearer token", async () => {
    const { fetch, requests } = mockFetch(() =>
      json({ value: [{ name: "newPasswordIdentityDefault" }], nextLink: null })
    );
    const client = createClient({ baseUrl: "https://example.test/", fetch, token: "token-1" });
    const response = await client.EmailTemplate_ListByService({
      path: basePath,
      query: { "$filter": "name eq 'x'", "$top": 5, "$skip": 0 },
    });
    expect(response.status).toBe(200);
    expect((response.data as { value: unknown[] }).value).toHaveLength(1);
    const request = requests[0];
    expect(request?.method).toBe("GET");
    expect(request?.headers.get("authorization")).toBe("Bearer token-1");
    const url = new URL(request?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(
      "/subscriptions/sub-id/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/templates"
    );
    expect(url.searchParams.get("api-version")).toBe("2021-12-01-preview");
    expect(url.searchParams.get("$filter")).toBe("name eq 'x'");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$skip")).toBe("0");
  });

  it("rejects a call with a missing path parameter", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = createClient({ fetch });
    await expect(
      client.EmailTemplate_Get({
        path: { ...basePath, templateName: "" },
      })
    ).rejects.toThrow(/Missing path parameter "templateName"/);
  });

  it("retries on 429 honoring Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, requests } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) return json({ error: "throttled" }, 429, { "retry-after": "0" });
      return json({ name: "newPasswordIdentityDefault" });
    });
    const client = createClient({ fetch, retryBaseMs: 1, maxRetries: 2 });
    const response = await client.EmailTemplate_Get({ path: templatePath });
    expect(response.ok).toBe(true);
    expect(requests).toHaveLength(2);
  });

  it("retries 503 responses and gives up after the retry budget", async () => {
    const { fetch, requests } = mockFetch(() => json({ error: "unavailable" }, 503));
    const client = createClient({ fetch, retryBaseMs: 1, maxRetries: 1 });
    await expect(client.EmailTemplate_Get({ path: templatePath })).rejects.toMatchObject({
      status: 503,
    });
    expect(requests).toHaveLength(2);
  });

  it("surfaces errors with status and retry-after metadata", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = createClient({ fetch });
    const failure = client.EmailTemplate_Delete({
      path: templatePath,
      headers: { "If-Match": "*" },
    });
    await expect(failure).rejects.toBeInstanceOf(SdkError);
    await expect(failure).rejects.toMatchObject({ status: 404, retryAfter: null });
  });

  it("sends JSON bodies and conditional headers for updates", async () => {
    const { fetch, requests } = mockFetch(() => new Response(null, { status: 204 }));
    const client = createClient({ fetch });
    const response = await client.EmailTemplate_Update({
      path: templatePath,
      headers: { "If-Match": "*" },
      body: { title: "Reset password", parameters: [{ name: "Title", title: "Title" }] },
    });
    expect(response.status).toBe(204);
    expect(response.data).toBeUndefined();
    const request = requests[0];
    expect(request?.method).toBe("PATCH");
    expect(request?.headers.get("if-match")).toBe("*");
    expect(request?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(request?.body ?? "{}")).toEqual({
      title: "Reset password",
      parameters: [{ name: "Title", title: "Title" }],
    });
  });

  it("keeps the ETag header for entity-tag requests", async () => {
    const { fetch, requests } = mockFetch(
      () => new Response(null, { status: 200, headers: { etag: 'W/"abc"' } })
    );
    const client = createClient({ fetch });
    const response = await client.EmailTemplate_GetEntityTag({ path: templatePath });
    expect(response.status).toBe(200);
    expect(response.headers.get("etag")).toBe('W/"abc"');
    expect(requests[0]?.method).toBe("HEAD");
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
    await expect(client.EmailTemplate_Get({ path: templatePath })).rejects.toThrow(
      /timed out after 5ms/
    );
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
    const response = await server.callTool("apimanagement_email_template_list_by_service", {
      path: basePath,
      query: { filter: "name eq 'x'", top: 3, skip: 1 },
    });
    expect(response.status).toBe(200);
    const url = new URL(requests[0]?.url ?? "");
    expect(url.pathname.endsWith("/service/apim-1/templates")).toBe(true);
    expect(url.searchParams.get("$filter")).toBe("name eq 'x'");
    expect(url.searchParams.get("$top")).toBe("3");
    expect(url.searchParams.get("$skip")).toBe("1");
  });

  it("forwards template path parameters, conditional headers and bodies", async () => {
    const { fetch, requests } = mockFetch(() => json({ name: "newPasswordIdentityDefault" }));
    const server = createMcpServer({ fetch, baseUrl: "https://example.test" });
    await server.callTool("apimanagement_email_template_create_or_update", {
      path: templatePath,
      headers: { "If-Match": "*" },
      body: { title: "Reset password" },
    });
    const request = requests[0];
    const url = new URL(request?.url ?? "");
    expect(url.pathname.endsWith("/templates/newPasswordIdentityDefault")).toBe(true);
    expect(request?.method).toBe("PUT");
    expect(request?.headers.get("if-match")).toBe("*");
    expect(JSON.parse(request?.body ?? "{}")).toEqual({ title: "Reset password" });
  });

  it("rejects unknown tools and malformed tool input", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer({ fetch });
    await expect(server.callTool("does_not_exist", {})).rejects.toThrow(/Unknown MCP tool/);
    const deleteTool = MCP_TOOLS.find((tool) => tool.operationId === "EmailTemplate_Delete");
    expect(deleteTool).toBeDefined();
    await expect(deleteTool?.handler({ path: templatePath, headers: {} })).rejects.toThrow();
    const listTool = MCP_TOOLS.find((tool) => tool.operationId === "EmailTemplate_ListByService");
    await expect(listTool?.handler({ path: basePath, unexpected: true })).rejects.toThrow();
  });

  it("lists tool metadata for MCP discovery", () => {
    const server = createMcpServer();
    const listed = server.listTools();
    expect(listed).toHaveLength(SDK_ENDPOINTS.length);
    expect(listed.every((tool) => tool.name.startsWith("apimanagement_"))).toBe(true);
    expect(listed.every((tool) => tool.description.length > 0)).toBe(true);
  });
});

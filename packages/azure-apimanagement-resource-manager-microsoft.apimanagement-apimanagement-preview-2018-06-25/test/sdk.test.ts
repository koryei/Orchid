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

const servicePath = {
  subscriptionId: "sub-id",
  resourceGroupName: "rg-1",
  serviceName: "apim-1",
};

const tenantPath = { ...servicePath, accessName: "access" };

describe("SDK client", () => {
  it("exposes one unique operation per OpenAPI path/method pair", () => {
    expect(SDK_ENDPOINTS).toHaveLength(12);
    const ids = SDK_ENDPOINTS.map((endpoint) => endpoint.operationId);
    expect(new Set(ids).size).toBe(ids.length);
    const pairs = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(pairs).size).toBe(pairs.length);
    expect(pairs).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tenant/{configurationName}/syncState"
    );
  });

  it("reads tenant access information with encoded path params and api-version", async () => {
    const { fetch, requests } = mockFetch(() =>
      json({ id: "/tenant/access", enabled: true, primaryKey: "primary" })
    );
    const client = createClient({ baseUrl: "https://example.test/", fetch, token: "token-1" });
    const response = await client.TenantAccess_Get({ path: tenantPath });
    expect(response.status).toBe(200);
    expect((response.data as { enabled: boolean }).enabled).toBe(true);
    const request = requests[0];
    expect(request?.method).toBe("GET");
    expect(request?.headers.get("authorization")).toBe("Bearer token-1");
    const url = new URL(request?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(
      "/subscriptions/sub-id/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/tenant/access"
    );
    expect(url.searchParams.get("api-version")).toBe("2018-06-01-preview");
  });

  it("rejects a call with a missing path parameter", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = createClient({ fetch });
    await expect(
      client.call("TenantAccess_Get", {
        path: { ...servicePath, accessName: "" },
      })
    ).rejects.toThrow(/Missing path parameter "accessName"/);
  });

  it("retries on 429 honoring Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, requests } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) return json({ error: "throttled" }, 429, { "retry-after": "0" });
      return json({ id: "/tenant/access" });
    });
    const client = createClient({ fetch, retryBaseMs: 1, maxRetries: 2 });
    const response = await client.TenantAccessGit_Get({ path: tenantPath });
    expect(response.ok).toBe(true);
    expect(requests).toHaveLength(2);
    expect(new URL(requests[1]?.url ?? "").pathname.endsWith("/tenant/access/git")).toBe(true);
  });

  it("retries 503 responses and gives up after the retry budget", async () => {
    const { fetch, requests } = mockFetch(() => json({ error: "unavailable" }, 503));
    const client = createClient({ fetch, retryBaseMs: 1, maxRetries: 1 });
    await expect(client.TenantConfiguration_GetSyncState({
      path: { ...servicePath, configurationName: "configuration" },
    })).rejects.toMatchObject({ status: 503 });
    expect(requests).toHaveLength(2);
  });

  it("surfaces errors with status and retry-after metadata", async () => {
    const { fetch } = mockFetch(() =>
      json({ error: { code: "NotFound" } }, 404, { "retry-after": "7" })
    );
    const client = createClient({ fetch });
    const failure = client.TenantAccess_GetEntityTag({ path: tenantPath });
    await expect(failure).rejects.toBeInstanceOf(SdkError);
    await expect(failure).rejects.toMatchObject({ status: 404, retryAfter: 7 });
  });

  it("sends JSON bodies and conditional headers for tenant access updates", async () => {
    const { fetch, requests } = mockFetch(() => new Response(null, { status: 204 }));
    const client = createClient({ fetch });
    const response = await client.TenantAccess_Update({
      path: tenantPath,
      headers: { "If-Match": "*" },
      body: { enabled: true },
    });
    expect(response.status).toBe(204);
    expect(response.data).toBeUndefined();
    const request = requests[0];
    expect(request?.method).toBe("PATCH");
    expect(request?.headers.get("if-match")).toBe("*");
    expect(request?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(request?.body ?? "{}")).toEqual({ enabled: true });
  });

  it("posts configuration deployments without a body header when no body is given", async () => {
    const { fetch, requests } = mockFetch(() => json({ status: "Succeeded" }, 202));
    const client = createClient({ fetch });
    const response = await client.TenantAccess_RegeneratePrimaryKey({ path: tenantPath });
    expect(response.status).toBe(202);
    expect(requests[0]?.method).toBe("POST");
    expect(requests[0]?.headers.get("content-type")).toBeNull();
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
    await expect(client.TenantAccess_Get({ path: tenantPath })).rejects.toThrow(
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
      client.TenantAccess_Get({ path: tenantPath }),
      client.TenantAccessGit_Get({ path: tenantPath }),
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
    const { fetch, requests } = mockFetch(() =>
      json({ status: "Succeeded", id: "operation-1" })
    );
    const server = createMcpServer({ fetch, baseUrl: "https://example.test" });
    const response: SdkResponse = await server.callTool(
      "apimanagement_tenant_configuration_save",
      {
        path: { ...servicePath, configurationName: "configuration" },
        body: { appType: "developerPortal", branch: "master", commitId: "abc" },
      }
    );
    expect(response.status).toBe(200);
    const request = requests[0];
    expect(request?.method).toBe("POST");
    const url = new URL(request?.url ?? "");
    expect(url.pathname.endsWith("/tenant/configuration/save")).toBe(true);
    expect(url.searchParams.get("api-version")).toBe("2018-06-01-preview");
    expect(JSON.parse(request?.body ?? "{}")).toEqual({
      appType: "developerPortal",
      branch: "master",
      commitId: "abc",
    });
  });

  it("forwards path parameters, query overrides and conditional headers", async () => {
    const { fetch, requests } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer({ fetch, baseUrl: "https://example.test" });
    await server.callTool("apimanagement_tenant_access_update", {
      path: { ...servicePath, accessName: "git" },
      query: { apiVersion: "2018-06-01-preview" },
      headers: { "If-Match": "W/\"etag\"" },
      body: { enabled: false },
    });
    const request = requests[0];
    const url = new URL(request?.url ?? "");
    expect(url.pathname.endsWith("/tenant/git")).toBe(true);
    expect(url.searchParams.get("api-version")).toBe("2018-06-01-preview");
    expect(request?.method).toBe("PATCH");
    expect(request?.headers.get("if-match")).toBe("W/\"etag\"");
  });

  it("rejects unknown tools and malformed tool input", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer({ fetch });
    await expect(server.callTool("does_not_exist", {})).rejects.toThrow(/Unknown MCP tool/);
    const updateTool = MCP_TOOLS.find((tool) => tool.operationId === "TenantAccess_Update");
    expect(updateTool).toBeDefined();
    await expect(
      updateTool?.handler({
        path: { ...servicePath, accessName: "access" },
        headers: {},
        body: {},
      })
    ).rejects.toThrow();
    const getTool = MCP_TOOLS.find((tool) => tool.operationId === "TenantAccess_Get");
    await expect(getTool?.handler({ path: tenantPath, unexpected: true })).rejects.toThrow();
    await expect(
      getTool?.handler({ path: { ...servicePath, accessName: "unknown" } })
    ).rejects.toThrow();
  });

  it("keeps the ETag header available for entity-tag tools", async () => {
    const { fetch } = mockFetch(
      () => new Response(null, { status: 200, headers: { etag: 'W/"abc"' } })
    );
    const server = createMcpServer({ fetch });
    const response = await server.callTool("apimanagement_tenant_access_get_entity_tag", {
      path: tenantPath,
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
    const names = listed.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
  });
});

import { afterEach, describe, expect, it } from "bun:test";
import {
  createClient,
  createMcpServer,
  MCP_TOOLS,
  SDK_ENDPOINTS,
  SdkError,
} from "../src/index";

interface RecordedRequest {
  method: string;
  url: string;
  headers: Headers;
  body: string | undefined;
}

interface MockServer {
  baseUrl: string;
  requests: RecordedRequest[];
  stop: () => void;
}

const servers: MockServer[] = [];

const startServer = (
  responder: (request: RecordedRequest, index: number) => Response
): MockServer => {
  const requests: RecordedRequest[] = [];
  const server = Bun.serve({
    port: 0,
    fetch: (request: Request) => {
      const recorded: RecordedRequest = {
        method: request.method.toUpperCase(),
        url: request.url,
        headers: request.headers,
        body: undefined,
      };
      requests.push(recorded);
      return responder(recorded, requests.length - 1);
    },
  });
  const mock: MockServer = {
    baseUrl: server.url.toString().replace(/\/+$/, ""),
    requests,
    stop: () => {
      server.stop(true);
    },
  };
  servers.push(mock);
  return mock;
};

afterEach(() => {
  while (servers.length > 0) {
    const server = servers.pop();
    server?.stop();
  }
});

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

const settingsCollection = {
  value: [
    { id: "portal", name: "Portal", properties: { settings: { key: "value" } } },
    { id: "managed", name: "Managed", properties: { settings: {} } },
  ],
  nextLink: null,
};

describe("SDK client", () => {
  it("exposes a unique endpoint manifest covering the tenant settings surface", () => {
    expect(SDK_ENDPOINTS).toHaveLength(2);
    const ids = SDK_ENDPOINTS.map((endpoint) => endpoint.operationId);
    expect(new Set(ids).size).toBe(ids.length);
    const pairs = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(pairs).size).toBe(pairs.length);
    expect(ids).toContain("TenantSettings_ListByService");
    expect(ids).toContain("TenantSettings_Get");
  });

  it("lists tenant settings with encoded path params, api-version and $filter", async () => {
    const server = startServer(() => json(settingsCollection));
    const client = createClient({
      baseUrl: server.baseUrl,
      token: "token-1",
      retryBaseMs: 1,
    });
    const response = await client.TenantSettings_ListByService({
      path: basePath,
      query: { "$filter": "name eq 'Portal'" },
    });
    expect(response.status).toBe(200);
    expect((response.data as { value: unknown[] }).value).toHaveLength(2);
    const request = server.requests[0];
    expect(request?.method).toBe("GET");
    expect(request?.headers.get("authorization")).toBe("Bearer token-1");
    const url = new URL(request?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub-id/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/settings"
    );
    expect(url.searchParams.get("api-version")).toBe("2023-05-01-preview");
    expect(url.searchParams.get("$filter")).toBe("name eq 'Portal'");
  });

  it("gets a single tenant setting by settingsType and keeps the ETag header", async () => {
    const server = startServer(() =>
      json({ id: "portal", name: "Portal" }, 200, { etag: 'W/"abc"' })
    );
    const client = createClient({ baseUrl: server.baseUrl, retryBaseMs: 1 });
    const response = await client.TenantSettings_Get({
      path: { ...basePath, settingsType: "Portal" },
    });
    expect(response.ok).toBe(true);
    expect(response.headers.get("etag")).toBe('W/"abc"');
    const url = new URL(server.requests[0]?.url ?? "");
    expect(url.pathname.endsWith("/settings/Portal")).toBe(true);
  });

  it("rejects a call with a missing path parameter", async () => {
    const server = startServer(() => json({}));
    const client = createClient({ baseUrl: server.baseUrl });
    await expect(
      client.call("TenantSettings_Get", {
        path: { subscriptionId: "s", resourceGroupName: "r", serviceName: "n", settingsType: "" },
      })
    ).rejects.toThrow(/Missing path parameter "settingsType"/);
    expect(server.requests).toHaveLength(0);
  });

  it("retries on 429 honoring Retry-After and then succeeds", async () => {
    const server = startServer((_request, index) => {
      if (index === 0) return json({ error: "throttled" }, 429, { "retry-after": "0" });
      return json(settingsCollection);
    });
    const client = createClient({
      baseUrl: server.baseUrl,
      retryBaseMs: 1,
      maxRetries: 2,
    });
    const response = await client.TenantSettings_ListByService({ path: basePath });
    expect(response.ok).toBe(true);
    expect(server.requests).toHaveLength(2);
  });

  it("surfaces HTTP failures as SdkError with status metadata", async () => {
    const server = startServer(() => json({ error: { code: "NotFound" } }, 404));
    const client = createClient({ baseUrl: server.baseUrl, retryBaseMs: 1 });
    const failure = client.TenantSettings_Get({
      path: { ...basePath, settingsType: "Managed" },
    });
    await expect(failure).rejects.toBeInstanceOf(SdkError);
    await expect(failure).rejects.toMatchObject({ status: 404, retryAfter: null });
  });
});

describe("MCP server", () => {
  it("exposes one tool per endpoint with a strict schema and an executable handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.inputSchema.safeParse({ path: {} }).success).toBe(false);
      expect(tool.name.startsWith("apimanagement_tenant_settings_")).toBe(true);
    }
  });

  it("invokes the list tool through the SDK client with mapped query names", async () => {
    const server = startServer(() => json(settingsCollection));
    const mcp = createMcpServer({ baseUrl: server.baseUrl });
    const response = await mcp.callTool("apimanagement_tenant_settings_list_by_service", {
      path: basePath,
      query: { filter: "name eq 'Managed'", apiVersion: "2023-05-01-preview" },
    });
    expect(response.status).toBe(200);
    const url = new URL(server.requests[0]?.url ?? "");
    expect(url.pathname.endsWith("/settings")).toBe(true);
    expect(url.searchParams.get("$filter")).toBe("name eq 'Managed'");
    expect(url.searchParams.get("api-version")).toBe("2023-05-01-preview");
  });

  it("rejects unknown tools, unknown keys and invalid settingsType", async () => {
    const server = startServer(() => json({}));
    const mcp = createMcpServer({ baseUrl: server.baseUrl });
    await expect(mcp.callTool("does_not_exist", {})).rejects.toThrow(/Unknown MCP tool/);
    const getTool = MCP_TOOLS.find((tool) => tool.operationId === "TenantSettings_Get");
    expect(getTool).toBeDefined();
    await expect(
      getTool?.handler({ path: { ...basePath, settingsType: "Bogus" } })
    ).rejects.toThrow();
    const listTool = MCP_TOOLS.find((tool) => tool.operationId === "TenantSettings_ListByService");
    await expect(listTool?.handler({ path: basePath, unexpected: true })).rejects.toThrow();
    expect(server.requests).toHaveLength(0);
  });

  it("lists tool metadata for MCP discovery", () => {
    const mcp = createMcpServer();
    const listed = mcp.listTools();
    expect(listed).toHaveLength(SDK_ENDPOINTS.length);
    expect(listed.every((tool) => tool.description.length > 0)).toBe(true);
    expect(listed.map((tool) => tool.name)).toEqual([
      "apimanagement_tenant_settings_list_by_service",
      "apimanagement_tenant_settings_get",
    ]);
  });
});

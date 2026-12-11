import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, ApiManagementClient, SDK_ENDPOINTS, buildUrl } from "../src/client.js";
import { MCP_TOOLS, callTool, createToolContext, listTools } from "../src/mcp.js";

interface RecordedRequest {
  readonly method: string;
  readonly pathname: string;
  readonly search: string;
  readonly headers: Headers;
  readonly body: string;
}

const recorded: RecordedRequest[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

const SERVICE_PATH =
  "/subscriptions/sub-123/resourceGroups/rg-demo/providers/Microsoft.ApiManagement/service/apim-demo";

const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body = await request.text();
      recorded.push({
        method: request.method,
        pathname: url.pathname,
        search: url.search,
        headers: request.headers,
        body,
      });
      if (url.pathname.endsWith("/tenant") && request.method === "GET") {
        return Response.json({ value: [{ id: "tenant/access", name: "access", properties: { enabled: true } }] });
      }
      if (url.pathname.endsWith("/listSecrets")) {
        return Response.json({ id: "tenant/access", properties: { primaryKey: "pk", secondaryKey: "sk" } });
      }
      if (url.pathname.endsWith("/syncState")) {
        return Response.json({ properties: { branch: "main", isSynced: true, commitId: "abc123" } });
      }
      if (request.method === "HEAD") {
        return new Response(null, { status: 200, headers: { ETag: "W/\"etag-1\"" } });
      }
      if (request.method === "POST" && url.pathname.includes("/regenerate")) {
        return new Response(null, { status: 204 });
      }
      if (
        request.method === "POST" &&
        (url.pathname.endsWith("/deploy") || url.pathname.endsWith("/save") || url.pathname.endsWith("/validate"))
      ) {
        return Response.json({ id: "operation/1", properties: { status: "Succeeded" } });
      }
      if (request.method === "GET" || request.method === "PUT" || request.method === "PATCH") {
        return Response.json({ id: "tenant/access", properties: { enabled: true } });
      }
      return new Response(JSON.stringify({ error: { code: "NotFound", message: "no route" } }), { status: 404 });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function newClient(): ApiManagementClient {
  return new ApiManagementClient({ baseUrl, subscriptionId: "sub-123", token: "test-token", maxRetries: 1, baseDelayMs: 1 });
}

function lastRequest(): RecordedRequest {
  const entry = recorded[recorded.length - 1];
  if (!entry) throw new Error("no request recorded");
  return entry;
}

describe("SDK client", () => {
  test("SDK_ENDPOINTS covers all 14 operations of the spec", () => {
    expect(SDK_ENDPOINTS).toHaveLength(14);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(14);
    expect(keys).toContain(`HEAD ${SERVICE_TEMPLATE}/tenant/{accessName}`);
    expect(keys).toContain(`GET ${SERVICE_TEMPLATE}/tenant/{configurationName}/syncState`);
    expect(keys).toContain(`POST ${SERVICE_TEMPLATE}/tenant/{accessName}/git/regenerateSecondaryKey`);
  });

  test("listTenantAccess sends GET with api-version and filter", async () => {
    const result = await newClient().listTenantAccess({ resourceGroupName: "rg-demo", serviceName: "apim-demo" }, "enabled eq true");
    const request = lastRequest();
    expect(request.method).toBe("GET");
    expect(request.pathname).toBe(`${SERVICE_PATH}/tenant`);
    expect(request.search).toContain("api-version=2023-05-01-preview");
    expect(request.search).toContain("%24filter=enabled+eq+true");
    expect(request.headers.get("authorization")).toBe("Bearer test-token");
    expect(result.value?.[0]?.name).toBe("access");
  });

  test("getTenantAccessEntityTag issues HEAD and exposes the ETag", async () => {
    const etag = await newClient().getTenantAccessEntityTag({ resourceGroupName: "rg-demo", serviceName: "apim-demo" }, "access");
    const request = lastRequest();
    expect(request.method).toBe("HEAD");
    expect(request.pathname).toBe(`${SERVICE_PATH}/tenant/access`);
    expect(etag.etag).toBe('W/"etag-1"');
  });

  test("createTenantAccess sends PUT with If-Match and JSON body", async () => {
    await newClient().createTenantAccess(
      { resourceGroupName: "rg-demo", serviceName: "apim-demo" },
      "access",
      { properties: { enabled: true } },
      "*"
    );
    const request = lastRequest();
    expect(request.method).toBe("PUT");
    expect(request.headers.get("if-match")).toBe("*");
    expect(request.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(request.body)).toEqual({ properties: { enabled: true } });
  });

  test("updateTenantAccess sends PATCH and regenerate keys return void on 204", async () => {
    const client = newClient();
    const scope = { resourceGroupName: "rg-demo", serviceName: "apim-demo" };
    await client.updateTenantAccess(scope, "access", { properties: { enabled: false } });
    expect(lastRequest().method).toBe("PATCH");
    expect(JSON.parse(lastRequest().body)).toEqual({ properties: { enabled: false } });
    const regenerated = await client.regeneratePrimaryKey(scope, "access");
    expect(regenerated).toBeUndefined();
    expect(lastRequest().pathname).toBe(`${SERVICE_PATH}/tenant/access/regeneratePrimaryKey`);
  });

  test("listTenantAccessSecrets and getConfigurationSyncState parse JSON payloads", async () => {
    const client = newClient();
    const scope = { resourceGroupName: "rg-demo", serviceName: "apim-demo" };
    const secrets = await client.listTenantAccessSecrets(scope, "access");
    expect(lastRequest().method).toBe("POST");
    expect(secrets.properties?.primaryKey).toBe("pk");
    const syncState = await client.getConfigurationSyncState(scope, "configuration");
    expect(lastRequest().pathname).toBe(`${SERVICE_PATH}/tenant/configuration/syncState`);
    expect(syncState.properties?.isSynced).toBe(true);
  });

  test("non-retryable error status raises ApiError with the parsed body", async () => {
    const failing = Bun.serve({
      port: 0,
      fetch() {
        return new Response(JSON.stringify({ error: { code: "NotFound", message: "gone" } }), { status: 404 });
      },
    });
    try {
      const client = new ApiManagementClient({
        baseUrl: `http://127.0.0.1:${failing.port}`,
        subscriptionId: "sub-123",
        maxRetries: 0,
      });
      let captured: unknown;
      try {
        await client.deployConfiguration(
          { resourceGroupName: "rg-demo", serviceName: "apim-demo" },
          "configuration",
          { properties: { branch: "main" } }
        );
      } catch (error) {
        captured = error;
      }
      expect(captured).toBeInstanceOf(ApiError);
      expect((captured as ApiError).status).toBe(404);
      expect((captured as ApiError).body).toEqual({ error: { code: "NotFound", message: "gone" } });
    } finally {
      failing.stop(true);
    }
  });

  test("retries 503 responses and then succeeds", async () => {
    let calls = 0;
    const flaky = Bun.serve({
      port: 0,
      fetch() {
        calls += 1;
        if (calls === 1) return new Response("busy", { status: 503, headers: { "retry-after": "0" } });
        return Response.json({ value: [] });
      },
    });
    try {
      const client = new ApiManagementClient({
        baseUrl: `http://127.0.0.1:${flaky.port}`,
        subscriptionId: "sub-123",
        maxRetries: 2,
        baseDelayMs: 1,
      });
      const result = await client.listTenantAccess({ resourceGroupName: "rg-demo", serviceName: "apim-demo" });
      expect(calls).toBe(2);
      expect(result.value).toEqual([]);
    } finally {
      flaky.stop(true);
    }
  });

  test("buildUrl rejects path traversal and missing parameters", () => {
    expect(() => buildUrl(baseUrl, "/tenant/{accessName}", { accessName: "../escape" })).toThrow();
    expect(() => buildUrl(baseUrl, "/tenant/{accessName}", {})).toThrow();
    expect(() => buildUrl("ftp://example.com", "/tenant")).toThrow();
    const url = buildUrl(baseUrl, "/tenant/{accessName}", { accessName: "access" }, { "api-version": "2023-05-01-preview" });
    expect(url.pathname).toBe("/tenant/access");
    expect(url.searchParams.get("api-version")).toBe("2023-05-01-preview");
  });
});

describe("MCP server", () => {
  test("MCP_TOOLS exposes one tool per spec operation with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(14);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.method.length).toBeGreaterThan(0);
      expect(tool.path.startsWith("/subscriptions/")).toBe(true);
    }
    expect(listTools()).toHaveLength(14);
  });

  test("callTool routes to the SDK client and validates the input schema", async () => {
    const context = createToolContext({ baseUrl, subscriptionId: "sub-123" });
    const result = await callTool("apim_listTenantAccess", { resourceGroupName: "rg-demo", serviceName: "apim-demo" }, context);
    expect(result).toEqual({ value: [{ id: "tenant/access", name: "access", properties: { enabled: true } }] });
    expect(lastRequest().pathname).toBe(`${SERVICE_PATH}/tenant`);
    await expect(callTool("apim_getTenantAccess", { resourceGroupName: "rg-demo" }, context)).rejects.toThrow();
    await expect(callTool("apim_unknownTool", {}, context)).rejects.toThrow("Unknown MCP tool");
  });

  test("MCP tool handler performs a real HEAD request for the entity tag", async () => {
    const context = createToolContext({ baseUrl, subscriptionId: "sub-123" });
    const tool = MCP_TOOLS.find((candidate) => candidate.operationId === "TenantAccess_GetEntityTag");
    expect(tool).toBeDefined();
    const result = await tool?.handler({ resourceGroupName: "rg-demo", serviceName: "apim-demo", accessName: "access" }, context);
    expect(lastRequest().method).toBe("HEAD");
    expect(result).toEqual({ etag: 'W/"etag-1"' });
  });
});

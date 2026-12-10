import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { API_VERSION, ApiManagementError, ApiManagementTenantClient, SDK_ENDPOINTS, buildUrl } from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

const SUB = "00000000-0000-0000-0000-000000000000";
const RG = "rg-orchid";
const SERVICE = "apim-orchid";
const SERVICE_ROOT = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ApiManagement/service/${SERVICE}`;

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

/**
 * Stateful mock HTTP transport: records every call and replays a scripted
 * sequence of responses so retry/backoff behaviour can be asserted.
 */
function mockTransport(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

function jsonResponse(status: number, payload: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeClient(
  fetchImpl: typeof globalThis.fetch,
  extra: { maxRetries?: number; baseDelayMs?: number } = {}
): ApiManagementTenantClient {
  return new ApiManagementTenantClient({
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

describe("ApiManagementTenantClient", () => {
  test("listTenantAccess issues a bearer-authenticated GET with the api-version query", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { value: [{ name: "access", properties: { enabled: true } }], count: 1 })
    );
    const client = makeClient(fetch);
    const result = await client.listTenantAccess(SUB, RG, SERVICE, "enabled eq true");
    expect(result.value).toHaveLength(1);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      `https://management.azure.com${SERVICE_ROOT}/tenant?api-version=${API_VERSION}&%24filter=enabled+eq+true`
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("getTenantAccessEntityTag resolves to the ETag header of a HEAD response", async () => {
    const { fetch, calls } = mockTransport(
      () => new Response(null, { status: 200, headers: { ETag: "\"AAAA\"" } })
    );
    const client = makeClient(fetch);
    const result = await client.getTenantAccessEntityTag(SUB, RG, SERVICE, "access");
    expect(result.etag).toBe("\"AAAA\"");
    expect(calls[0]?.method).toBe("HEAD");
    expect(calls[0]?.url).toBe(`https://management.azure.com${SERVICE_ROOT}/tenant/access?api-version=${API_VERSION}`);
  });

  test("createTenantAccess sends If-Match and a JSON body", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { name: "access", properties: { enabled: true } })
    );
    const client = makeClient(fetch);
    const body = { properties: { enabled: true } };
    const result = await client.createTenantAccess(SUB, RG, SERVICE, "access", "*", body);
    expect(result.name).toBe("access");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual(body);
  });

  test("updateTenantAccess uses PATCH with the ETag precondition", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "gitAccess" }));
    const client = makeClient(fetch);
    await client.updateTenantAccess(SUB, RG, SERVICE, "gitAccess", "\"bbbb\"", { properties: { enabled: false } });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("\"bbbb\"");
    expect(calls[0]?.url).toBe(
      `https://management.azure.com${SERVICE_ROOT}/tenant/gitAccess?api-version=${API_VERSION}`
    );
  });

  test("regeneratePrimaryKey accepts a 204 No Content response", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    await expect(client.regeneratePrimaryKey(SUB, RG, SERVICE, "access")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(
      `https://management.azure.com${SERVICE_ROOT}/tenant/access/regeneratePrimaryKey?api-version=${API_VERSION}`
    );
  });

  test("listTenantAccessSecrets returns the secret keys", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { primaryKey: "p", secondaryKey: "s", enabled: true })
    );
    const client = makeClient(fetch);
    const secrets = await client.listTenantAccessSecrets(SUB, RG, SERVICE, "access");
    expect(secrets.primaryKey).toBe("p");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(
      `https://management.azure.com${SERVICE_ROOT}/tenant/access/listSecrets?api-version=${API_VERSION}`
    );
  });

  test("regenerateGitSecondaryKey targets the git endpoint", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    await client.regenerateGitSecondaryKey(SUB, RG, SERVICE, "gitAccess");
    expect(calls[0]?.url).toBe(
      `https://management.azure.com${SERVICE_ROOT}/tenant/gitAccess/git/regenerateSecondaryKey?api-version=${API_VERSION}`
    );
  });

  test("deployTenantConfiguration posts branch parameters and returns the operation result", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { id: "op-1", status: "Succeeded", actionLog: [{ action: "Deploy" }] })
    );
    const client = makeClient(fetch);
    const result = await client.deployTenantConfiguration(SUB, RG, SERVICE, "configuration", {
      branch: "main",
      force: true,
    });
    expect(result.status).toBe("Succeeded");
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ branch: "main", force: true });
    expect(calls[0]?.url).toBe(
      `https://management.azure.com${SERVICE_ROOT}/tenant/configuration/deploy?api-version=${API_VERSION}`
    );
  });

  test("saveTenantConfiguration and validateTenantConfiguration hit distinct paths", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { status: "Succeeded" }));
    const client = makeClient(fetch);
    await client.saveTenantConfiguration(SUB, RG, SERVICE, "configuration", { branch: "main" });
    await client.validateTenantConfiguration(SUB, RG, SERVICE, "configuration", { branch: "main" });
    expect(calls[0]?.url).toBe(
      `https://management.azure.com${SERVICE_ROOT}/tenant/configuration/save?api-version=${API_VERSION}`
    );
    expect(calls[1]?.url).toBe(
      `https://management.azure.com${SERVICE_ROOT}/tenant/configuration/validate?api-version=${API_VERSION}`
    );
  });

  test("getTenantConfigurationSyncState returns the sync state", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { branch: "main", commitId: "abc123", isSynced: true })
    );
    const client = makeClient(fetch);
    const state = await client.getTenantConfigurationSyncState(SUB, RG, SERVICE, "configuration");
    expect(state.commitId).toBe("abc123");
    expect(calls[0]?.method).toBe("GET");
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { message: "unavailable" }) : jsonResponse(200, { value: [] })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const result = await client.listTenantAccess(SUB, RG, SERVICE);
    expect(result.value).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { message: "rate limited" }, { "Retry-After": "0" })
        : jsonResponse(200, { name: "access" })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const result = await client.getTenantAccess(SUB, RG, SERVICE, "access");
    expect(result.name).toBe("access");
    expect(calls).toHaveLength(2);
  });

  test("surfaces an ApiManagementError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(404, { error: { code: "ResourceNotFound", message: "Service not found" } })
    );
    const client = makeClient(fetch);
    const err = await client.getTenantAccess(SUB, RG, SERVICE, "access").catch((caught: unknown) => caught);
    expect(err instanceof ApiManagementError).toBe(true);
    const apiError = err as ApiManagementError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { error: { code: string } }).error.code).toBe("ResourceNotFound");
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new ApiManagementTenantClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.getTenantAccess(SUB, RG, SERVICE, "access");
    await client.getTenantAccess(SUB, RG, SERVICE, "access");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query strings", () => {
    const url = buildUrl(
      "https://management.azure.com",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}",
      { subscriptionId: SUB, resourceGroupName: "rg orchid" },
      { "api-version": API_VERSION, top: 10, skip: undefined }
    );
    expect(url).toBe(
      `https://management.azure.com/subscriptions/${SUB}/resourceGroups/rg%20orchid?api-version=${API_VERSION}&top=10`
    );
  });

  test("rejects path traversal attempts", () => {
    expect(() =>
      buildUrl("https://management.azure.com", "/subscriptions/{subscriptionId}", { subscriptionId: "../admin" })
    ).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/tenant")).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://management.azure.com", "/subscriptions/{subscriptionId}/tenant")).toThrow(
      "Missing required path parameter: subscriptionId"
    );
  });

  test("does not let CR/LF leak into the resolved URL", () => {
    const url = buildUrl("https://management.azure.com", "/tenant", undefined, { q: "a\r\nX-Injected: 1" });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    const sdkKeys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...sdkKeys].sort()).toEqual([...mcpKeys].sort());
  });

  test("list_tenant_access handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { value: [{ name: "access" }] }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "list_tenant_access",
      { subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE },
      client
    );
    expect(result).toEqual({ value: [{ name: "access" }] });
    expect(calls[0]?.url).toBe(`https://management.azure.com${SERVICE_ROOT}/tenant?api-version=${API_VERSION}`);
  });

  test("create_tenant_access handler validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "access" }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "create_tenant_access",
      {
        subscriptionId: SUB,
        resourceGroupName: RG,
        serviceName: SERVICE,
        accessName: "access",
        ifMatch: "*",
        body: { properties: { enabled: true } },
      },
      client
    );
    expect(result).toEqual({ name: "access" });
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ properties: { enabled: true } });
  });

  test("deploy_tenant_configuration handler forwards branch parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { status: "Succeeded" }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "deploy_tenant_configuration",
      {
        subscriptionId: SUB,
        resourceGroupName: RG,
        serviceName: SERVICE,
        configurationName: "configuration",
        body: { branch: "main" },
      },
      client
    );
    expect(result).toEqual({ status: "Succeeded" });
    expect(calls[0]?.url).toBe(
      `https://management.azure.com${SERVICE_ROOT}/tenant/configuration/deploy?api-version=${API_VERSION}`
    );
  });

  test("get_tenant_configuration_sync_state handler is parameterless beyond the path", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { isSynced: true }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "get_tenant_configuration_sync_state",
      { subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE, configurationName: "configuration" },
      client
    );
    expect(result).toEqual({ isSynced: true });
    expect(calls[0]?.method).toBe("GET");
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("list_tenant_access");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      tool?.inputSchema.safeParse({ subscriptionId: "not-a-guid", resourceGroupName: RG, serviceName: SERVICE }).success
    ).toBe(false);
    expect(
      tool?.inputSchema.safeParse({ subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE, extra: true })
        .success
    ).toBe(false);
    expect(tool?.inputSchema.safeParse({ subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE }).success).toBe(
      true
    );
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });
});

describe("package wiring", () => {
  test("SDK_ENDPOINTS is deduplicated and fully formed", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/subscriptions/")).toBe(true);
      expect(["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD"]).toContain(ep.method);
    }
  });

  test("package name resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(
      here.endsWith(
        path.join(
          "packages",
          "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2020-06-25",
          "test"
        )
      )
    ).toBe(true);
  });
});

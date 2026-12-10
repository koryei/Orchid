import { describe, expect, it } from "bun:test";
import {
  API_VERSION,
  ApiError,
  ApiManagementClient,
  MCP_TOOLS,
  SDK_ENDPOINTS,
  callTool,
  createClient,
  createMcpServer,
  tenantAccessSchema,
  tenantConfigurationSchema,
  updateAccessArgsSchema,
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
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  serviceName: "apim-1",
};

const accessScope = { ...scope, accessName: "access" as const };
const configScope = { ...scope, configurationName: "configuration" };

const accessPath =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/tenant/access";
const configPath =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/tenant/configuration";

describe("SDK_ENDPOINTS parity", () => {
  it("declares every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toEqual([
      `HEAD /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tenant/{accessName}`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tenant/{accessName}`,
      `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tenant/{accessName}`,
      `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tenant/{accessName}/regeneratePrimaryKey`,
      `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tenant/{accessName}/regenerateSecondaryKey`,
      `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tenant/{accessName}/listSecrets`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tenant/{accessName}/git`,
      `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tenant/{accessName}/git/regeneratePrimaryKey`,
      `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tenant/{accessName}/git/regenerateSecondaryKey`,
      `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tenant/{accessName}/git/listSecrets`,
      `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tenant/{configurationName}/deploy`,
      `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tenant/{configurationName}/save`,
      `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tenant/{configurationName}/validate`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tenant/{configurationName}/syncState`,
    ]);
    expect(new Set(keys).size).toBe(keys.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });
});

describe("ApiManagementClient", () => {
  it("gets tenant access details with the api-version query and bearer token", async () => {
    const { fetch, calls } = mockFetch(() =>
      jsonResponse({ id: "/tenant/access", name: "access", enabled: true, principalId: "p-1" }),
    );
    const client = createClient({ baseUrl: "https://management.example.test", token: "arm-token", fetch });

    const info = await client.getTenantAccess(accessScope);

    expect(info.enabled).toBe(true);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "https://invalid");
    expect(url.origin).toBe("https://management.example.test");
    expect(url.pathname).toBe(accessPath);
    expect(url.searchParams.get("api-version")).toBe(API_VERSION);
    expect(call?.headers.get("Authorization")).toBe("Bearer arm-token");
  });

  it("reads the ETag from a HEAD response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: '"abc123"' } }));
    const client = createClient({ baseUrl: "https://management.example.test", fetch });

    const meta = await client.getTenantAccessEntityTag(accessScope);

    expect(meta.etag).toBe('"abc123"');
    expect(calls[0]?.method).toBe("HEAD");
  });

  it("patches tenant access with an If-Match header and JSON body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = createClient({ baseUrl: "https://management.example.test", fetch });

    const result = await client.updateTenantAccess(
      { ...accessScope, ifMatch: '"etag-1"' },
      { enabled: false },
    );

    expect(result).toBeUndefined();
    const call = calls[0];
    expect(call?.method).toBe("PATCH");
    expect(call?.headers.get("If-Match")).toBe('"etag-1"');
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ enabled: false });
  });

  it("retries a 503 and then succeeds for the primary key regeneration", async () => {
    const { fetch, calls } = mockFetch((_req, call) =>
      call === 1 ? new Response("{}", { status: 503 }) : new Response(null, { status: 204 }),
    );
    const client = createClient({ baseUrl: "https://management.example.test", fetch, baseDelayMs: 1 });

    await client.regenerateTenantAccessPrimaryKey(accessScope);

    expect(calls).toHaveLength(2);
    expect(calls[1]?.url.startsWith(`https://management.example.test${accessPath}/regeneratePrimaryKey`)).toBe(true);
  });

  it("honours Retry-After on 429 before succeeding", async () => {
    const { fetch, calls } = mockFetch((_req, call) =>
      call === 1
        ? new Response("{}", { status: 429, headers: { "Retry-After": "0" } })
        : jsonResponse({ primaryKey: "pk", secondaryKey: "sk" }),
    );
    const client = createClient({ baseUrl: "https://management.example.test", fetch, baseDelayMs: 1 });

    const secrets = await client.listTenantAccessGitSecrets({ ...accessScope, accessName: "gitAccess" });

    expect(secrets.primaryKey).toBe("pk");
    expect(calls).toHaveLength(2);
  });

  it("surfaces the ARM error message for non-retryable failures", async () => {
    const { fetch, calls } = mockFetch(() =>
      new Response(JSON.stringify({ error: { code: "Unauthorized", message: "invalid token" } }), { status: 401 }),
    );
    const client = createClient({ baseUrl: "https://management.example.test", fetch, baseDelayMs: 1 });

    const error = await client.getTenantAccessGit(accessScope).catch((err: unknown) => err);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(401);
    expect((error as ApiError).message).toBe("invalid token");
    expect(calls).toHaveLength(1);
  });

  it("deploys a tenant configuration with the branch body", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ status: "Succeeded", started: "2020-01-01T00:00:00Z" }));
    const client = new ApiManagementClient({ baseUrl: "https://management.example.test", fetch });

    const result = await client.deployTenantConfiguration(configScope, { branch: "master", force: true });

    expect(result.status).toBe("Succeeded");
    const url = new URL(calls[0]?.url ?? "https://invalid");
    expect(url.pathname).toBe(`${configPath}/deploy`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ branch: "master", force: true });
  });

  it("reads the tenant configuration sync state", async () => {
    const { fetch } = mockFetch(() => jsonResponse({ branch: "master", commitId: "sha-1", isGitEnabled: true }));
    const client = createClient({ baseUrl: "https://management.example.test", fetch });

    const state = await client.getTenantConfigurationSyncState(configScope);

    expect(state.branch).toBe("master");
    expect(state.commitId).toBe("sha-1");
    expect(state.isGitEnabled).toBe(true);
  });

  it("aborts a request that exceeds the timeout", async () => {
    const client = createClient({
      baseUrl: "https://management.example.test",
      fetch: hangingFetch,
      timeoutMs: 5,
      maxRetries: 0,
    });

    const error = await client.getTenantAccess(accessScope).catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).name).toBe("AbortError");
  });

  it("rejects unsafe base URLs (SSRF guard)", async () => {
    const client = createClient({ baseUrl: "ftp://management.example.test" });

    const error = await client.getTenantAccess(accessScope).catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toContain("Unsupported protocol");
  });

  it("rejects CRLF injection in configured header values", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const client = createClient({
      baseUrl: "https://management.example.test",
      fetch,
      headers: { "X-Trace": "ok\r\nX-Injected: 1" },
    });

    const error = await client.getTenantAccess(accessScope).catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toContain("CRLF");
    expect(calls).toHaveLength(0);
  });
});

describe("MCP_TOOLS", () => {
  it("covers every endpoint with a strict schema and handler", () => {
    const mcpKeys = MCP_TOOLS.map((t) => `${t.method} ${t.path}`);
    const sdkKeys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(mcpKeys.sort()).toEqual(sdkKeys.sort());
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(typeof tool.handler).toBe("function");
    }
  });

  it("invokes the SDK through the tenant access get tool", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ enabled: true, principalId: "p-9" }));
    const client = createClient({ baseUrl: "https://management.example.test", fetch });
    const server = createMcpServer(client);

    const result = await server.callTool("tenant_access_get", accessScope);

    expect(result).toEqual({ enabled: true, principalId: "p-9" });
    expect(calls).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "https://invalid").pathname).toBe(accessPath);
  });

  it("invokes the tenant access update tool with If-Match", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = createClient({ baseUrl: "https://management.example.test", fetch });

    await callTool(client, "tenant_access_update", {
      scope: accessScope,
      ifMatch: '"etag-9"',
      body: { enabled: true },
    });

    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe('"etag-9"');
  });

  it("rejects invalid arguments before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const client = createClient({ baseUrl: "https://management.example.test", fetch });

    const error = await callTool(client, "tenant_configuration_deploy", {
      scope: configScope,
      body: { branch: "" },
    }).catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect(calls).toHaveLength(0);
  });

  it("rejects unknown tool names", async () => {
    const client = createClient({ baseUrl: "https://management.example.test" });
    const error = await callTool(client, "nope", {}).catch((err: unknown) => err);
    expect((error as Error).message).toBe("Unknown MCP tool: nope");
  });

  it("validates scope schemas strictly", () => {
    expect(tenantAccessSchema.safeParse(accessScope).success).toBe(true);
    expect(tenantAccessSchema.safeParse({ ...accessScope, accessName: "other" }).success).toBe(false);
    expect(tenantConfigurationSchema.safeParse(configScope).success).toBe(true);
    expect(tenantConfigurationSchema.safeParse({ ...configScope, extra: 1 }).success).toBe(false);
    expect(
      updateAccessArgsSchema.safeParse({ scope: accessScope, ifMatch: "", body: { enabled: true } }).success,
    ).toBe(false);
  });
});

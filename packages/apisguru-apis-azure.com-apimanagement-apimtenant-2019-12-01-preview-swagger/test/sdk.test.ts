import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type OperationResult,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const ACCESS_SCOPE = {
  subscriptionId: "subid",
  resourceGroupName: "rg1",
  serviceName: "apimService1",
  accessName: "access",
};

const CONFIG_SCOPE = {
  subscriptionId: "subid",
  resourceGroupName: "rg1",
  serviceName: "apimService1",
  configurationName: "configuration",
};

const ACCESS_PATH =
  "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1/tenant/access";
const CONFIG_PATH =
  "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1/tenant/configuration";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operation id", () => {
    expect(SDK_ENDPOINTS).toHaveLength(14);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(14);
    expect(keys).toContain(
      "HEAD /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tenant/{accessName}"
    );
    expect(keys).toContain(
      `POST ${CONFIG_PATH.replace("subid", "{subscriptionId}").replace("rg1", "{resourceGroupName}").replace("apimService1", "{serviceName}").replace("configuration", "{configurationName}")}/deploy`
    );
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getTenantAccess expands path parameters and sends the api-version query", async () => {
    const payload = { id: "5600b59375ff190048030003", enabled: true, primaryKey: "pk", secondaryKey: "sk" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const result = await client.getTenantAccess(ACCESS_SCOPE);
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(ACCESS_PATH);
    expect(url.searchParams.get("api-version")).toBe("2019-12-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getTenantAccessEntityTag issues HEAD and returns the ETag", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: "\"abc\"" } }));
    const client = createClient({ fetch });
    const result = await client.getTenantAccessEntityTag(ACCESS_SCOPE);
    expect(result).toEqual({ etag: "\"abc\"" });
    expect(calls[0]?.method).toBe("HEAD");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(ACCESS_PATH);
  });

  test("updateTenantAccess sends PATCH with If-Match and a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.updateTenantAccess(ACCESS_SCOPE, { properties: { enabled: true } }, "*");
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { enabled: true } });
  });

  test("secret and key endpoints hit their dedicated paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/listSecrets") || url.pathname.endsWith("/git/listSecrets")
        ? json({ id: "tenant", primaryKey: "pk" })
        : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch });
    expect(await client.listTenantAccessGitSecrets(ACCESS_SCOPE)).toEqual({ id: "tenant", primaryKey: "pk" });
    expect(await client.listTenantAccessSecrets(ACCESS_SCOPE)).toEqual({ id: "tenant", primaryKey: "pk" });
    await client.regenerateTenantAccessPrimaryKey(ACCESS_SCOPE);
    await client.regenerateTenantAccessSecondaryKey(ACCESS_SCOPE);
    await client.regenerateTenantAccessGitPrimaryKey(ACCESS_SCOPE);
    await client.regenerateTenantAccessGitSecondaryKey(ACCESS_SCOPE);
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      `POST ${ACCESS_PATH}/git/listSecrets`,
      `POST ${ACCESS_PATH}/listSecrets`,
      `POST ${ACCESS_PATH}/regeneratePrimaryKey`,
      `POST ${ACCESS_PATH}/regenerateSecondaryKey`,
      `POST ${ACCESS_PATH}/git/regeneratePrimaryKey`,
      `POST ${ACCESS_PATH}/git/regenerateSecondaryKey`,
    ]);
  });

  test("configuration deploy/save/validate/syncState use the documented operations", async () => {
    const operation: OperationResult = { id: "op-1", status: "Succeeded", resultInfo: "ok" };
    const syncState = { branch: "master", isGitEnabled: true, isSynced: false };
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/syncState") ? json(syncState) : json(operation)
    );
    const client = new OrchidClient({ fetch });
    expect(await client.deployTenantConfiguration(CONFIG_SCOPE, { properties: { branch: "master" } })).toEqual(operation);
    expect(await client.saveTenantConfiguration(CONFIG_SCOPE, { properties: { branch: "master", force: true } })).toEqual(
      operation
    );
    expect(await client.validateTenantConfiguration(CONFIG_SCOPE, { properties: { branch: "master" } })).toEqual(
      operation
    );
    expect(await client.getTenantConfigurationSyncState(CONFIG_SCOPE)).toEqual(syncState);
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      `POST ${CONFIG_PATH}/deploy`,
      `POST ${CONFIG_PATH}/save`,
      `POST ${CONFIG_PATH}/validate`,
      `GET ${CONFIG_PATH}/syncState`,
    ]);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { branch: "master" } });
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json({ id: "x" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getTenantAccess(ACCESS_SCOPE)).resolves.toEqual({ id: "x" });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError with status and body when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getTenantAccess(ACCESS_SCOPE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getTenantAccess(ACCESS_SCOPE)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsupported protocols and builds same-origin URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
    const safe = new OrchidClient({ baseUrl: "https://management.azure.com" });
    expect(safe.buildUrl("/subscriptions/subid").toString()).toBe("https://management.azure.com/subscriptions/subid");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(14);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(14);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("tenant_access_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ id: "tenant", enabled: true }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "tenant_access_get");
    if (!tool) {
      throw new Error("tenant_access_get tool missing");
    }
    const result = await tool.handler(ACCESS_SCOPE);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"id\":\"tenant\",\"enabled\":true}");
  });

  test("tenant_access_update handler forwards the ETag and body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "tenant_access_update");
    if (!tool) {
      throw new Error("tenant_access_update tool missing");
    }
    const result = await tool.handler({ ...ACCESS_SCOPE, etag: "*", properties: { enabled: false } });
    expect(result.content[0]?.text).toBe("{\"updated\":true}");
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { enabled: false } });
  });

  test("tenant_configuration_get_sync_state validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("tenant_configuration_get_sync_state", { subscriptionId: "subid" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("tenant_configuration_get_sync_state", CONFIG_SCOPE);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    expect(server.listTools()).toHaveLength(14);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
  });
});

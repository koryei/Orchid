import { describe, expect, test } from "bun:test";
import {
  API_VERSION,
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

const SCOPE = { subscriptionId: "sub-1", resourceGroupName: "rg-1", serviceName: "apim-1" };
const ACCESS = { ...SCOPE, accessName: "access" };
const CONFIGURATION = { ...SCOPE, configurationName: "configuration" };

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

const empty = (status = 204): Response => new Response(null, { status });
const basePath = (url: string): string => new URL(url).pathname.replace(/^.*\/tenant/, "");

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(14);
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toContain(
      "HEAD /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tenant/{accessName}"
    );
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toContain("TenantConfiguration_GetSyncState");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listTenantAccess builds the ARM path with api-version and filter", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [], count: 0 }));
    const client = new OrchidClient({ fetch, bearerToken: "token-1" });
    const result = await client.listTenantAccess(SCOPE, { filter: "enabled eq true" });
    expect(result).toEqual({ value: [], count: 0 });
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/tenant"
    );
    expect(url.searchParams.get("api-version")).toBe(API_VERSION);
    expect(url.searchParams.get("$filter")).toBe("enabled eq true");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getTenantAccessEntityTag returns the ETag of a HEAD response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: "W/\"abc\"" } }));
    const client = createClient({ fetch });
    const tag = await client.getTenantAccessEntityTag(ACCESS);
    expect(tag).toEqual({ etag: "W/\"abc\"" });
    expect(calls[0]?.method).toBe("HEAD");
    expect(calls[0]?.url).toContain("/tenant/access?api-version=");
  });

  test("createTenantAccess sends a JSON body, If-Match header and returns the contract", async () => {
    const contract = { id: "/tenant/access", name: "access", properties: { enabled: true } };
    const { fetch, calls } = mockFetch(() => json(contract));
    const client = new OrchidClient({ fetch });
    const result = await client.createTenantAccess(
      ACCESS,
      { properties: { enabled: true, primaryKey: "p" } },
      { ifMatch: "*" }
    );
    expect(result).toEqual(contract);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { enabled: true, primaryKey: "p" } });
  });

  test("updateTenantAccess uses PATCH on the access path", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "access" }));
    const client = new OrchidClient({ fetch });
    await client.updateTenantAccess(ACCESS, { properties: { enabled: false } });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.url).toContain("/tenant/access?api-version=");
  });

  test("key regeneration endpoints accept 204 with no content", async () => {
    const { fetch, calls } = mockFetch(() => empty());
    const client = new OrchidClient({ fetch });
    await client.regenerateTenantAccessPrimaryKey(ACCESS);
    await client.regenerateTenantAccessSecondaryKey(ACCESS);
    await client.regenerateTenantAccessGitPrimaryKey(ACCESS);
    await client.regenerateTenantAccessGitSecondaryKey(ACCESS);
    expect(calls.map((call) => `${call.method} ${basePath(call.url).split("?")[0]}`)).toEqual([
      "POST /access/regeneratePrimaryKey",
      "POST /access/regenerateSecondaryKey",
      "POST /access/git/regeneratePrimaryKey",
      "POST /access/git/regenerateSecondaryKey",
    ]);
  });

  test("listTenantAccessSecrets returns the secrets contract", async () => {
    const secrets = { primaryKey: "pk", secondaryKey: "sk", enabled: true };
    const { fetch, calls } = mockFetch(() => json(secrets));
    const client = new OrchidClient({ fetch });
    await expect(client.listTenantAccessSecrets(ACCESS)).resolves.toEqual(secrets);
    expect(calls[0]?.url).toContain("/tenant/access/listSecrets?api-version=");
  });

  test("tenant configuration deploy, save, validate and syncState", async () => {
    const operation = { id: "op-1", status: "Succeeded" };
    const syncState = { branch: "main", commitId: "sha-1", isSynced: true };
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/syncState") ? json(syncState) : json(operation)
    );
    const client = new OrchidClient({ fetch });
    await expect(client.deployTenantConfiguration(CONFIGURATION, { branch: "main" })).resolves.toEqual(operation);
    await expect(client.saveTenantConfiguration(CONFIGURATION, { branch: "main", force: true })).resolves.toEqual(
      operation
    );
    await expect(client.validateTenantConfiguration(CONFIGURATION, { branch: "main" })).resolves.toEqual(operation);
    await expect(client.getTenantConfigurationSyncState(CONFIGURATION)).resolves.toEqual(syncState);
    expect(calls.map((call) => `${call.method} ${basePath(call.url).split("?")[0]}`)).toEqual([
      "POST /configuration/deploy",
      "POST /configuration/save",
      "POST /configuration/validate",
      "GET /configuration/syncState",
    ]);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ branch: "main", force: true });
  });

  test("path parameters are URI-encoded", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.listTenantAccess({
      subscriptionId: "sub/1",
      resourceGroupName: "rg 1",
      serviceName: "apim#1",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toContain(
      "/subscriptions/sub%2F1/resourceGroups/rg%201/providers/Microsoft.ApiManagement/service/apim%231/tenant"
    );
  });

  test("rejects an empty path parameter", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.getTenantAccess({ ...ACCESS, accessName: "" })).rejects.toThrow(
      "Missing path parameter: accessName"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listTenantAccess(SCOPE)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getTenantAccess(ACCESS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getTenantAccess(ACCESS)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getTenantConfigurationSyncState(CONFIGURATION)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.getTenantAccess(ACCESS)).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getTenantAccess(ACCESS, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/tenant")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(14);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tenant/{accessName}/listSecrets"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("tenant_access_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "access", properties: { enabled: true } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "tenant_access_get");
    if (!tool) {
      throw new Error("tenant_access_get tool missing");
    }
    const result = await tool.handler(ACCESS);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ name: "access", properties: { enabled: true } });
    expect(calls[0]?.method).toBe("GET");
  });

  test("tenant_configuration_deploy forwards the branch and force flag", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "op-1", status: "Succeeded" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "tenant_configuration_deploy");
    if (!tool) {
      throw new Error("tenant_configuration_deploy tool missing");
    }
    const result = await tool.handler({ ...CONFIGURATION, branch: "main", force: true });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ branch: "main", force: true });
    expect(calls[0]?.method).toBe("POST");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("tenant_access_get", { subscriptionId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("tenant_access_list_secrets", ACCESS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("void handlers return an ok acknowledgement", async () => {
    const { fetch } = mockFetch(() => empty());
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("tenant_access_regenerate_primary_key", ACCESS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("ok");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(14);
  });
});

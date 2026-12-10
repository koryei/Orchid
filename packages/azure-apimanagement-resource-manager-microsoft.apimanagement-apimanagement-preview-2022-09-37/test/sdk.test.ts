import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const scope = { subscriptionId: "sub-1", resourceGroupName: "rg-1", serviceName: "apim-1" };
const accessScope = { ...scope, accessName: "access" };
const configScope = { ...scope, configurationName: "configuration" };
const serviceTemplate =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const servicePath = "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(14);
    expect(new Set(keys).size).toBe(14);
    expect(keys).toContain(`GET ${serviceTemplate}/tenant`);
    expect(keys).toContain(`HEAD ${serviceTemplate}/tenant/{accessName}`);
    expect(keys).toContain(`GET ${serviceTemplate}/tenant/{accessName}`);
    expect(keys).toContain(`PUT ${serviceTemplate}/tenant/{accessName}`);
    expect(keys).toContain(`PATCH ${serviceTemplate}/tenant/{accessName}`);
    expect(keys).toContain(`POST ${serviceTemplate}/tenant/{accessName}/regeneratePrimaryKey`);
    expect(keys).toContain(`POST ${serviceTemplate}/tenant/{accessName}/regenerateSecondaryKey`);
    expect(keys).toContain(`POST ${serviceTemplate}/tenant/{accessName}/listSecrets`);
    expect(keys).toContain(`POST ${serviceTemplate}/tenant/{accessName}/git/regeneratePrimaryKey`);
    expect(keys).toContain(`POST ${serviceTemplate}/tenant/{accessName}/git/regenerateSecondaryKey`);
    expect(keys).toContain(`POST ${serviceTemplate}/tenant/{configurationName}/deploy`);
    expect(keys).toContain(`POST ${serviceTemplate}/tenant/{configurationName}/save`);
    expect(keys).toContain(`POST ${serviceTemplate}/tenant/{configurationName}/validate`);
    expect(keys).toContain(`GET ${serviceTemplate}/tenant/{configurationName}/syncState`);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listTenantAccess expands path parameters and forwards the filter", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ id: "access", properties: { enabled: true } }] }));
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const result = await client.listTenantAccess(scope, "enabled eq true");
    expect(result.value).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`${servicePath}/tenant`);
    expect(url.searchParams.get("$filter")).toBe("enabled eq true");
    expect(url.searchParams.get("api-version")).toBe("2022-09-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getTenantAccessEntityTag issues a HEAD request and returns the ETag", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: "\"abc123\"" } }));
    const client = createClient({ fetch });
    const result = await client.getTenantAccessEntityTag(accessScope);
    expect(result.etag).toBe("\"abc123\"");
    expect(calls[0]?.method).toBe("HEAD");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${servicePath}/tenant/access`);
  });

  test("createTenantAccess sends If-Match, JSON body and returns the contract", async () => {
    const contract = { id: "access", properties: { enabled: true } };
    const { fetch, calls } = mockFetch(() => json(contract));
    const client = new OrchidClient({ fetch });
    const result = await client.createTenantAccess(accessScope, { properties: { enabled: true } }, "*");
    expect(result).toEqual(contract);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { enabled: true } });
  });

  test("updateTenantAccess patches the entity and honours the api version override", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "access", properties: { enabled: false } }));
    const client = new OrchidClient({ fetch });
    await client.updateTenantAccess(
      { ...accessScope, apiVersion: "2022-08-01" },
      { properties: { enabled: false } },
      "etag-1"
    );
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("api-version")).toBe("2022-08-01");
  });

  test("regenerate key operations resolve on 204 No Content", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.regenerateTenantAccessPrimaryKey(accessScope)).resolves.toBeUndefined();
    await expect(client.regenerateTenantAccessGitSecondaryKey(accessScope)).resolves.toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST"]);
    const url = new URL(calls[1]?.url ?? "");
    expect(url.pathname).toBe(`${servicePath}/tenant/access/git/regenerateSecondaryKey`);
  });

  test("deployTenantConfiguration posts the branch payload", async () => {
    const result = { status: "Succeeded", actionLog: [{ objectType: "Api", action: "Updated", objectKey: "echo" }] };
    const { fetch, calls } = mockFetch(() => json(result));
    const client = new OrchidClient({ fetch });
    const response = await client.deployTenantConfiguration(configScope, {
      properties: { branch: "main", force: true },
    });
    expect(response.status).toBe("Succeeded");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${servicePath}/tenant/configuration/deploy`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { branch: "main", force: true } });
  });

  test("getTenantConfigurationSyncState returns the sync state", async () => {
    const state = { branch: "main", commitId: "deadbeef", isSynced: true, isGitEnabled: true };
    const { fetch, calls } = mockFetch(() => json(state));
    const client = new OrchidClient({ fetch });
    await expect(client.getTenantConfigurationSyncState(configScope)).resolves.toEqual(state);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${servicePath}/tenant/configuration/syncState`);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" })
        : json({ id: "access", properties: { enabled: true } })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getTenantAccess(accessScope);
    expect(result.id).toBe("access");
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getTenantAccess(accessScope).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listTenantAccessSecrets(accessScope)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getTenantAccess(accessScope)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and cross-origin base URLs", async () => {
    const client = new OrchidClient();
    await expect(
      client.getTenantAccess({ subscriptionId: "", resourceGroupName: "rg", serviceName: "svc", accessName: "access" })
    ).rejects.toThrow("Missing path parameter: subscriptionId");
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftpClient.buildUrl("/tenant")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.getTenantAccess(accessScope)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getTenantAccess(accessScope, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(14);
    expect(new Set(keys).size).toBe(14);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ ...accessScope, ...configScope }).success).toBe(false);
    }
  });

  test("get_tenant_access handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ id: "access", properties: { enabled: true } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_tenant_access");
    if (!tool) {
      throw new Error("get_tenant_access tool missing");
    }
    const result = await tool.handler(accessScope);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ id: "access", properties: { enabled: true } });
  });

  test("list_tenant_access_secrets validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("list_tenant_access_secrets", { ...accessScope, extra: 1 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("list_tenant_access_secrets", accessScope);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("deploy_tenant_configuration handler posts the branch", async () => {
    let receivedBody = "";
    const { fetch } = mockFetch((_url, init) => {
      receivedBody = typeof init?.body === "string" ? init.body : "";
      return json({ status: "InProgress" });
    });
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("deploy_tenant_configuration", {
      ...configScope,
      branch: "main",
      force: false,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(receivedBody)).toEqual({ properties: { branch: "main", force: false } });
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(14);
  });
});

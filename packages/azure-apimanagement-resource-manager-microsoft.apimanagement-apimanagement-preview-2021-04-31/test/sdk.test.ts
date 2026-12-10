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

const service = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  serviceName: "apim-1",
};

const access = { ...service, accessName: "access" };
const configuration = { ...service, configurationName: "configuration" };

const TENANT_PATH =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/tenant";

const TENANT_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tenant";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toContain(`GET ${TENANT_TEMPLATE}`);
    expect(keys).toContain(`HEAD ${TENANT_TEMPLATE}/{accessName}`);
    expect(keys).toContain(`GET ${TENANT_TEMPLATE}/{accessName}`);
    expect(keys).toContain(`PUT ${TENANT_TEMPLATE}/{accessName}`);
    expect(keys).toContain(`PATCH ${TENANT_TEMPLATE}/{accessName}`);
    expect(keys).toContain(`POST ${TENANT_TEMPLATE}/{accessName}/regeneratePrimaryKey`);
    expect(keys).toContain(`POST ${TENANT_TEMPLATE}/{accessName}/regenerateSecondaryKey`);
    expect(keys).toContain(`POST ${TENANT_TEMPLATE}/{accessName}/listSecrets`);
    expect(keys).toContain(`POST ${TENANT_TEMPLATE}/{accessName}/git/regeneratePrimaryKey`);
    expect(keys).toContain(`POST ${TENANT_TEMPLATE}/{accessName}/git/regenerateSecondaryKey`);
    expect(keys).toContain(`POST ${TENANT_TEMPLATE}/{configurationName}/deploy`);
    expect(keys).toContain(`POST ${TENANT_TEMPLATE}/{configurationName}/save`);
    expect(keys).toContain(`POST ${TENANT_TEMPLATE}/{configurationName}/validate`);
    expect(keys).toContain(`GET ${TENANT_TEMPLATE}/{configurationName}/syncState`);
    expect(keys).toHaveLength(14);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("tenantAccessListByService sends api-version and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "access" }], nextLink: "next" }));
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const result = await client.tenantAccessListByService(service, "name eq 'access'");
    expect(result.value?.[0]?.name).toBe("access");
    expect(result.nextLink).toBe("next");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(TENANT_PATH);
    expect(url.searchParams.get("api-version")).toBe("2021-04-01-preview");
    expect(url.searchParams.get("$filter")).toBe("name eq 'access'");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.method).toBe("GET");
  });

  test("tenantAccessGetEntityTag issues a HEAD request with no body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: "abc" } }));
    const client = createClient({ fetch });
    const result = await client.tenantAccessGetEntityTag(access);
    expect(result).toBeUndefined();
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("HEAD");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${TENANT_PATH}/access`);
  });

  test("tenantAccessCreate sends If-Match and a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "access", properties: { enabled: true } }));
    const client = new OrchidClient({ fetch });
    const created = await client.tenantAccessCreate(access, "*", {
      properties: { enabled: true, primaryKey: "pk" },
    });
    expect(created.properties?.enabled).toBe(true);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { enabled: true, primaryKey: "pk" } });
  });

  test("tenantAccessUpdate uses PATCH and tenantAccessListSecrets posts to listSecrets", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/listSecrets")
        ? json({ properties: { primaryKey: "secret" } })
        : json({ name: "access", properties: { enabled: false } })
    );
    const client = new OrchidClient({ fetch });
    await client.tenantAccessUpdate(access, "etag-1", { properties: { enabled: false } });
    const secrets = await client.tenantAccessListSecrets(access);
    expect(secrets.properties?.primaryKey).toBe("secret");
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-1");
    expect(calls[1]?.method).toBe("POST");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${TENANT_PATH}/access/listSecrets`);
  });

  test("tenantConfigurationSave posts the branch body and sync state is read back", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/syncState")
        ? json({ branch: "main", isSynced: true })
        : json({ status: "Succeeded" })
    );
    const client = new OrchidClient({ fetch });
    const saved = await client.tenantConfigurationSave(configuration, { branch: "main", force: true });
    const sync = await client.tenantConfigurationGetSyncState(configuration);
    expect(saved.status).toBe("Succeeded");
    expect(sync.isSynced).toBe(true);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ branch: "main", force: true });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${TENANT_PATH}/configuration/save`);
    expect(calls[1]?.method).toBe("GET");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ branch: "main" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.tenantConfigurationGetSyncState(configuration)).resolves.toEqual({ branch: "main" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.tenantAccessGet(access).catch((err: unknown) => err);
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
    await expect(client.tenantAccessGet(access)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.tenantAccessGet(access)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.tenantAccessGet(access, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects cross-origin base URLs and path traversal", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/tenant")).toThrow("Unsupported protocol");
    const safe = new OrchidClient();
    await expect(safe.tenantAccessGet({ ...access, accessName: "../secrets" })).rejects.toThrow(
      "Invalid path parameter"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(14);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("tenant_access_list_by_service handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "access" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "tenant_access_list_by_service");
    if (!tool) {
      throw new Error("tenant_access_list_by_service tool missing");
    }
    const result = await tool.handler(service);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"access"}]}');
  });

  test("tenant_access_create handler validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("tenant_access_create", { ...access, ifMatch: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("tenant_access_create", { ...access, ifMatch: "*" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("configuration tool succeeds and unknown tools return an error result", async () => {
    const { fetch } = mockFetch(() => json({ status: "Succeeded" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("tenant_configuration_deploy", { ...configuration, branch: "main" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"status":"Succeeded"}');
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(14);
  });
});

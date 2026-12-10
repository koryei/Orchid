import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ApiManagementTenantClient,
  SDK_ENDPOINTS,
  buildUrl,
  createClient,
  type FetchLike,
} from "../src/client.js";
import { MCP_TOOLS, callTool, createToolContext } from "../src/mcp.js";

interface CapturedRequest {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

interface MockResponse {
  readonly status?: number;
  readonly body?: string;
  readonly headers?: Record<string, string>;
}

function mockFetch(responses: MockResponse[]): { fetch: FetchLike; calls: CapturedRequest[] } {
  const calls: CapturedRequest[] = [];
  let index = 0;
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: input,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    const next = responses[Math.min(index, responses.length - 1)] ?? {};
    index += 1;
    return new Response(next.body ?? "", {
      status: next.status ?? 200,
      headers: next.headers ?? { "content-type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

const scope = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  serviceName: "apim-1",
};

const baseUrl = "https://management.azure.test";

describe("SDK endpoint manifest", () => {
  test("declares 14 unique operations covering every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.length).toBe(14);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(14);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
    const methods = new Set(SDK_ENDPOINTS.map((endpoint) => endpoint.method));
    expect([...methods].sort()).toEqual(["GET", "HEAD", "PATCH", "POST", "PUT"]);
  });
});

describe("ApiManagementTenantClient", () => {
  test("lists tenant access entities with the api-version query parameter", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify([{ id: "access", properties: { enabled: true } }]) },
    ]);
    const client = createClient({ baseUrl, fetch, ...scope });
    const result = await client.listTenantAccess({ filter: "enabled eq true" });
    expect(result.length).toBe(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/tenant"
    );
    expect(url.searchParams.get("api-version")).toBe("2021-01-01-preview");
    expect(url.searchParams.get("$filter")).toBe("enabled eq true");
  });

  test("creates tenant access with an If-Match header and JSON body", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify({ id: "access", properties: { enabled: true } }) },
    ]);
    const client = new ApiManagementTenantClient({ baseUrl, fetch, ...scope });
    const created = await client.createTenantAccess("access", { properties: { enabled: true } }, "*");
    expect(created.properties?.enabled).toBe(true);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("if-match")).toBe("*");
    expect(calls[0]?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { enabled: true } });
  });

  test("patches tenant access and encodes the access name", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ properties: { enabled: false } }) }]);
    const client = createClient({ baseUrl, fetch, ...scope });
    await client.updateTenantAccess("git access", { properties: { enabled: false } }, "etag-1");
    expect(calls[0]?.method).toBe("PATCH");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/tenant/git%20access")).toBe(true);
    expect(calls[0]?.headers.get("if-match")).toBe("etag-1");
  });

  test("reads the ETag from a HEAD response", async () => {
    const { fetch, calls } = mockFetch([{ body: "", headers: { etag: "W/\"abc\"" } }]);
    const client = createClient({ baseUrl, fetch, ...scope });
    const etag = await client.getTenantAccessEntityTag("access");
    expect(etag).toBe('W/"abc"');
    expect(calls[0]?.method).toBe("HEAD");
  });

  test("lists access secrets through the POST action endpoint", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify({ properties: { primaryKey: "p", secondaryKey: "s" } }) },
    ]);
    const client = createClient({ baseUrl, fetch, ...scope });
    const secrets = await client.listTenantAccessSecrets("access");
    expect(secrets.properties?.primaryKey).toBe("p");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/tenant/access/listSecrets")).toBe(true);
  });

  test("deploys and validates configuration with long running operation payloads", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify({ properties: { status: "Started" } }) },
      { body: JSON.stringify({ properties: { status: "InProgress" } }) },
      { body: JSON.stringify({ properties: { isGitEnabled: true, commitId: "c1" } }) },
    ]);
    const client = createClient({ baseUrl, fetch, ...scope });
    const deployed = await client.deployTenantConfiguration("configuration", {
      properties: { branch: "main", force: true },
    });
    const validated = await client.validateTenantConfiguration("configuration", { properties: { branch: "main" } });
    const syncState = await client.getTenantConfigurationSyncState("configuration");
    expect(deployed.properties?.status).toBe("Started");
    expect(validated.properties?.status).toBe("InProgress");
    expect(syncState.properties?.commitId).toBe("c1");
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST", "GET"]);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { branch: "main", force: true } });
  });

  test("retries 429 responses honouring Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockFetch([
      { status: 429, body: "throttled", headers: { "retry-after": "0" } },
      { body: JSON.stringify({ properties: { enabled: true } }) },
    ]);
    const client = createClient({ baseUrl, fetch, ...scope, baseDelayMs: 1 });
    const result = await client.getTenantAccess("access");
    expect(result.properties?.enabled).toBe(true);
    expect(calls.length).toBe(2);
  });

  test("throws ApiError for a non-retryable failure", async () => {
    const { fetch } = mockFetch([
      { status: 404, body: JSON.stringify({ error: { code: "NotFound", message: "missing" } }) },
    ]);
    const client = createClient({ baseUrl, fetch, ...scope, baseDelayMs: 1 });
    const failure = client.getTenantAccess("missing");
    await expect(failure).rejects.toBeInstanceOf(ApiError);
    try {
      await failure;
    } catch (error) {
      expect((error as ApiError).status).toBe(404);
    }
  });

  test("sends the bearer token and rejects CRLF header injection", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ properties: { enabled: true } }) }]);
    const client = createClient({ baseUrl, fetch, ...scope, accessToken: "token-1" });
    await client.getTenantAccess("access");
    expect(calls[0]?.headers.get("authorization")).toBe("Bearer token-1");
    expect(() => createClient({ accessToken: "abc\r\nX-Evil: 1" })).toThrow();
  });

  test("rejects path traversal in path parameters", () => {
    expect(() =>
      buildUrl(baseUrl, "/subscriptions/{subscriptionId}/tenant", { subscriptionId: "../admin" })
    ).toThrow();
  });

  test("aborts the request when the timeout elapses", async () => {
    const hanging: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = createClient({ baseUrl, fetch: hanging, ...scope, timeoutMs: 5, maxRetries: 0 });
    await expect(client.listTenantAccess()).rejects.toThrow();
  });
});

describe("MCP server tools", () => {
  test("exposes one tool per endpoint with strict schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    const covered = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(covered.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
  });

  test("invokes the SDK client through a tool handler", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ id: "access", properties: { enabled: true } }) }]);
    const context = createToolContext({ baseUrl, fetch, ...scope });
    const result = await callTool("tenantAccess_get", { ...scope, accessName: "access" }, context);
    expect(result).toEqual({ id: "access", properties: { enabled: true } });
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/tenant/access")).toBe(true);
  });

  test("rejects unknown tools and invalid input", async () => {
    const context = createToolContext({
      baseUrl,
      fetch: mockFetch([{ body: "{}" }]).fetch,
      ...scope,
    });
    await expect(callTool("tenantAccess_missing", {}, context)).rejects.toThrow("Unknown MCP tool");
    await expect(
      callTool("tenantAccess_get", { ...scope, accessName: "" }, context)
    ).rejects.toThrow();
    await expect(
      callTool("tenantAccess_get", { ...scope, accessName: "access", extra: 1 }, context)
    ).rejects.toThrow();
  });

  test("saves configuration through the tool registry", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ properties: { status: "Succeeded" } }) }]);
    const context = createToolContext({ baseUrl, fetch, ...scope });
    const result = await callTool(
      "tenantConfiguration_save",
      { ...scope, configurationName: "configuration", parameters: { properties: { branch: "main" } } },
      context
    );
    expect((result as { properties?: { status?: string } }).properties?.status).toBe("Succeeded");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/tenant/configuration/save")).toBe(true);
  });
});

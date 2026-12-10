import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type DatabaseBlobAuditingPolicy,
  type FetchLike,
  type ServerBlobAuditingPolicy,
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

const SERVER_POLICY: ServerBlobAuditingPolicy = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Sql/servers/sql/auditingSettings/default",
  name: "default",
  type: "Microsoft.Sql/servers/auditingSettings",
  properties: {
    auditActionsAndGroups: ["SUCCESSFUL_DATABASE_AUTHENTICATION_GROUP"],
    isAzureMonitorTargetEnabled: false,
    isStorageSecondaryKeyInUse: false,
    retentionDays: 0,
    state: "Disabled",
    storageAccountSubscriptionId: "00000000-0000-0000-0000-000000000000",
    storageEndpoint: "",
  },
};

const DATABASE_POLICY: DatabaseBlobAuditingPolicy = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Sql/servers/sql/databases/testdb/auditingSettings/default",
  kind: "V12",
  name: "default",
  type: "Microsoft.Sql/servers/databases/auditingSettings",
  properties: { state: "Enabled", retentionDays: 6 },
};

const serverScope = {
  subscriptionId: "00000000-1111-2222-3333-444444444444",
  resourceGroupName: "blobauditingtest-4799",
  serverName: "blobauditingtest-6440",
};

const databaseScope = { ...serverScope, databaseName: "testdb" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI path and method exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(10);
    expect(new Set(keys).size).toBe(10);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/auditingSettings"
    );
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/extendedAuditingSettings/{blobAuditingPolicyName}"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("lists server auditing settings with api-version", async () => {
    const payload = { value: [SERVER_POLICY] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.serverBlobAuditingPoliciesListByServer(serverScope);
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/00000000-1111-2222-3333-444444444444/resourceGroups/blobauditingtest-4799/providers/Microsoft.Sql/servers/blobauditingtest-6440/auditingSettings"
    );
    expect(url.searchParams.get("api-version")).toBe("2017-03-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("gets a server policy, encoding path segments and sending the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVER_POLICY));
    const client = createClient({ fetch, accessToken: "token-value" });
    const result = await client.serverBlobAuditingPoliciesGet({
      ...serverScope,
      resourceGroupName: "rg with space",
      blobAuditingPolicyName: "default",
    });
    expect(result).toEqual(SERVER_POLICY);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/00000000-1111-2222-3333-444444444444/resourceGroups/rg%20with%20space/providers/Microsoft.Sql/servers/blobauditingtest-6440/auditingSettings/default"
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("creates or updates a server policy with a JSON PUT body", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVER_POLICY));
    const client = new OrchidClient({ fetch });
    const result = await client.serverBlobAuditingPoliciesCreateOrUpdate(
      { ...serverScope, blobAuditingPolicyName: "default", apiVersion: "2017-03-01-preview" },
      SERVER_POLICY
    );
    expect(result).toEqual(SERVER_POLICY);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(SERVER_POLICY);
  });

  test("lists and gets database policies on the database path", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/default") ? json(DATABASE_POLICY) : json({ value: [DATABASE_POLICY] })
    );
    const client = new OrchidClient({ fetch });
    const list = await client.databaseBlobAuditingPoliciesListByDatabase(databaseScope);
    expect(list.value).toHaveLength(1);
    const single = await client.databaseBlobAuditingPoliciesGet({
      ...databaseScope,
      blobAuditingPolicyName: "default",
    });
    expect(single.kind).toBe("V12");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[1]?.method).toBe("GET");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/subscriptions/00000000-1111-2222-3333-444444444444/resourceGroups/blobauditingtest-4799/providers/Microsoft.Sql/servers/blobauditingtest-6440/databases/testdb/auditingSettings/default"
    );
  });

  test("puts database and extended policies, tolerating 202 and 201 statuses", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(DATABASE_POLICY, 201) : new Response(null, { status: 202 })
    );
    const client = new OrchidClient({ fetch });
    const created = await client.databaseBlobAuditingPoliciesCreateOrUpdate(
      { ...databaseScope, blobAuditingPolicyName: "default" },
      DATABASE_POLICY
    );
    expect(created).toEqual(DATABASE_POLICY);
    const extended = await client.extendedServerBlobAuditingPoliciesCreateOrUpdate(
      { ...serverScope, blobAuditingPolicyName: "default" },
      { properties: { state: "Enabled", predicateExpression: "object_name = 'SensitiveData'" } }
    );
    expect(extended).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PUT"]);
    expect(new URL(calls[1]?.url ?? "").pathname).toContain("/extendedAuditingSettings/default");
  });

  test("gets extended database and server policies", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ name: "default", properties: { state: "Disabled", predicateExpression: "statement = 'select 1'" } })
    );
    const client = new OrchidClient({ fetch });
    const dbPolicy = await client.extendedDatabaseBlobAuditingPoliciesGet({
      ...databaseScope,
      blobAuditingPolicyName: "default",
    });
    expect(dbPolicy.properties?.predicateExpression).toBe("statement = 'select 1'");
    const serverPolicy = await client.extendedServerBlobAuditingPoliciesGet({
      ...serverScope,
      blobAuditingPolicyName: "default",
    });
    expect(serverPolicy.name).toBe("default");
    expect(calls).toHaveLength(2);
    expect(new URL(calls[0]?.url ?? "").pathname).toContain("/databases/testdb/extendedAuditingSettings/default");
    expect(new URL(calls[1]?.url ?? "").pathname).toContain("/servers/blobauditingtest-6440/extendedAuditingSettings/default");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(SERVER_POLICY)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.serverBlobAuditingPoliciesGet({ ...serverScope, blobAuditingPolicyName: "default" })
    ).resolves.toEqual(SERVER_POLICY);
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting 503 retries", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .serverBlobAuditingPoliciesListByServer(serverScope)
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors and rejects malformed JSON", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 404, message: "not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.serverBlobAuditingPoliciesListByServer(serverScope)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
    const badJson = mockFetch(() => new Response("{not-json", { status: 200 }));
    const badClient = new OrchidClient({ fetch: badJson.fetch, maxRetries: 0 });
    await expect(badClient.serverBlobAuditingPoliciesListByServer(serverScope)).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters, bad protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.Sql/servers")).toThrow("Unsupported protocol");
    expect(() => client.serverBlobAuditingPoliciesListByServer({ ...serverScope, serverName: "" })).toThrow(
      "Missing required path parameter"
    );
    const { fetch } = mockFetch(() => json(SERVER_POLICY));
    const injected = new OrchidClient({ fetch, headers: { "X-Trace": "value\r\nX-Evil: 1" } });
    await expect(injected.serverBlobAuditingPoliciesListByServer(serverScope)).rejects.toThrow("CRLF");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.serverBlobAuditingPoliciesListByServer(serverScope, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(10);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("server list handler executes the SDK call and serializes the result", async () => {
    const payload = { value: [SERVER_POLICY] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "server_blob_auditing_policies_list_by_server");
    if (!tool) {
      throw new Error("server_blob_auditing_policies_list_by_server tool missing");
    }
    const result = await tool.handler(serverScope);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("create or update tool validates the body schema", async () => {
    const { fetch, calls } = mockFetch(() => json(DATABASE_POLICY));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("database_blob_auditing_policies_create_or_update", {
      ...databaseScope,
      blobAuditingPolicyName: "default",
      body: { properties: { state: "Bogus" } },
    });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const ok = await server.callTool("database_blob_auditing_policies_create_or_update", {
      ...databaseScope,
      blobAuditingPolicyName: "default",
      body: { properties: { state: "Enabled", retentionDays: 6 } },
    });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(ok.content[0]?.text ?? "{}")).toEqual(DATABASE_POLICY);
    expect(calls[0]?.method).toBe("PUT");
  });

  test("handlers report HTTP failures and unknown tools", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("extended_server_blob_auditing_policies_get", {
      ...serverScope,
      blobAuditingPolicyName: "default",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(10);
  });

  test("extended database get handler returns serialized data", async () => {
    const payload = { name: "default", properties: { state: "Disabled", predicateExpression: "statement = 'select 1'" } };
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(payload)).fetch }));
    const ok = await server.callTool("extended_database_blob_auditing_policies_get", {
      ...databaseScope,
      blobAuditingPolicyName: "default",
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(payload));
  });
});

import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type DatabaseBlobAuditingPolicy,
  type DatabaseBlobAuditingPolicyListResult,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import { MCP_SERVER, SDK_ENDPOINTS as RE_EXPORTED_ENDPOINTS } from "../src/index";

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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : null,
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

const POLICY: DatabaseBlobAuditingPolicy = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Sql/servers/srv/databases/db/auditingSettings/default",
  kind: "V12",
  name: "default",
  properties: {
    auditActionsAndGroups: ["BATCH_COMPLETED_GROUP"],
    isAzureMonitorTargetEnabled: false,
    isStorageSecondaryKeyInUse: false,
    retentionDays: 0,
    state: "Disabled",
    storageAccountSubscriptionId: "00000000-0000-0000-0000-000000000000",
    storageEndpoint: "",
  },
  type: "Microsoft.Sql/servers/databases/auditingSettings",
};

const LIST_RESULT: DatabaseBlobAuditingPolicyListResult = { value: [POLICY] };

const BASE_PARAMS = {
  subscriptionId: "sub",
  resourceGroupName: "rg",
  serverName: "srv",
  databaseName: "db",
};

const SETTINGS_PATH =
  "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Sql/servers/srv/databases/db/auditingSettings";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/auditingSettings`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/auditingSettings/{blobAuditingPolicyName}`,
      `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/auditingSettings/{blobAuditingPolicyName}`,
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });

  test("index re-exports the manifest", () => {
    expect(RE_EXPORTED_ENDPOINTS).toHaveLength(3);
  });
});

describe("OrchidClient", () => {
  test("listByDatabase hits the auditing settings path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST_RESULT));
    const client = new OrchidClient({ fetch });
    const result = await client.databaseBlobAuditingPoliciesListByDatabase(BASE_PARAMS);
    expect(result).toEqual(LIST_RESULT);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(SETTINGS_PATH);
    expect(url.searchParams.get("api-version")).toBe("2015-05-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("get interpolates and encodes every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY));
    const client = createClient({ fetch });
    const result = await client.databaseBlobAuditingPoliciesGet({
      ...BASE_PARAMS,
      subscriptionId: "sub id",
      blobAuditingPolicyName: "default",
    });
    expect(result).toEqual(POLICY);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg/providers/Microsoft.Sql/servers/srv/databases/db/auditingSettings/default"
    );
  });

  test("createOrUpdate issues PUT with the JSON policy body and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY, 201));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.databaseBlobAuditingPoliciesCreateOrUpdate(
      { ...BASE_PARAMS, blobAuditingPolicyName: "default", apiVersion: "2015-05-01-preview" },
      POLICY
    );
    expect(result).toEqual(POLICY);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(POLICY);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(POLICY)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.databaseBlobAuditingPoliciesGet({ ...BASE_PARAMS, blobAuditingPolicyName: "default" })
    ).resolves.toEqual(POLICY);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.databaseBlobAuditingPoliciesListByDatabase(BASE_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 400, message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.databaseBlobAuditingPoliciesListByDatabase(BASE_PARAMS)).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.databaseBlobAuditingPoliciesListByDatabase(BASE_PARAMS)).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions") ).toThrow("Unsupported protocol");
    expect(() =>
      client.databaseBlobAuditingPoliciesListByDatabase({ ...BASE_PARAMS, serverName: "" })
    ).toThrow("Missing required path parameter");
  });

  test("blocks SSRF via an absolute path escaping the configured origin", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    expect(() => client.buildUrl("//evil.example/steal")).toThrow("URL origin mismatch (SSRF blocked)");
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
      client.databaseBlobAuditingPoliciesListByDatabase(BASE_PARAMS, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(3);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/auditingSettings"
    );
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/auditingSettings/{blobAuditingPolicyName}"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_by_database handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(LIST_RESULT));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "database_blob_auditing_policies_list_by_database");
    if (!tool) {
      throw new Error("list_by_database tool missing");
    }
    const result = await tool.handler(BASE_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(LIST_RESULT));
  });

  test("get handler validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("database_blob_auditing_policies_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("database_blob_auditing_policies_get", {
      ...BASE_PARAMS,
      blobAuditingPolicyName: "default",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("create_or_update handler sends the policy body and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("database_blob_auditing_policies_create_or_update", {
      ...BASE_PARAMS,
      blobAuditingPolicyName: "default",
      policy: { properties: { state: "Enabled" } },
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(POLICY));
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { state: "Enabled" } });
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });

  test("rejects an unknown policy name and an invalid policy state", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(POLICY)).fetch }));
    const badName = await server.callTool("database_blob_auditing_policies_get", {
      ...BASE_PARAMS,
      blobAuditingPolicyName: "not-default",
    });
    expect(badName.isError).toBe(true);
    const badState = await server.callTool("database_blob_auditing_policies_create_or_update", {
      ...BASE_PARAMS,
      blobAuditingPolicyName: "default",
      policy: { properties: { state: "Sometimes" } },
    });
    expect(badState.isError).toBe(true);
  });

  test("default exports expose the catalogue and a callable server", async () => {
    expect(MCP_SERVER.tools).toHaveLength(3);
    const tool = MCP_TOOLS[0];
    if (!tool) {
      throw new Error("MCP_TOOLS is empty");
    }
    const result = await MCP_SERVER.callTool("missing_tool", {});
    expect(result.isError).toBe(true);
    expect(MCP_SERVER.name).toContain("sql-blobauditing");
  });
});

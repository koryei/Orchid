import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  SqlBlobAuditingPoliciesClient,
  createClient,
  type BlobAuditingPolicyPathParams,
  type DatabaseBlobAuditingPolicy,
  type FetchLike,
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
    const body = typeof init?.body === "string" ? init.body : undefined;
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

const SUBSCRIPTION = "00000000-1111-2222-3333-444444444444";
const PARAMS: BlobAuditingPolicyPathParams = {
  subscriptionId: SUBSCRIPTION,
  resourceGroupName: "blobauditingtest-6852",
  serverName: "blobauditingtest-2080",
  databaseName: "testdb",
  blobAuditingPolicyName: "default",
};
const POLICY_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/auditingSettings/{blobAuditingPolicyName}";
const POLICY_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/blobauditingtest-6852/providers/Microsoft.Sql/servers/blobauditingtest-2080/databases/testdb/auditingSettings/default`;
const POLICY: DatabaseBlobAuditingPolicy = {
  id: POLICY_PATH,
  kind: "V12",
  name: "default",
  type: "Microsoft.Sql/servers/databases/auditingSettings",
  properties: {
    auditActionsAndGroups: [],
    isStorageSecondaryKeyInUse: false,
    retentionDays: 0,
    state: "Disabled",
    storageAccountSubscriptionId: "00000000-0000-0000-0000-000000000000",
    storageEndpoint: "",
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${POLICY_TEMPLATE}`,
      `PUT ${POLICY_TEMPLATE}`,
    ]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "DatabaseBlobAuditingPolicies_Get",
      "DatabaseBlobAuditingPolicies_CreateOrUpdate",
    ]);
  });
});

describe("SqlBlobAuditingPoliciesClient", () => {
  test("getDatabaseBlobAuditingPolicy targets the management host with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY));
    const client = new SqlBlobAuditingPoliciesClient({ fetch, token: "secret-token" });
    const result = await client.getDatabaseBlobAuditingPolicy(PARAMS);
    expect(result).toEqual(POLICY);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(POLICY_PATH);
    expect(url.searchParams.get("api-version")).toBe("2015-05-01-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(call?.body).toBeUndefined();
  });

  test("createOrUpdateDatabaseBlobAuditingPolicy sends a JSON PUT body", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY, 201));
    const client = createClient({ fetch });
    const body: DatabaseBlobAuditingPolicy = {
      properties: { state: "Enabled", storageEndpoint: "https://mystorage.blob.core.windows.net" },
    };
    const created = await client.createOrUpdateDatabaseBlobAuditingPolicy(PARAMS, body);
    expect(created).toEqual(POLICY);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(POLICY_PATH);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(POLICY)
    );
    const client = new SqlBlobAuditingPoliciesClient({
      fetch: flaky.fetch,
      baseDelayMs: 1,
      maxRetries: 2,
    });
    await expect(client.getDatabaseBlobAuditingPolicy(PARAMS)).resolves.toEqual(POLICY);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new SqlBlobAuditingPoliciesClient({
      fetch: down.fetch,
      baseDelayMs: 1,
      maxRetries: 1,
    });
    const error = await failing.getDatabaseBlobAuditingPolicy(PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, missing parameters, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new SqlBlobAuditingPoliciesClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      traversal.getDatabaseBlobAuditingPolicy({ ...PARAMS, databaseName: "../secrets" })
    ).rejects.toThrow("Path traversal segment rejected");
    await expect(
      traversal.getDatabaseBlobAuditingPolicy({ ...PARAMS, serverName: "" })
    ).rejects.toThrow("Missing path parameter: serverName");

    const malformed = new SqlBlobAuditingPoliciesClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.getDatabaseBlobAuditingPolicy(PARAMS)).rejects.toThrow(
      "Malformed JSON response"
    );

    expect(() =>
      new SqlBlobAuditingPoliciesClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")
    ).toThrow("Unsupported protocol");
  });

  test("CRLF injection in a configured header is rejected before the request", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY));
    const client = new SqlBlobAuditingPoliciesClient({
      fetch,
      headers: { "X-Test": "value\r\nInjected: 1" },
    });
    await expect(client.getDatabaseBlobAuditingPolicy(PARAMS)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(calls).toHaveLength(0);
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get tool handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY));
    const tools = createMcpTools(new SqlBlobAuditingPoliciesClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "database_blob_auditing_policies_get");
    if (!tool) {
      throw new Error("get tool missing");
    }
    const result = await tool.handler(PARAMS);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(POLICY);
    expect(calls[0]?.method).toBe("GET");
  });

  test("create_or_update tool forwards the parsed body and validates input", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY));
    const server = createMcpServer(new SqlBlobAuditingPoliciesClient({ fetch }));
    const invalid = await server.callTool("database_blob_auditing_policies_create_or_update", {
      ...PARAMS,
      body: { properties: { state: "Unknown" } },
    });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);

    const result = await server.callTool("database_blob_auditing_policies_create_or_update", {
      ...PARAMS,
      body: { properties: { state: "Enabled" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { state: "Enabled" } });
  });

  test("HTTP failures are reported as tool errors and unknown tools fail", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new SqlBlobAuditingPoliciesClient({ fetch }));
    const failure = await server.callTool("database_blob_auditing_policies_get", PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});

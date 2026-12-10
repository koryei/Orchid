import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  SqlTableAuditingClient,
  createClient,
  type FetchLike,
  type ServerTableAuditingPolicy,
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
const RESOURCE_GROUP = "blobauditingtest-6852";
const SERVER = "blobauditingtest-2080";
const DATABASE = "testdb";
const POLICY = "default";
const SERVER_BASE = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Sql/servers/${SERVER}`;
const SERVER_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${SERVER_TEMPLATE}/auditingPolicies`,
      `GET ${SERVER_TEMPLATE}/auditingPolicies/{tableAuditingPolicyName}`,
      `PUT ${SERVER_TEMPLATE}/auditingPolicies/{tableAuditingPolicyName}`,
      `GET ${SERVER_TEMPLATE}/databases/{databaseName}/auditingPolicies`,
      `GET ${SERVER_TEMPLATE}/databases/{databaseName}/auditingPolicies/{tableAuditingPolicyName}`,
      `PUT ${SERVER_TEMPLATE}/databases/{databaseName}/auditingPolicies/{tableAuditingPolicyName}`,
      `GET ${SERVER_TEMPLATE}/databases/{databaseName}/connectionPolicies/{connectionPolicyName}`,
      `PUT ${SERVER_TEMPLATE}/databases/{databaseName}/connectionPolicies/{connectionPolicyName}`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("SqlTableAuditingClient", () => {
  test("listServerAuditingPolicies targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [{ id: "policy-1", name: POLICY }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new SqlTableAuditingClient({ fetch, token: "secret-token" });
    const result = await client.listServerAuditingPolicies(SUBSCRIPTION, RESOURCE_GROUP, SERVER);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`${SERVER_BASE}/auditingPolicies`);
    expect(url.searchParams.get("api-version")).toBe("2014-04-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("server auditing policy create sends a JSON body and returns the created policy", async () => {
    const body: ServerTableAuditingPolicy = {
      properties: { auditingState: "Enabled", retentionDays: "0" },
    };
    const created = { id: "policy-1", properties: { auditingState: "Enabled" } };
    const { fetch, calls } = mockFetch(() => json(created, 201));
    const client = createClient({ fetch });
    const result = await client.createOrUpdateServerAuditingPolicy(
      {
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: RESOURCE_GROUP,
        serverName: SERVER,
        tableAuditingPolicyName: POLICY,
      },
      body
    );
    expect(result).toEqual(created);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${SERVER_BASE}/auditingPolicies/${POLICY}`);
  });

  test("database auditing policy get and put resolve the database path", async () => {
    const policy = { name: POLICY, properties: { useServerDefault: "Enabled" } };
    const { fetch, calls } = mockFetch((_url, _init, call) => (call === 1 ? json(policy) : json(policy, 201)));
    const client = createClient({ fetch });
    const ref = {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER,
      databaseName: DATABASE,
      tableAuditingPolicyName: POLICY,
    };
    await expect(client.getDatabaseAuditingPolicy(ref)).resolves.toEqual(policy);
    await expect(client.createOrUpdateDatabaseAuditingPolicy(ref, policy)).resolves.toEqual(policy);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[1]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `${SERVER_BASE}/databases/${DATABASE}/auditingPolicies/${POLICY}`
    );
  });

  test("listDatabaseAuditingPolicies keeps the database segment encoded", async () => {
    const payload = { value: [{ name: POLICY }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.listDatabaseAuditingPolicies(SUBSCRIPTION, RESOURCE_GROUP, SERVER, DATABASE);
    expect(result).toEqual(payload);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${SERVER_BASE}/databases/${DATABASE}/auditingPolicies`);
  });

  test("connection policy get and update hit the connectionPolicies endpoint", async () => {
    const policy = { name: POLICY, properties: { proxyPort: "1433" } };
    const { fetch, calls } = mockFetch((_url, _init, call) => (call === 1 ? json(policy) : json(policy, 201)));
    const client = createClient({ fetch });
    const ref = {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER,
      databaseName: DATABASE,
      connectionPolicyName: POLICY,
    };
    await expect(client.getDatabaseConnectionPolicy(ref)).resolves.toEqual(policy);
    await expect(client.createOrUpdateDatabaseConnectionPolicy(ref, policy)).resolves.toEqual(policy);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `${SERVER_BASE}/databases/${DATABASE}/connectionPolicies/${POLICY}`
    );
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const payload = { value: [{ name: POLICY }] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(payload)
    );
    const client = new SqlTableAuditingClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listServerAuditingPolicies(SUBSCRIPTION, RESOURCE_GROUP, SERVER)).resolves.toEqual(payload);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new SqlTableAuditingClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listDatabaseAuditingPolicies(SUBSCRIPTION, RESOURCE_GROUP, SERVER, DATABASE).catch(
      (err: unknown) => err
    );
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = createClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      traversal.getServerAuditingPolicy({
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: RESOURCE_GROUP,
        serverName: "..",
        tableAuditingPolicyName: POLICY,
      })
    ).rejects.toThrow("Invalid path parameter: serverName");

    const malformed = new SqlTableAuditingClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listServerAuditingPolicies(SUBSCRIPTION, RESOURCE_GROUP, SERVER)).rejects.toThrow(
      "Malformed JSON response"
    );

    expect(() => new SqlTableAuditingClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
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

  test("server list tool handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: POLICY }] }));
    const tools = createMcpTools(new SqlTableAuditingClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "server_table_auditing_policies_list_by_server");
    if (!tool) {
      throw new Error("server_table_auditing_policies_list_by_server tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"default\"}]}");
  });

  test("database get tool validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new SqlTableAuditingClient({ fetch }));
    const invalid = await server.callTool("database_table_auditing_policies_get", {
      subscriptionId: "",
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER,
      databaseName: DATABASE,
      tableAuditingPolicyName: POLICY,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("database_table_auditing_policies_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER,
      databaseName: DATABASE,
      tableAuditingPolicyName: POLICY,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("connection policy create tool forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: POLICY }, 201));
    const server = createMcpServer(new SqlTableAuditingClient({ fetch }));
    const result = await server.callTool("database_connection_policies_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER,
      databaseName: DATABASE,
      connectionPolicyName: POLICY,
      body: { properties: { proxyPort: "1433", state: "New" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { proxyPort: "1433", state: "New" } });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(8);
  });
});

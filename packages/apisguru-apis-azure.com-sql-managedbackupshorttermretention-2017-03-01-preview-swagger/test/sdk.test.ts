import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type ManagedBackupShortTermRetentionPolicy,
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

const SUBSCRIPTION = "00000000-1111-2222-3333-444444444444";
const DB_SCOPE = {
  subscriptionId: SUBSCRIPTION,
  resourceGroupName: "Default-SQL-SouthEastAsia",
  managedInstanceName: "testsvr",
  databaseName: "testdb",
};
const POLICY_SCOPE = { ...DB_SCOPE, policyName: "default" };
const POLICY: ManagedBackupShortTermRetentionPolicy = {
  id: `/subscriptions/${SUBSCRIPTION}/resourceGroups/Default-SQL-SouthEastAsia/providers/Microsoft.Sql/managedInstances/testsvr/databases/testdb/backupShortTermRetentionPolicies/default`,
  name: "default",
  type: "Microsoft.Sql/managedInstances/databases/backupShortTermRetentionPolicies",
  properties: { retentionDays: 14 },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/databases/{databaseName}/backupShortTermRetentionPolicies`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/databases/{databaseName}/backupShortTermRetentionPolicies/{policyName}`,
      `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/databases/{databaseName}/backupShortTermRetentionPolicies/{policyName}`,
      `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/databases/{databaseName}/backupShortTermRetentionPolicies/{policyName}`,
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listByDatabase expands the path and sends api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [POLICY] }));
    const client = new OrchidClient({ fetch });
    const result = await client.listByDatabase(DB_SCOPE);
    expect(result.value).toEqual([POLICY]);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/Default-SQL-SouthEastAsia/providers/Microsoft.Sql/managedInstances/testsvr/databases/testdb/backupShortTermRetentionPolicies`
    );
    expect(url.searchParams.get("api-version")).toBe("2017-03-01-preview");
  });

  test("get uses the client subscription id when the scope omits it", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY));
    const client = createClient({ fetch, subscriptionId: SUBSCRIPTION });
    const policy = await client.get({
      resourceGroupName: "rg",
      managedInstanceName: "mi",
      databaseName: "db",
      policyName: "default",
    });
    expect(policy.properties?.retentionDays).toBe(14);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toContain(`/subscriptions/${SUBSCRIPTION}/resourceGroups/rg/`);
    expect(url.pathname.endsWith("/backupShortTermRetentionPolicies/default")).toBe(true);
  });

  test("update sends a PATCH body and createOrUpdate sends a PUT body", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY));
    const client = new OrchidClient({ fetch });
    await client.update(POLICY_SCOPE, { properties: { retentionDays: 21 } });
    await client.createOrUpdate(POLICY_SCOPE, { properties: { retentionDays: 28 } });
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "PUT"]);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { retentionDays: 21 } });
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ properties: { retentionDays: 28 } });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(POLICY)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.get(POLICY_SCOPE)).resolves.toEqual(POLICY);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listByDatabase(DB_SCOPE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "forbidden" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.get(POLICY_SCOPE)).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listByDatabase(DB_SCOPE)).rejects.toThrow("Malformed JSON response");
  });

  test("accepts 202 long-running responses with an empty body", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    await expect(client.update(POLICY_SCOPE, { properties: { retentionDays: 7 } })).resolves.toBeUndefined();
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.get(POLICY_SCOPE, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects missing path parameters and cross-origin base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
    const scoped = new OrchidClient({ subscriptionId: SUBSCRIPTION });
    expect(() =>
      scoped.expandPath("/subscriptions/{subscriptionId}/databases/{databaseName}", {
        subscriptionId: SUBSCRIPTION,
      })
    ).toThrow("Missing required path parameter: databaseName");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/databases/{databaseName}/backupShortTermRetentionPolicies`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/databases/{databaseName}/backupShortTermRetentionPolicies/{policyName}`,
      `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/databases/{databaseName}/backupShortTermRetentionPolicies/{policyName}`,
      `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/databases/{databaseName}/backupShortTermRetentionPolicies/{policyName}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [POLICY], nextLink: "next" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find(
      (entry) => entry.name === "managed_backup_short_term_retention_policies_list_by_database"
    );
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler(DB_SCOPE);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ value: [POLICY], nextLink: "next" });
    expect(calls).toHaveLength(1);
  });

  test("get handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const name = "managed_backup_short_term_retention_policies_get";
    const invalid = await server.callTool(name, { resourceGroupName: "rg" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool(name, POLICY_SCOPE);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("update and create_or_update handlers forward the validated body", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const updated = await server.callTool("managed_backup_short_term_retention_policies_update", {
      ...POLICY_SCOPE,
      body: { properties: { retentionDays: 21 } },
    });
    const created = await server.callTool("managed_backup_short_term_retention_policies_create_or_update", {
      ...POLICY_SCOPE,
      body: { properties: { retentionDays: 35 } },
    });
    expect(updated.isError).toBeUndefined();
    expect(created.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "PUT"]);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ properties: { retentionDays: 35 } });
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});

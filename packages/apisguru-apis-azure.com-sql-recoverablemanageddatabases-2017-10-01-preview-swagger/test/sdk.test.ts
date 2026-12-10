import { describe, expect, test } from "bun:test";
import {
  ApiError,
  RecoverableManagedDatabasesClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type RecoverableManagedDatabase,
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

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "Test1";
const INSTANCE = "managedInstance";
const DATABASE = "testdb";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/recoverableDatabases`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/recoverableDatabases/{recoverableDatabaseName}`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("RecoverableManagedDatabasesClient", () => {
  test("listByInstance targets the management host with api-version and decodes JSON", async () => {
    const payload = {
      value: [
        {
          id: "/subscriptions/00000000-1111-2222-3333-444444444444/resourceGroups/Default-SQL-SouthEastAsia/providers/Microsoft.Sql/managedInstances/testsvr/recoverableDaatabases/testdb",
          name: "testdb",
          properties: { lastAvailableBackupDate: "2017-05-26T01:06:29.78Z" },
          type: "Microsoft.Sql/managedInstances/recoverableDaatabases",
        },
      ],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new RecoverableManagedDatabasesClient({ fetch, token: "secret-token" });
    const result = await client.listByInstance(SUBSCRIPTION, RESOURCE_GROUP, INSTANCE);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Sql/managedInstances/${INSTANCE}/recoverableDatabases`
    );
    expect(url.searchParams.get("api-version")).toBe("2017-10-01-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("get keeps the recoverable database name as a single path segment", async () => {
    const database: RecoverableManagedDatabase = {
      id: "db-id",
      name: DATABASE,
      type: "Microsoft.Sql/managedInstances/recoverableDatabases",
      properties: { lastAvailableBackupDate: "2017-05-26T01:06:29.78Z" },
    };
    const { fetch, calls } = mockFetch(() => json(database));
    const client = createClient({ fetch });
    const result = await client.get(SUBSCRIPTION, RESOURCE_GROUP, INSTANCE, DATABASE);
    expect(result).toEqual(database);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Sql/managedInstances/${INSTANCE}/recoverableDatabases/${DATABASE}`
    );
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const payload = { value: [] as RecoverableManagedDatabase[] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(payload)
    );
    const client = new RecoverableManagedDatabasesClient({
      fetch: flaky.fetch,
      baseDelayMs: 1,
      maxRetries: 2,
    });
    await expect(client.listByInstance(SUBSCRIPTION, RESOURCE_GROUP, INSTANCE)).resolves.toEqual(payload);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new RecoverableManagedDatabasesClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.get(SUBSCRIPTION, RESOURCE_GROUP, INSTANCE, DATABASE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new RecoverableManagedDatabasesClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.get(SUBSCRIPTION, "../secrets", INSTANCE, DATABASE)).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new RecoverableManagedDatabasesClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listByInstance(SUBSCRIPTION, RESOURCE_GROUP, INSTANCE)).rejects.toThrow(
      "Malformed JSON response"
    );

    expect(() => new RecoverableManagedDatabasesClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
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

  test("list_by_instance handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: DATABASE }] }));
    const tools = createMcpTools(new RecoverableManagedDatabasesClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "recoverable_managed_databases_list_by_instance");
    if (!tool) {
      throw new Error("list_by_instance tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      managedInstanceName: INSTANCE,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"testdb\"}]}");
  });

  test("get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new RecoverableManagedDatabasesClient({ fetch }));
    const invalid = await server.callTool("recoverable_managed_databases_get", {
      subscriptionId: "",
      resourceGroupName: RESOURCE_GROUP,
      managedInstanceName: INSTANCE,
      recoverableDatabaseName: DATABASE,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("recoverable_managed_databases_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      managedInstanceName: INSTANCE,
      recoverableDatabaseName: DATABASE,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools fail and the catalogue lists every tool", async () => {
    const server = createMcpServer(new RecoverableManagedDatabasesClient({ fetch: mockFetch(() => json({})).fetch }));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});

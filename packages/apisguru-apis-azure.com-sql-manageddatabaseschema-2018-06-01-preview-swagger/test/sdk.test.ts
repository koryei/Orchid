import { describe, expect, test } from "bun:test";
import {
  ApiError,
  COLUMN_DATA_TYPES,
  SDK_ENDPOINTS,
  SqlManagedDatabaseSchemaClient,
  createClient,
  type DatabaseColumn,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, describeColumn } from "../src/mcp";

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

const HOST = "https://management.azure.com";
const SCOPE = {
  subscriptionId: "00000000-1111-2222-3333-444444444444",
  resourceGroupName: "myRG",
  managedInstanceName: "myManagedInstanceName",
  databaseName: "myDatabase",
} as const;
const DATABASE_PATH =
  "/subscriptions/00000000-1111-2222-3333-444444444444/resourceGroups/myRG/providers/Microsoft.Sql/managedInstances/myManagedInstanceName/databases/myDatabase";
const SPEC_DATABASE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/databases/{databaseName}";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${SPEC_DATABASE_PATH}/schemas`,
      `GET ${SPEC_DATABASE_PATH}/schemas/{schemaName}`,
      `GET ${SPEC_DATABASE_PATH}/schemas/{schemaName}/tables`,
      `GET ${SPEC_DATABASE_PATH}/schemas/{schemaName}/tables/{tableName}`,
      `GET ${SPEC_DATABASE_PATH}/schemas/{schemaName}/tables/{tableName}/columns`,
      `GET ${SPEC_DATABASE_PATH}/schemas/{schemaName}/tables/{tableName}/columns/{columnName}`,
    ]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "ManagedDatabaseSchemas_ListByDatabase",
      "ManagedDatabaseSchemas_Get",
      "ManagedDatabaseTables_ListBySchema",
      "ManagedDatabaseTables_Get",
      "ManagedDatabaseColumns_ListByTable",
      "ManagedDatabaseColumns_Get",
    ]);
  });
});

describe("SqlManagedDatabaseSchemaClient", () => {
  test("listDatabaseSchemas targets the ARM path, sends auth and forwards $filter", async () => {
    const payload = {
      value: [{ id: `${DATABASE_PATH}/schemas/dbo`, name: "dbo", type: "Microsoft.Sql/managedInstances/databases/schemas" }],
      nextLink: "https://management.azure.com/next",
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new SqlManagedDatabaseSchemaClient({ fetch, token: "secret-token" });
    await expect(client.listDatabaseSchemas(SCOPE, { filter: "name eq 'dbo'" })).resolves.toEqual(payload);

    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe(HOST);
    expect(url.pathname).toBe(`${DATABASE_PATH}/schemas`);
    expect(url.searchParams.get("api-version")).toBe("2018-06-01-preview");
    expect(url.searchParams.get("$filter")).toBe("name eq 'dbo'");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("getDatabaseSchema encodes the schema name into the path", async () => {
    const payload = { id: `${DATABASE_PATH}/schemas/dbo`, name: "dbo" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    await expect(client.getDatabaseSchema({ ...SCOPE, schemaName: "dbo" })).resolves.toEqual(payload);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${DATABASE_PATH}/schemas/dbo`);
  });

  test("listDatabaseTables and getDatabaseTable hit the schema-scoped table paths", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ value: [{ name: "table1" }] }) : json({ name: "table1" })
    );
    const client = createClient({ fetch });
    await expect(client.listDatabaseTables({ ...SCOPE, schemaName: "dbo" })).resolves.toEqual({
      nextLink: undefined,
      value: [{ name: "table1" }],
    });
    await expect(client.getDatabaseTable({ ...SCOPE, schemaName: "dbo", tableName: "table1" })).resolves.toEqual({
      name: "table1",
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${DATABASE_PATH}/schemas/dbo/tables`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${DATABASE_PATH}/schemas/dbo/tables/table1`);
  });

  test("listDatabaseColumns and getDatabaseColumn return typed column resources", async () => {
    const column: DatabaseColumn = {
      id: `${DATABASE_PATH}/schemas/dbo/tables/table1/columns/col1`,
      name: "col1",
      properties: { columnType: "nvarchar" },
    };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ value: [column] }) : json(column)
    );
    const client = createClient({ fetch });
    const listed = await client.listDatabaseColumns({ ...SCOPE, schemaName: "dbo", tableName: "table1" });
    expect(listed.value?.[0]?.properties?.columnType).toBe("nvarchar");
    await expect(
      client.getDatabaseColumn({ ...SCOPE, schemaName: "dbo", tableName: "table1", columnName: "col1" })
    ).resolves.toEqual(column);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `${DATABASE_PATH}/schemas/dbo/tables/table1/columns/col1`
    );
    expect(describeColumn(column)).toBe("col1: nvarchar");
    expect(describeColumn({ name: "plain" })).toBe("plain");
    expect(COLUMN_DATA_TYPES).toContain("bit");
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new SqlManagedDatabaseSchemaClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listDatabaseSchemas(SCOPE)).resolves.toEqual({ nextLink: undefined, value: [] });
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ error: { code: "503" } }, 503));
    const failing = new SqlManagedDatabaseSchemaClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing
      .getDatabaseSchema({ ...SCOPE, schemaName: "dbo" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "503" } });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, CRLF injection, missing segments and cross-origin bases", async () => {
    const client = new SqlManagedDatabaseSchemaClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.buildUrl("/subscriptions/../secrets")).toThrow("Path traversal segment rejected");
    expect(() => client.buildUrl("/schemas", { $filter: "a\r\nHost: evil" })).toThrow("Invalid CRLF sequence");
    expect(() => new SqlManagedDatabaseSchemaClient({ baseUrl: "ftp://example.test" }).buildUrl("/schemas")).toThrow(
      "Unsupported protocol"
    );
    await expect(
      client.getDatabaseSchema({ ...SCOPE, schemaName: "" })
    ).rejects.toThrow("Missing required path parameter: schemaName");
    await expect(
      new SqlManagedDatabaseSchemaClient({
        fetch: mockFetch(() => new Response(null, { status: 500 })).fetch,
        maxRetries: 0,
      }).listDatabaseSchemas(SCOPE)
    ).rejects.toThrow("HTTP 500");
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

  test("managed_database_schemas_list_by_database handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "dbo" }] }));
    const tools = createMcpTools(new SqlManagedDatabaseSchemaClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "managed_database_schemas_list_by_database");
    if (!tool) {
      throw new Error("managed_database_schemas_list_by_database tool missing");
    }
    const result = await tool.handler(SCOPE);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"dbo\"}]}");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${DATABASE_PATH}/schemas`);
  });

  test("managed_database_columns_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json("unauthorized", 401));
    const server = createMcpServer(new SqlManagedDatabaseSchemaClient({ fetch }));
    const invalid = await server.callTool("managed_database_columns_get", { ...SCOPE, schemaName: "dbo" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("managed_database_columns_get", {
      ...SCOPE,
      schemaName: "dbo",
      tableName: "table1",
      columnName: "col1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("managed_database_tables_get forwards the table name and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "table1" }));
    const server = createMcpServer(new SqlManagedDatabaseSchemaClient({ fetch }));
    const result = await server.callTool("managed_database_tables_get", {
      ...SCOPE,
      schemaName: "dbo",
      tableName: "table1",
    });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${DATABASE_PATH}/schemas/dbo/tables/table1`);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});

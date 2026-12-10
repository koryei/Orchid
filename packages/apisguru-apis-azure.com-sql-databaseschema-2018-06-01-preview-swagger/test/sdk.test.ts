import { describe, expect, test } from "bun:test";
import {
  ApiError,
  COLUMNS_PATH,
  COLUMN_PATH,
  OrchidClient,
  SCHEMAS_PATH,
  SCHEMA_PATH,
  SDK_ENDPOINTS,
  TABLES_PATH,
  TABLE_PATH,
  createClient,
  type DatabaseColumn,
  type DatabaseColumnListResult,
  type DatabaseSchema,
  type DatabaseSchemaListResult,
  type DatabaseTable,
  type DatabaseTableListResult,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const BASE = "/subscriptions/00000000-1111-2222-3333-444444444444/resourceGroups/myRG";
const DB = `${BASE}/providers/Microsoft.Sql/servers/serverName/databases/myDatabase`;
const SCHEMAS = `${DB}/schemas`;
const SCHEMA = `${SCHEMAS}/dbo`;
const TABLES = `${SCHEMA}/tables`;
const TABLE = `${TABLES}/table1`;
const COLUMNS = `${TABLE}/columns`;
const COLUMN = `${COLUMNS}/column1`;

const SAMPLE_SCHEMA: DatabaseSchema = {
  id: SCHEMA,
  name: "dbo",
  type: "Microsoft.Sql/servers/databases/schemas",
};

const SAMPLE_TABLE: DatabaseTable = {
  id: TABLE,
  name: "table1",
  type: "Microsoft.Sql/servers/databases/schemas/tables",
};

const SAMPLE_COLUMN: DatabaseColumn = {
  id: COLUMN,
  name: "column1",
  type: "Microsoft.Sql/servers/databases/schemas/tables/columns",
  properties: { columnType: "bit" },
};

const SAMPLE_SCHEMAS_PAGE: DatabaseSchemaListResult = {
  value: [SAMPLE_SCHEMA],
  nextLink: "https://management.azure.com/next",
};
const SAMPLE_TABLES_PAGE: DatabaseTableListResult = { value: [SAMPLE_TABLE] };
const SAMPLE_COLUMNS_PAGE: DatabaseColumnListResult = { value: [SAMPLE_COLUMN] };

const DATABASE_PARAMS = {
  resourceGroupName: "myRG",
  serverName: "serverName",
  databaseName: "myDatabase",
};

const SCHEMA_PARAMS = { ...DATABASE_PARAMS, schemaName: "dbo" };
const TABLE_PARAMS = { ...SCHEMA_PARAMS, tableName: "table1" };
const COLUMN_PARAMS = { ...TABLE_PARAMS, columnName: "column1" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET ${SCHEMAS_PATH}`,
      `GET ${SCHEMA_PATH}`,
      `GET ${TABLES_PATH}`,
      `GET ${TABLE_PATH}`,
      `GET ${COLUMNS_PATH}`,
      `GET ${COLUMN_PATH}`,
    ]);
    expect(SDK_ENDPOINTS.map((e) => e.operationId)).toEqual([
      "DatabaseSchemas_ListByDatabase",
      "DatabaseSchemas_Get",
      "DatabaseTables_ListBySchema",
      "DatabaseTables_Get",
      "DatabaseColumns_ListByTable",
      "DatabaseColumns_Get",
    ]);
  });
});

describe("OrchidClient", () => {
  test("databaseSchemasListByDatabase decodes the paged payload and forwards $filter", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_SCHEMAS_PAGE));
    const client = new OrchidClient({
      fetch,
      subscriptionId: "00000000-1111-2222-3333-444444444444",
      accessToken: "token-abc",
    });
    const page = await client.databaseSchemasListByDatabase({
      ...DATABASE_PARAMS,
      filter: "name eq 'dbo'",
    });
    expect(page).toEqual(SAMPLE_SCHEMAS_PAGE);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(SCHEMAS);
    expect(url.searchParams.get("$filter")).toBe("name eq 'dbo'");
    expect(url.searchParams.get("api-version")).toBe("2018-06-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
  });

  test("databaseSchemasGet returns one schema and encodes path segments", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_SCHEMA));
    const client = createClient({ fetch, subscriptionId: "subid", baseUrl: "https://example.test/" });
    const schema = await client.databaseSchemasGet({
      ...DATABASE_PARAMS,
      resourceGroupName: "my RG",
      schemaName: "dbo",
    });
    expect(schema).toEqual(SAMPLE_SCHEMA);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(
      "/subscriptions/subid/resourceGroups/my%20RG/providers/Microsoft.Sql/servers/serverName/databases/myDatabase/schemas/dbo"
    );
    expect(url.searchParams.get("$filter")).toBeNull();
  });

  test("databaseTablesListBySchema and databaseTablesGet hit the table paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/tables") ? json(SAMPLE_TABLES_PAGE) : json(SAMPLE_TABLE)
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const page = await client.databaseTablesListBySchema({ ...SCHEMA_PARAMS, filter: "x eq 1" });
    const table = await client.databaseTablesGet(TABLE_PARAMS);
    expect(page).toEqual(SAMPLE_TABLES_PAGE);
    expect(table).toEqual(SAMPLE_TABLE);
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/schemas/dbo/tables")).toBe(true);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$filter")).toBe("x eq 1");
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith("/tables/table1")).toBe(true);
  });

  test("databaseColumnsListByTable and databaseColumnsGet hit the column paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/columns") ? json(SAMPLE_COLUMNS_PAGE) : json(SAMPLE_COLUMN)
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid", apiVersion: "2020-01-01" });
    const page = await client.databaseColumnsListByTable(TABLE_PARAMS);
    const column = await client.databaseColumnsGet(COLUMN_PARAMS);
    expect(page).toEqual(SAMPLE_COLUMNS_PAGE);
    expect(column).toEqual(SAMPLE_COLUMN);
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/tables/table1/columns")).toBe(true);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2020-01-01");
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith("/columns/column1")).toBe(true);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json(SAMPLE_SCHEMAS_PAGE)
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1, maxRetries: 2 });
    const page = await client.databaseSchemasListByDatabase(DATABASE_PARAMS);
    expect(page).toEqual(SAMPLE_SCHEMAS_PAGE);
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting retries on 503", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1, maxRetries: 1 });
    const error = await client.databaseSchemasGet(SCHEMA_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", maxRetries: 3 });
    await expect(client.databaseSchemasListByDatabase(DATABASE_PARAMS)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", maxRetries: 0 });
    await expect(client.databaseTablesGet(TABLE_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsupported protocols, path traversal and CRLF header injection", async () => {
    const proto = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: "subid" });
    expect(() => proto.buildUrl("/schemas")).toThrow("Unsupported protocol");

    const traversal = new OrchidClient({ subscriptionId: "subid" });
    expect(() =>
      traversal.resolvePath(SCHEMA_PATH, {
        subscriptionId: "subid",
        resourceGroupName: "../evil",
        serverName: "serverName",
        databaseName: "myDatabase",
        schemaName: "dbo",
      })
    ).toThrow("Unsafe path parameter");

    const { fetch } = mockFetch(() => json(SAMPLE_SCHEMAS_PAGE));
    const injected = new OrchidClient({
      fetch,
      subscriptionId: "subid",
      headers: { "X-Test": "value\r\nX-Evil: 1" },
      maxRetries: 0,
    });
    await expect(injected.databaseSchemasListByDatabase(DATABASE_PARAMS)).rejects.toThrow(
      "Invalid CRLF sequence"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("database_schemas_list_by_database handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(SAMPLE_SCHEMAS_PAGE));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const tool = tools.find((entry) => entry.name === "database_schemas_list_by_database");
    if (!tool) {
      throw new Error("database_schemas_list_by_database tool missing");
    }
    const result = await tool.handler(DATABASE_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(SAMPLE_SCHEMAS_PAGE);
  });

  test("database_columns_get handler returns the column payload", async () => {
    const { fetch } = mockFetch(() => json(SAMPLE_COLUMN));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const result = await server.callTool("database_columns_get", COLUMN_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(SAMPLE_COLUMN);
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const invalid = await server.callTool("database_schemas_get", {
      ...SCHEMA_PARAMS,
      resourceGroupName: "",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("database_schemas_get", SCHEMA_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json(SAMPLE_SCHEMAS_PAGE)).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});

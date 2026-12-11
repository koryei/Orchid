import { describe, expect, test } from "bun:test";
import {
  ApiError,
  CatalogClient,
  SDK_ENDPOINTS,
  createClient,
  type CatalogSecretParameters,
  type FetchLike,
  type USqlDatabaseList,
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

const ACCOUNT = "adlacct";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /catalog/usql/databases",
      "GET /catalog/usql/databases/{databaseName}",
      "GET /catalog/usql/databases/{databaseName}/assemblies",
      "GET /catalog/usql/databases/{databaseName}/assemblies/{assemblyName}",
      "GET /catalog/usql/databases/{databaseName}/credentials",
      "GET /catalog/usql/databases/{databaseName}/credentials/{credentialName}",
      "GET /catalog/usql/databases/{databaseName}/externaldatasources",
      "GET /catalog/usql/databases/{databaseName}/externaldatasources/{externalDataSourceName}",
      "GET /catalog/usql/databases/{databaseName}/schemas",
      "GET /catalog/usql/databases/{databaseName}/schemas/{schemaName}",
      "GET /catalog/usql/databases/{databaseName}/schemas/{schemaName}/procedures",
      "GET /catalog/usql/databases/{databaseName}/schemas/{schemaName}/procedures/{procedureName}",
      "GET /catalog/usql/databases/{databaseName}/schemas/{schemaName}/tables",
      "GET /catalog/usql/databases/{databaseName}/schemas/{schemaName}/tables/{tableName}",
      "GET /catalog/usql/databases/{databaseName}/schemas/{schemaName}/tables/{tableName}/partitions",
      "GET /catalog/usql/databases/{databaseName}/schemas/{schemaName}/tables/{tableName}/partitions/{partitionName}",
      "GET /catalog/usql/databases/{databaseName}/schemas/{schemaName}/tables/{tableName}/statistics",
      "GET /catalog/usql/databases/{databaseName}/schemas/{schemaName}/tables/{tableName}/statistics/{statisticsName}",
      "GET /catalog/usql/databases/{databaseName}/schemas/{schemaName}/tabletypes",
      "GET /catalog/usql/databases/{databaseName}/schemas/{schemaName}/tabletypes/{tableTypeName}",
      "GET /catalog/usql/databases/{databaseName}/schemas/{schemaName}/tablevaluedfunctions",
      "GET /catalog/usql/databases/{databaseName}/schemas/{schemaName}/tablevaluedfunctions/{tableValuedFunctionName}",
      "GET /catalog/usql/databases/{databaseName}/schemas/{schemaName}/types",
      "GET /catalog/usql/databases/{databaseName}/schemas/{schemaName}/views",
      "GET /catalog/usql/databases/{databaseName}/schemas/{schemaName}/views/{viewName}",
      "DELETE /catalog/usql/databases/{databaseName}/secrets",
      "DELETE /catalog/usql/databases/{databaseName}/secrets/{secretName}",
      "GET /catalog/usql/databases/{databaseName}/secrets/{secretName}",
      "PATCH /catalog/usql/databases/{databaseName}/secrets/{secretName}",
      "PUT /catalog/usql/databases/{databaseName}/secrets/{secretName}",
    ]);
    expect(SDK_ENDPOINTS).toHaveLength(30);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("CatalogClient", () => {
  test("listDatabases targets the account host with api-version and OData params", async () => {
    const payload: USqlDatabaseList = { value: [{ databaseName: "master" }], count: 1, nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new CatalogClient({ fetch, accountName: ACCOUNT, token: "secret-token" });
    const result = await client.listDatabases({ filter: "name eq 'master'", top: 5, skip: 2, count: true });
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe(`https://${ACCOUNT}.azuredatalakeanalytics.net`);
    expect(url.pathname).toBe("/catalog/usql/databases");
    expect(url.searchParams.get("api-version")).toBe("2015-10-01-preview");
    expect(url.searchParams.get("$filter")).toBe("name eq 'master'");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$skip")).toBe("2");
    expect(url.searchParams.get("$count")).toBe("true");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("getDatabase and listTables fill path templates and forward paging params", async () => {
    const { fetch, calls } = mockFetch(() => json({ databaseName: "master" }));
    const client = createClient({ fetch, accountName: ACCOUNT });
    await client.getDatabase("master");
    await client.listTables("master", "dbo", { select: "name", orderby: "name desc" });
    const first = new URL(calls[0]?.url ?? "");
    expect(first.pathname).toBe("/catalog/usql/databases/master");
    expect(first.searchParams.get("api-version")).toBe("2015-10-01-preview");
    const second = new URL(calls[1]?.url ?? "");
    expect(second.pathname).toBe("/catalog/usql/databases/master/schemas/dbo/tables");
    expect(second.searchParams.get("$select")).toBe("name");
    expect(second.searchParams.get("$orderby")).toBe("name desc");
  });

  test("deep table partition and statistics routes resolve to the full path", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "value" }));
    const client = new CatalogClient({ fetch, accountName: ACCOUNT });
    await client.getTablePartition("db1", "dbo", "t1", "p1");
    await client.listTableStatistics("db1", "dbo", "t1", { top: 3 });
    await client.getTableStatistic("db1", "dbo", "t1", "s1");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/catalog/usql/databases/db1/schemas/dbo/tables/t1/partitions/p1"
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/catalog/usql/databases/db1/schemas/dbo/tables/t1/statistics"
    );
    expect(new URL(calls[1]?.url ?? "").searchParams.get("$top")).toBe("3");
    expect(new URL(calls[2]?.url ?? "").pathname).toBe(
      "/catalog/usql/databases/db1/schemas/dbo/tables/t1/statistics/s1"
    );
  });

  test("secret writes send JSON bodies for PUT/PATCH and deletes resolve", async () => {
    const body: CatalogSecretParameters = { password: "pw", uri: "host:443" };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call <= 2 ? json(body) : new Response(null, { status: 200 })
    );
    const client = new CatalogClient({ fetch, accountName: ACCOUNT });
    expect(await client.createSecret("db1", "s1", body)).toEqual(body);
    expect(await client.updateSecret("db1", "s1", body)).toEqual(body);
    await client.deleteSecret("db1", "s1");
    await client.deleteAllSecrets("db1");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE", "DELETE"]);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
    expect(new URL(calls[3]?.url ?? "").pathname).toBe("/catalog/usql/databases/db1/secrets");
  });

  test("getSecret decodes the secret payload with creationTime", async () => {
    const secret = {
      secretName: "s1",
      databaseName: "db1",
      creationTime: "2024-01-01T00:00:00Z",
      uri: "host:443",
    };
    const { fetch } = mockFetch(() => json(secret));
    const client = new CatalogClient({ fetch, accountName: ACCOUNT });
    await expect(client.getSecret("db1", "s1")).resolves.toEqual(secret);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const views = { value: [{ viewName: "v1" }] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(views)
    );
    const client = new CatalogClient({
      fetch: flaky.fetch,
      accountName: ACCOUNT,
      baseDelayMs: 1,
      maxRetries: 2,
    });
    await expect(client.listViews("db1", "dbo")).resolves.toEqual(views);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new CatalogClient({
      fetch: down.fetch,
      accountName: ACCOUNT,
      baseDelayMs: 1,
      maxRetries: 1,
    });
    const error = await failing.listSchemas("db1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
      expect(error.message).toBe("HTTP 503 for GET /catalog/usql/databases/db1/schemas");
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, missing params, malformed JSON and unsafe URLs", async () => {
    const traversal = new CatalogClient({ fetch: mockFetch(() => json({})).fetch, accountName: ACCOUNT });
    expect(() => traversal.getDatabase("..")).toThrow("Path traversal segment rejected");
    expect(() => traversal.getDatabase("")).toThrow("Missing path parameter: databaseName");

    const malformed = new CatalogClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      accountName: ACCOUNT,
      maxRetries: 0,
    });
    await expect(malformed.listDatabases()).rejects.toThrow("Malformed JSON response");

    expect(() => new CatalogClient({ baseUrl: "ftp://example.test" })).toThrow("Unsupported protocol");

    expect(
      () =>
        new CatalogClient({
          headers: { "X-Test": "a\r\nb" },
          fetch: mockFetch(() => json({})).fetch,
          accountName: ACCOUNT,
        })
    ).toThrow("Invalid CRLF sequence in header value");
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

  test("catalog_list_databases handler executes the SDK call with OData params", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ databaseName: "master" }] }));
    const tools = createMcpTools(new CatalogClient({ fetch, accountName: ACCOUNT }));
    const tool = tools.find((entry) => entry.name === "catalog_list_databases");
    if (!tool) {
      throw new Error("catalog_list_databases tool missing");
    }
    const result = await tool.handler({ top: 1 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"databaseName":"master"}]}');
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$top")).toBe("1");
  });

  test("catalog_get_table validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new CatalogClient({ fetch, accountName: ACCOUNT }));
    const invalid = await server.callTool("catalog_get_table", {
      databaseName: "",
      schemaName: "dbo",
      tableName: "t1",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("catalog_get_table", {
      databaseName: "db1",
      schemaName: "dbo",
      tableName: "t1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("catalog_create_secret forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ secretName: "s1" }));
    const server = createMcpServer(new CatalogClient({ fetch, accountName: ACCOUNT }));
    const result = await server.callTool("catalog_create_secret", {
      databaseName: "db1",
      secretName: "s1",
      body: { password: "pw", uri: "host:443" },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ password: "pw", uri: "host:443" });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(30);
  });

  test("catalog_delete_secret handler resolves to a null text payload", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new CatalogClient({ fetch, accountName: ACCOUNT }));
    const result = await server.callTool("catalog_delete_secret", { databaseName: "db1", secretName: "s1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/catalog/usql/databases/db1/secrets/s1");
  });
});

import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  ACL_LIST,
  DATABASE,
  DATABASE_LIST,
  DATABASE_NAME,
  DATABASE_PATH,
  DATABASES_PATH,
  PARTITION_NAME,
  PRINCIPAL_ID,
  SCHEMA_LIST,
  SCHEMA_NAME,
  SCHEMA_PATH,
  TABLE_LIST,
  TABLE_NAME,
  TABLE_PARTITION_PATH,
  TABLE_PATH,
  TABLE_PREVIEW,
  TABLE_STATISTICS_ITEM_PATH,
  TABLE_STATISTICS_PATH,
} from "./fixtures";

interface Recorded {
  url: URL;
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
    const body = typeof init?.body === "string" ? init.body : null;
    calls.push({ url, method: init?.method ?? "GET", headers, body });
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

const DB = "/catalog/usql/databases/{databaseName}";
const SCHEMA = `${DB}/schemas/{schemaName}`;
const TABLE = `${SCHEMA}/tables/{tableName}`;

const EXPECTED_ENDPOINTS = [
  "GET /catalog/usql/acl",
  `GET ${DATABASES_PATH}`,
  `GET ${DB}`,
  `GET ${DB}/acl`,
  `GET ${DB}/assemblies`,
  `GET ${DB}/assemblies/{assemblyName}`,
  `GET ${DB}/credentials`,
  `GET ${DB}/credentials/{credentialName}`,
  `PATCH ${DB}/credentials/{credentialName}`,
  `POST ${DB}/credentials/{credentialName}`,
  `PUT ${DB}/credentials/{credentialName}`,
  `GET ${DB}/externaldatasources`,
  `GET ${DB}/externaldatasources/{externalDataSourceName}`,
  `GET ${DB}/schemas`,
  `GET ${SCHEMA}`,
  `GET ${SCHEMA}/packages`,
  `GET ${SCHEMA}/packages/{packageName}`,
  `GET ${SCHEMA}/procedures`,
  `GET ${SCHEMA}/procedures/{procedureName}`,
  `GET ${SCHEMA}/statistics`,
  `GET ${SCHEMA}/tables`,
  `GET ${TABLE}`,
  `GET ${TABLE}/partitions`,
  `GET ${TABLE}/partitions/{partitionName}`,
  `GET ${TABLE}/partitions/{partitionName}/previewrows`,
  `GET ${TABLE}/previewrows`,
  `GET ${TABLE}/statistics`,
  `GET ${TABLE}/statistics/{statisticsName}`,
  `GET ${TABLE}/tablefragments`,
  `GET ${SCHEMA}/tabletypes`,
  `GET ${SCHEMA}/tabletypes/{tableTypeName}`,
  `GET ${SCHEMA}/tablevaluedfunctions`,
  `GET ${SCHEMA}/tablevaluedfunctions/{tableValuedFunctionName}`,
  `GET ${SCHEMA}/types`,
  `GET ${SCHEMA}/views`,
  `GET ${SCHEMA}/views/{viewName}`,
  `DELETE ${DB}/secrets`,
  `DELETE ${DB}/secrets/{secretName}`,
  `GET ${DB}/secrets/{secretName}`,
  `PATCH ${DB}/secrets/{secretName}`,
  `PUT ${DB}/secrets/{secretName}`,
  `GET ${DB}/statistics`,
  `GET ${DB}/tables`,
  `GET ${DB}/tablevaluedfunctions`,
  `GET ${DB}/views`,
  "POST /catalog/usql/acl",
  "POST /catalog/usql/acl",
  `POST ${DB}/acl`,
  `POST ${DB}/acl`,
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual(EXPECTED_ENDPOINTS);
  });

  test("declares unique operationIds", () => {
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("catalogListDatabases sends paging query, api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(DATABASE_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.catalogListDatabases({ top: 10, skip: 5, filter: "name eq 'a'" });
    expect(result).toEqual(DATABASE_LIST);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.url.origin).toBe("https://azure.local");
    expect(call?.url.pathname).toBe(DATABASES_PATH);
    expect(call?.url.searchParams.get("api-version")).toBe("2016-11-01");
    expect(call?.url.searchParams.get("$top")).toBe("10");
    expect(call?.url.searchParams.get("$skip")).toBe("5");
    expect(call?.url.searchParams.get("$filter")).toBe("name eq 'a'");
    expect(call?.method).toBe("GET");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("catalogGetDatabase interpolates path parameters and resolves the token lazily", async () => {
    const { fetch, calls } = mockFetch(() => json(DATABASE));
    let refreshes = 0;
    const client = createClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    const result = await client.catalogGetDatabase("master db");
    expect(result).toEqual(DATABASE);
    expect(calls[0]?.url.pathname).toBe("/catalog/usql/databases/master%20db");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(refreshes).toBe(1);
  });

  test("catalogListSchemas and catalogListTables hit their nested paths with basic switch", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/tables") ? json(TABLE_LIST) : json(SCHEMA_LIST)
    );
    const client = new OrchidClient({ fetch });
    const schemas = await client.catalogListSchemas(DATABASE_NAME);
    const tables = await client.catalogListTables(DATABASE_NAME, SCHEMA_NAME, { top: 1, basic: true });
    expect(schemas).toEqual(SCHEMA_LIST);
    expect(tables).toEqual(TABLE_LIST);
    expect(calls[0]?.url.pathname).toBe(`${DATABASE_PATH}/schemas`);
    expect(calls[1]?.url.pathname).toBe(`${SCHEMA_PATH}/tables`);
    expect(calls[1]?.url.searchParams.get("$top")).toBe("1");
    expect(calls[1]?.url.searchParams.get("basic")).toBe("true");
  });

  test("catalogPreviewTablePartition forwards maxRows and maxColumns", async () => {
    const { fetch, calls } = mockFetch(() => json(TABLE_PREVIEW));
    const client = new OrchidClient({ fetch });
    const result = await client.catalogPreviewTablePartition(
      DATABASE_NAME,
      SCHEMA_NAME,
      TABLE_NAME,
      PARTITION_NAME,
      { maxRows: 5, maxColumns: 2 }
    );
    expect(result).toEqual(TABLE_PREVIEW);
    expect(calls[0]?.url.pathname).toBe(`${TABLE_PARTITION_PATH}/previewrows`);
    expect(calls[0]?.url.searchParams.get("maxRows")).toBe("5");
    expect(calls[0]?.url.searchParams.get("maxColumns")).toBe("2");
  });

  test("catalogGetTableStatistic targets the statistics item path", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ statisticsName: "test_statistics", tableName: TABLE_NAME })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.catalogGetTableStatistic(DATABASE_NAME, SCHEMA_NAME, TABLE_NAME, "test_statistics");
    expect(result.statisticsName).toBe("test_statistics");
    expect(calls[0]?.url.pathname).toBe(TABLE_STATISTICS_ITEM_PATH);
  });

  test("catalogGrantAcl POSTs the JSON body with op=GRANTACE", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await client.catalogGrantAcl({ aceType: "User", principalId: PRINCIPAL_ID, permission: "Use" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.pathname).toBe("/catalog/usql/acl");
    expect(calls[0]?.url.searchParams.get("op")).toBe("GRANTACE");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      aceType: "User",
      principalId: PRINCIPAL_ID,
      permission: "Use",
    });
  });

  test("catalogDeleteCredential sends the cascade query and optional password body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await client.catalogDeleteCredential(DATABASE_NAME, "cred", { password: "p" }, true);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.pathname).toBe(`${DATABASE_PATH}/credentials/cred`);
    expect(calls[0]?.url.searchParams.get("cascade")).toBe("true");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ password: "p" });
  });

  test("catalogListAcls returns the ACL list", async () => {
    const { fetch, calls } = mockFetch(() => json(ACL_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.catalogListAcls({ count: true });
    expect(result.value?.[0]?.aceType).toBe("User");
    expect(calls[0]?.url.pathname).toBe("/catalog/usql/acl");
    expect(calls[0]?.url.searchParams.get("$count")).toBe("true");
  });

  test("catalogListTableFragments and catalogListTableStatistics share the table path", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/tablefragments")
        ? json({ value: [{ fragmentId: "frag", rowCount: 1 }] })
        : json({ value: [{ statisticsName: "s" }] })
    );
    const client = new OrchidClient({ fetch });
    const fragments = await client.catalogListTableFragments(DATABASE_NAME, SCHEMA_NAME, TABLE_NAME);
    const statistics = await client.catalogListTableStatistics(DATABASE_NAME, SCHEMA_NAME, TABLE_NAME);
    expect(fragments.value?.[0]?.fragmentId).toBe("frag");
    expect(statistics.value?.[0]?.statisticsName).toBe("s");
    expect(calls[0]?.url.pathname).toBe(`${TABLE_PATH}/tablefragments`);
    expect(calls[1]?.url.pathname).toBe(TABLE_STATISTICS_PATH);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ code: "TooManyRequests", message: "slow down" }, 429, { "Retry-After": "0" })
        : json(DATABASE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.catalogGetDatabase(DATABASE_NAME)).resolves.toEqual(DATABASE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.catalogGetDatabase(DATABASE_NAME).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.catalogGetDatabase(DATABASE_NAME)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.catalogGetDatabase(DATABASE_NAME)).rejects.toThrow("Malformed JSON response");
  });

  test("returns undefined for a 200 response with an empty body", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(client.catalogDeleteAllSecrets(DATABASE_NAME)).resolves.toBeUndefined();
  });

  test("blocks path traversal in path parameters", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl("/catalog/usql/databases/{databaseName}", { databaseName: "../other" })
    ).toThrow("Unsafe path parameter");
  });

  test("rejects a missing path parameter and non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/catalog/usql/databases/{databaseName}")).toThrow("Unsupported protocol");
    const httpClient = new OrchidClient();
    expect(() => httpClient.buildUrl("/catalog/usql/databases/{databaseName}")).toThrow(
      "Missing required path parameter"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.catalogGetDatabase(DATABASE_NAME, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(EXPECTED_ENDPOINTS);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("catalog_list_databases handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(DATABASE_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "catalog_list_databases");
    if (!tool) {
      throw new Error("catalog_list_databases tool missing");
    }
    const result = await tool.handler({ top: 3 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(DATABASE_LIST));
  });

  test("catalog_get_database validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("catalog_get_database", { databaseName: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("catalog_get_database", { databaseName: DATABASE_NAME });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("catalog_grant_acl_to_database forwards the ACL body and database path", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("catalog_grant_acl_to_database", {
      databaseName: DATABASE_NAME,
      aceType: "User",
      principalId: PRINCIPAL_ID,
      permission: "All",
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.url.pathname).toBe(`${DATABASE_PATH}/acl`);
    expect(calls[0]?.url.searchParams.get("op")).toBe("GRANTACE");
    expect(calls[0]?.method).toBe("POST");
  });

  test("catalog_create_secret forwards the password body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("catalog_create_secret", {
      databaseName: DATABASE_NAME,
      secretName: "s1",
      password: "pw",
      uri: "host:8000",
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.url.pathname).toBe(`${DATABASE_PATH}/secrets/s1`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ password: "pw", uri: "host:8000" });
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});

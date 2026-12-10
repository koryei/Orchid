import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  SqlDatabasesClient,
  createClient,
  type Database,
} from "../src/client.js";
import {
  CreateOrUpdateDatabaseInput,
  GetDatabaseInput,
  MCP_TOOLS,
  createCreateOrUpdateDatabaseTool,
  createGetDatabaseTool,
  createListByServerTool,
  createPauseDatabaseTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

const SAMPLE_DATABASE: Database = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Sql/servers/srv/databases/db1",
  kind: "v12.0,user",
  location: "Japan East",
  name: "db1",
  properties: {
    collation: "SQL_Latin1_General_CP1_CI_AS",
    containmentState: 2,
    creationDate: "2017-02-10T00:56:19.2Z",
    edition: "Basic",
    maxSizeBytes: "2147483648",
    requestedServiceObjectiveName: "Basic",
    serviceLevelObjective: "Basic",
    status: "Online",
  },
  type: "Microsoft.Sql/servers/databases",
};

const SCOPE = { subscriptionId: "sub", resourceGroupName: "rg", serverName: "srv" };

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function emptyResponse(status = 204): Response {
  return new Response(null, { status });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 11 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(11);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases",
      ),
    ).toBe(true);
    expect(
      keys.has(
        "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}",
      ),
    ).toBe(true);
    expect(
      keys.has(
        "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/pause",
      ),
    ).toBe(true);
    expect(
      keys.has(
        "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/resume",
      ),
    ).toBe(true);
  });

  test("MCP_TOOLS covers all 11 operations with schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(11);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.method.length).toBeGreaterThan(0);
      expect(tool.path.startsWith("/subscriptions/")).toBe(true);
    }
    expect(findTool("databases_get")?.method).toBe("GET");
    expect(findTool("databases_delete")?.method).toBe("DELETE");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("SqlDatabasesClient", () => {
  test("lists databases in a server and expands path/query parameters", async () => {
    const mock = makeFetch([jsonResponse({ value: [SAMPLE_DATABASE] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listByServer({ ...SCOPE, filter: "properties/edition eq 'System'" });

    expect(result.value.length).toBe(1);
    expect(result.value[0]?.name).toBe("db1");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Sql/servers/srv/databases",
    );
    expect(url.searchParams.get("api-version")).toBe("2014-04-01");
    expect(url.searchParams.get("$filter")).toBe("properties/edition eq 'System'");
  });

  test("gets a database with $expand query", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_DATABASE)]);
    const client = new SqlDatabasesClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const db = await client.getDatabase({ ...SCOPE, databaseName: "db1", expand: "serviceTierAdvisors" });

    expect(db.properties?.serviceLevelObjective).toBe("Basic");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toEndWith("/databases/db1");
    expect(url.searchParams.get("$expand")).toBe("serviceTierAdvisors");
  });

  test("creates a database with a JSON PUT body", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_DATABASE, 201)]);
    const client = createClient({ fetch: mock.fetch });
    const created = await client.createOrUpdateDatabase({
      ...SCOPE,
      databaseName: "db1",
      body: { location: "Japan East", properties: { edition: "Basic" } },
    });

    expect(created.name).toBe("db1");
    const call = mock.calls[0];
    expect(call?.method).toBe("PUT");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ location: "Japan East", properties: { edition: "Basic" } });
  });

  test("deletes a database and handles a 204 empty response", async () => {
    const mock = makeFetch([emptyResponse()]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.deleteDatabase({ ...SCOPE, databaseName: "db1" });

    expect(result).toBeUndefined();
    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("pauses and resumes a data warehouse with POST", async () => {
    const mock = makeFetch([jsonResponse({}), jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });
    await client.pauseDatabase({ ...SCOPE, databaseName: "dw1" });
    await client.resumeDatabase({ ...SCOPE, databaseName: "dw1" });

    expect(mock.calls.map((c) => c.method)).toEqual(["POST", "POST"]);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toEndWith("/databases/dw1/pause");
    expect(new URL(mock.calls[1]?.url ?? "").pathname).toEndWith("/databases/dw1/resume");
  });

  test("reads databases inside elastic and recommended elastic pools", async () => {
    const mock = makeFetch([
      jsonResponse({ value: [SAMPLE_DATABASE] }),
      jsonResponse(SAMPLE_DATABASE),
      jsonResponse({ value: [] }),
      jsonResponse(SAMPLE_DATABASE),
    ]);
    const client = createClient({ fetch: mock.fetch });
    await client.listByElasticPool({ ...SCOPE, elasticPoolName: "pool1" });
    await client.getByElasticPool({ ...SCOPE, elasticPoolName: "pool1", databaseName: "db1" });
    await client.listByRecommendedElasticPool({ ...SCOPE, recommendedElasticPoolName: "rec1" });
    await client.getByRecommendedElasticPool({ ...SCOPE, recommendedElasticPoolName: "rec1", databaseName: "db1" });

    const paths = mock.calls.map((c) => new URL(c.url).pathname);
    expect(paths[0]).toEndWith("/elasticPools/pool1/databases");
    expect(paths[1]).toEndWith("/elasticPools/pool1/databases/db1");
    expect(paths[2]).toEndWith("/recommendedElasticPools/rec1/databases");
    expect(paths[3]).toEndWith("/recommendedElasticPools/rec1/databases/db1");
  });

  test("retries a 429 response honoring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(SAMPLE_DATABASE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const db = await client.getDatabase({ ...SCOPE, databaseName: "db1" });

    expect(db.name).toBe("db1");
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 responses up to maxRetries", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(SAMPLE_DATABASE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const db = await client.getDatabase({ ...SCOPE, databaseName: "db1" });

    expect(db.properties?.edition).toBe("Basic");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getDatabase({ ...SCOPE, databaseName: "nope" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response carries malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getDatabase({ ...SCOPE, databaseName: "db1" })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a missing path parameter before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_DATABASE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getDatabase({ ...SCOPE, databaseName: "" })).rejects.toThrow(
      "Missing path parameter: databaseName",
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_DATABASE)]);
    const client = createClient({
      fetch: mock.fetch,
      headers: { "x-test": "value\r\nInjected: 1" },
    });

    await expect(client.getDatabase({ ...SCOPE, databaseName: "db1" })).rejects.toThrow(
      "Invalid CRLF sequence in header value",
    );
  });
});

describe("MCP tool handlers", () => {
  test("databases_get handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_DATABASE)]);
    const tool = createGetDatabaseTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ ...SCOPE, databaseName: "db1" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.name).toBe("db1");
    expect(mock.calls.length).toBe(1);
  });

  test("databases_list_by_server handler returns the list payload", async () => {
    const mock = makeFetch([jsonResponse({ value: [SAMPLE_DATABASE] })]);
    const tool = createListByServerTool({ fetch: mock.fetch });
    const result = await tool.handler({ ...SCOPE });

    expect(result.value.length).toBe(1);
  });

  test("databases_create_or_update handler maps a strict Zod body onto the SDK", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_DATABASE, 201)]);
    const tool = createCreateOrUpdateDatabaseTool({ fetch: mock.fetch });
    await tool.handler({
      ...SCOPE,
      databaseName: "db1",
      body: { location: "Japan East", tags: { env: "test" }, properties: { edition: "Standard" } },
    });

    const call = mock.calls[0];
    expect(call?.method).toBe("PUT");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      location: "Japan East",
      tags: { env: "test" },
      properties: { edition: "Standard" },
    });
  });

  test("databases_pause handler issues a POST to the pause path", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const tool = createPauseDatabaseTool({ fetch: mock.fetch });
    await tool.handler({ ...SCOPE, databaseName: "dw1" });

    expect(mock.calls[0]?.method).toBe("POST");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toEndWith("/databases/dw1/pause");
  });

  test("schemas reject missing required fields and unknown properties", () => {
    expect(GetDatabaseInput.safeParse({ ...SCOPE }).success).toBe(false);
    expect(GetDatabaseInput.safeParse({ ...SCOPE, databaseName: "db1", unexpected: true }).success).toBe(false);
    expect(
      CreateOrUpdateDatabaseInput.safeParse({
        ...SCOPE,
        databaseName: "db1",
        body: { properties: { edition: "Basic" } },
      }).success,
    ).toBe(false);
    expect(
      CreateOrUpdateDatabaseInput.safeParse({
        ...SCOPE,
        databaseName: "db1",
        body: { location: "Japan East", properties: { edition: "Basic" } },
      }).success,
    ).toBe(true);
  });
});

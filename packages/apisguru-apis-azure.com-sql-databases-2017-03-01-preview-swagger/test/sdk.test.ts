import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type Database,
  type DatabaseListResult,
  type FetchLike,
  type ImportExportOperationResult,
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

const DATABASE: Database = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Sql/servers/srv/databases/testdb",
  name: "testdb",
  type: "Microsoft.Sql/servers/databases",
  location: "southeastasia",
  kind: "v12.0,user",
  properties: {
    collation: "SQL_Latin1_General_CP1_CI_AS",
    creationDate: "2017-06-07T04:41:33.937Z",
    currentServiceObjectiveName: "S0",
    databaseId: "6c764297-577b-470f-9af4-96d3d41e2ba3",
    defaultSecondaryLocation: "North Europe",
    maxSizeBytes: 268435456000,
    status: "Online",
  },
  sku: { name: "S0", tier: "Standard" },
};

const DATABASE_LIST: DatabaseListResult = {
  value: [DATABASE],
  nextLink: "https://management.azure.com/next-page",
};

const EXPORT_RESULT: ImportExportOperationResult = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Sql/servers/srv/databases/testdb/importExportOperationResults/9d9a",
  name: "9d9a794a-5cec-4f23-af70-d29511b522a4",
  properties: {
    blobUri: "https://test.blob.core.windows.net/test.bacpac",
    databaseName: "testdb",
    requestType: "Export",
    status: "Completed",
  },
};

const SCOPE = { subscriptionId: "sub", resourceGroupName: "rg", serverName: "srv" };
const SERVER_BASE = "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Sql/servers/srv";
const SERVER_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}";
const DATABASE_BASE = `${SERVER_BASE}/databases/testdb`;
const DATABASE_TEMPLATE = `${SERVER_TEMPLATE}/databases/{databaseName}`;

const EXPORT_DEFINITION = {
  administratorLogin: "admin",
  administratorLoginPassword: "example-password",
  storageKey: "example-storage-key",
  storageKeyType: "StorageAccessKey",
  storageUri: "https://test.blob.core.windows.net/test.bacpac",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      `GET ${SERVER_TEMPLATE}/databases`,
      `DELETE ${DATABASE_TEMPLATE}`,
      `GET ${DATABASE_TEMPLATE}`,
      `PATCH ${DATABASE_TEMPLATE}`,
      `PUT ${DATABASE_TEMPLATE}`,
      `POST ${DATABASE_TEMPLATE}/export`,
      `POST ${DATABASE_TEMPLATE}/pause`,
      `POST ${DATABASE_TEMPLATE}/resume`,
      `GET ${SERVER_TEMPLATE}/elasticPools/{elasticPoolName}/databases`,
    ]);
    expect(SDK_ENDPOINTS).toHaveLength(9);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("databasesListByServer hits the databases path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(DATABASE_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.databasesListByServer(SCOPE);
    expect(result).toEqual(DATABASE_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`${SERVER_BASE}/databases`);
    expect(url.searchParams.get("api-version")).toBe("2017-03-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("databasesListByElasticPool interpolates and encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(DATABASE_LIST));
    const client = createClient({ fetch });
    const result = await client.databasesListByElasticPool({
      ...SCOPE,
      subscriptionId: "sub id",
      elasticPoolName: "pool 1",
      apiVersion: "2017-03-01-preview",
    });
    expect(result).toEqual(DATABASE_LIST);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg/providers/Microsoft.Sql/servers/srv/elasticPools/pool%201/databases"
    );
    expect(url.searchParams.get("api-version")).toBe("2017-03-01-preview");
  });

  test("databasesGet sends the bearer token and returns a database", async () => {
    const { fetch, calls } = mockFetch(() => json(DATABASE));
    const client = new OrchidClient({ fetch, accessToken: "example-token" });
    const result = await client.databasesGet({ ...SCOPE, databaseName: "testdb" });
    expect(result).toEqual(DATABASE);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer example-token");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(DATABASE_BASE);
  });

  test("databasesCreateOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(DATABASE, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.databasesCreateOrUpdate({
      ...SCOPE,
      databaseName: "testdb",
      body: { location: "southeastasia", properties: { createMode: "Default" } },
    });
    expect(result.location).toBe("southeastasia");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "southeastasia",
      properties: { createMode: "Default" },
    });
  });

  test("databasesUpdate issues PATCH and databasesDelete issues DELETE", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ ...DATABASE, sku: { name: "S1", tier: "Standard" } })
        : new Response(null, { status: 200 })
    );
    const client = new OrchidClient({ fetch });
    const updated = await client.databasesUpdate({
      ...SCOPE,
      databaseName: "testdb",
      body: { sku: { name: "S1", tier: "Standard" } },
    });
    expect(updated.sku?.name).toBe("S1");
    expect(calls[0]?.method).toBe("PATCH");
    const deleted = await client.databasesDelete({ ...SCOPE, databaseName: "testdb" });
    expect(deleted).toBeUndefined();
    expect(calls[1]?.method).toBe("DELETE");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(DATABASE_BASE);
  });

  test("databasesExport posts the export definition", async () => {
    const { fetch, calls } = mockFetch(() => json(EXPORT_RESULT));
    const client = new OrchidClient({ fetch });
    const result = await client.databasesExport({
      ...SCOPE,
      databaseName: "testdb",
      body: EXPORT_DEFINITION,
    });
    expect(result.properties?.requestType).toBe("Export");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${DATABASE_BASE}/export`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(EXPORT_DEFINITION);
  });

  test("databasesPause and databasesResume post to their sub-paths", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      json({ ...DATABASE, properties: { status: call === 1 ? "Paused" : "Online" } })
    );
    const client = new OrchidClient({ fetch });
    const paused = await client.databasesPause({ ...SCOPE, databaseName: "testdb" });
    expect(paused.properties?.status).toBe("Paused");
    const resumed = await client.databasesResume({ ...SCOPE, databaseName: "testdb" });
    expect(resumed.properties?.status).toBe("Online");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${DATABASE_BASE}/pause`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${DATABASE_BASE}/resume`);
    expect(calls[1]?.method).toBe("POST");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(DATABASE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.databasesGet({ ...SCOPE, databaseName: "testdb" })).resolves.toEqual(DATABASE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.databasesListByServer(SCOPE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 404, message: "not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.databasesGet({ ...SCOPE, databaseName: "testdb" })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.databasesListByServer(SCOPE)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl(`${SERVER_BASE}/databases`)).toThrow("Unsupported protocol");
    expect(() =>
      client.databasesGet({
        subscriptionId: "sub",
        resourceGroupName: "rg",
        serverName: "",
        databaseName: "db",
      })
    ).toThrow("Missing required path parameter");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.databasesListByServer(SCOPE, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(9);
    expect(keys).toContain(`GET ${SERVER_TEMPLATE}/databases`);
    expect(keys).toContain(`PATCH ${DATABASE_TEMPLATE}`);
    expect(keys).toContain(`GET ${SERVER_TEMPLATE}/elasticPools/{elasticPoolName}/databases`);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("databases_list_by_server handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(DATABASE_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "databases_list_by_server");
    if (!tool) {
      throw new Error("databases_list_by_server tool missing");
    }
    const result = await tool.handler(SCOPE);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(DATABASE_LIST));
  });

  test("databases_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("databases_get", { subscriptionId: "sub" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("databases_get", { ...SCOPE, databaseName: "testdb" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("create_or_update handler forwards the typed body", async () => {
    const { fetch, calls } = mockFetch(() => json(DATABASE, 200));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "databases_create_or_update");
    if (!tool) {
      throw new Error("databases_create_or_update tool missing");
    }
    const result = await tool.handler({
      ...SCOPE,
      databaseName: "testdb",
      body: { location: "southeastasia" },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "southeastasia" });
  });

  test("delete handler serializes the empty result and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("databases_delete", { ...SCOPE, databaseName: "testdb" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(9);
  });

  test("export handler rejects an invalid export definition", async () => {
    const { fetch } = mockFetch(() => json(EXPORT_RESULT));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("databases_export", {
      ...SCOPE,
      databaseName: "testdb",
      body: { administratorLogin: "admin" },
    });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const ok = await server.callTool("databases_export", {
      ...SCOPE,
      databaseName: "testdb",
      body: EXPORT_DEFINITION,
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(EXPORT_RESULT));
  });
});

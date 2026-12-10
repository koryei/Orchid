import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type DatabaseListResult,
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

const SUB = "00000000-0000-0000-0000-000000000000";
const RG = "Default-SQL-SouthEastAsia";
const SERVER = "testsvr";
const DB = "testdb";
const SERVER_PREFIX = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Sql/servers/${SERVER}`;
const SERVER_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}";

describe("SDK endpoint manifest", () => {
  test("covers all 12 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(12);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
      expect(["GET", "PUT", "POST", "PATCH", "DELETE"]).toContain(endpoint.method);
    }
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toContain(`POST ${SERVER_TEMPLATE}/databases/{databaseName}/failover`);
    expect(keys).toContain(`GET ${SERVER_TEMPLATE}/inaccessibleDatabases`);
    expect(new Set(keys).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("listByServer sends api-version and decodes the payload", async () => {
    const payload: DatabaseListResult = {
      value: [{ id: `${SERVER_PREFIX}/databases/${DB}`, name: DB, location: "southeastasia" }],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, resourceGroupName: RG, serverName: SERVER });
    await expect(client.listByServer()).resolves.toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`${SERVER_PREFIX}/databases`);
    expect(url.searchParams.get("api-version")).toBe("2019-06-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getDatabase and deleteDatabase address the database path", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ name: DB, location: "southeastasia" }) : new Response(null, { status: 204 })
    );
    const client = createClient({ fetch, subscriptionId: SUB, resourceGroupName: RG, serverName: SERVER });
    const database = await client.getDatabase({ databaseName: DB });
    expect(database.name).toBe(DB);
    await client.deleteDatabase({ databaseName: DB });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${SERVER_PREFIX}/databases/${DB}`);
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("createOrUpdateDatabase PUTs and updateDatabase PATCHes the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: DB, location: "southeastasia" }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, resourceGroupName: RG, serverName: SERVER });
    const body = { location: "southeastasia", sku: { name: "S0", tier: "Standard" } };
    await client.createOrUpdateDatabase({ databaseName: DB }, body);
    await client.updateDatabase({ databaseName: DB }, { sku: { name: "S1" } });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[1]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ sku: { name: "S1" } });
  });

  test("failover forwards replicaType and accepts 202", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, resourceGroupName: RG, serverName: SERVER });
    await expect(client.failoverDatabase({ databaseName: DB, replicaType: "Primary" })).resolves.toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.pathname).toBe(`${SERVER_PREFIX}/databases/${DB}/failover`);
    expect(url.searchParams.get("replicaType")).toBe("Primary");
  });

  test("rename, pause, resume and upgradeDataWarehouse hit their sub-paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/pause") || url.pathname.endsWith("/resume")
        ? json({ name: DB, properties: { status: "Paused" } })
        : new Response(null, { status: 200 })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB, resourceGroupName: RG, serverName: SERVER });
    await client.renameDatabase({ databaseName: DB }, { id: `${SERVER_PREFIX}/databases/renamed` });
    const paused = await client.pauseDatabase({ databaseName: DB });
    expect(paused?.properties?.status).toBe("Paused");
    await client.resumeDatabase({ databaseName: DB });
    await client.upgradeDataWarehouse({ databaseName: DB });
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      `${SERVER_PREFIX}/databases/${DB}/move`,
      `${SERVER_PREFIX}/databases/${DB}/pause`,
      `${SERVER_PREFIX}/databases/${DB}/resume`,
      `${SERVER_PREFIX}/databases/${DB}/upgradeDataWarehouse`,
    ]);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ id: `${SERVER_PREFIX}/databases/renamed` });
  });

  test("listByElasticPool and listInaccessibleByServer build the right paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, resourceGroupName: RG, serverName: SERVER });
    await client.listByElasticPool("pool1");
    await client.listInaccessibleByServer();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${SERVER_PREFIX}/elasticPools/pool1/databases`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${SERVER_PREFIX}/inaccessibleDatabases`);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({
      fetch,
      subscriptionId: SUB,
      resourceGroupName: RG,
      serverName: SERVER,
      baseDelayMs: 1,
      maxRetries: 2,
    });
    await expect(client.listByServer()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({
      fetch,
      subscriptionId: SUB,
      resourceGroupName: RG,
      serverName: SERVER,
      baseDelayMs: 1,
      maxRetries: 1,
    });
    const error = await client.listByServer().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx and rejects malformed JSON", async () => {
    const unauthorized = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({
      fetch: unauthorized.fetch,
      subscriptionId: SUB,
      resourceGroupName: RG,
      serverName: SERVER,
      maxRetries: 3,
    });
    await expect(client.listByServer()).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const broken = new OrchidClient({
      fetch: malformed.fetch,
      subscriptionId: SUB,
      resourceGroupName: RG,
      serverName: SERVER,
      maxRetries: 0,
    });
    await expect(broken.listByServer()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsafe base urls, unsafe path segments and missing scope", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl(`${SERVER_PREFIX}/databases`)).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.listByServer()).toThrow("subscriptionId");
    const scoped = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      subscriptionId: SUB,
      resourceGroupName: RG,
      serverName: SERVER,
    });
    expect(() => scoped.getDatabase({ databaseName: "../etc/passwd" })).toThrow("Unsafe path parameter");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(keys).toContain(`${endpoint.method} ${endpoint.path}`);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("databases_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: DB }));
    const tools = createMcpTools(
      new OrchidClient({ fetch, subscriptionId: SUB, resourceGroupName: RG, serverName: SERVER })
    );
    const tool = tools.find((entry) => entry.name === "databases_get");
    if (!tool) {
      throw new Error("databases_get tool missing");
    }
    const result = await tool.handler({ databaseName: DB });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ name: DB }));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${SERVER_PREFIX}/databases/${DB}`);
  });

  test("databases_create_or_update validates input and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const server = createMcpServer(
      new OrchidClient({ fetch, subscriptionId: SUB, resourceGroupName: RG, serverName: SERVER })
    );
    const invalid = await server.callTool("databases_create_or_update", { databaseName: DB });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("databases_create_or_update", {
      databaseName: DB,
      body: { location: "southeastasia" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("databases_pause handler returns the paused database", async () => {
    const { fetch } = mockFetch(() => json({ name: DB, properties: { status: "Paused" } }));
    const tools = createMcpTools(
      new OrchidClient({ fetch, subscriptionId: SUB, resourceGroupName: RG, serverName: SERVER })
    );
    const tool = tools.find((entry) => entry.name === "databases_pause");
    if (!tool) {
      throw new Error("databases_pause tool missing");
    }
    const result = await tool.handler({ databaseName: DB });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ name: DB, properties: { status: "Paused" } }));
  });

  test("unknown tools return an error result and listTools is complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});

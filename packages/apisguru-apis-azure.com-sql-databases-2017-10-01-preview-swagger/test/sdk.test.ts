import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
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

const scope = {
  subscriptionId: "00000000-1111-2222-3333-444444444444",
  resourceGroupName: "Default-SQL-SouthEastAsia",
  serverName: "testsvr",
};

const dbScope = { ...scope, databaseName: "testdb" };

const database = {
  id: "/subscriptions/x/resourceGroups/rg/providers/Microsoft.Sql/servers/testsvr/databases/testdb",
  name: "testdb",
  type: "Microsoft.Sql/servers/databases",
  location: "southeastasia",
  sku: { name: "S0", tier: "Standard" },
  properties: { status: "Online", collation: "SQL_Latin1_General_CP1_CI_AS" },
};

const serverPath =
  "/subscriptions/00000000-1111-2222-3333-444444444444/resourceGroups/Default-SQL-SouthEastAsia/providers/Microsoft.Sql/servers/testsvr";

const serverTemplate =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toEqual([
      `GET ${serverTemplate}/databases`,
      `DELETE ${serverTemplate}/databases/{databaseName}`,
      `GET ${serverTemplate}/databases/{databaseName}`,
      `PATCH ${serverTemplate}/databases/{databaseName}`,
      `PUT ${serverTemplate}/databases/{databaseName}`,
      `POST ${serverTemplate}/databases/{databaseName}/move`,
      `POST ${serverTemplate}/databases/{databaseName}/pause`,
      `POST ${serverTemplate}/databases/{databaseName}/resume`,
      `POST ${serverTemplate}/databases/{databaseName}/upgradeDataWarehouse`,
      `GET ${serverTemplate}/elasticPools/{elasticPoolName}/databases`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("databasesListByServer hits the server databases collection", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [database] }));
    const client = new OrchidClient({ fetch, accessToken: "token" });
    const result = await client.databasesListByServer(scope);
    expect(result.value).toHaveLength(1);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${serverPath}/databases`);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2017-10-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token");
  });

  test("databasesGet decodes a database resource", async () => {
    const { fetch, calls } = mockFetch(() => json(database));
    const client = createClient({ fetch });
    const result = await client.databasesGet(dbScope);
    expect(result.name).toBe("testdb");
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${serverPath}/databases/testdb`);
  });

  test("databasesDelete tolerates an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.databasesDelete(dbScope)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("databasesUpdate sends a PATCH body", async () => {
    const { fetch, calls } = mockFetch(() => json(database));
    const client = new OrchidClient({ fetch });
    const result = await client.databasesUpdate(dbScope, { sku: { name: "S1" } });
    expect(result.sku?.name).toBe("S0");
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ sku: { name: "S1" } });
  });

  test("databasesCreateOrUpdate sends a PUT body with location", async () => {
    const { fetch, calls } = mockFetch(() => json(database, 201));
    const client = new OrchidClient({ fetch });
    await client.databasesCreateOrUpdate(dbScope, { location: "southeastasia" });
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "southeastasia" });
  });

  test("databasesRename posts the move definition", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await client.databasesRename(dbScope, { id: "/subscriptions/x/target" });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${serverPath}/databases/testdb/move`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ id: "/subscriptions/x/target" });
  });

  test("databasesPause and databasesResume hit their action paths", async () => {
    const { fetch, calls } = mockFetch(() => json(database, 202));
    const client = new OrchidClient({ fetch });
    await client.databasesPause(dbScope);
    await client.databasesResume(dbScope);
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      `${serverPath}/databases/testdb/pause`,
      `${serverPath}/databases/testdb/resume`,
    ]);
    expect(calls.every((call) => call.method === "POST")).toBe(true);
  });

  test("databasesUpgradeDataWarehouse hits the upgrade action path", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await client.databasesUpgradeDataWarehouse(dbScope);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `${serverPath}/databases/testdb/upgradeDataWarehouse`
    );
  });

  test("databasesListByElasticPool hits the elastic pool collection", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    const result = await client.databasesListByElasticPool({ ...scope, elasticPoolName: "pool1" });
    expect(result.value).toEqual([]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${serverPath}/elasticPools/pool1/databases`);
  });

  test("path parameters are percent-encoded", async () => {
    const { fetch, calls } = mockFetch(() => json(database));
    const client = new OrchidClient({ fetch });
    await client.databasesGet({ ...scope, databaseName: "a b/c" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${serverPath}/databases/a%20b%2Fc`);
  });

  test("missing path parameters are rejected before any request", async () => {
    const { fetch, calls } = mockFetch(() => json(database));
    const client = new OrchidClient({ fetch });
    await expect(client.databasesGet({ ...scope, databaseName: "" })).rejects.toThrow(
      'Missing path parameter "databaseName"'
    );
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(database)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.databasesGet(dbScope)).resolves.toEqual(database);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.databasesGet(dbScope).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.databasesGet(dbScope)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.databasesGet(dbScope)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.databasesGet(dbScope, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/databases")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(database));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.databasesGet(dbScope)).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(SDK_ENDPOINTS.length);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("databases_list_by_server handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [database] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "databases_list_by_server");
    if (!tool) {
      throw new Error("databases_list_by_server tool missing");
    }
    const result = await tool.handler(scope);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").value).toHaveLength(1);
  });

  test("databases_get handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "not found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("databases_get", { ...dbScope, databaseName: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("databases_get", dbScope);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("write handlers forward bodies to the API", async () => {
    const { fetch, calls } = mockFetch(() => json(database));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("databases_create_or_update", {
      ...dbScope,
      body: { location: "southeastasia", sku: { name: "S0" } },
    });
    expect(created.isError).toBeUndefined();
    const updated = await server.callTool("databases_update", {
      ...dbScope,
      body: { sku: { name: "S1" } },
    });
    expect(updated.isError).toBeUndefined();
    const renamed = await server.callTool("databases_rename", {
      ...dbScope,
      body: { id: "/subscriptions/x/target" },
    });
    expect(renamed.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "POST"]);
  });

  test("action handlers execute pause, resume, upgrade and elastic pool listing", async () => {
    const { fetch, calls } = mockFetch(() => json(database));
    const server = createMcpServer(new OrchidClient({ fetch }));
    expect((await server.callTool("databases_pause", dbScope)).isError).toBeUndefined();
    expect((await server.callTool("databases_resume", dbScope)).isError).toBeUndefined();
    expect((await server.callTool("databases_upgrade_data_warehouse", dbScope)).isError).toBeUndefined();
    expect(
      (await server.callTool("databases_list_by_elastic_pool", { ...scope, elasticPoolName: "pool1" }))
        .isError
    ).toBeUndefined();
    expect((await server.callTool("databases_delete", dbScope)).isError).toBeUndefined();
    expect(calls).toHaveLength(5);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});

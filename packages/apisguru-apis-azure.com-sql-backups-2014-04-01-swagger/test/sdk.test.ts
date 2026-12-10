import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  DATABASE_NAME,
  DROPPED_DATABASE_ID,
  RECOVERABLE_DATABASE,
  RECOVERABLE_DATABASE_LIST,
  RESOURCE_GROUP,
  RESTORABLE_DROPPED_DATABASE,
  RESTORABLE_DROPPED_DATABASE_LIST,
  SERVER_NAME,
  SERVER_PATH,
  SUB_ID,
} from "./fixtures";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url, method: init?.method ?? "GET", headers: new Headers(init?.headers) });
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

const SERVER_PARAMS = { resourceGroupName: RESOURCE_GROUP, serverName: SERVER_NAME } as const;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      `GET ${SERVER_PATH.replace(SUB_ID, "{subscriptionId}").replace(RESOURCE_GROUP, "{resourceGroupName}").replace(SERVER_NAME, "{serverName}")}/recoverableDatabases`,
      `GET ${SERVER_PATH.replace(SUB_ID, "{subscriptionId}").replace(RESOURCE_GROUP, "{resourceGroupName}").replace(SERVER_NAME, "{serverName}")}/recoverableDatabases/{databaseName}`,
      `GET ${SERVER_PATH.replace(SUB_ID, "{subscriptionId}").replace(RESOURCE_GROUP, "{resourceGroupName}").replace(SERVER_NAME, "{serverName}")}/restorableDroppedDatabases`,
      `GET ${SERVER_PATH.replace(SUB_ID, "{subscriptionId}").replace(RESOURCE_GROUP, "{resourceGroupName}").replace(SERVER_NAME, "{serverName}")}/restorableDroppedDatabases/{restorableDroppededDatabaseId}`,
    ]);
    expect(keys).toHaveLength(4);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(4);
    expect(SDK_ENDPOINTS.every((entry) => entry.method === "GET")).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listRecoverableDatabases hits the server path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(RECOVERABLE_DATABASE_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-123", subscriptionId: SUB_ID });
    const result = await client.listRecoverableDatabases(SERVER_PARAMS);
    expect(result).toEqual(RECOVERABLE_DATABASE_LIST);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(`${SERVER_PATH}/recoverableDatabases`);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2014-04-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("getRecoverableDatabase interpolates the database name into the path", async () => {
    const { fetch, calls } = mockFetch(() => json(RECOVERABLE_DATABASE));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.getRecoverableDatabase({ ...SERVER_PARAMS, databaseName: DATABASE_NAME });
    expect(result.properties?.edition).toBe("Basic");
    expect(calls[0]?.url.pathname).toBe(`${SERVER_PATH}/recoverableDatabases/${DATABASE_NAME}`);
  });

  test("listRestorableDroppedDatabases returns the typed list envelope", async () => {
    const { fetch, calls } = mockFetch(() => json(RESTORABLE_DROPPED_DATABASE_LIST));
    const client = createClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.listRestorableDroppedDatabases(SERVER_PARAMS);
    expect(result.value[0]?.location).toBe("Japan East");
    expect(calls[0]?.url.pathname).toBe(`${SERVER_PATH}/restorableDroppedDatabases`);
  });

  test("getRestorableDroppedDatabase encodes the composite database id", async () => {
    const { fetch, calls } = mockFetch(() => json(RESTORABLE_DROPPED_DATABASE));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.getRestorableDroppedDatabase({
      ...SERVER_PARAMS,
      restorableDroppededDatabaseId: DROPPED_DATABASE_ID,
    });
    expect(result.properties?.maxSizeBytes).toBe("2147483648");
    expect(calls[0]?.url.pathname).toBe(
      `${SERVER_PATH}/restorableDroppedDatabases/${encodeURIComponent(DROPPED_DATABASE_ID)}`
    );
  });

  test("honours a per-call apiVersion override", async () => {
    const { fetch, calls } = mockFetch(() => json(RECOVERABLE_DATABASE_LIST));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    await client.listRecoverableDatabases(SERVER_PARAMS, { apiVersion: "2017-10-01-preview" });
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2017-10-01-preview");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(RECOVERABLE_DATABASE)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.getRecoverableDatabase({ ...SERVER_PARAMS, databaseName: DATABASE_NAME })
    ).resolves.toEqual(RECOVERABLE_DATABASE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listRestorableDroppedDatabases(SERVER_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 3 });
    await expect(client.listRecoverableDatabases(SERVER_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listRecoverableDatabases(SERVER_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "a/b" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: SUB_ID });
    expect(() => ftpClient.buildUrl("/servers")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF injection in configured headers", async () => {
    const { fetch } = mockFetch(() => json(RECOVERABLE_DATABASE_LIST));
    const client = new OrchidClient({
      fetch,
      subscriptionId: SUB_ID,
      headers: { "X-Trace": "a\r\nInjected: 1" },
    });
    await expect(client.listRecoverableDatabases(SERVER_PARAMS)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listRecoverableDatabases(SERVER_PARAMS, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(RECOVERABLE_DATABASE));
    let refreshes = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.getRecoverableDatabase({ ...SERVER_PARAMS, databaseName: DATABASE_NAME });
    expect(refreshes).toBe(1);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).size).toBe(SDK_ENDPOINTS.length);
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(SDK_ENDPOINTS.map((entry) => entry.operationId));
  });

  test("recoverable_databases_list_by_server executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(RECOVERABLE_DATABASE_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "recoverable_databases_list_by_server");
    if (!tool) {
      throw new Error("recoverable_databases_list_by_server tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER_NAME,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(RECOVERABLE_DATABASE_LIST));
  });

  test("recoverable_databases_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const invalid = await server.callTool("recoverable_databases_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER_NAME,
      databaseName: "bad name with spaces",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("recoverable_databases_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER_NAME,
      databaseName: DATABASE_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("restorable dropped database tools dispatch to the right endpoints", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith(DROPPED_DATABASE_ID) || url.pathname.includes(encodeURIComponent(DROPPED_DATABASE_ID))
        ? json(RESTORABLE_DROPPED_DATABASE)
        : json(RESTORABLE_DROPPED_DATABASE_LIST)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, serverName: SERVER_NAME };
    const list = await server.callTool("restorable_dropped_databases_list_by_server", base);
    expect(list.isError).toBeUndefined();
    const one = await server.callTool("restorable_dropped_databases_get", {
      ...base,
      restorableDroppededDatabaseId: DROPPED_DATABASE_ID,
    });
    expect(one.isError).toBeUndefined();
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${SERVER_PATH}/restorableDroppedDatabases`,
      `${SERVER_PATH}/restorableDroppedDatabases/${encodeURIComponent(DROPPED_DATABASE_ID)}`,
    ]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-azure.com-sql-backups-2014-04-01-swagger");
    expect(server.version).toBe("0.0.1");
  });
});

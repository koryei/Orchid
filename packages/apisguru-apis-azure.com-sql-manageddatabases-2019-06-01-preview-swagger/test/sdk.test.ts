import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  CREATE_BODY,
  DATABASE,
  DATABASE_LIST,
  DATABASE_PARAMS,
  DATABASE_PATH,
  DATABASE_RESOURCE,
  DATABASES_PATH,
  INACCESSIBLE_LIST,
  INACCESSIBLE_PATH,
  INSTANCE_PARAMS,
  UPDATE_BODY,
} from "./fixtures";

interface Recorded {
  url: URL;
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
      url,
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

const INSTANCE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS).toHaveLength(7);
    expect(SDK_ENDPOINTS[0]).toEqual({
      method: "GET",
      path: `${INSTANCE_TEMPLATE}/databases`,
      operationId: "ManagedDatabases_ListByInstance",
    });
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    for (const operationId of [
      "ManagedDatabases_ListByInstance",
      "ManagedDatabases_Delete",
      "ManagedDatabases_Get",
      "ManagedDatabases_Update",
      "ManagedDatabases_CreateOrUpdate",
      "ManagedDatabases_CompleteRestore",
      "ManagedDatabases_ListInaccessibleByInstance",
    ]) {
      expect(ids.has(operationId)).toBe(true);
    }
  });
});

describe("OrchidClient", () => {
  test("managedDatabasesListByInstance hits the instance databases path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(DATABASE_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.managedDatabasesListByInstance(INSTANCE_PARAMS);
    expect(result.value).toHaveLength(2);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(DATABASES_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2019-06-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("managedDatabasesGet and managedDatabasesDelete use the database path", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(DATABASE_RESOURCE)
    );
    const client = new OrchidClient({ fetch });
    const details = await client.managedDatabasesGet(DATABASE_PARAMS);
    expect(details.properties?.status).toBe("Online");
    const deleted = await client.managedDatabasesDelete(DATABASE_PARAMS);
    expect(deleted).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "DELETE"]);
    expect(calls.map((call) => call.url.pathname)).toEqual([DATABASE_PATH, DATABASE_PATH]);
  });

  test("managedDatabasesCreateOrUpdate uses PUT and managedDatabasesUpdate uses PATCH with bodies", async () => {
    const { fetch, calls } = mockFetch(() => json(DATABASE_RESOURCE, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.managedDatabasesCreateOrUpdate(DATABASE_PARAMS, CREATE_BODY);
    expect(created.name).toBe(DATABASE);
    await client.managedDatabasesUpdate(DATABASE_PARAMS, UPDATE_BODY);
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH"]);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(CREATE_BODY);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual(UPDATE_BODY);
  });

  test("managedDatabasesCompleteRestore posts the last backup name", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    await client.managedDatabasesCompleteRestore(DATABASE_PARAMS, { lastBackupName: "last.bak" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.pathname).toBe(`${DATABASE_PATH}/completeRestore`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ lastBackupName: "last.bak" });
  });

  test("managedDatabasesListInaccessibleByInstance hits the inaccessible path", async () => {
    const { fetch, calls } = mockFetch(() => json(INACCESSIBLE_LIST));
    const client = createClient({ fetch });
    const result = await client.managedDatabasesListInaccessibleByInstance(INSTANCE_PARAMS);
    expect(result.value?.[0]?.properties?.status).toBe("Inaccessible");
    expect(calls[0]?.url.pathname).toBe(INACCESSIBLE_PATH);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429", message: "slow down" }, 429, { "Retry-After": "0" }) : json(DATABASE_RESOURCE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.managedDatabasesGet(DATABASE_PARAMS)).resolves.toEqual(DATABASE_RESOURCE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.managedDatabasesListByInstance(INSTANCE_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound", message: "not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.managedDatabasesGet(DATABASE_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.managedDatabasesGet(DATABASE_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing params and non-http base URLs", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.Sql", { subscriptionId: "../other" })
    ).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.Sql")).toThrow(
      "Missing required path parameter"
    );
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/databases")).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection and aborts via caller signal", async () => {
    const clean = new OrchidClient({ headers: { "X-Test": "ok" } });
    expect(clean.buildUrl("/databases").toString()).toContain("/databases");

    const { fetch } = mockFetch(() => json(DATABASE_LIST));
    const injected = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nb" } });
    await expect(injected.managedDatabasesListByInstance(INSTANCE_PARAMS)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );

    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const abortingClient = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      abortingClient.managedDatabasesListByInstance(INSTANCE_PARAMS, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("managed_databases_list_by_instance handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(DATABASE_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "managed_databases_list_by_instance");
    if (!tool) {
      throw new Error("managed_databases_list_by_instance tool missing");
    }
    const result = await tool.handler(INSTANCE_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(DATABASE_LIST));
  });

  test("managed_databases_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound", message: "not found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("managed_databases_get", {
      ...DATABASE_PARAMS,
      managedInstanceName: "bad name!",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("managed_databases_get", DATABASE_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("managed_databases_create_or_update and delete handlers round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(DATABASE_RESOURCE)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("managed_databases_create_or_update", {
      ...DATABASE_PARAMS,
      body: CREATE_BODY,
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(DATABASE);
    const deleted = await server.callTool("managed_databases_delete", DATABASE_PARAMS);
    expect(deleted.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "DELETE"]);
  });

  test("update, complete_restore and inaccessible handlers reach their endpoints", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/inaccessibleManagedDatabases")
        ? json(INACCESSIBLE_LIST)
        : url.pathname.endsWith("/completeRestore")
          ? new Response(null, { status: 202 })
          : json(DATABASE_RESOURCE)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const updated = await server.callTool("managed_databases_update", { ...DATABASE_PARAMS, body: UPDATE_BODY });
    expect(updated.isError).toBeUndefined();
    const restored = await server.callTool("managed_databases_complete_restore", {
      ...DATABASE_PARAMS,
      body: { lastBackupName: "last.bak" },
    });
    expect(restored.isError).toBeUndefined();
    const inaccessible = await server.callTool("managed_databases_list_inaccessible_by_instance", INSTANCE_PARAMS);
    expect(inaccessible.isError).toBeUndefined();
    expect(JSON.parse(inaccessible.content[0]?.text ?? "{}").value[0].properties.status).toBe("Inaccessible");
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "POST", "GET"]);
    expect(calls[1]?.url.pathname).toBe(`${DATABASE_PATH}/completeRestore`);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});

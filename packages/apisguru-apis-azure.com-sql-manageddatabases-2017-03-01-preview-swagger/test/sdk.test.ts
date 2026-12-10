import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type ManagedDatabase,
  type ManagedDatabaseListResult,
} from "../src/client";
import { MCP_SERVER, MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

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

const INSTANCE_DATABASES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/databases";
const DATABASE_PATH = `${INSTANCE_DATABASES_PATH}/{databaseName}`;
const COMPLETE_RESTORE_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Sql/locations/{locationName}/managedDatabaseRestoreAzureAsyncOperation/{operationId}/completeRestore";

const DATABASE: ManagedDatabase = {
  id: "/subscriptions/00000000-1111-2222-3333-444444444444/resourceGroups/testrg/providers/Microsoft.Sql/managedInstances/testcl/databases/testdb1",
  location: "southeastasia",
  name: "testdb1",
  properties: {
    collation: "SQL_Latin1_General_CP1_CI_AS",
    creationDate: "2017-08-04T15:00:17.73Z",
    defaultSecondaryLocation: "North Europe",
    status: "Online",
  },
  type: "Microsoft.Sql/managedInstances/databases",
};

const LIST_RESULT: ManagedDatabaseListResult = {
  value: [DATABASE],
  nextLink: "https://management.azure.com/next",
};

const IDS = {
  subscriptionId: "00000000-1111-2222-3333-444444444444",
  resourceGroupName: "testrg",
  managedInstanceName: "testcl",
  databaseName: "testdb1",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      `POST ${COMPLETE_RESTORE_PATH}`,
      `GET ${INSTANCE_DATABASES_PATH}`,
      `DELETE ${DATABASE_PATH}`,
      `GET ${DATABASE_PATH}`,
      `PATCH ${DATABASE_PATH}`,
      `PUT ${DATABASE_PATH}`,
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("managedDatabasesListByInstance hits the instance path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST_RESULT));
    const client = new OrchidClient({ fetch });
    const result = await client.managedDatabasesListByInstance(IDS);
    expect(result).toEqual(LIST_RESULT);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${IDS.subscriptionId}/resourceGroups/testrg/providers/Microsoft.Sql/managedInstances/testcl/databases`
    );
    expect(url.searchParams.get("api-version")).toBe("2017-03-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("managedDatabasesGet encodes path params and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(DATABASE));
    const client = createClient({ fetch, accessToken: "token-value" });
    const result = await client.managedDatabasesGet({ ...IDS, databaseName: "test db" });
    expect(result).toEqual(DATABASE);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${IDS.subscriptionId}/resourceGroups/testrg/providers/Microsoft.Sql/managedInstances/testcl/databases/test%20db`
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("managedDatabasesCreateOrUpdate issues PUT with the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(DATABASE, 201));
    const client = new OrchidClient({ fetch });
    const body: ManagedDatabase = {
      location: "southeastasia",
      properties: { collation: "SQL_Latin1_General_CP1_CI_AS" },
    };
    const result = await client.managedDatabasesCreateOrUpdate({ ...IDS, body });
    expect(result.name).toBe("testdb1");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("managedDatabasesUpdate issues PATCH and returns the database", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...DATABASE, tags: { tagKey1: "TagValue1" } }));
    const client = new OrchidClient({ fetch });
    const result = await client.managedDatabasesUpdate({
      ...IDS,
      body: { tags: { tagKey1: "TagValue1" } },
    });
    expect(result.tags).toEqual({ tagKey1: "TagValue1" });
    expect(calls[0]?.method).toBe("PATCH");
  });

  test("managedDatabasesDelete issues DELETE and tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.managedDatabasesDelete(IDS);
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("managedDatabasesCompleteRestore posts the restore definition", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    await client.managedDatabasesCompleteRestore({
      subscriptionId: IDS.subscriptionId,
      locationName: "southeastasia",
      operationId: "111111111-2222-8888-5555-777777777777",
      body: { lastBackupName: "last.bak" },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.pathname).toBe(
      `/subscriptions/${IDS.subscriptionId}/providers/Microsoft.Sql/locations/southeastasia/managedDatabaseRestoreAzureAsyncOperation/111111111-2222-8888-5555-777777777777/completeRestore`
    );
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ lastBackupName: "last.bak" });
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(DATABASE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.managedDatabasesGet(IDS)).resolves.toEqual(DATABASE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.managedDatabasesListByInstance(IDS).catch((err: unknown) => err);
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
    await expect(client.managedDatabasesGet(IDS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.managedDatabasesGet(IDS)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsupported protocols and missing path parameters", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl(INSTANCE_DATABASES_PATH)).toThrow("Unsupported protocol");
    await expect(client.managedDatabasesGet({ ...IDS, databaseName: "" })).rejects.toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects CRLF sequences in header values", async () => {
    const { fetch } = mockFetch(() => json(DATABASE));
    const client = new OrchidClient({
      fetch,
      baseDelayMs: 1,
      maxRetries: 0,
      accessToken: "token\r\nInjected: value",
    });
    await expect(client.managedDatabasesGet(IDS)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.managedDatabasesGet(IDS, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(6);
    expect(keys).toContain(`POST ${COMPLETE_RESTORE_PATH}`);
    expect(keys).toContain(`GET ${INSTANCE_DATABASES_PATH}`);
    expect(keys).toContain(`PUT ${DATABASE_PATH}`);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(MCP_SERVER.listTools()).toHaveLength(6);
  });

  test("managed_databases_list_by_instance handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST_RESULT));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "managed_databases_list_by_instance");
    if (!tool) {
      throw new Error("managed_databases_list_by_instance tool missing");
    }
    const result = await tool.handler({
      subscriptionId: IDS.subscriptionId,
      resourceGroupName: IDS.resourceGroupName,
      managedInstanceName: IDS.managedInstanceName,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(LIST_RESULT));
    expect(calls[0]?.method).toBe("GET");
  });

  test("managed_databases_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("managed_databases_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("managed_databases_get", IDS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
  });

  test("managed_databases_create_or_update sends the body and serializes the response", async () => {
    const { fetch, calls } = mockFetch(() => json(DATABASE, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("managed_databases_create_or_update", {
      ...IDS,
      body: { location: "southeastasia", tags: { tagKey1: "TagValue1" } },
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(DATABASE));
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "southeastasia",
      tags: { tagKey1: "TagValue1" },
    });
  });

  test("managed_databases_update and delete handlers reach the right verbs", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(DATABASE) : new Response(null, { status: 204 })
    );
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const update = tools.find((entry) => entry.name === "managed_databases_update");
    const remove = tools.find((entry) => entry.name === "managed_databases_delete");
    if (!update || !remove) {
      throw new Error("update/delete tools missing");
    }
    const updated = await update.handler({ ...IDS, body: { tags: { a: "b" } } });
    expect(updated.isError).toBeUndefined();
    expect(updated.content[0]?.text).toBe(JSON.stringify(DATABASE));
    const deleted = await remove.handler(IDS);
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
  });

  test("managed_databases_complete_restore handler posts and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "managed_databases_complete_restore");
    if (!tool) {
      throw new Error("managed_databases_complete_restore tool missing");
    }
    const result = await tool.handler({
      subscriptionId: IDS.subscriptionId,
      locationName: "southeastasia",
      operationId: "op-1",
      lastBackupName: "last.bak",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ lastBackupName: "last.bak" });
  });
});

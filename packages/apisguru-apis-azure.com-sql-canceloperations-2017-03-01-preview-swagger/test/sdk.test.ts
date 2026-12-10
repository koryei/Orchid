import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  SqlDatabaseOperationsClient,
  createClient,
  type DatabaseOperationListResult,
  type DatabaseScope,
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

const SCOPE: DatabaseScope = {
  subscriptionId: "00000000-1111-2222-3333-444444444444",
  resourceGroupName: "sqlcrudtest-7398",
  serverName: "sqlcrudtest-4645",
  databaseName: "testdb",
};
const OPERATION_ID = "f779414b-e748-4925-8cfe-c8598f7660ae";
const OPERATIONS_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/operations";
const OPERATIONS_PATH = `/subscriptions/${SCOPE.subscriptionId}/resourceGroups/${SCOPE.resourceGroupName}/providers/Microsoft.Sql/servers/${SCOPE.serverName}/databases/${SCOPE.databaseName}/operations`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${OPERATIONS_TEMPLATE}`,
      `POST ${OPERATIONS_TEMPLATE}/{operationId}/cancel`,
    ]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "DatabaseOperations_ListByDatabase",
      "DatabaseOperations_Cancel",
    ]);
  });
});

describe("SqlDatabaseOperationsClient", () => {
  test("listByDatabase targets the management host with api-version and decodes JSON", async () => {
    const payload: DatabaseOperationListResult = {
      value: [{ id: "op-1", name: OPERATION_ID, properties: { state: "InProgress", percentComplete: 19 } }],
      nextLink: "next",
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new SqlDatabaseOperationsClient({ fetch, token: "secret-token" });
    const result = await client.listByDatabase(SCOPE);
    expect(result).toEqual(payload as never);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(OPERATIONS_PATH);
    expect(url.searchParams.get("api-version")).toBe("2017-03-01-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("cancel posts to the operation cancel path and resolves on 200", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = createClient({ fetch });
    await expect(client.cancel(SCOPE, OPERATION_ID)).resolves.toBeUndefined();
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${OPERATIONS_PATH}/${OPERATION_ID}/cancel`);
    expect(url.searchParams.get("api-version")).toBe("2017-03-01-preview");
  });

  test("path parameters are percent-encoded and traversal segments rejected", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new SqlDatabaseOperationsClient({ fetch });
    await client.listByDatabase({ ...SCOPE, databaseName: "db name/with space" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SCOPE.subscriptionId}/resourceGroups/${SCOPE.resourceGroupName}/providers/Microsoft.Sql/servers/${SCOPE.serverName}/databases/db%20name%2Fwith%20space/operations`
    );
    await expect(client.listByDatabase({ ...SCOPE, serverName: ".." })).rejects.toThrow(
      "Path traversal segment rejected"
    );
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const payload = { value: [] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(payload)
    );
    const client = new SqlDatabaseOperationsClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listByDatabase(SCOPE)).resolves.toEqual(payload as never);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new SqlDatabaseOperationsClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.cancel(SCOPE, OPERATION_ID).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects malformed JSON and cross-origin base URLs", async () => {
    const malformed = new SqlDatabaseOperationsClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listByDatabase(SCOPE)).rejects.toThrow("Malformed JSON response");

    expect(() => new SqlDatabaseOperationsClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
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

  test("list tool handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: OPERATION_ID }] }));
    const tools = createMcpTools(new SqlDatabaseOperationsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "database_operations_list_by_database");
    if (!tool) {
      throw new Error("database_operations_list_by_database tool missing");
    }
    const result = await tool.handler(SCOPE);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(`{"value":[{"name":"${OPERATION_ID}"}]}`);
  });

  test("cancel tool validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new SqlDatabaseOperationsClient({ fetch }));
    const invalid = await server.callTool("database_operations_cancel", { ...SCOPE, operationId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("database_operations_cancel", { ...SCOPE, operationId: OPERATION_ID });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("cancel tool succeeds and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new SqlDatabaseOperationsClient({ fetch }));
    const result = await server.callTool("database_operations_cancel", { ...SCOPE, operationId: OPERATION_ID });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});

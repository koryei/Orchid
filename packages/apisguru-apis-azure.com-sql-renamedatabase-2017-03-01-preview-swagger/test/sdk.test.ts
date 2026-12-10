import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  SqlRenameDatabaseClient,
  buildPath,
  createClient,
  sanitizePathParam,
} from "../src/client.js";
import { DatabasesRenameInput, MCP_TOOLS, createTools, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

const MOVE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/move";

const SCOPE = {
  subscriptionId: "00000000-1111-2222-3333-444444444444",
  resourceGroupName: "Default-SQL-SouthEastAsia",
  serverName: "testsvr",
  databaseName: "testdb",
};

const TARGET_ID =
  "/subscriptions/00000000-1111-2222-3333-444444444444/resourceGroups/Default-SQL-SouthEastAsia/providers/Microsoft.Sql/servers/testsvr/databases/renameddb";

function emptyResponse(status: number): Response {
  return new Response(null, { status });
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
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
  test("SDK_ENDPOINTS declares the Databases_Rename operation", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    const entry = SDK_ENDPOINTS[0];
    expect(entry?.method).toBe("POST");
    expect(entry?.path).toBe(MOVE_PATH);
    expect(entry?.operationId).toBe("Databases_Rename");
  });

  test("MCP_TOOLS matches SDK_ENDPOINTS one to one", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    expect(findTool("sql_databases_rename")?.path).toBe(MOVE_PATH);
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("path handling", () => {
  test("buildPath substitutes every template parameter", () => {
    expect(
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.Sql/servers/{serverName}", {
        subscriptionId: "sub-1",
        serverName: "srv",
      })
    ).toBe("/subscriptions/sub-1/providers/Microsoft.Sql/servers/srv");
  });

  test("buildPath throws on a missing parameter", () => {
    expect(() => buildPath("/subscriptions/{subscriptionId}", {})).toThrow(
      "Missing required path parameter"
    );
  });

  test("sanitizePathParam blocks traversal and keeps slashes between segments", () => {
    expect(sanitizePathParam("/subscriptions/abc/resourceGroups/rg")).toBe(
      "/subscriptions/abc/resourceGroups/rg"
    );
    expect(() => sanitizePathParam("../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a%2eb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\r\nb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("")).toThrow("Unsafe path parameter");
  });
});

describe("SqlRenameDatabaseClient", () => {
  test("renameDatabase POSTs the move definition with api-version", async () => {
    const mock = makeFetch([emptyResponse(200)]);
    const client = createClient({ fetch: mock.fetch });
    await client.renameDatabase({ ...SCOPE, body: { id: TARGET_ID } });

    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SCOPE.subscriptionId}/resourceGroups/${SCOPE.resourceGroupName}/providers/Microsoft.Sql/servers/${SCOPE.serverName}/databases/${SCOPE.databaseName}/move`
    );
    expect(url.searchParams.get("api-version")).toBe("2017-03-01-preview");
    expect(call?.body).toBe(JSON.stringify({ id: TARGET_ID }));
  });

  test("renameDatabase honours a custom base URL", async () => {
    const mock = makeFetch([emptyResponse(200)]);
    const client = new SqlRenameDatabaseClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    await client.renameDatabase({ ...SCOPE, body: { id: TARGET_ID } });

    expect(mock.calls[0]?.url).toStartWith("https://example.test/subscriptions/");
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      emptyResponse(200),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    await client.renameDatabase({ ...SCOPE, body: { id: TARGET_ID } });

    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 twice before giving up and throws ApiError", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(client.renameDatabase({ ...SCOPE, body: { id: TARGET_ID } })).rejects.toBeInstanceOf(
      ApiError
    );
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 400 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "InvalidResourceMoveRequest" }, 400)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.renameDatabase({ ...SCOPE, body: { id: TARGET_ID } })).rejects.toBeInstanceOf(
      ApiError
    );
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.renameDatabase({ ...SCOPE, body: { id: TARGET_ID } })).rejects.toBeInstanceOf(
      ApiError
    );
  });

  test("rejects an empty database name before issuing a request", async () => {
    const mock = makeFetch([emptyResponse(200)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.renameDatabase({ ...SCOPE, databaseName: "", body: { id: TARGET_ID } })
    ).rejects.toThrow("databaseName is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF header injection", async () => {
    const mock = makeFetch([emptyResponse(200)]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(client.renameDatabase({ ...SCOPE, body: { id: TARGET_ID } })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([emptyResponse(200)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.renameDatabase({ ...SCOPE, body: { id: TARGET_ID } })).rejects.toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP tool handlers", () => {
  test("sql_databases_rename handler validates input and calls the SDK", async () => {
    const mock = makeFetch([emptyResponse(200)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "sql_databases_rename");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({ ...SCOPE, body: { id: TARGET_ID } });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toEqual({ renamed: true });
    expect(mock.calls.length).toBe(1);
    expect(mock.calls[0]?.method).toBe("POST");
    expect(mock.calls[0]?.body).toContain("renameddb");
  });

  test("sql_databases_rename handler rejects a body without an id", async () => {
    const mock = makeFetch([emptyResponse(200)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "sql_databases_rename");
    expect(entry).toBeDefined();
    if (!entry) return;

    expect(entry.inputSchema.safeParse({ ...SCOPE, body: {} }).success).toBe(false);
    await expect(entry.handler({ ...SCOPE, body: {} })).rejects.toBeDefined();
    expect(mock.calls.length).toBe(0);
  });
});

describe("Zod schemas", () => {
  test("DatabasesRenameInput rejects unknown properties", () => {
    expect(DatabasesRenameInput.safeParse({ ...SCOPE, body: { id: TARGET_ID }, unexpected: true }).success).toBe(
      false
    );
  });

  test("DatabasesRenameInput rejects an empty subscription id", () => {
    expect(DatabasesRenameInput.safeParse({ ...SCOPE, subscriptionId: "", body: { id: TARGET_ID } }).success).toBe(
      false
    );
  });

  test("DatabasesRenameInput requires the move definition body", () => {
    expect(DatabasesRenameInput.safeParse(SCOPE).success).toBe(false);
    expect(DatabasesRenameInput.safeParse({ ...SCOPE, body: { id: TARGET_ID } }).success).toBe(true);
  });
});

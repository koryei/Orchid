import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  SqlUsagesClient,
  buildPath,
  createClient,
  sanitizePathParam,
} from "../src/client.js";
import {
  DatabaseUsagesListInput,
  MCP_TOOLS,
  ServerUsagesListInput,
  createTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

const DATABASE_USAGES = {
  value: [
    {
      currentValue: 4194304,
      displayName: "Database Size",
      limit: 268435456000,
      name: "database_size",
      resourceName: "3481",
      unit: "Bytes",
    },
  ],
};

const SERVER_USAGES = {
  value: [
    {
      currentValue: 0,
      displayName: "Database Throughput Unit Quota",
      limit: 45000,
      name: "server_dtu_quota",
      resourceName: "sqlcrudtest-9007",
      unit: "DTUs",
    },
  ],
};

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
  test("SDK_ENDPOINTS covers both usages operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(2);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/usages"
      )
    ).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/usages"
      )
    ).toBe(true);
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
    expect(findTool("sql_server_usages_list")?.operationId).toBe("ServerUsages_ListByServer");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("path handling", () => {
  test("buildPath substitutes every template parameter", () => {
    expect(
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.Sql/servers/{serverName}/usages", {
        subscriptionId: "sub-1",
        serverName: "srv-1",
      })
    ).toBe("/subscriptions/sub-1/providers/Microsoft.Sql/servers/srv-1/usages");
  });

  test("buildPath throws on a missing parameter", () => {
    expect(() => buildPath("/subscriptions/{subscriptionId}", {})).toThrow("Missing required path parameter");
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

describe("SqlUsagesClient", () => {
  test("listDatabaseUsages calls the database usages endpoint with api-version", async () => {
    const mock = makeFetch([jsonResponse(DATABASE_USAGES)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listDatabaseUsages({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      serverName: "srv-1",
      databaseName: "db-1",
    });

    expect(result?.value[0]?.name).toBe("database_size");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Sql/servers/srv-1/databases/db-1/usages"
    );
    expect(url.searchParams.get("api-version")).toBe("2014-04-01");
  });

  test("listServerUsages calls the server usages endpoint on a custom host", async () => {
    const mock = makeFetch([jsonResponse(SERVER_USAGES)]);
    const client = new SqlUsagesClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.listServerUsages({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      serverName: "srv-1",
    });

    expect(result?.value[0]?.unit).toBe("DTUs");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Sql/servers/srv-1/usages"
    );
    expect(url.searchParams.get("api-version")).toBe("2014-04-01");
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(SERVER_USAGES),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listServerUsages({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      serverName: "srv-1",
    });

    expect(result?.value.length).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 twice before giving up and throws ApiError", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(
      client.listServerUsages({ subscriptionId: "sub-1", resourceGroupName: "rg-1", serverName: "srv-1" })
    ).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.listDatabaseUsages({
        subscriptionId: "sub-1",
        resourceGroupName: "rg-1",
        serverName: "srv-1",
        databaseName: "db-1",
      })
    ).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.listServerUsages({ subscriptionId: "sub-1", resourceGroupName: "rg-1", serverName: "srv-1" })
    ).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an empty subscription id before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.listServerUsages({ subscriptionId: "", resourceGroupName: "rg-1", serverName: "srv-1" })
    ).rejects.toThrow("subscriptionId is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(
      client.listServerUsages({ subscriptionId: "sub-1", resourceGroupName: "rg-1", serverName: "srv-1" })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(
      client.listServerUsages({ subscriptionId: "sub-1", resourceGroupName: "rg-1", serverName: "srv-1" })
    ).rejects.toThrow("Unsupported protocol");
  });
});

describe("MCP tool handlers", () => {
  test("sql_database_usages_list handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse(DATABASE_USAGES)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "sql_database_usages_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      serverName: "srv-1",
      databaseName: "db-1",
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toBeDefined();
    expect(mock.calls.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toEndWith("/databases/db-1/usages");
  });

  test("sql_server_usages_list handler returns the usage list", async () => {
    const mock = makeFetch([jsonResponse(SERVER_USAGES)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "sql_server_usages_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ subscriptionId: "sub-1", resourceGroupName: "rg-1", serverName: "srv-1" });
    expect(result).toEqual(SERVER_USAGES);
    expect(mock.calls[0]?.method).toBe("GET");
  });
});

describe("Zod schemas", () => {
  test("DatabaseUsagesListInput requires every path parameter", () => {
    expect(DatabaseUsagesListInput.safeParse({ subscriptionId: "s" }).success).toBe(false);
    expect(
      DatabaseUsagesListInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        serverName: "srv",
        databaseName: "db",
      }).success
    ).toBe(true);
  });

  test("ServerUsagesListInput rejects unknown properties and empty values", () => {
    expect(
      ServerUsagesListInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        serverName: "srv",
        unexpected: true,
      }).success
    ).toBe(false);
    expect(ServerUsagesListInput.safeParse({ subscriptionId: "", resourceGroupName: "rg", serverName: "srv" }).success).toBe(
      false
    );
  });
});

import { describe, expect, test } from "bun:test";
import {
  ApiError,
  RestorableDroppedManagedDatabasesClient,
  SDK_ENDPOINTS,
  buildPath,
  createClient,
  sanitizePathParam,
} from "../src/client.js";
import { GetInput, ListByInstanceInput, MCP_TOOLS, createTools, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

const TEMPLATE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/restorableDroppedDatabases";

const INSTANCE_PATH =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Sql/managedInstances/mi-1/restorableDroppedDatabases";

const DATABASE = {
  id: `${INSTANCE_PATH}/testdb,131403269876900000`,
  location: "southeastasia",
  name: "testdb,131403269876900000",
  type: "Microsoft.Sql/managedInstances/restorableDroppedDatabases",
  properties: {
    creationDate: "2017-05-07T04:41:33.937Z",
    databaseName: "testdb",
    deletionDate: "2017-05-27T02:49:47.690Z",
    earliestRestoreDate: "2017-05-07T04:41:33.937Z",
  },
};

const LIST_RESULT = { value: [DATABASE], nextLink: "https://management.azure.com/next" };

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
  test("SDK_ENDPOINTS declares exactly two operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(2);
  });

  test("SDK_ENDPOINTS lists the instance collection path", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toContain(`GET ${TEMPLATE_PATH}`);
  });

  test("SDK_ENDPOINTS lists the single database path", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toContain(`GET ${TEMPLATE_PATH}/{restorableDroppedDatabaseId}`);
  });

  test("SDK_ENDPOINTS preserves the spec operation ids", () => {
    const ids = SDK_ENDPOINTS.map((entry) => entry.operationId);
    expect(ids).toEqual([
      "RestorableDroppedManagedDatabases_ListByInstance",
      "RestorableDroppedManagedDatabases_Get",
    ]);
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
    expect(findTool("sql_restorable_dropped_managed_databases_get")?.method).toBe("GET");
    expect(findTool("unknown_tool")).toBeUndefined();
  });
});

describe("path handling", () => {
  test("buildPath substitutes every template parameter", () => {
    expect(
      buildPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}", {
        subscriptionId: "sub-1",
        resourceGroupName: "rg-1",
      })
    ).toBe("/subscriptions/sub-1/resourceGroups/rg-1");
  });

  test("buildPath throws on a missing parameter", () => {
    expect(() => buildPath("/subscriptions/{subscriptionId}", {})).toThrow("Missing required path parameter");
  });

  test("sanitizePathParam blocks traversal and keeps segment separators", () => {
    expect(sanitizePathParam("/subscriptions/sub-1/resourceGroups/rg-1")).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1"
    );
    expect(sanitizePathParam("testdb,131403269876900000")).toBe("testdb%2C131403269876900000");
    expect(() => sanitizePathParam("../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a%2eb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\r\nb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("")).toThrow("Unsafe path parameter");
  });
});

describe("RestorableDroppedManagedDatabasesClient", () => {
  test("listByInstance issues a GET with api-version and returns the page", async () => {
    const mock = makeFetch([jsonResponse(LIST_RESULT)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listByInstance({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      managedInstanceName: "mi-1",
    });

    expect(result?.value?.[0]?.properties?.databaseName).toBe("testdb");
    expect(result?.nextLink).toBe("https://management.azure.com/next");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(INSTANCE_PATH);
    expect(url.searchParams.get("api-version")).toBe("2017-03-01-preview");
  });

  test("get reads a single database and encodes the id parameter", async () => {
    const mock = makeFetch([jsonResponse(DATABASE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.get({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      managedInstanceName: "mi-1",
      restorableDroppedDatabaseId: "testdb,131403269876900000",
    });

    expect(result?.location).toBe("southeastasia");
    expect(result?.properties?.deletionDate).toBe("2017-05-27T02:49:47.690Z");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${INSTANCE_PATH}/testdb%2C131403269876900000`);
  });

  test("honours a custom base URL", async () => {
    const mock = makeFetch([jsonResponse(LIST_RESULT)]);
    const client = new RestorableDroppedManagedDatabasesClient({
      fetch: mock.fetch,
      baseUrl: "https://example.test/prefix",
    });
    await client.listByInstance({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      managedInstanceName: "mi-1",
    });

    expect(mock.calls[0]?.url).toStartWith("https://example.test/prefix/subscriptions/sub-1/");
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(LIST_RESULT),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listByInstance({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      managedInstanceName: "mi-1",
    });

    expect(result?.value?.length).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 up to maxRetries and then throws ApiError", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(
      client.listByInstance({ subscriptionId: "sub-1", resourceGroupName: "rg-1", managedInstanceName: "mi-1" })
    ).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.get({
        subscriptionId: "sub-1",
        resourceGroupName: "rg-1",
        managedInstanceName: "mi-1",
        restorableDroppedDatabaseId: "db",
      })
    ).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.listByInstance({ subscriptionId: "sub-1", resourceGroupName: "rg-1", managedInstanceName: "mi-1" })
    ).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an empty subscription id before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.listByInstance({ subscriptionId: "", resourceGroupName: "rg-1", managedInstanceName: "mi-1" })
    ).rejects.toThrow("subscriptionId is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(
      client.listByInstance({ subscriptionId: "sub-1", resourceGroupName: "rg-1", managedInstanceName: "mi-1" })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(
      client.listByInstance({ subscriptionId: "sub-1", resourceGroupName: "rg-1", managedInstanceName: "mi-1" })
    ).rejects.toThrow("Unsupported protocol");
  });
});

describe("MCP tool handlers", () => {
  test("list tool validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse(LIST_RESULT)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "sql_restorable_dropped_managed_databases_list_by_instance");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      managedInstanceName: "mi-1",
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toEqual(LIST_RESULT);
    expect(mock.calls.length).toBe(1);
  });

  test("get tool returns the database resource", async () => {
    const mock = makeFetch([jsonResponse(DATABASE)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "sql_restorable_dropped_managed_databases_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      managedInstanceName: "mi-1",
      restorableDroppedDatabaseId: "testdb,131403269876900000",
    });
    expect(result).toEqual(DATABASE);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(`${INSTANCE_PATH}/testdb%2C131403269876900000`);
  });

  test("get tool rejects invalid input before calling the SDK", async () => {
    const mock = makeFetch([jsonResponse(DATABASE)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "sql_restorable_dropped_managed_databases_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    await expect(entry.handler({ subscriptionId: "sub-1" })).rejects.toThrow();
    expect(mock.calls.length).toBe(0);
  });
});

describe("Zod schemas", () => {
  test("ListByInstanceInput rejects unknown properties", () => {
    expect(
      ListByInstanceInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        managedInstanceName: "mi",
        unexpected: true,
      }).success
    ).toBe(false);
  });

  test("ListByInstanceInput rejects an empty managed instance name", () => {
    expect(
      ListByInstanceInput.safeParse({ subscriptionId: "s", resourceGroupName: "rg", managedInstanceName: "" }).success
    ).toBe(false);
  });

  test("GetInput requires the dropped database id", () => {
    expect(
      GetInput.safeParse({ subscriptionId: "s", resourceGroupName: "rg", managedInstanceName: "mi" }).success
    ).toBe(false);
    expect(
      GetInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        managedInstanceName: "mi",
        restorableDroppedDatabaseId: "db,1",
      }).success
    ).toBe(true);
  });
});

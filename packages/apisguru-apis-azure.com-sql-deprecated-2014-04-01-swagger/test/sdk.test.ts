import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  SqlClient,
  buildPath,
  createClient,
  sanitizePathParam,
} from "../src/client.js";
import {
  ExtensionsGetInput,
  MCP_TOOLS,
  TransparentDataEncryptionConfigurationsListByDatabaseInput,
  createTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

const EXTENSIONS = {
  value: [
    {
      id: "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Sql/servers/srv/databases/db/extensions/import",
      name: "import",
      type: "Microsoft.Sql/servers/databases/extensions",
    },
  ],
};

const TDE_LIST = {
  value: [
    {
      id: "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Sql/servers/srv/databases/db/transparentDataEncryption/current",
      location: "North Europe",
      name: "current",
      properties: { status: "Enabled" },
      type: "Microsoft.Sql/servers/databases/transparentDataEncryption",
    },
  ],
};

const SCOPE = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  serverName: "srv-1",
  databaseName: "db-1",
};

const DATABASE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}";

const DATABASE_PATH =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Sql/servers/srv-1/databases/db-1";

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
  test("SDK_ENDPOINTS covers all 3 deprecated Azure SQL operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(3);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.has(`GET ${DATABASE_TEMPLATE}/extensions`)).toBe(true);
    expect(keys.has(`GET ${DATABASE_TEMPLATE}/extensions/{extensionName}`)).toBe(true);
    expect(keys.has(`GET ${DATABASE_TEMPLATE}/transparentDataEncryption`)).toBe(true);
    const operationIds = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(operationIds.has("Extensions_ListByDatabase")).toBe(true);
    expect(operationIds.has("Extensions_Get")).toBe(true);
    expect(operationIds.has("TransparentDataEncryptionConfigurations_ListByDatabase")).toBe(true);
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
    expect(findTool("sql_extensions_get")?.operationId).toBe("Extensions_Get");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("path handling", () => {
  test("buildPath substitutes every template parameter", () => {
    expect(
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.Sql/servers/{serverName}", {
        subscriptionId: "sub-1",
        serverName: "srv-1",
      })
    ).toBe("/subscriptions/sub-1/providers/Microsoft.Sql/servers/srv-1");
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

describe("SqlClient", () => {
  test("listExtensions calls the extensions endpoint with api-version", async () => {
    const mock = makeFetch([jsonResponse(EXTENSIONS)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listExtensions(SCOPE);

    expect(result?.value?.[0]?.name).toBe("import");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`${DATABASE_PATH}/extensions`);
    expect(url.searchParams.get("api-version")).toBe("2014-04-01");
  });

  test("getExtension resolves the extension name into the path", async () => {
    const mock = makeFetch([jsonResponse({ name: "import" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getExtension({ ...SCOPE, extensionName: "import" });

    expect(result?.name).toBe("import");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${DATABASE_PATH}/extensions/import`);
    expect(url.searchParams.get("api-version")).toBe("2014-04-01");
  });

  test("listTransparentDataEncryptionConfigurations forwards $expand and parses the list", async () => {
    const mock = makeFetch([jsonResponse(TDE_LIST)]);
    const client = new SqlClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.listTransparentDataEncryptionConfigurations({
      ...SCOPE,
      expand: "serviceTierAdvisors,transparentDataEncryption",
    });

    expect(result?.value?.[0]?.properties?.status).toBe("Enabled");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(`${DATABASE_PATH}/transparentDataEncryption`);
    expect(url.searchParams.get("$expand")).toBe("serviceTierAdvisors,transparentDataEncryption");
  });

  test("omits $expand when not provided", async () => {
    const mock = makeFetch([jsonResponse(TDE_LIST)]);
    const client = createClient({ fetch: mock.fetch });
    await client.listTransparentDataEncryptionConfigurations(SCOPE);

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.has("$expand")).toBe(false);
  });

  test("honours a custom api-version", async () => {
    const mock = makeFetch([jsonResponse(EXTENSIONS)]);
    const client = createClient({ fetch: mock.fetch, apiVersion: "2014-04-01-preview" });
    await client.listExtensions(SCOPE);

    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2014-04-01-preview");
  });

  test("rejects an empty subscription id before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.listExtensions({ ...SCOPE, subscriptionId: "" })).rejects.toThrow(
      "subscriptionId is required"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects an empty extension name before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getExtension({ ...SCOPE, extensionName: "" })).rejects.toThrow(
      "extensionName is required"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(EXTENSIONS),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listExtensions(SCOPE);

    expect(result?.value?.length).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 twice before giving up and throws ApiError", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(client.listExtensions(SCOPE)).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 400 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "bad request" }, 400)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getExtension({ ...SCOPE, extensionName: "import" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listExtensions(SCOPE)).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(client.listExtensions(SCOPE)).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.listExtensions(SCOPE)).rejects.toThrow("Unsupported protocol");
  });

  test("blocks a path traversal in a database name", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.listExtensions({ ...SCOPE, databaseName: "../../secrets" })).rejects.toThrow(
      "Unsafe path parameter"
    );
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("sql_extensions_list_by_database handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse(EXTENSIONS)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "sql_extensions_list_by_database");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse(SCOPE);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toEqual(EXTENSIONS);
    expect(mock.calls.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(`${DATABASE_PATH}/extensions`);
  });

  test("sql_extensions_get handler resolves the extension endpoint", async () => {
    const mock = makeFetch([jsonResponse({ name: "import" })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "sql_extensions_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ ...SCOPE, extensionName: "import" });
    expect(result).toEqual({ name: "import" });
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(`${DATABASE_PATH}/extensions/import`);
  });

  test("sql_transparent_data_encryption_configurations_list_by_database handler returns the list", async () => {
    const mock = makeFetch([jsonResponse(TDE_LIST)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "sql_transparent_data_encryption_configurations_list_by_database");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ ...SCOPE, expand: "transparentDataEncryption" });
    expect(result).toEqual(TDE_LIST);
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("$expand")).toBe("transparentDataEncryption");
  });

  test("handler rejects input that fails the strict schema", async () => {
    const mock = makeFetch([jsonResponse(EXTENSIONS)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "sql_extensions_list_by_database");
    expect(entry).toBeDefined();
    if (!entry) return;

    await expect(entry.handler({ ...SCOPE, unexpected: true })).rejects.toThrow();
    expect(mock.calls.length).toBe(0);
  });
});

describe("Zod schemas", () => {
  test("TransparentDataEncryptionConfigurationsListByDatabaseInput rejects unknown properties", () => {
    expect(
      TransparentDataEncryptionConfigurationsListByDatabaseInput.safeParse({ ...SCOPE, unexpected: true }).success
    ).toBe(false);
  });

  test("TransparentDataEncryptionConfigurationsListByDatabaseInput rejects a missing database name", () => {
    const partial = {
      subscriptionId: SCOPE.subscriptionId,
      resourceGroupName: SCOPE.resourceGroupName,
      serverName: SCOPE.serverName,
    };
    expect(TransparentDataEncryptionConfigurationsListByDatabaseInput.safeParse(partial).success).toBe(false);
  });

  test("ExtensionsGetInput restricts extensionName to the import enum", () => {
    expect(ExtensionsGetInput.safeParse({ ...SCOPE, extensionName: "import" }).success).toBe(true);
    expect(ExtensionsGetInput.safeParse({ ...SCOPE, extensionName: "export" }).success).toBe(false);
    expect(ExtensionsGetInput.safeParse(SCOPE).success).toBe(false);
  });
});

import { describe, expect, test } from "bun:test";
import { ApiError, CosmosDbClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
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

const SCOPE = { subscriptionId: "subid", resourceGroupName: "rg1", accountName: "ddb1" };
const ENDPOINT_COUNT = SDK_ENDPOINTS.length;

function pathParamsOf(template: string): string[] {
  return [...template.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "").filter(Boolean);
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with unique method/path and operation id", () => {
    expect(ENDPOINT_COUNT).toBe(89);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(ENDPOINT_COUNT);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(ENDPOINT_COUNT);
    expect(keys).toContain("HEAD /providers/Microsoft.DocumentDB/databaseAccountNames/{accountName}");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}/readonlykeys"
    );
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}/sourceRegion/{sourceRegion}/targetRegion/{targetRegion}/percentile/metrics"
    );
  });

  test("invoke reaches every declared endpoint with filled path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new CosmosDbClient({ fetch, maxRetries: 0 });
    for (const [index, endpoint] of SDK_ENDPOINTS.entries()) {
      const params: Record<string, string> = {};
      for (const name of pathParamsOf(endpoint.path)) {
        params[name] = `${name}-value`;
      }
      await client.invoke(endpoint.operationId, params);
      const call = calls[index];
      if (!call) {
        throw new Error(`no request recorded for ${endpoint.operationId}`);
      }
      expect(call.method).toBe(endpoint.method);
      expect(call.url.pathname).toBe(endpoint.path.replace(/\{([^}]+)\}/g, (_m, key: string) => `${key}-value`));
      expect(call.url.searchParams.get("api-version")).toBe("2015-04-08");
    }
    expect(calls).toHaveLength(ENDPOINT_COUNT);
  });

  test("invoke rejects unknown operation ids and missing path parameters", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new CosmosDbClient({ fetch, maxRetries: 0 });
    await expect(client.invoke("Nope_Missing")).rejects.toThrow("Unknown operationId");
    await expect(client.invoke("DatabaseAccounts_Get", { subscriptionId: "s" })).rejects.toThrow(
      "Missing path parameter: resourceGroupName"
    );
  });
});

describe("CosmosDbClient", () => {
  test("getDatabaseAccount hits the account path with bearer auth", async () => {
    const account = { id: "ddb1", name: "ddb1", type: "Microsoft.DocumentDB/databaseAccounts" };
    const { fetch, calls } = mockFetch(() => json(account));
    const client = createClient({ fetch, token: "secret-token" });
    const result = await client.getDatabaseAccount(SCOPE);
    expect(result).toEqual(account);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url.pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.DocumentDB/databaseAccounts/ddb1"
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createOrUpdateDatabaseAccount sends a JSON body on PUT", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "ddb1" }));
    const client = new CosmosDbClient({ fetch });
    const body = {
      location: "West US",
      properties: {
        databaseAccountOfferType: "Standard",
        locations: [{ locationName: "East US" }],
      },
    };
    await client.createOrUpdateDatabaseAccount(SCOPE, body);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("listDatabaseAccountMetrics forwards the OData filter", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new CosmosDbClient({ fetch });
    await client.listDatabaseAccountMetrics(SCOPE, { filter: "name.value eq 'Total Requests'" });
    expect(calls[0]?.url.searchParams.get("$filter")).toBe("name.value eq 'Total Requests'");
  });

  test("listKeys posts to the listKeys path and decodes keys", async () => {
    const keys = { primaryMasterKey: "a", secondaryMasterKey: "b" };
    const { fetch, calls } = mockFetch(() => json(keys));
    const client = new CosmosDbClient({ fetch });
    await expect(client.listKeys(SCOPE)).resolves.toEqual(keys);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.pathname.endsWith("/databaseAccounts/ddb1/listKeys")).toBe(true);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new CosmosDbClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listOperations()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new CosmosDbClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unauthorized" }, 401));
    const client = new CosmosDbClient({ fetch, maxRetries: 3 });
    await expect(client.getDatabaseAccount(SCOPE)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new CosmosDbClient({ fetch, maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new CosmosDbClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listOperations({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs", () => {
    const client = new CosmosDbClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.DocumentDB/operations")).toThrow("Unsupported protocol");
  });

  test("rejects path traversal segments", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new CosmosDbClient({ fetch, maxRetries: 0 });
    await expect(client.invoke("DatabaseAccounts_Get", { ...SCOPE, accountName: ".." })).rejects.toThrow(
      "Path traversal segment rejected"
    );
  });

  test("rejects header values containing CRLF", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new CosmosDbClient({ fetch, headers: { "X-Test": "a\r\nb" }, maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(ENDPOINT_COUNT);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
  });

  test("every tool validates its required path parameters", () => {
    for (const tool of MCP_TOOLS) {
      const missing = tool.inputSchema.safeParse({});
      expect(missing.success).toBe(pathParamsOf(tool.path).length === 0);
    }
  });

  test("list_operations handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "Microsoft.DocumentDB/databaseAccounts/read" }] }));
    const tools = createMcpTools(new CosmosDbClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      value: [{ name: "Microsoft.DocumentDB/databaseAccounts/read" }],
    });
  });

  test("database_accounts_get handler forwards path params and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "ddb1" }));
    const server = createMcpServer(new CosmosDbClient({ fetch }));
    const ok = await server.callTool("database_accounts_get", SCOPE);
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.url.pathname.endsWith("/databaseAccounts/ddb1")).toBe(true);

    const failing = createMcpServer(
      new CosmosDbClient({ fetch: mockFetch(() => json({ code: "NotFound" }, 404)).fetch })
    );
    const failure = await failing.callTool("database_accounts_get", SCOPE);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("database_accounts_patch sends the body and rejects a missing body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "ddb1" }));
    const server = createMcpServer(new CosmosDbClient({ fetch }));
    const result = await server.callTool("database_accounts_patch", { ...SCOPE, body: { tags: { env: "test" } } });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { env: "test" } });

    const invalid = await server.callTool("database_accounts_patch", SCOPE);
    expect(invalid.isError).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new CosmosDbClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(ENDPOINT_COUNT);
  });
});

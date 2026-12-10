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
    calls.push({
      url: url.toString(),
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

const scope = { subscriptionId: "subid", resourceGroupName: "rg1", accountName: "ddb1" };
const accountTemplate =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}";
const accountPath =
  "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.DocumentDB/databaseAccounts/ddb1";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(89);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(keys).toContain(`GET ${accountTemplate}`);
    expect(keys).toContain("HEAD /providers/Microsoft.DocumentDB/databaseAccountNames/{accountName}");
    expect(keys).toContain(`POST ${accountTemplate}/readonlykeys`);
  });
});

describe("OrchidClient", () => {
  test("getDatabaseAccount hits the ARM account path with api-version", async () => {
    const account = { id: "id-1", name: "ddb1", kind: "GlobalDocumentDB", properties: { provisioningState: "Succeeded" } };
    const { fetch, calls } = mockFetch(() => json(account));
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const result = await client.getDatabaseAccount(scope);
    expect(result).toEqual(account);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(`https://management.azure.com${accountPath}?api-version=2016-03-31`);
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });

  test("createOrUpdateDatabaseAccount sends a JSON body with PUT", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "ddb1" }));
    const client = createClient({ fetch });
    const payload = { location: "West US", properties: { databaseAccountOfferType: "Standard" } };
    await client.createOrUpdateDatabaseAccount(scope, payload);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(payload);
  });

  test("checkNameExists maps HEAD 404 to false and 200 to true", async () => {
    const existing = mockFetch(() => new Response(null, { status: 200 }));
    await expect(new OrchidClient({ fetch: existing.fetch }).checkNameExists("ddb1")).resolves.toBe(true);
    const missing = mockFetch(() => new Response(null, { status: 404 }));
    await expect(new OrchidClient({ fetch: missing.fetch }).checkNameExists("ddb1")).resolves.toBe(false);
  });

  test("listKeys posts and decodes the key envelope", async () => {
    const keys = { primaryMasterKey: "k1", secondaryMasterKey: "k2" };
    const { fetch, calls } = mockFetch(() => json(keys));
    await expect(new OrchidClient({ fetch }).listKeys(scope)).resolves.toEqual(keys);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(`https://management.azure.com${accountPath}/listKeys?api-version=2016-03-31`);
  });

  test("metric filters are forwarded as $filter", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const filter = "(name.value eq 'Total Requests')";
    await new OrchidClient({ fetch }).listCollectionMetrics(
      { ...scope, databaseRid: "dbRid", collectionRid: "colRid" },
      { filter }
    );
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${accountPath}/databases/dbRid/collections/colRid/metrics`);
    expect(url.searchParams.get("$filter")).toBe(filter);
    expect(url.searchParams.get("api-version")).toBe("2016-03-31");
  });

  test("path parameters are percent-encoded", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    await new OrchidClient({ fetch }).listRegionMetrics({ ...scope, region: "North Europe" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${accountPath}/region/North%20Europe/metrics`);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listTables(scope)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listSqlDatabases(scope).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "forbidden" }, 401));
    await expect(new OrchidClient({ fetch, maxRetries: 3 }).listOperations()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    await expect(new OrchidClient({ fetch, maxRetries: 0 }).listOperations()).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listOperations({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and missing path parameters", () => {
    expect(() =>
      new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers/Microsoft.DocumentDB/operations")
    ).toThrow("Unsupported protocol");
    expect(() => new OrchidClient().buildUrl(accountTemplate)).toThrow("Missing path parameter");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.listOperations()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_database_account handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "ddb1" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "database_accounts_get");
    if (!tool) {
      throw new Error("database_accounts_get tool missing");
    }
    const result = await tool.handler(scope);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"name\":\"ddb1\"}");
    expect(calls[0]?.method).toBe("GET");
  });

  test("validates required input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("database_accounts_get", { ...scope, accountName: "Bad_Name" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("database_accounts_get", scope);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("metric tools require a filter and forward it as $filter", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const args = { ...scope, databaseRid: "dbRid", collectionRid: "colRid" };
    const missing = await server.callTool("collection_list_metrics", args);
    expect(missing.isError).toBe(true);
    const ok = await server.callTool("collection_list_metrics", { ...args, filter: "name.value eq 'Storage'" });
    expect(ok.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$filter")).toBe("name.value eq 'Storage'");
    expect(url.searchParams.has("filter")).toBe(false);
  });

  test("write tools send their body payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "ddb1" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("database_accounts_regenerate_key", {
      ...scope,
      body: { keyKind: "primary" },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ keyKind: "primary" });
    expect(new URL(calls[0]?.url ?? "").searchParams.has("body")).toBe(false);
  });

  test("unknown tools return an error result and listTools matches the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
    expect(server.version).toBe("2016-03-31");
  });
});

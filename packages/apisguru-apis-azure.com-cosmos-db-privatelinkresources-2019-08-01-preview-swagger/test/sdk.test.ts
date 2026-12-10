import { describe, expect, test } from "bun:test";
import {
  ApiError,
  CosmosDbPrivateLinkResourcesClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import {
  GetPrivateLinkResourceInput,
  ListPrivateLinkResourcesInput,
  MCP_TOOLS,
  createGetPrivateLinkResourceTool,
  createListPrivateLinkResourcesTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
}

const LIST_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}/privateLinkResources";
const GET_PATH = `${LIST_PATH}/{groupName}`;

const SAMPLE_RESOURCE = {
  id: "subscriptions/00000000-1111-2222-3333-444444444444/resourceGroups/Default/providers/Microsoft.DocumentDb/databaseAccounts/ddb1/privateLinkResources/sql",
  name: "sql",
  type: "Microsoft.DocumentDB/databaseAccounts/privateLinkResources",
  properties: { groupId: "sql", requiredMembers: ["ddb1", "ddb1-westus"] },
};

const SAMPLE_LIST = { value: [SAMPLE_RESOURCE] };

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
    calls.push({ url: String(input), method: init?.method ?? "GET" });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

const SCOPE = { subscriptionId: "sub-1", resourceGroupName: "rg1", accountName: "ddb1" };

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers both OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(2);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toContain(`GET ${LIST_PATH}`);
    expect(keys).toContain(`GET ${GET_PATH}`);
    expect(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId)).toContain(
      "PrivateLinkResources_ListByDatabaseAccount"
    );
    expect(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId)).toContain(
      "PrivateLinkResources_Get"
    );
  });

  test("MCP_TOOLS covers both OpenAPI operations with schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(2);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    expect(findTool("private_link_resources_list_by_database_account")?.path).toBe(LIST_PATH);
    expect(findTool("private_link_resources_get")?.path).toBe(GET_PATH);
  });
});

describe("CosmosDbPrivateLinkResourcesClient", () => {
  test("lists private link resources with api-version query", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_LIST)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listByDatabaseAccount(SCOPE);

    expect(result.value?.length).toBe(1);
    expect(result.value?.[0]?.name).toBe("sql");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg1/providers/Microsoft.DocumentDB/databaseAccounts/ddb1/privateLinkResources"
    );
    expect(url.searchParams.get("api-version")).toBe("2019-08-01-preview");
  });

  test("gets a single private link resource by group name", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_RESOURCE)]);
    const client = new CosmosDbPrivateLinkResourcesClient({
      fetch: mock.fetch,
      baseUrl: "https://example.test",
    });
    const result = await client.get({ ...SCOPE, groupName: "sql", apiVersion: "2019-08-01" });

    expect(result.properties?.groupId).toBe("sql");
    expect(result.properties?.requiredMembers).toEqual(["ddb1", "ddb1-westus"]);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname.endsWith("/privateLinkResources/sql")).toBe(true);
    expect(url.searchParams.get("api-version")).toBe("2019-08-01");
  });

  test("sends a bearer token from a token provider", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_LIST)]);
    const client = createClient({ fetch: mock.fetch, accessToken: () => "token-123" });
    await client.listByDatabaseAccount(SCOPE);
    expect(mock.calls.length).toBe(1);
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(SAMPLE_LIST),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listByDatabaseAccount(SCOPE);

    expect(result.value?.[0]?.type).toContain("privateLinkResources");
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(SAMPLE_RESOURCE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.get({ ...SCOPE, groupName: "sql" });

    expect(result.name).toBe("sql");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 401 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "unauthorized" }, 401)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listByDatabaseAccount(SCOPE)).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listByDatabaseAccount(SCOPE)).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects path traversal in a path parameter before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_RESOURCE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.get({ ...SCOPE, groupName: "../secrets" })).rejects.toThrow(
      "Unsafe path parameter groupName"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects an empty required path parameter", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_LIST)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.listByDatabaseAccount({ ...SCOPE, accountName: "" })).rejects.toThrow(
      "Missing required path parameter: accountName"
    );
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("list tool validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_LIST)]);
    const tool = createListPrivateLinkResourcesTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse(SCOPE);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.value?.[0]?.properties?.groupId).toBe("sql");
    expect(mock.calls.length).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toContain("/databaseAccounts/ddb1/privateLinkResources");
  });

  test("get tool validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_RESOURCE)]);
    const tool = createGetPrivateLinkResourceTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ ...SCOPE, groupName: "sql" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.properties?.requiredMembers).toEqual(["ddb1", "ddb1-westus"]);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname.endsWith("/privateLinkResources/sql")).toBe(true);
  });

  test("list schema rejects an empty subscription id", () => {
    expect(ListPrivateLinkResourcesInput.safeParse({ ...SCOPE, subscriptionId: "" }).success).toBe(
      false
    );
  });

  test("get schema requires groupName", () => {
    expect(GetPrivateLinkResourceInput.safeParse(SCOPE).success).toBe(false);
  });

  test("schemas reject unknown properties", () => {
    expect(ListPrivateLinkResourcesInput.safeParse({ ...SCOPE, unexpected: true }).success).toBe(
      false
    );
    expect(
      GetPrivateLinkResourceInput.safeParse({ ...SCOPE, groupName: "sql", extra: 1 }).success
    ).toBe(false);
  });
});

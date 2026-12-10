import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  ACCOUNT,
  ACCOUNT_LIST,
  ACCOUNT_NAME,
  ACCOUNT_PATH,
  BLOB_CONTAINER,
  CONTAINER_LIST,
  CONTAINER_NAME,
  CONTAINER_PATH,
  RESOURCE_GROUP,
  SAS_TOKENS,
  STORAGE_ACCOUNT,
  STORAGE_LIST,
  STORAGE_NAME,
  STORAGE_PATH,
  STORE_ACCOUNT,
  STORE_LIST,
  STORE_NAME,
  STORE_PATH,
  SUB_ID,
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
    const headers = new Headers(init?.headers);
    calls.push({
      url,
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

const ACCOUNT_PARAMS = { resourceGroupName: RESOURCE_GROUP, accountName: ACCOUNT_NAME } as const;
const STORE_PARAMS = { ...ACCOUNT_PARAMS, dataLakeStoreAccountName: STORE_NAME } as const;
const STORAGE_PARAMS = { ...ACCOUNT_PARAMS, storageAccountName: STORAGE_NAME } as const;
const CONTAINER_PARAMS = { ...STORAGE_PARAMS, containerName: CONTAINER_NAME } as const;
const ACCOUNTS_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.DataLakeAnalytics/accounts`;
const ACCOUNTS_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeAnalytics/accounts";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.DataLakeAnalytics/accounts");
    expect(keys).toContain(`GET ${ACCOUNTS_TEMPLATE}`);
    expect(keys).toContain(`DELETE ${ACCOUNTS_TEMPLATE}/{accountName}`);
    expect(keys).toContain(`GET ${ACCOUNTS_TEMPLATE}/{accountName}`);
    expect(keys).toContain(`PATCH ${ACCOUNTS_TEMPLATE}/{name}`);
    expect(keys).toContain(`PUT ${ACCOUNTS_TEMPLATE}/{name}`);
    expect(keys).toContain(`PATCH ${ACCOUNTS_TEMPLATE}/{accountName}/StorageAccounts/{storageAccountName}`);
    expect(keys).toContain(
      `POST ${ACCOUNTS_TEMPLATE}/{accountName}/StorageAccounts/{storageAccountName}/Containers/{containerName}/listSasTokens`
    );
    expect(SDK_ENDPOINTS).toHaveLength(18);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(18);
    expect(new Set(keys).size).toBe(18);
  });
});

describe("OrchidClient", () => {
  test("listAccounts hits the subscription accounts path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-123", subscriptionId: SUB_ID });
    const result = await client.listAccounts();
    expect(result).toEqual(ACCOUNT_LIST);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(`/subscriptions/${SUB_ID}/providers/Microsoft.DataLakeAnalytics/accounts`);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2015-10-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("listAccounts forwards OData query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT_LIST));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    await client.listAccounts({ $top: 5, $count: true, $filter: "name eq 'a'", $skip: 0 });
    expect(calls[0]?.url.searchParams.get("$top")).toBe("5");
    expect(calls[0]?.url.searchParams.get("$count")).toBe("true");
    expect(calls[0]?.url.searchParams.get("$filter")).toBe("name eq 'a'");
    expect(calls[0]?.url.searchParams.get("$skip")).toBe("0");
  });

  test("listByResourceGroup scopes the listing to one resource group", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT_LIST));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.listByResourceGroup(RESOURCE_GROUP);
    expect(result.value).toHaveLength(1);
    expect(calls[0]?.url.pathname).toBe(ACCOUNTS_PATH);
  });

  test("getAccount interpolates resource group and account name into the path", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.getAccount(ACCOUNT_PARAMS);
    expect(result.properties?.state).toBe("active");
    expect(calls[0]?.url.pathname).toBe(ACCOUNT_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("create and update account target the {name} path with JSON bodies", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT, 201));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const body = { location: "westus", properties: { maxDegreeOfParallelism: 30 } };
    const created = await client.createAccount(ACCOUNT_PARAMS, body);
    expect(created.name).toBe(ACCOUNT_NAME);
    const updated = await client.updateAccount(ACCOUNT_PARAMS, { tags: { a: "b" } });
    expect(updated.location).toBe("westus");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH"]);
    expect(calls.every((call) => call.url.pathname === `${ACCOUNTS_PATH}/${ACCOUNT_NAME}`)).toBe(true);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
    expect(calls[1]?.headers.get("Content-Type")).toBe("application/json");
  });

  test("deleteAccount tolerates a 202 long-running response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    await expect(client.deleteAccount(ACCOUNT_PARAMS)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url.pathname).toBe(ACCOUNT_PATH);
  });

  test("listDataLakeStoreAccounts keeps the trailing slash of the spec path", async () => {
    const { fetch, calls } = mockFetch(() => json(STORE_LIST));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.listDataLakeStoreAccounts(ACCOUNT_PARAMS);
    expect(result.count).toBe(1);
    expect(calls[0]?.url.pathname).toBe(`${ACCOUNT_PATH}/DataLakeStoreAccounts/`);
  });

  test("get and delete Data Lake Store account use the linked account path", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 200 }) : json(STORE_ACCOUNT)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const info = await client.getDataLakeStoreAccount(STORE_PARAMS);
    expect(info.name).toBe(STORE_NAME);
    await client.deleteDataLakeStoreAccount(STORE_PARAMS);
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `GET ${STORE_PATH}`,
      `DELETE ${STORE_PATH}`,
    ]);
  });

  test("addDataLakeStoreAccount sends the PUT body as JSON", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    await client.addDataLakeStoreAccount(STORE_PARAMS, { properties: { suffix: "azuredatalakestore.net" } });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { suffix: "azuredatalakestore.net" } });
  });

  test("listStorageAccounts keeps the trailing slash of the spec path", async () => {
    const { fetch, calls } = mockFetch(() => json(STORAGE_LIST));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.listStorageAccounts(ACCOUNT_PARAMS);
    expect(result.value?.[0]?.name).toBe(STORAGE_NAME);
    expect(calls[0]?.url.pathname).toBe(`${ACCOUNT_PATH}/StorageAccounts/`);
  });

  test("storage account methods cover GET, PUT, PATCH and DELETE", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "GET" ? json(STORAGE_ACCOUNT) : new Response(null, { status: 200 })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const info = await client.getStorageAccount(STORAGE_PARAMS);
    expect(info.properties.suffix).toBe("core.windows.net");
    await client.addStorageAccount(STORAGE_PARAMS, { properties: { accessKey: "k" } });
    await client.updateStorageAccount(STORAGE_PARAMS, { properties: { accessKey: "k2", suffix: "s" } });
    await client.deleteStorageAccount(STORAGE_PARAMS);
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "PATCH", "DELETE"]);
    expect(calls.every((call) => call.url.pathname === STORAGE_PATH)).toBe(true);
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual({ properties: { accessKey: "k2", suffix: "s" } });
  });

  test("container methods list, get and mint SAS tokens", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/listSasTokens")) return json(SAS_TOKENS);
      if (url.pathname.endsWith("/Containers")) return json(CONTAINER_LIST);
      return json(BLOB_CONTAINER);
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const containers = await client.listStorageContainers(STORAGE_PARAMS);
    expect(containers.value?.[0]?.name).toBe(CONTAINER_NAME);
    const container = await client.getStorageContainer(CONTAINER_PARAMS);
    expect(container.properties?.lastModifiedTime).toBe("2024-01-03T00:00:00Z");
    const tokens = await client.listSasTokens(CONTAINER_PARAMS);
    expect(tokens.value?.[0]?.accessToken).toBe("se=2024-01-01&sig=abc");
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `GET ${STORAGE_PATH}/Containers`,
      `GET ${CONTAINER_PATH}`,
      `POST ${CONTAINER_PATH}/listSasTokens`,
    ]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(ACCOUNT)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getAccount(ACCOUNT_PARAMS)).resolves.toEqual(ACCOUNT);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listAccounts().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 3 });
    await expect(client.getAccount(ACCOUNT_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listAccounts()).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "a/b" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: SUB_ID });
    expect(() => ftpClient.buildUrl("/accounts")).toThrow("Unsupported protocol");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listAccounts({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT));
    let refreshes = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.getAccount(ACCOUNT_PARAMS);
    expect(refreshes).toBe(1);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).size).toBe(SDK_ENDPOINTS.length);
  });

  test("account_list handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(ACCOUNT_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "account_list");
    if (!tool) {
      throw new Error("account_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB_ID, $top: 1 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(ACCOUNT_LIST));
  });

  test("account_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const invalid = await server.callTool("account_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      accountName: "AB",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("account_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      accountName: ACCOUNT_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("account_create and account_update round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      accountName: ACCOUNT_NAME,
      account: { location: "westus", properties: { maxJobCount: 3 } },
    };
    const created = await server.callTool("account_create", base);
    expect(created.isError).toBeUndefined();
    const updated = await server.callTool("account_update", base);
    expect(updated.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH"]);
    expect(calls.every((call) => call.url.pathname === `${ACCOUNTS_PATH}/${ACCOUNT_NAME}`)).toBe(true);
  });

  test("account_delete, add and update storage tools round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "GET" ? json(ACCOUNT) : new Response(null, { status: 200 })
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, accountName: ACCOUNT_NAME };
    const fetched = await server.callTool("account_get", base);
    expect(fetched.isError).toBeUndefined();
    const added = await server.callTool("account_add_data_lake_store_account", {
      ...base,
      dataLakeStoreAccountName: STORE_NAME,
      parameters: { suffix: "azuredatalakestore.net" },
    });
    expect(added.isError).toBeUndefined();
    const storage = await server.callTool("account_add_storage_account", {
      ...base,
      storageAccountName: STORAGE_NAME,
      parameters: { accessKey: "k" },
    });
    expect(storage.isError).toBeUndefined();
    const patched = await server.callTool("account_update_storage_account", {
      ...base,
      storageAccountName: STORAGE_NAME,
      parameters: { accessKey: "k2" },
    });
    expect(patched.isError).toBeUndefined();
    const deleted = await server.callTool("account_delete", base);
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "PUT", "PATCH", "DELETE"]);
  });

  test("container tools dispatch to the right endpoints", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/Containers") ? json(CONTAINER_LIST) : json(SAS_TOKENS)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      accountName: ACCOUNT_NAME,
      storageAccountName: STORAGE_NAME,
    };
    const containers = await server.callTool("account_list_storage_containers", base);
    expect(containers.isError).toBeUndefined();
    const tokens = await server.callTool("account_list_sas_tokens", { ...base, containerName: CONTAINER_NAME });
    expect(tokens.isError).toBeUndefined();
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${STORAGE_PATH}/Containers`,
      `${CONTAINER_PATH}/listSasTokens`,
    ]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});

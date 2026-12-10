import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

const SUB_ID = "sub-0001";
const RESOURCE_GROUP = "rg-storage";
const ACCOUNT_NAME = "orchidsdkstore";
const SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Storage";
const ACCOUNT_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}";
const ACCOUNT_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Storage/storageAccounts/${ACCOUNT_NAME}`;

const ACCOUNT = {
  id: ACCOUNT_PATH,
  name: ACCOUNT_NAME,
  type: "Microsoft.Storage/storageAccounts",
  location: "westus",
  tags: { env: "test" },
  properties: {
    accountType: "Standard_LRS",
    creationTime: "2024-01-01T00:00:00Z",
    primaryLocation: "westus",
    provisioningState: "Succeeded",
    statusOfPrimary: "Available",
    primaryEndpoints: { blob: "https://orchidsdkstore.blob.core.windows.net/" },
  },
} as const;

const ACCOUNT_LIST = { value: [ACCOUNT] };
const KEYS = { key1: "key-one", key2: "key-two" };
const USAGE_LIST = {
  value: [
    {
      unit: "Count",
      currentValue: 1,
      limit: 100,
      name: { value: "StorageAccounts", localizedValue: "Storage Accounts" },
    },
  ],
};
const NAME_CHECK = { nameAvailable: false, reason: "AlreadyExists", message: "already taken" };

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

const ACCOUNT_PARAMS = { resourceGroupName: RESOURCE_GROUP, accountName: ACCOUNT_NAME } as const;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      `POST ${SUBSCRIPTION_PATH}/checkNameAvailability`,
      `GET ${SUBSCRIPTION_PATH}/storageAccounts`,
      `GET ${SUBSCRIPTION_PATH}/usages`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts`,
      `DELETE ${ACCOUNT_TEMPLATE}`,
      `GET ${ACCOUNT_TEMPLATE}`,
      `PATCH ${ACCOUNT_TEMPLATE}`,
      `PUT ${ACCOUNT_TEMPLATE}`,
      `POST ${ACCOUNT_TEMPLATE}/listKeys`,
      `POST ${ACCOUNT_TEMPLATE}/regenerateKey`,
    ]);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(10);
  });
});

describe("OrchidClient", () => {
  test("listStorageAccounts hits the subscription path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-123", subscriptionId: SUB_ID });
    const result = await client.listStorageAccounts();
    expect(result).toEqual(ACCOUNT_LIST);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(`/subscriptions/${SUB_ID}/providers/Microsoft.Storage/storageAccounts`);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2015-06-15");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("getProperties interpolates resource group and account name into the path", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.getProperties(ACCOUNT_PARAMS);
    expect(result.properties?.accountType).toBe("Standard_LRS");
    expect(calls[0]?.url.pathname).toBe(ACCOUNT_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("create sends the PUT body as JSON and update uses PATCH", async () => {
    const { fetch, calls } = mockFetch((_url, init) => json(ACCOUNT, init?.method === "PUT" ? 202 : 200));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    await client.create(ACCOUNT_PARAMS, {
      location: "westus",
      properties: { accountType: "Standard_LRS" },
      tags: { env: "test" },
    });
    await client.update(ACCOUNT_PARAMS, { tags: { env: "prod" } });
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH"]);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "westus",
      properties: { accountType: "Standard_LRS" },
      tags: { env: "test" },
    });
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ tags: { env: "prod" } });
  });

  test("deleteAccount tolerates a 204 No Content response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const deleted = await client.deleteAccount(ACCOUNT_PARAMS);
    expect(deleted).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url.pathname).toBe(ACCOUNT_PATH);
  });

  test("listKeys and regenerateKey post to the account sub-paths", async () => {
    const { fetch, calls } = mockFetch(() => json(KEYS));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const keys = await client.listKeys(ACCOUNT_PARAMS);
    expect(keys.key1).toBe("key-one");
    const regenerated = await client.regenerateKey(ACCOUNT_PARAMS, { keyName: "key2" });
    expect(regenerated.key2).toBe("key-two");
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `POST ${ACCOUNT_PATH}/listKeys`,
      `POST ${ACCOUNT_PATH}/regenerateKey`,
    ]);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ keyName: "key2" });
  });

  test("checkNameAvailability posts the request body to the subscription path", async () => {
    const { fetch, calls } = mockFetch(() => json(NAME_CHECK));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.checkNameAvailability({
      name: ACCOUNT_NAME,
      type: "Microsoft.Storage/storageAccounts",
    });
    expect(result.nameAvailable).toBe(false);
    expect(calls[0]?.url.pathname).toBe(`/subscriptions/${SUB_ID}/providers/Microsoft.Storage/checkNameAvailability`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: ACCOUNT_NAME,
      type: "Microsoft.Storage/storageAccounts",
    });
  });

  test("listUsages and listByResourceGroup scope the subscription listing", async () => {
    const { fetch, calls } = mockFetch((url) => json(url.pathname.endsWith("/usages") ? USAGE_LIST : ACCOUNT_LIST));
    const client = createClient({ fetch, subscriptionId: SUB_ID });
    const usages = await client.listUsages();
    expect(usages.value?.[0]?.unit).toBe("Count");
    const grouped = await client.listByResourceGroup(RESOURCE_GROUP);
    expect(grouped.value).toHaveLength(1);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `/subscriptions/${SUB_ID}/providers/Microsoft.Storage/usages`,
      `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Storage/storageAccounts`,
    ]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(ACCOUNT)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getProperties(ACCOUNT_PARAMS)).resolves.toEqual(ACCOUNT);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listStorageAccounts().catch((err: unknown) => err);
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
    await expect(client.getProperties(ACCOUNT_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listStorageAccounts()).rejects.toThrow("Malformed JSON response");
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
    expect(() => ftpClient.buildUrl("/storageAccounts")).toThrow("Unsupported protocol");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listStorageAccounts({ signal: controller.signal })).rejects.toThrow("aborted");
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
    await client.getProperties(ACCOUNT_PARAMS);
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

  test("storage_accounts_list handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(ACCOUNT_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "storage_accounts_list");
    if (!tool) {
      throw new Error("storage_accounts_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB_ID });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(ACCOUNT_LIST));
  });

  test("storage_accounts_get_properties validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const invalid = await server.callTool("storage_accounts_get_properties", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      accountName: "AB",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("storage_accounts_get_properties", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      accountName: ACCOUNT_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("create, update and delete tools round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(ACCOUNT)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, accountName: ACCOUNT_NAME };
    const created = await server.callTool("storage_accounts_create", {
      ...base,
      account: { location: "westus", properties: { accountType: "Standard_LRS" } },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(ACCOUNT_NAME);
    const updated = await server.callTool("storage_accounts_update", { ...base, parameters: { tags: { a: "b" } } });
    expect(updated.isError).toBeUndefined();
    const deleted = await server.callTool("storage_accounts_delete", base);
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);
  });

  test("key, usage and name-availability tools dispatch to the right endpoints", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/listKeys")) return json(KEYS);
      if (url.pathname.endsWith("/regenerateKey")) return json(KEYS);
      if (url.pathname.endsWith("/usages")) return json(USAGE_LIST);
      return json(NAME_CHECK);
    });
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, accountName: ACCOUNT_NAME };
    const keys = await server.callTool("storage_accounts_list_keys", base);
    expect(keys.isError).toBeUndefined();
    await server.callTool("storage_accounts_regenerate_key", { ...base, keyName: "key1" });
    await server.callTool("usage_list", { subscriptionId: SUB_ID });
    const availability = await server.callTool("storage_accounts_check_name_availability", {
      subscriptionId: SUB_ID,
      name: ACCOUNT_NAME,
    });
    expect(availability.isError).toBeUndefined();
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${ACCOUNT_PATH}/listKeys`,
      `${ACCOUNT_PATH}/regenerateKey`,
      `/subscriptions/${SUB_ID}/providers/Microsoft.Storage/usages`,
      `/subscriptions/${SUB_ID}/providers/Microsoft.Storage/checkNameAvailability`,
    ]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});

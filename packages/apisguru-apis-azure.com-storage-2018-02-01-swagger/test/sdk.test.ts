import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  StorageClient,
  buildPath,
  createClient,
  sanitizePathParam,
} from "../src/client.js";
import {
  MCP_TOOLS,
  StorageAccountsCreateInput,
  StorageAccountsRegenerateKeyInput,
  createTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

const ACCOUNT = {
  id: "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Storage/storageAccounts/sto8596",
  name: "sto8596",
  type: "Microsoft.Storage/storageAccounts",
  kind: "Storage",
  location: "eastus2(stage)",
  sku: { name: "Standard_GRS", tier: "Standard" },
  properties: { provisioningState: "Succeeded", supportsHttpsTrafficOnly: false },
};

const KEYS = {
  keys: [
    { keyName: "key1", permissions: "Full", value: "a2V5MQ==" },
    { keyName: "key2", permissions: "Full", value: "a2V5Mg==" },
  ],
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function emptyResponse(status: number): Response {
  return new Response(null, { status });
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
  test("SDK_ENDPOINTS covers all 15 Storage operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(15);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.has("GET /providers/Microsoft.Storage/operations")).toBe(true);
    expect(
      keys.has("POST /subscriptions/{subscriptionId}/providers/Microsoft.Storage/checkNameAvailability")
    ).toBe(true);
    expect(
      keys.has("GET /subscriptions/{subscriptionId}/providers/Microsoft.Storage/locations/{location}/usages")
    ).toBe(true);
    expect(keys.has("GET /subscriptions/{subscriptionId}/providers/Microsoft.Storage/skus")).toBe(true);
    expect(keys.has("GET /subscriptions/{subscriptionId}/providers/Microsoft.Storage/storageAccounts")).toBe(true);
    expect(keys.has("GET /subscriptions/{subscriptionId}/providers/Microsoft.Storage/usages")).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts"
      )
    ).toBe(true);
    const accountPath =
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}";
    expect(keys.has(`DELETE ${accountPath}`)).toBe(true);
    expect(keys.has(`GET ${accountPath}`)).toBe(true);
    expect(keys.has(`PATCH ${accountPath}`)).toBe(true);
    expect(keys.has(`PUT ${accountPath}`)).toBe(true);
    expect(keys.has(`POST ${accountPath}/ListAccountSas`)).toBe(true);
    expect(keys.has(`POST ${accountPath}/ListServiceSas`)).toBe(true);
    expect(keys.has(`POST ${accountPath}/listKeys`)).toBe(true);
    expect(keys.has(`POST ${accountPath}/regenerateKey`)).toBe(true);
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
    expect(findTool("storage_accounts_list_keys")?.operationId).toBe("StorageAccounts_ListKeys");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("path handling", () => {
  test("buildPath substitutes every template parameter", () => {
    expect(
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.Storage/locations/{location}/usages", {
        subscriptionId: "sub-1",
        location: "eastus2(stage)",
      })
    ).toBe("/subscriptions/sub-1/providers/Microsoft.Storage/locations/eastus2(stage)/usages");
  });

  test("buildPath throws on a missing parameter", () => {
    expect(() => buildPath("/subscriptions/{subscriptionId}", {})).toThrow("Missing required path parameter");
  });

  test("sanitizePathParam blocks traversal and keeps slashes between segments", () => {
    expect(sanitizePathParam("/subscriptions/abc/resourceGroups/rg")).toBe("/subscriptions/abc/resourceGroups/rg");
    expect(() => sanitizePathParam("../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a%2eb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\r\nb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("")).toThrow("Unsafe path parameter");
  });
});

describe("StorageClient", () => {
  test("listOperations calls the operations endpoint with api-version", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ name: "Microsoft.Storage/storageAccounts/read" }] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listOperations();

    expect(result?.value?.[0]?.name).toBe("Microsoft.Storage/storageAccounts/read");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Storage/operations");
    expect(url.searchParams.get("api-version")).toBe("2018-02-01");
  });

  test("checkNameAvailability posts the JSON body", async () => {
    const mock = makeFetch([jsonResponse({ nameAvailable: true })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.checkNameAvailability({
      subscriptionId: "sub-1",
      body: { name: "sto1", type: "Microsoft.Storage/storageAccounts" },
    });

    expect(result?.nameAvailable).toBe(true);
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.body).toBe(JSON.stringify({ name: "sto1", type: "Microsoft.Storage/storageAccounts" }));
    expect(new URL(call?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.Storage/checkNameAvailability"
    );
  });

  test("listUsagesByLocation encodes the location path segment", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ currentValue: 51, limit: 250, unit: "Count" }] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listUsagesByLocation({ subscriptionId: "sub-1", location: "eastus2(stage)" });

    expect(result?.value?.[0]?.limit).toBe(250);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.Storage/locations/eastus2(stage)/usages"
    );
  });

  test("listSkus returns the SKU list", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ name: "Standard_LRS", tier: "Standard" }] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listSkus({ subscriptionId: "sub-1" });

    expect(result?.value?.[0]?.name).toBe("Standard_LRS");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.Storage/skus"
    );
  });

  test("listAccounts returns storage accounts", async () => {
    const mock = makeFetch([jsonResponse({ value: [ACCOUNT] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listAccounts({ subscriptionId: "sub-1" });

    expect(result?.value?.[0]?.name).toBe("sto8596");
  });

  test("listUsages returns subscription usages", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ currentValue: 1, limit: 250 }] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listUsages({ subscriptionId: "sub-1" });

    expect(result?.value?.[0]?.currentValue).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.Storage/usages"
    );
  });

  test("listAccountsByResourceGroup scopes the path to the resource group", async () => {
    const mock = makeFetch([jsonResponse({ value: [ACCOUNT] })]);
    const client = new StorageClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.listAccountsByResourceGroup({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
    });

    expect(result?.value?.length).toBe(1);
    expect(mock.calls[0]?.url).toStartWith("https://example.test/subscriptions/sub-1/resourceGroups/rg-1/");
  });

  test("getAccount returns the storage account properties", async () => {
    const mock = makeFetch([jsonResponse(ACCOUNT)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getAccount({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      accountName: "sto8596",
    });

    expect(result?.sku?.tier).toBe("Standard");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Storage/storageAccounts/sto8596"
    );
  });

  test("createAccount PUTs the JSON body", async () => {
    const mock = makeFetch([jsonResponse(ACCOUNT)]);
    const client = createClient({ fetch: mock.fetch });
    const body = { sku: { name: "Standard_LRS" }, kind: "Storage", location: "eastus" };
    const result = await client.createAccount({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      accountName: "sto4445",
      body,
    });

    expect(result?.name).toBe("sto8596");
    const call = mock.calls[0];
    expect(call?.method).toBe("PUT");
    expect(call?.body).toBe(JSON.stringify(body));
  });

  test("createAccount accepts a 202 Accepted with no body", async () => {
    const mock = makeFetch([emptyResponse(202)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.createAccount({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      accountName: "sto4445",
      body: { location: "eastus" },
    });

    expect(result).toBeUndefined();
  });

  test("updateAccount PATCHes the account", async () => {
    const mock = makeFetch([jsonResponse(ACCOUNT)]);
    const client = createClient({ fetch: mock.fetch });
    await client.updateAccount({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      accountName: "sto8596",
      body: { tags: { key1: "value1" } },
    });

    const call = mock.calls[0];
    expect(call?.method).toBe("PATCH");
    expect(call?.body).toBe(JSON.stringify({ tags: { key1: "value1" } }));
  });

  test("deleteAccount accepts 204 NoContent", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });
    await client.deleteAccount({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      accountName: "sto2434",
    });

    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("listAccountSas returns the account SAS token", async () => {
    const mock = makeFetch([jsonResponse({ accountSasToken: "sv=2015-04-05&ss=b" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listAccountSas({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      accountName: "sto8588",
      body: { signedServices: "b", signedResourceTypes: "s", signedPermission: "r", signedExpiry: "2017-05-24T11:42:03Z" },
    });

    expect(result?.accountSasToken).toBe("sv=2015-04-05&ss=b");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toEndWith("/ListAccountSas");
  });

  test("listServiceSas returns the service SAS token", async () => {
    const mock = makeFetch([jsonResponse({ serviceSasToken: "sv=2015-04-05&sr=c" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listServiceSas({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      accountName: "sto1299",
      body: { canonicalizedResource: "/blob/sto1299/container", signedPermission: "l" },
    });

    expect(result?.serviceSasToken).toBe("sv=2015-04-05&sr=c");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toEndWith("/ListServiceSas");
  });

  test("listKeys returns the account keys", async () => {
    const mock = makeFetch([jsonResponse(KEYS)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listKeys({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      accountName: "sto2220",
    });

    expect(result?.keys?.length).toBe(2);
    expect(result?.keys?.[0]?.keyName).toBe("key1");
    expect(mock.calls[0]?.method).toBe("POST");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toEndWith("/listKeys");
  });

  test("regenerateKey posts the key name", async () => {
    const mock = makeFetch([jsonResponse(KEYS)]);
    const client = createClient({ fetch: mock.fetch });
    await client.regenerateKey({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      accountName: "sto3539",
      body: { keyName: "key2" },
    });

    expect(mock.calls[0]?.body).toBe(JSON.stringify({ keyName: "key2" }));
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toEndWith("/regenerateKey");
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }), jsonResponse(KEYS)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listKeys({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      accountName: "sto2220",
    });

    expect(result?.keys?.length).toBe(2);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 twice before giving up and throws ApiError", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(client.listOperations()).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listOperations()).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listOperations()).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an empty subscription id before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.listSkus({ subscriptionId: "" })).rejects.toThrow("subscriptionId is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(client.listOperations()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.listOperations()).rejects.toThrow("Unsupported protocol");
  });
});

describe("MCP tool handlers", () => {
  test("storage_accounts_get_properties handler returns the account", async () => {
    const mock = makeFetch([jsonResponse(ACCOUNT)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "storage_accounts_get_properties");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      accountName: "sto8596",
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toEqual(ACCOUNT);
    expect(mock.calls.length).toBe(1);
  });

  test("storage_accounts_create handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse(ACCOUNT)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "storage_accounts_create");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      accountName: "sto8596",
      body: { location: "eastus", kind: "Storage" },
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await entry.handler(parsed.data);
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toContain("eastus");
  });

  test("storage_accounts_delete handler resolves a 204", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "storage_accounts_delete");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      accountName: "sto2434",
    });
    expect(result).toEqual({ deleted: true });
    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("storage_accounts_list_keys handler returns the keys", async () => {
    const mock = makeFetch([jsonResponse(KEYS)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "storage_accounts_list_keys");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      accountName: "sto2220",
    });
    expect(result).toEqual(KEYS);
  });

  test("skus_list handler returns the SKU list", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ name: "Premium_LRS" }] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "skus_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ subscriptionId: "sub-1" });
    expect(result).toEqual({ value: [{ name: "Premium_LRS" }] });
  });

  test("usage_list handler returns usages", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ limit: 250 }] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "usage_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ subscriptionId: "sub-1" });
    expect(result).toEqual({ value: [{ limit: 250 }] });
  });
});

describe("Zod schemas", () => {
  test("StorageAccountsCreateInput rejects unknown properties", () => {
    expect(
      StorageAccountsCreateInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        accountName: "sto1",
        body: {},
        unexpected: true,
      }).success
    ).toBe(false);
  });

  test("StorageAccountsCreateInput rejects a short account name", () => {
    expect(
      StorageAccountsCreateInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        accountName: "ab",
        body: {},
      }).success
    ).toBe(false);
  });

  test("StorageAccountsRegenerateKeyInput requires the body", () => {
    expect(
      StorageAccountsRegenerateKeyInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        accountName: "sto1",
      }).success
    ).toBe(false);
    expect(
      StorageAccountsRegenerateKeyInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        accountName: "sto1",
        body: { keyName: "key1" },
      }).success
    ).toBe(true);
  });
});

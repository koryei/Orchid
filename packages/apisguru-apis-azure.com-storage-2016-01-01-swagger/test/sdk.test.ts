import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type StorageAccount,
  type StorageAccountListResult,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import { json, mockFetch } from "./fragment";

const SUB = "0000-sub";
const RG = "my-rg";
const ACCOUNT = "mystorageaccount";

const ACCOUNT_ITEM: StorageAccount = {
  id: `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Storage/storageAccounts/${ACCOUNT}`,
  kind: "Storage",
  location: "westus",
  name: ACCOUNT,
  properties: {
    creationTime: "2016-01-01T00:00:00Z",
    primaryEndpoints: { blob: `https://${ACCOUNT}.blob.core.windows.net/` },
    provisioningState: "Succeeded",
    statusOfPrimary: "Available",
  },
  sku: { name: "Standard_LRS", tier: "Standard" },
  tags: { env: "test" },
  type: "Microsoft.Storage/StorageAccount",
};

const LIST_RESULT: StorageAccountListResult = { value: [ACCOUNT_ITEM] };

const ACCOUNTS_PATH = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Storage/storageAccounts`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(10);
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.Storage/checkNameAvailability"
    );
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Storage/storageAccounts"
    );
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Storage/usages");
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts"
    );
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/listKeys"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listStorageAccounts hits the subscription scope with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST_RESULT));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.listStorageAccounts({ subscriptionId: SUB });
    expect(result).toEqual(LIST_RESULT);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Storage/storageAccounts`);
    expect(url.searchParams.get("api-version")).toBe("2016-01-01");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("checkNameAvailability posts the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ nameAvailable: false, reason: "AlreadyExists" }));
    const client = new OrchidClient({ fetch });
    const body = { name: ACCOUNT, type: "Microsoft.Storage/storageAccounts" } as const;
    const result = await client.checkNameAvailability({ subscriptionId: SUB, body });
    expect(result.nameAvailable).toBe(false);
    expect(result.reason).toBe("AlreadyExists");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.Storage/checkNameAvailability`
    );
  });

  test("listUsages returns usage entries", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        value: [
          { currentValue: 3, limit: 100, name: { value: "StorageAccounts" }, unit: "Count" },
        ],
      })
    );
    const client = createClient({ fetch });
    const result = await client.listUsages({ subscriptionId: SUB });
    expect(result.value?.[0]?.unit).toBe("Count");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.Storage/usages`
    );
  });

  test("listStorageAccountsByResourceGroup scopes to the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST_RESULT));
    const client = new OrchidClient({ fetch });
    const result = await client.listStorageAccountsByResourceGroup({
      subscriptionId: SUB,
      resourceGroupName: RG,
    });
    expect(result.value).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(ACCOUNTS_PATH);
  });

  test("getStorageAccountProperties encodes the account name segment", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT_ITEM));
    const client = new OrchidClient({ fetch });
    const result = await client.getStorageAccountProperties({
      subscriptionId: SUB,
      resourceGroupName: RG,
      accountName: ACCOUNT,
    });
    expect(result.sku?.name).toBe("Standard_LRS");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${ACCOUNTS_PATH}/${ACCOUNT}`);
  });

  test("createStorageAccount issues PUT with the create body and tolerates 202", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    const result = await client.createStorageAccount({
      subscriptionId: SUB,
      resourceGroupName: RG,
      accountName: ACCOUNT,
      body: {
        kind: "Storage",
        location: "westus",
        sku: { name: "Standard_LRS" },
        tags: { env: "test" },
      },
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}").location).toBe("westus");
  });

  test("updateStorageAccount issues PATCH with the update body", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...ACCOUNT_ITEM, tags: { env: "prod" } }));
    const client = new OrchidClient({ fetch });
    const result = await client.updateStorageAccount({
      subscriptionId: SUB,
      resourceGroupName: RG,
      accountName: ACCOUNT,
      body: { tags: { env: "prod" } },
    });
    expect(result.tags).toEqual({ env: "prod" });
    expect(calls[0]?.method).toBe("PATCH");
  });

  test("deleteStorageAccount tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.deleteStorageAccount({
      subscriptionId: SUB,
      resourceGroupName: RG,
      accountName: ACCOUNT,
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("listKeys and regenerateKey post to the account sub-resources", async () => {
    const keys = { keys: [{ keyName: "key1", permissions: "FULL", value: "c2VjcmV0" }] };
    const { fetch, calls } = mockFetch(() => json(keys));
    const client = new OrchidClient({ fetch });
    const listed = await client.listKeys({
      subscriptionId: SUB,
      resourceGroupName: RG,
      accountName: ACCOUNT,
    });
    const regenerated = await client.regenerateKey({
      subscriptionId: SUB,
      resourceGroupName: RG,
      accountName: ACCOUNT,
      body: { keyName: "key1" },
    });
    expect(listed.keys?.[0]?.keyName).toBe("key1");
    expect(regenerated.keys?.[0]?.permissions).toBe("FULL");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/listKeys")).toBe(true);
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith("/regenerateKey")).toBe(true);
    expect(JSON.parse(calls[1]?.body ?? "{}").keyName).toBe("key1");
  });

  test("headStorageAccounts returns status and headers", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 200, headers: { "x-ms-request-id": "req-1" } })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.headStorageAccounts({
      subscriptionId: SUB,
      resourceGroupName: RG,
    });
    expect(result.status).toBe(200);
    expect(result.headers["x-ms-request-id"]).toBe("req-1");
    expect(calls[0]?.method).toBe("GET");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ title: "slow down" }, 429, { "Retry-After": "0" }) : json(LIST_RESULT)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listStorageAccounts({ subscriptionId: SUB })).resolves.toEqual(LIST_RESULT);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: 503, title: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listUsages({ subscriptionId: SUB }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ status: 503, title: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: 404, title: "missing" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.getStorageAccountProperties({
        subscriptionId: SUB,
        resourceGroupName: RG,
        accountName: ACCOUNT,
      })
    ).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listStorageAccounts({ subscriptionId: SUB })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/usages")).toThrow("Unsupported protocol");
    expect(() =>
      client.getStorageAccountProperties({
        subscriptionId: SUB,
        resourceGroupName: RG,
        accountName: "",
      })
    ).toThrow("Missing required path parameter");
  });

  test("rejects CRLF header injection and encodes traversal in path segments", async () => {
    const { fetch } = mockFetch(() => json(LIST_RESULT));
    const client = new OrchidClient({
      fetch,
      maxRetries: 0,
      headers: { "X-Trace": "a\r\nX-Evil: 1" },
    });
    await expect(client.listStorageAccounts({ subscriptionId: SUB })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
    const url = client.buildUrl(`/subscriptions/${encodeURIComponent("../../evil")}/usages`);
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).not.toContain("/../");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.listStorageAccounts({ subscriptionId: SUB, signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(10);
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.Storage/checkNameAvailability"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/regenerateKey"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_storage_accounts handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(LIST_RESULT));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_storage_accounts");
    if (!tool) {
      throw new Error("list_storage_accounts tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(LIST_RESULT));
  });

  test("get_storage_account_properties validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ status: 401, title: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_storage_account_properties", {
      subscriptionId: SUB,
    });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("get_storage_account_properties", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      accountName: ACCOUNT,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("create_storage_account serialises the 202 empty result and rejects bad SKUs", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("create_storage_account", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      accountName: ACCOUNT,
      body: { kind: "Storage", location: "westus", sku: { name: "Standard_LRS" } },
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("PUT");
    const badSku = await server.callTool("create_storage_account", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      accountName: ACCOUNT,
      body: { kind: "Storage", location: "westus", sku: { name: "SuperFast" } },
    });
    expect(badSku.isError).toBe(true);
  });

  test("check_name_availability posts the body, unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => json({ nameAvailable: true }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("check_name_availability", {
      subscriptionId: SUB,
      body: { name: ACCOUNT, type: "Microsoft.Storage/storageAccounts" },
    });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(ok.content[0]?.text ?? "{}").nameAvailable).toBe(true);
    expect(calls[0]?.method).toBe("POST");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(10);
  });
});

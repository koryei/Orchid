import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type StorageAccount,
  type StorageAccountListKeysResult,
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
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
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

const ACCOUNT: StorageAccount = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Storage/storageAccounts/sto8596",
  kind: "Storage",
  location: "eastus2(stage)",
  name: "sto8596",
  properties: { provisioningState: "Succeeded", supportsHttpsTrafficOnly: false },
  sku: { name: "Standard_GRS", tier: "Standard" },
  tags: { key1: "value1" },
  type: "Microsoft.Storage/storageAccounts",
};

const KEYS: StorageAccountListKeysResult = {
  keys: [{ keyName: "key1", permissions: "Full", value: "c2VjcmV0" }],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(14);
    expect(new Set(keys).size).toBe(14);
    expect(keys).toContain("GET /providers/Microsoft.Storage/operations");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/ListAccountSas"
    );
    expect(keys).toContain(
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the operations path with api-version", async () => {
    const payload = { value: [{ name: "Microsoft.Storage/storageAccounts/read" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Storage/operations");
    expect(url.searchParams.get("api-version")).toBe("2017-10-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("subscription-scoped helpers interpolate and encode path params", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.skusList({ subscriptionId: "sub id" });
    await client.storageAccountsList({ subscriptionId: "sub id" });
    await client.usageList({ subscriptionId: "sub id" });
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/subscriptions/sub%20id/providers/Microsoft.Storage/skus",
      "/subscriptions/sub%20id/providers/Microsoft.Storage/storageAccounts",
      "/subscriptions/sub%20id/providers/Microsoft.Storage/usages",
    ]);
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "GET"]);
  });

  test("checkNameAvailability posts the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ nameAvailable: true }));
    const client = new OrchidClient({ fetch });
    const result = await client.storageAccountsCheckNameAvailability({
      subscriptionId: "sub",
      body: { name: "sto1125", type: "Microsoft.Storage/storageAccounts" },
    });
    expect(result.nameAvailable).toBe(true);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: "sto1125",
      type: "Microsoft.Storage/storageAccounts",
    });
  });

  test("storageAccountsGetProperties uses GET on the account path with a bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.storageAccountsGetProperties({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      accountName: "sto8596",
    });
    expect(result).toEqual(ACCOUNT);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Storage/storageAccounts/sto8596"
    );
  });

  test("storageAccountsCreate issues PUT and storageAccountsUpdate issues PATCH", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT));
    const client = new OrchidClient({ fetch });
    await client.storageAccountsCreate({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      accountName: "sto4445",
      body: { sku: { name: "Standard_GRS" }, kind: "Storage", location: "eastus" },
    });
    await client.storageAccountsUpdate({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      accountName: "sto4445",
      body: { sku: { name: "Standard_LRS" }, tags: { env: "test" } },
    });
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH"]);
    expect(JSON.parse(calls[0]?.body ?? "{}").location).toBe("eastus");
    expect(JSON.parse(calls[1]?.body ?? "{}").tags).toEqual({ env: "test" });
  });

  test("storageAccountsDelete tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.storageAccountsDelete({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      accountName: "sto2434",
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("listKeys, regenerateKey and both SAS operations POST to their sub-paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/ListAccountSas")
        ? json({ accountSasToken: "sv=2015" })
        : url.pathname.endsWith("/ListServiceSas")
          ? json({ serviceSasToken: "sv=2016" })
          : json(KEYS)
    );
    const client = new OrchidClient({ fetch });
    const base = { subscriptionId: "sub", resourceGroupName: "rg", accountName: "sto2220" };
    await client.storageAccountsListKeys(base);
    await client.storageAccountsRegenerateKey({ ...base, body: { keyName: "key1" } });
    const accountSas = await client.storageAccountsListAccountSas({
      ...base,
      body: {
        signedServices: "b",
        signedResourceTypes: "s",
        signedPermission: "r",
        signedExpiry: "2017-05-24T11:42:03Z",
      },
    });
    const serviceSas = await client.storageAccountsListServiceSas({
      ...base,
      body: { canonicalizedResource: "/blob/sto2220/container", signedResource: "c" },
    });
    expect(accountSas.accountSasToken).toBe("sv=2015");
    expect(serviceSas.serviceSasToken).toBe("sv=2016");
    expect(calls.map((call) => new URL(call.url).pathname.split("/").pop())).toEqual([
      "listKeys",
      "regenerateKey",
      "ListAccountSas",
      "ListServiceSas",
    ]);
    expect(calls.every((call) => call.method === "POST")).toBe(true);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(ACCOUNT)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.storageAccountsGetProperties({
        subscriptionId: "sub",
        resourceGroupName: "rg",
        accountName: "sto8596",
      })
    ).resolves.toEqual(ACCOUNT);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 400, message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.operationsList()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters, CRLF headers and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.Storage/operations")).toThrow("Unsupported protocol");
    expect(() =>
      client.storageAccountsList({ subscriptionId: "" })
    ).toThrow("Missing required path parameter");
    const crlf = new OrchidClient({ headers: { "X-Test": "a\r\nb" }, fetch: mockFetch(() => json({})).fetch });
    return expect(crlf.operationsList()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.operationsList({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(14);
    expect(new Set(keys).size).toBe(14);
    expect(keys).toContain("GET /providers/Microsoft.Storage/operations");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/regenerateKey"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const payload = { value: [{ name: "Microsoft.Storage/operations/read" }] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("storage_accounts_get_properties validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("storage_accounts_get_properties", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("storage_accounts_get_properties", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      accountName: "sto8596",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("storage_accounts_create forwards the validated body and serializes the result", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("storage_accounts_create", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      accountName: "sto4445",
      body: { sku: { name: "Standard_GRS" }, kind: "Storage", location: "eastus" },
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(ACCOUNT));
    expect(calls[0]?.method).toBe("PUT");
    const rejected = await server.callTool("storage_accounts_create", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      accountName: "sto4445",
      body: { sku: { name: "Not_A_Sku" }, kind: "Storage", location: "eastus" },
    });
    expect(rejected.isError).toBe(true);
  });

  test("storage_accounts_delete serializes the empty result and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "storage_accounts_delete");
    if (!tool) {
      throw new Error("storage_accounts_delete tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      accountName: "sto2434",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
    const server = createMcpServer(new OrchidClient({ fetch }));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(14);
  });
});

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
  body: string | null;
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
      body: typeof init?.body === "string" ? init.body : null,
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
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Storage/storageAccounts/sto4445",
  name: "sto4445",
  type: "Microsoft.Storage/storageAccounts",
  location: "eastus2euap",
  kind: "Storage",
  sku: { name: "Standard_GRS", tier: "Standard" },
  tags: { key1: "value1" },
  properties: { provisioningState: "Succeeded", supportsHttpsTrafficOnly: false },
};

const KEYS: StorageAccountListKeysResult = {
  keys: [
    { keyName: "key1", permissions: "Full", value: "aaaa" },
    { keyName: "key2", permissions: "Full", value: "bbbb" },
  ],
};

const ACCOUNT_PARAMS = {
  subscriptionId: "sub",
  resourceGroupName: "rg",
  accountName: "sto4445",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(18);
    expect(keys).toContain("GET /providers/Microsoft.Storage/operations");
    expect(keys).toContain("POST /subscriptions/{subscriptionId}/providers/Microsoft.Storage/checkNameAvailability");
    expect(keys).toContain("PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}");
    expect(
      keys.filter(
        (key) =>
          key.endsWith(
            "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/managementPolicies/{managementPolicyName}"
          )
      )
    ).toEqual([
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/managementPolicies/{managementPolicyName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/managementPolicies/{managementPolicyName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/managementPolicies/{managementPolicyName}",
    ]);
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
    expect(url.searchParams.get("api-version")).toBe("2018-03-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("storageAccountsListKeys posts to the account path and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(KEYS));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.storageAccountsListKeys(ACCOUNT_PARAMS);
    expect(result.keys).toHaveLength(2);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Storage/storageAccounts/sto4445/listKeys"
    );
  });

  test("storageAccountsCreate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT));
    const client = createClient({ fetch });
    const result = await client.storageAccountsCreate({
      ...ACCOUNT_PARAMS,
      body: { location: "eastus2euap", sku: { name: "Standard_GRS" }, kind: "Storage" },
    });
    expect(result.name).toBe("sto4445");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "eastus2euap",
      sku: { name: "Standard_GRS" },
      kind: "Storage",
    });
  });

  test("encodes path segments and rejects empty ones", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT));
    const client = new OrchidClient({ fetch });
    await client.storageAccountsGetProperties({ ...ACCOUNT_PARAMS, resourceGroupName: "my group" });
    expect(new URL(calls[0]?.url ?? "").pathname).toContain("/resourceGroups/my%20group/");
    expect(() => client.storageAccountsGetProperties({ ...ACCOUNT_PARAMS, accountName: "" })).toThrow(
      "Missing required path parameter"
    );
  });

  test("management policies round-trip through get, set and delete", async () => {
    const policy = {
      id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Storage/storageAccounts/sto4445/managementPolicies/default",
      properties: { policy: { rules: [], version: "0.5" }, lastModifiedTime: "2018-06-08T02:53:39.0932539Z" },
    };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 3 ? new Response(null, { status: 200 }) : json(policy)
    );
    const client = new OrchidClient({ fetch });
    const params = { ...ACCOUNT_PARAMS, managementPolicyName: "default" };
    await expect(client.storageAccountsGetManagementPolicies(params)).resolves.toEqual(policy);
    await expect(
      client.storageAccountsCreateOrUpdateManagementPolicies({
        ...params,
        body: { properties: { policy: { rules: [], version: "0.5" } } },
      })
    ).resolves.toEqual(policy);
    await expect(client.storageAccountsDeleteManagementPolicies(params)).resolves.toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "DELETE"]);
  });

  test("storageAccountsDelete tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.storageAccountsDelete(ACCOUNT_PARAMS)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(ACCOUNT)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.storageAccountsGetProperties(ACCOUNT_PARAMS)).resolves.toEqual(ACCOUNT);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.skusList({ subscriptionId: "sub" }).catch((err: unknown) => err);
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
    await expect(client.usagesList({ subscriptionId: "sub" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsupported protocols and cross-origin paths (SSRF)", () => {
    expect(() =>
      new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers/Microsoft.Storage/operations")
    ).toThrow("Unsupported protocol");
    const client = new OrchidClient();
    expect(() => client.buildUrl("https://evil.test/steal")).toThrow("URL origin mismatch");
    expect(() => client.buildUrl("//evil.test/steal")).toThrow("URL origin mismatch");
  });

  test("sanitizes CRLF in header values", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, accessToken: "bad\r\nInjected: 1", maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Invalid CRLF sequence");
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
    expect(MCP_TOOLS).toHaveLength(18);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(18);
    expect(keys).toContain("POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/ListAccountSas");
    expect(keys).toContain("POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/ListServiceSas");
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const payload = { value: [{ name: "Microsoft.Storage/storageAccounts/write" }] };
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
    const failure = await server.callTool("storage_accounts_get_properties", ACCOUNT_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("canonical account creation forwards the typed body", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("storage_accounts_create", {
      ...ACCOUNT_PARAMS,
      location: "eastus2euap",
      sku: { name: "Standard_GRS" },
      kind: "Storage",
      tags: { key1: "value1" },
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(ACCOUNT));
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "eastus2euap",
      sku: { name: "Standard_GRS" },
      kind: "Storage",
      tags: { key1: "value1" },
    });
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(18);
  });

  test("service SAS and regenerate key tools execute their handlers", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/ListServiceSas")
        ? json({ serviceSasToken: "sv=2015-04-05&sr=c" })
        : json(KEYS)
    );
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const serviceSas = tools.find((entry) => entry.name === "storage_accounts_list_service_sas");
    const regenerate = tools.find((entry) => entry.name === "storage_accounts_regenerate_key");
    if (!serviceSas || !regenerate) {
      throw new Error("expected SAS tools");
    }
    const sas = await serviceSas.handler({ ...ACCOUNT_PARAMS, canonicalizedResource: "/blob/sto4445/c1" });
    expect(sas.isError).toBeUndefined();
    expect(sas.content[0]?.text).toBe(JSON.stringify({ serviceSasToken: "sv=2015-04-05&sr=c" }));
    const regen = await regenerate.handler({ ...ACCOUNT_PARAMS, keyName: "key1" });
    expect(regen.isError).toBeUndefined();
    expect(calls[1]?.method).toBe("POST");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ keyName: "key1" });
  });

  test("delete management policies handler serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "storage_accounts_delete_management_policies");
    if (!tool) {
      throw new Error("storage_accounts_delete_management_policies tool missing");
    }
    const result = await tool.handler({ ...ACCOUNT_PARAMS, managementPolicyName: "default" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });
});

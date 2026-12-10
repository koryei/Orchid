import { describe, expect, it, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type StorageAccountKey,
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

const ACCOUNT_PATH = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  accountName: "sto1234",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toEqual([
      "GET /providers/Microsoft.Storage/operations",
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.Storage/checkNameAvailability",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Storage/locations/{location}/usages",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Storage/skus",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Storage/storageAccounts",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/ListAccountSas",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/ListServiceSas",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/failover",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/listKeys",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/managementPolicies/{managementPolicyName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/managementPolicies/{managementPolicyName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/managementPolicies/{managementPolicyName}",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/regenerateKey",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/revokeUserDelegationKeys",
    ]);
    expect(new Set(keys).size).toBe(19);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });

  test("MCP catalogue exposes one tool per SDK endpoint", () => {
    const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(mcpKeys).toEqual(sdkKeys);
  });
});

describe("OrchidClient", () => {
  test("builds the Azure management URL with api-version and encoded path params", () => {
    const client = new OrchidClient({ token: "tok" });
    const url = client.buildUrl(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Storage/locations/{location}/usages",
      { subscriptionId: "sub 1", location: "eastus2(stage)" }
    );
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub%201/providers/Microsoft.Storage/locations/eastus2(stage)/usages"
    );
    expect(url.searchParams.get("api-version")).toBe("2019-04-01");
  });

  test("rejects path traversal in path parameters", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.Storage/skus", {
        subscriptionId: "../secrets",
      })
    ).toThrow("Unsafe path parameter");
  });

  test("rejects unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.Storage/operations")).toThrow("Unsupported protocol");
  });

  test("operationsList sends a GET with bearer auth and decodes the payload", async () => {
    const payload = { value: [{ name: "Microsoft.Storage/storageAccounts/write" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, token: "secret-token" });
    const result = await client.operationsList();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      "https://management.azure.com/providers/Microsoft.Storage/operations?api-version=2019-04-01"
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("storageAccountsListByResourceGroup encodes the resource group path", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.storageAccountsListByResourceGroup({ subscriptionId: "sub-1", resourceGroupName: "rg 1" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg%201/providers/Microsoft.Storage/storageAccounts"
    );
  });

  test("storageAccountsCreate sends the JSON body with PUT", async () => {
    const account = { name: "sto1234", location: "eastus2" };
    const { fetch, calls } = mockFetch(() => json(account));
    const client = new OrchidClient({ fetch });
    const result = await client.storageAccountsCreate(ACCOUNT_PATH, {
      sku: { name: "Standard_LRS" },
      kind: "StorageV2",
      location: "eastus2",
    });
    expect(result).toEqual(account);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      sku: { name: "Standard_LRS" },
      kind: "StorageV2",
      location: "eastus2",
    });
  });

  test("storageAccountsGetProperties forwards $expand and storageAccountsDelete returns void", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "sto1234" }));
    const client = new OrchidClient({ fetch });
    await client.storageAccountsGetProperties(ACCOUNT_PATH, { expand: "geoReplicationStats" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$expand")).toBe("geoReplicationStats");

    const del = mockFetch(() => new Response(null, { status: 204 }));
    const deleteClient = new OrchidClient({ fetch: del.fetch });
    await expect(deleteClient.storageAccountsDelete(ACCOUNT_PATH)).resolves.toBeUndefined();
    expect(del.calls[0]?.method).toBe("DELETE");
  });

  test("storageAccountsListKeys forwards $expand=kerb and decodes keys", async () => {
    const key: StorageAccountKey = { keyName: "kerb1", permissions: "Full", value: "abc" };
    const payload = { keys: [key] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.storageAccountsListKeys(ACCOUNT_PATH, { expand: "kerb" });
    expect(result).toEqual(payload);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$expand")).toBe("kerb");
    expect(calls[0]?.method).toBe("POST");
  });

  test("managementPoliciesCreateOrUpdate targets the default policy path", async () => {
    const policy = { name: "DefaultManagementPolicy" };
    const { fetch, calls } = mockFetch(() => json(policy));
    const client = new OrchidClient({ fetch });
    const result = await client.managementPoliciesCreateOrUpdate(
      { ...ACCOUNT_PATH, managementPolicyName: "default" },
      { properties: { policy: { rules: [] } } }
    );
    expect(result).toEqual(policy);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Storage/storageAccounts/sto1234/managementPolicies/default"
    );
    expect(calls[0]?.method).toBe("PUT");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.skusList({ subscriptionId: "sub-1" })).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.operationsList()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  it("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.operationsList({ signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("every tool has a strict Zod schema, executable handler and metadata", () => {
    expect(MCP_TOOLS).toHaveLength(19);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[]}");
    expect(calls).toHaveLength(1);
  });

  test("storage_accounts_list_keys handler validates input and forwards path params", async () => {
    const { fetch, calls } = mockFetch(() => json({ keys: [] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "storage_accounts_list_keys");
    if (!tool) {
      throw new Error("storage_accounts_list_keys tool missing");
    }
    const invalid = await tool.handler({ ...ACCOUNT_PATH, expand: "nope" });
    expect(invalid.isError).toBe(true);
    const ok = await tool.handler({ ...ACCOUNT_PATH, expand: "kerb" });
    expect(ok.isError).toBeUndefined();
    expect(calls).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$expand")).toBe("kerb");
  });

  test("createMcpServer dispatches by name and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("storage_accounts_get_properties", ACCOUNT_PATH);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.name).toBe("apisguru-apis-azure.com-storage-2019-04-01-swagger");
    expect(server.version).toBe("0.0.1");
    expect(server.listTools()).toHaveLength(19);
  });

  test("management_policies_get handler hits the default management policy", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "DefaultManagementPolicy" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("management_policies_get", {
      ...ACCOUNT_PATH,
      managementPolicyName: "default",
    });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/managementPolicies/default")).toBe(true);
  });
});

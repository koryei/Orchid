import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type StorageAccount,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

const SUB_ID = "c80fb759-c965-4c6a-9110-9b2b2d038882";
const RESOURCE_GROUP = "myResourceGroup";
const ACCOUNT_NAME = "sto1125";
const ACCOUNT_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Storage/storageAccounts/${ACCOUNT_NAME}`;
const ACCOUNT: StorageAccount = {
  id: ACCOUNT_PATH,
  kind: "Storage",
  location: "eastus",
  name: ACCOUNT_NAME,
  properties: { provisioningState: "Succeeded", supportsHttpsTrafficOnly: false },
  sku: { name: "Standard_GRS", tier: "Standard" },
  type: "Microsoft.Storage/storageAccounts",
};
const ACCOUNT_LIST = { value: [ACCOUNT] };
const KEYS = { keys: [{ keyName: "key1", permissions: "Full", value: "mock-key-value" }] };
const OPERATIONS = {
  value: [{ display: { operation: "Create/Update Storage Account", provider: "Microsoft Storage" }, name: "Microsoft.Storage/storageAccounts/write" }],
};
const USAGES = { value: [{ currentValue: 55, limit: 250, name: { value: "StorageAccounts" }, unit: "Count" }] };
const SKUS = { value: [{ kind: "Storage", locations: ["eastus"], name: "Standard_LRS", tier: "Standard" }] };
const POLICY = { id: "policy-id", properties: { policy: { rules: [] } } };
const CONNECTION = {
  id: "connection-id",
  properties: {
    privateEndpoint: { id: "private-endpoint-id" },
    privateLinkServiceConnectionState: { description: "Auto-Approved", status: "Approved" },
    provisioningState: "Succeeded",
  },
};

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
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(24);
    expect(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).size).toBe(24);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(24);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toContain("StorageAccounts_RestoreBlobRanges");
  });
});

describe("OrchidClient", () => {
  test("listOperations requests the provider operations path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const client = new OrchidClient({ fetch, accessToken: "token-123", subscriptionId: SUB_ID });
    const result = await client.listOperations();
    expect(result.value?.[0]?.name).toBe("Microsoft.Storage/storageAccounts/write");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe("/providers/Microsoft.Storage/operations");
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2019-06-01");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(calls[0]?.method).toBe("GET");
  });

  test("listing helpers target usages, skus, subscription and resource group account paths", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/usages")) return json(USAGES);
      if (url.pathname.endsWith("/skus")) return json(SKUS);
      return json(ACCOUNT_LIST);
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    await client.listUsages("eastus");
    await client.listSkus();
    await client.listStorageAccounts();
    await client.listByResourceGroup(RESOURCE_GROUP);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `/subscriptions/${SUB_ID}/providers/Microsoft.Storage/locations/eastus/usages`,
      `/subscriptions/${SUB_ID}/providers/Microsoft.Storage/skus`,
      `/subscriptions/${SUB_ID}/providers/Microsoft.Storage/storageAccounts`,
      `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Storage/storageAccounts`,
    ]);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2019-06-01");
  });

  test("account CRUD methods interpolate path params and send JSON bodies", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(ACCOUNT)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const fetched = await client.getAccount(ACCOUNT_PARAMS, "geoReplicationStats");
    expect(fetched.name).toBe(ACCOUNT_NAME);
    await client.createAccount(ACCOUNT_PARAMS, { kind: "Storage", location: "eastus", sku: { name: "Standard_GRS" } });
    await client.updateAccount(ACCOUNT_PARAMS, { tags: { env: "test" } });
    await client.deleteAccount(ACCOUNT_PARAMS);
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "PATCH", "DELETE"]);
    expect(calls[0]?.url.pathname).toBe(ACCOUNT_PATH);
    expect(calls[0]?.url.searchParams.get("$expand")).toBe("geoReplicationStats");
    expect(calls[1]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({
      kind: "Storage",
      location: "eastus",
      sku: { name: "Standard_GRS" },
    });
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual({ tags: { env: "test" } });
  });

  test("key, SAS, failover and delegation helpers hit their dedicated paths", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/ListAccountSas")) return json({ accountSasToken: "sv=2015" });
      if (url.pathname.endsWith("/ListServiceSas")) return json({ serviceSasToken: "sv=2015-service" });
      if (url.pathname.endsWith("/listKeys")) return json(KEYS);
      if (url.pathname.endsWith("/regenerateKey")) return json(KEYS);
      if (url.pathname.endsWith("/restoreBlobRanges")) return json({ status: "InProgress" });
      return new Response(null, { status: 200 });
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const keys = await client.listKeys(ACCOUNT_PARAMS, "kerb");
    expect(keys.keys?.[0]?.keyName).toBe("key1");
    await client.regenerateKey(ACCOUNT_PARAMS, { keyName: "key1" });
    const accountSas = await client.listAccountSas(ACCOUNT_PARAMS, {
      signedExpiry: "2024-01-01T00:00:00Z",
      signedPermission: "r",
      signedResourceTypes: "s",
      signedServices: "b",
    });
    expect(accountSas.accountSasToken).toBe("sv=2015");
    const serviceSas = await client.listServiceSas(ACCOUNT_PARAMS, { canonicalizedResource: "c/container" });
    expect(serviceSas.serviceSasToken).toBe("sv=2015-service");
    await client.failover(ACCOUNT_PARAMS);
    await client.revokeUserDelegationKeys(ACCOUNT_PARAMS);
    const restored = await client.restoreBlobRanges(ACCOUNT_PARAMS, {
      blobRanges: [{ startRange: "container/blobpath1", endRange: "container/blobpath2" }],
      timeToRestore: "2019-04-20T15:30:00Z",
    });
    expect(restored.status).toBe("InProgress");
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${ACCOUNT_PATH}/listKeys`,
      `${ACCOUNT_PATH}/regenerateKey`,
      `${ACCOUNT_PATH}/ListAccountSas`,
      `${ACCOUNT_PATH}/ListServiceSas`,
      `${ACCOUNT_PATH}/failover`,
      `${ACCOUNT_PATH}/revokeUserDelegationKeys`,
      `${ACCOUNT_PATH}/restoreBlobRanges`,
    ]);
    expect(calls[0]?.url.searchParams.get("$expand")).toBe("kerb");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ keyName: "key1" });
  });

  test("management policy and private endpoint helpers round-trip", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") return new Response(null, { status: 204 });
      if (url.pathname.includes("privateEndpointConnections")) return json(CONNECTION);
      return json(POLICY);
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const policyParams = { ...ACCOUNT_PARAMS, managementPolicyName: "default" } as const;
    const policy = await client.getManagementPolicy(policyParams);
    expect(policy.id).toBe("policy-id");
    await client.createManagementPolicy(policyParams, { properties: { policy: { rules: [] } } });
    await client.deleteManagementPolicy(policyParams);
    const connectionParams = { ...ACCOUNT_PARAMS, privateEndpointConnectionName: "pe-connection" } as const;
    const connection = await client.getPrivateEndpointConnection(connectionParams);
    expect(connection.properties?.provisioningState).toBe("Succeeded");
    await client.putPrivateEndpointConnection(connectionParams, CONNECTION);
    await client.deletePrivateEndpointConnection(connectionParams);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${ACCOUNT_PATH}/managementPolicies/default`,
      `${ACCOUNT_PATH}/managementPolicies/default`,
      `${ACCOUNT_PATH}/managementPolicies/default`,
      `${ACCOUNT_PATH}/privateEndpointConnections/pe-connection`,
      `${ACCOUNT_PATH}/privateEndpointConnections/pe-connection`,
      `${ACCOUNT_PATH}/privateEndpointConnections/pe-connection`,
    ]);
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "DELETE", "GET", "PUT", "DELETE"]);
  });

  test("retries 429 honouring Retry-After, retries 503, and surfaces ApiError when exhausted", async () => {
    const rateLimited = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(ACCOUNT)
    );
    const client = new OrchidClient({
      fetch: rateLimited.fetch,
      subscriptionId: SUB_ID,
      baseDelayMs: 1,
      maxRetries: 2,
    });
    await expect(client.getAccount(ACCOUNT_PARAMS)).resolves.toEqual(ACCOUNT);
    expect(rateLimited.calls).toHaveLength(2);

    const unavailable = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const failing = new OrchidClient({
      fetch: unavailable.fetch,
      subscriptionId: SUB_ID,
      baseDelayMs: 1,
      maxRetries: 1,
    });
    const error = await failing.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(unavailable.calls).toHaveLength(2);
  });

  test("does not retry 404 and rejects malformed JSON on success", async () => {
    const notFound = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({ fetch: notFound.fetch, subscriptionId: SUB_ID, maxRetries: 3 });
    await expect(client.getAccount(ACCOUNT_PARAMS)).rejects.toThrow("HTTP 404");
    expect(notFound.calls).toHaveLength(1);

    const broken = mockFetch(() => new Response("{not-json", { status: 200 }));
    const brokenClient = new OrchidClient({ fetch: broken.fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(brokenClient.listOperations()).rejects.toThrow("Malformed JSON response");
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
    expect(() => ftpClient.buildUrl("/operations")).toThrow("Unsupported protocol");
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
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).size).toBe(SDK_ENDPOINTS.length);
  });

  test("storage_accounts_get_properties handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(ACCOUNT));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "storage_accounts_get_properties");
    if (!tool) {
      throw new Error("storage_accounts_get_properties tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      accountName: ACCOUNT_NAME,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(ACCOUNT));
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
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

  test("create, update and delete round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(ACCOUNT)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, accountName: ACCOUNT_NAME };
    const created = await server.callTool("storage_accounts_create", {
      ...base,
      account: { kind: "Storage", location: "eastus", sku: { name: "Standard_GRS" } },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(ACCOUNT_NAME);
    const updated = await server.callTool("storage_accounts_update", {
      ...base,
      parameters: { tags: { a: "b" } },
    });
    expect(updated.isError).toBeUndefined();
    const deleted = await server.callTool("storage_accounts_delete", base);
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);
  });

  test("policy, connection and listing tools dispatch to the right endpoints", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") return new Response(null, { status: 204 });
      if (url.pathname.includes("privateEndpointConnections")) return json(CONNECTION);
      if (url.pathname.includes("managementPolicies")) return json(POLICY);
      if (url.pathname.endsWith("/listKeys")) return json(KEYS);
      return json(ACCOUNT_LIST);
    });
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, accountName: ACCOUNT_NAME };
    await server.callTool("management_policies_get", { ...base, managementPolicyName: "default" });
    await server.callTool("private_endpoint_connections_get", {
      ...base,
      privateEndpointConnectionName: "pe-connection",
    });
    await server.callTool("private_endpoint_connections_delete", {
      ...base,
      privateEndpointConnectionName: "pe-connection",
    });
    await server.callTool("storage_accounts_list_keys", base);
    await server.callTool("storage_accounts_list", { subscriptionId: SUB_ID });
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${ACCOUNT_PATH}/managementPolicies/default`,
      `${ACCOUNT_PATH}/privateEndpointConnections/pe-connection`,
      `${ACCOUNT_PATH}/privateEndpointConnections/pe-connection`,
      `${ACCOUNT_PATH}/listKeys`,
      `/subscriptions/${SUB_ID}/providers/Microsoft.Storage/storageAccounts`,
    ]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});

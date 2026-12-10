import { describe, expect, test } from "bun:test";
import {
  ApiError,
  RecoveryServicesVaultsClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Vault,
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
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const SUBSCRIPTION = "77777777-b0c6-47a2-b37c-d8e65a629c18";
const RESOURCE_GROUP = "Default-RecoveryServices-ResourceGroup";
const VAULT_NAME = "swaggerExample";
const VAULT_KEY = {
  subscriptionId: SUBSCRIPTION,
  resourceGroupName: RESOURCE_GROUP,
  vaultName: VAULT_NAME,
};

const VAULT: Vault = {
  id: `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.RecoveryServices/vaults/${VAULT_NAME}`,
  location: "westus",
  name: VAULT_NAME,
  properties: { provisioningState: "Succeeded" },
  sku: { name: "Standard" },
  type: "Microsoft.RecoveryServices/vaults",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /providers/Microsoft.RecoveryServices/operations",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.RecoveryServices/vaults",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/locations/{location}/checkNameAvailability",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/extendedInformation/vaultExtendedInfo",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/extendedInformation/vaultExtendedInfo",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/extendedInformation/vaultExtendedInfo",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("RecoveryServicesVaultsClient", () => {
  test("listOperations targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [{ name: "microsoft.recoveryservices/vaults/read" }], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new RecoveryServicesVaultsClient({ fetch, token: "secret-token" });
    const result = await client.listOperations();
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.RecoveryServices/operations");
    expect(url.searchParams.get("api-version")).toBe("2016-06-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("vault list operations fill path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [VAULT] }));
    const client = createClient({ fetch });
    const bySubscription = await client.listVaultsBySubscription(SUBSCRIPTION);
    const byGroup = await client.listVaultsByResourceGroup(SUBSCRIPTION, RESOURCE_GROUP);
    expect(bySubscription.value?.[0]?.name).toBe(VAULT_NAME);
    expect(byGroup.value?.[0]?.location).toBe("westus");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.RecoveryServices/vaults`
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.RecoveryServices/vaults`
    );
  });

  test("checkNameAvailability posts the JSON body to the location endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json({ properties: { nameAvailable: true } }));
    const client = new RecoveryServicesVaultsClient({ fetch });
    const result = await client.checkNameAvailability({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      location: "westus",
      body: { name: VAULT_NAME, type: "Microsoft.RecoveryServices/Vaults" },
    });
    expect(result.properties?.nameAvailable).toBe(true);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: VAULT_NAME,
      type: "Microsoft.RecoveryServices/Vaults",
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.RecoveryServices/locations/westus/checkNameAvailability`
    );
  });

  test("vault CRUD uses GET, PUT, PATCH and DELETE on the vault path", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 4 ? new Response(null, { status: 200 }) : json(VAULT, call === 2 ? 201 : 200)
    );
    const client = createClient({ fetch });
    expect((await client.getVault(VAULT_KEY)).name).toBe(VAULT_NAME);
    expect((await client.createOrUpdateVault(VAULT_KEY, VAULT)).name).toBe(VAULT_NAME);
    expect((await client.updateVault(VAULT_KEY, { tags: { PatchKey: "PatchKeyUpdated" } })).name).toBe(VAULT_NAME);
    await expect(client.deleteVault(VAULT_KEY)).resolves.toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "PATCH", "DELETE"]);
    expect(new URL(calls[3]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.RecoveryServices/vaults/${VAULT_NAME}`
    );
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual({ tags: { PatchKey: "PatchKeyUpdated" } });
  });

  test("extended info get/create/update share one path", async () => {
    const payload = { properties: { algorithm: "None", integrityKey: "J09wzS27fnJ+Wjot7xO5wA==" } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new RecoveryServicesVaultsClient({ fetch });
    expect((await client.getExtendedInfo(VAULT_KEY)).properties?.algorithm).toBe("None");
    await client.createOrUpdateExtendedInfo(VAULT_KEY, payload);
    await client.updateExtendedInfo(VAULT_KEY, payload);
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "PATCH"]);
    for (const call of calls) {
      expect(new URL(call.url).pathname).toBe(
        `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.RecoveryServices/vaults/${VAULT_NAME}/extendedInformation/vaultExtendedInfo`
      );
    }
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [VAULT] })
    );
    const client = new RecoveryServicesVaultsClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listVaultsBySubscription(SUBSCRIPTION);
    expect(result.value).toHaveLength(1);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new RecoveryServicesVaultsClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.getVault(VAULT_KEY).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new RecoveryServicesVaultsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      traversal.getVault({ subscriptionId: SUBSCRIPTION, resourceGroupName: "..", vaultName: VAULT_NAME })
    ).rejects.toThrow("Path traversal segment rejected");

    const malformed = new RecoveryServicesVaultsClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listOperations()).rejects.toThrow("Malformed JSON response");

    expect(() => new RecoveryServicesVaultsClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "op" }] }));
    const tools = createMcpTools(new RecoveryServicesVaultsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"op"}]}');
  });

  test("vaults_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new RecoveryServicesVaultsClient({ fetch }));
    const invalid = await server.callTool("vaults_get", { subscriptionId: "", resourceGroupName: "rg", vaultName: "v" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("vaults_get", VAULT_KEY);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("vaults_create_or_update forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json(VAULT));
    const server = createMcpServer(new RecoveryServicesVaultsClient({ fetch }));
    const result = await server.callTool("vaults_create_or_update", { ...VAULT_KEY, body: VAULT });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(VAULT);

    const rejected = await server.callTool("vaults_create_or_update", {
      ...VAULT_KEY,
      body: { location: "westus", sku: { name: "Unlisted" } },
    });
    expect(rejected.isError).toBe(true);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(11);
  });

  test("vault_extended_info_update sends a PATCH with the extended info body", async () => {
    const { fetch, calls } = mockFetch(() => json({ properties: { integrityKey: "key" } }));
    const tools = createMcpTools(new RecoveryServicesVaultsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "vault_extended_info_update");
    if (!tool) {
      throw new Error("vault_extended_info_update tool missing");
    }
    const result = await tool.handler({ ...VAULT_KEY, body: { properties: { integrityKey: "key" } } });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
  });
});

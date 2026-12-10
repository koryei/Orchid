import { describe, expect, test } from "bun:test";
import {
  ApiError,
  KeyVaultClient,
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

interface Mock {
  fetch: FetchLike;
  calls: Recorded[];
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): Mock {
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

const SUBSCRIPTION = "00000000-0000-0000-0000-000000000000";
const BASE = `/subscriptions/${SUBSCRIPTION}`;
const VAULTS_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.KeyVault/vaults";
const VAULT_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}";
const VAULT: Vault = {
  id: `${BASE}/resourceGroups/sample-group/providers/Microsoft.KeyVault/vaults/sample-vault`,
  location: "westus",
  name: "sample-vault",
  properties: { sku: { family: "A", name: "standard" }, tenantId: SUBSCRIPTION },
  type: "Microsoft.KeyVault/vaults",
};

describe("SDK endpoint manifest", () => {
  test("covers all 12 OpenAPI operations with unique operation ids", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(SDK_ENDPOINTS).toHaveLength(12);
    expect(new Set(keys).size).toBe(12);
    expect(keys).toContain(`PUT ${VAULT_PATH}/accessPolicies/{operationKind}`);
    expect(keys).toContain(`GET ${VAULTS_PATH}`);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.startsWith("Vaults_"))).toBe(true);
  });
});

describe("KeyVaultClient transport", () => {
  test("checkNameAvailability posts the JSON body with api-version", async () => {
    const mock = mockFetch(() => json({ nameAvailable: true }));
    const client = new KeyVaultClient({ fetch: mock.fetch, subscriptionId: SUBSCRIPTION, token: "tok" });
    const result = await client.checkNameAvailability({
      body: { name: "sample-vault", type: "Microsoft.KeyVault/vaults" },
    });
    expect(result).toEqual({ nameAvailable: true });
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`${BASE}/providers/Microsoft.KeyVault/checkNameAvailability`);
    expect(url.searchParams.get("api-version")).toBe("2018-02-14-preview");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer tok");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ name: "sample-vault", type: "Microsoft.KeyVault/vaults" });
  });

  test("deleted vault operations map to their documented paths and methods", async () => {
    const mock = mockFetch((url) =>
      url.pathname.endsWith("/purge") ? new Response(null, { status: 202 }) : json({ name: "sample-vault" })
    );
    const client = createClient({ fetch: mock.fetch, subscriptionId: SUBSCRIPTION });
    await client.listDeletedVaults();
    await client.getDeletedVault({ location: "westus", vaultName: "sample-vault" });
    await client.purgeDeletedVault({ location: "westus", vaultName: "sample-vault" });

    expect(mock.calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      `GET ${BASE}/providers/Microsoft.KeyVault/deletedVaults`,
      `GET ${BASE}/providers/Microsoft.KeyVault/locations/westus/deletedVaults/sample-vault`,
      `POST ${BASE}/providers/Microsoft.KeyVault/locations/westus/deletedVaults/sample-vault/purge`,
    ]);
  });

  test("vault CRUD uses GET, PUT, PATCH and DELETE on the vault path", async () => {
    const mock = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 200 }) : json(VAULT)
    );
    const client = new KeyVaultClient({ fetch: mock.fetch, subscriptionId: SUBSCRIPTION });
    const ref = { resourceGroupName: "sample-group", vaultName: "sample-vault" };

    await client.getVault(ref);
    await client.createOrUpdateVault({
      ...ref,
      body: { location: "westus", properties: VAULT.properties },
    });
    await client.updateVault({ ...ref, body: { tags: { env: "test" } } });
    await client.deleteVault(ref);

    expect(mock.calls.map((call) => call.method)).toEqual(["GET", "PUT", "PATCH", "DELETE"]);
    for (const call of mock.calls) {
      expect(new URL(call.url).pathname).toBe(
        `${BASE}/resourceGroups/sample-group/providers/Microsoft.KeyVault/vaults/sample-vault`
      );
    }
    expect(JSON.parse(mock.calls[1]?.body ?? "{}")).toEqual({
      location: "westus",
      properties: VAULT.properties,
    });
    expect(JSON.parse(mock.calls[2]?.body ?? "{}")).toEqual({ tags: { env: "test" } });
    expect(mock.calls[3]?.body).toBeUndefined();
  });

  test("list operations forward $top and the access policy endpoint forwards operationKind", async () => {
    const mock = mockFetch(() => json({ value: [] }));
    const client = new KeyVaultClient({ fetch: mock.fetch, subscriptionId: SUBSCRIPTION });
    await client.listVaultsBySubscription({ top: 5 });
    await client.listVaultsByResourceGroup({ resourceGroupName: "sample-group", top: 2 });
    await client.updateAccessPolicy({
      body: { properties: { accessPolicies: [] } },
      operationKind: "add",
      resourceGroupName: "sample-group",
      vaultName: "sample-vault",
    });

    const first = new URL(mock.calls[0]?.url ?? "");
    expect(first.searchParams.get("$top")).toBe("5");
    const second = new URL(mock.calls[1]?.url ?? "");
    expect(second.pathname).toBe(`${BASE}/resourceGroups/sample-group/providers/Microsoft.KeyVault/vaults`);
    expect(second.searchParams.get("$top")).toBe("2");
    const third = new URL(mock.calls[2]?.url ?? "");
    expect(third.pathname.endsWith("/accessPolicies/add")).toBe(true);
    expect(mock.calls[2]?.method).toBe("PUT");
  });

  test("listVaultResources pins the ARM api-version and sends the OData filter", async () => {
    const mock = mockFetch(() => json({ value: [{ location: "westus" }] }));
    const client = new KeyVaultClient({ fetch: mock.fetch, subscriptionId: SUBSCRIPTION });
    const result = await client.listVaultResources({
      filter: "resourceType eq 'Microsoft.KeyVault/vaults'",
      top: 1,
    });
    expect(result.value).toHaveLength(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${BASE}/resources`);
    expect(url.searchParams.get("api-version")).toBe("2015-11-01");
    expect(url.searchParams.get("$filter")).toBe("resourceType eq 'Microsoft.KeyVault/vaults'");
    expect(url.searchParams.get("$top")).toBe("1");
  });
});

describe("KeyVaultClient resilience", () => {
  test("retries a 429 honouring Retry-After and surfaces a persistent 503 as ApiError", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new KeyVaultClient({
      baseDelayMs: 1,
      fetch: flaky.fetch,
      maxRetries: 2,
      subscriptionId: SUBSCRIPTION,
    });
    await expect(client.listVaultsBySubscription()).resolves.toEqual({ value: [] });
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new KeyVaultClient({
      baseDelayMs: 1,
      fetch: down.fetch,
      maxRetries: 1,
      subscriptionId: SUBSCRIPTION,
    });
    const error = await failing.listVaultsBySubscription().catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects malformed JSON, CRLF headers, unsafe path values and missing subscription", async () => {
    const malformed = new KeyVaultClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
      subscriptionId: SUBSCRIPTION,
    });
    await expect(malformed.listVaultsBySubscription()).rejects.toThrow("Malformed JSON response");

    const injected = new KeyVaultClient({
      fetch: mockFetch(() => json({})).fetch,
      subscriptionId: SUBSCRIPTION,
      token: "a\r\nb",
    });
    await expect(injected.listVaultsBySubscription()).rejects.toThrow("Invalid CRLF sequence in header value");

    const traversal = new KeyVaultClient({ fetch: mockFetch(() => json({})).fetch, subscriptionId: SUBSCRIPTION });
    await expect(
      traversal.getVault({ resourceGroupName: "../other", vaultName: "sample-vault" })
    ).rejects.toThrow("Unsafe path parameter: resourceGroupName");

    const missing = new KeyVaultClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(missing.listVaultsBySubscription()).rejects.toThrow("subscriptionId is required");

    expect(() => new KeyVaultClient({ baseUrl: "ftp://example.test" }).buildUrl("/subscriptions")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI endpoint", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const endpoint of SDK_ENDPOINTS) {
      const matching = MCP_TOOLS.filter(
        (tool) => tool.method === endpoint.method && tool.path === endpoint.path
      );
      expect(matching.length).toBeGreaterThan(0);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("vault_get handler executes the SDK call through the mock transport", async () => {
    const mock = mockFetch(() => json(VAULT));
    const tools = createMcpTools(new KeyVaultClient({ fetch: mock.fetch, subscriptionId: SUBSCRIPTION }));
    const tool = tools.find((entry) => entry.name === "keyvault_vault_get");
    if (!tool) {
      throw new Error("keyvault_vault_get tool missing");
    }
    const result = await tool.handler({ resourceGroupName: "sample-group", vaultName: "sample-vault" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(VAULT);
    expect(mock.calls[0]?.method).toBe("GET");
  });

  test("handlers report transport failures and invalid input as tool errors", async () => {
    const mock = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new KeyVaultClient({ fetch: mock.fetch, subscriptionId: SUBSCRIPTION }));

    const failure = await server.callTool("keyvault_vaults_list_by_subscription", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);

    const invalid = await server.callTool("keyvault_vault_get", { resourceGroupName: "rg", vaultName: "x" });
    expect(invalid.isError).toBe(true);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
  });
});

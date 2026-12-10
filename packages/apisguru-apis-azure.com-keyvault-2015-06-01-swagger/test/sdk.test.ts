import { describe, expect, test } from "bun:test";
import {
  ApiError,
  KeyVaultClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Vault,
  type VaultCreateOrUpdateParameters,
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

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "rg1";
const VAULT_NAME = "vault1";

const vaultPayload: Vault = {
  id: `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.KeyVault/vaults/${VAULT_NAME}`,
  location: "westus",
  name: VAULT_NAME,
  properties: {
    accessPolicies: [],
    sku: { family: "A", name: "standard" },
    tenantId: "tenant",
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}",
      "GET /subscriptions/{subscriptionId}/resources",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("KeyVaultClient", () => {
  test("listVaultsByResourceGroup targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [vaultPayload], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new KeyVaultClient({ fetch, token: "secret-token" });
    const result = await client.listVaultsByResourceGroup(SUBSCRIPTION, RESOURCE_GROUP, { top: 5 });
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.KeyVault/vaults`
    );
    expect(url.searchParams.get("api-version")).toBe("2015-06-01");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("getVault and deleteVault resolve the vault path", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(vaultPayload) : new Response(null, { status: 200 })
    );
    const client = createClient({ fetch });
    await expect(client.getVault(SUBSCRIPTION, RESOURCE_GROUP, VAULT_NAME)).resolves.toEqual(vaultPayload);
    await expect(client.deleteVault(SUBSCRIPTION, RESOURCE_GROUP, VAULT_NAME)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("GET");
    expect(calls[1]?.method).toBe("DELETE");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.KeyVault/vaults/${VAULT_NAME}`
    );
  });

  test("createOrUpdateVault sends a JSON body and returns the created vault", async () => {
    const body: VaultCreateOrUpdateParameters = {
      location: "westus",
      properties: { accessPolicies: [], sku: { family: "A", name: "premium" }, tenantId: "tenant" },
      tags: { env: "test" },
    };
    const { fetch, calls } = mockFetch(() => json(vaultPayload, 201));
    const client = createClient({ fetch });
    const result = await client.createOrUpdateVault(SUBSCRIPTION, RESOURCE_GROUP, VAULT_NAME, body);
    expect(result).toEqual(vaultPayload);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("listVaults applies the default filter and honours an explicit api-version", async () => {
    const payload = { value: [{ id: "vault-resource", location: "westus", name: VAULT_NAME }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    await expect(client.listVaults(SUBSCRIPTION)).resolves.toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION}/resources`);
    expect(url.searchParams.get("$filter")).toBe("resourceType eq 'Microsoft.KeyVault/vaults'");
    expect(url.searchParams.get("api-version")).toBe("2015-06-01");
    expect(url.searchParams.getAll("api-version")).toHaveLength(1);

    await client.listVaults(SUBSCRIPTION, { apiVersion: "2015-11-01", top: 2 });
    const second = new URL(calls[1]?.url ?? "");
    expect(second.searchParams.get("api-version")).toBe("2015-11-01");
    expect(second.searchParams.get("$top")).toBe("2");
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(vaultPayload)
    );
    const client = new KeyVaultClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getVault(SUBSCRIPTION, RESOURCE_GROUP, VAULT_NAME)).resolves.toEqual(vaultPayload);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new KeyVaultClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listVaultsByResourceGroup(SUBSCRIPTION, RESOURCE_GROUP).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new KeyVaultClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getVault(SUBSCRIPTION, RESOURCE_GROUP, "../secrets")).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new KeyVaultClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.getVault(SUBSCRIPTION, RESOURCE_GROUP, VAULT_NAME)).rejects.toThrow(
      "Malformed JSON response"
    );

    expect(() => new KeyVaultClient({ baseUrl: "ftp://example.test" }).buildUrl("/resources")).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(vaultPayload));
    const client = new KeyVaultClient({ fetch, token: "bad\r\nX-Injected: 1" });
    await expect(client.getVault(SUBSCRIPTION, RESOURCE_GROUP, VAULT_NAME)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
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

  test("vaults_list_by_resource_group handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [vaultPayload] }));
    const tools = createMcpTools(new KeyVaultClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "vaults_list_by_resource_group");
    if (!tool) {
      throw new Error("vaults_list_by_resource_group tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION, resourceGroupName: RESOURCE_GROUP });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ value: [vaultPayload] }));
  });

  test("vaults_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new KeyVaultClient({ fetch }));
    const invalid = await server.callTool("vaults_get", { subscriptionId: "", resourceGroupName: "", vaultName: "x" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("vaults_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      vaultName: VAULT_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("vaults_create_or_update forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json(vaultPayload, 201));
    const server = createMcpServer(new KeyVaultClient({ fetch }));
    const result = await server.callTool("vaults_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      vaultName: VAULT_NAME,
      body: {
        location: "westus",
        properties: { accessPolicies: [], sku: { family: "A", name: "standard" }, tenantId: "tenant" },
      },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "westus",
      properties: { accessPolicies: [], sku: { family: "A", name: "standard" }, tenantId: "tenant" },
    });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });
});

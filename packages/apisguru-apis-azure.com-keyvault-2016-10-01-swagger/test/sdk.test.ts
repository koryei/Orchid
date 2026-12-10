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

const SUBSCRIPTION = "00000000-0000-0000-0000-000000000000";
const GROUP = "sample-group";
const VAULT = "sample-vault";

const sampleVault: Vault = {
  id: `/subscriptions/${SUBSCRIPTION}/resourceGroups/${GROUP}/providers/Microsoft.KeyVault/vaults/${VAULT}`,
  location: "westus",
  name: VAULT,
  properties: {
    sku: { family: "A", name: "standard" },
    tenantId: SUBSCRIPTION,
    vaultUri: `https://${VAULT}.vault.azure.net`,
  },
  tags: {},
  type: "Microsoft.KeyVault/vaults",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(12);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(12);
    expect(keys).toContain(
      `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}/accessPolicies/{operationKind}`
    );
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("KeyVaultClient", () => {
  test("getVault expands path parameters and sends the api-version query", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleVault));
    const client = new KeyVaultClient({ fetch });
    const vault = await client.getVault(SUBSCRIPTION, GROUP, VAULT);
    expect(vault.name).toBe(VAULT);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${GROUP}/providers/Microsoft.KeyVault/vaults/${VAULT}`
    );
    expect(url.searchParams.get("api-version")).toBe("2016-10-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createOrUpdateVault sends a JSON body and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleVault, 201));
    const client = createClient({ fetch, token: "secret-token" });
    const created = await client.createOrUpdateVault(SUBSCRIPTION, GROUP, VAULT, {
      location: "westus",
      properties: { sku: { family: "A", name: "premium" }, tenantId: SUBSCRIPTION },
      tags: { env: "test" },
    });
    expect(created.properties.sku.name).toBe("standard");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "westus",
      properties: { sku: { family: "A", name: "premium" }, tenantId: SUBSCRIPTION },
      tags: { env: "test" },
    });
  });

  test("deleteVault resolves on an empty 200 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new KeyVaultClient({ fetch });
    await expect(client.deleteVault(SUBSCRIPTION, GROUP, VAULT)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("listResources forwards the OData filter, top and api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ location: "westus" }] }));
    const client = new KeyVaultClient({ fetch });
    const result = await client.listResources(
      SUBSCRIPTION,
      "resourceType eq 'Microsoft.KeyVault/vaults'",
      4,
      "2015-11-01"
    );
    expect(result.value).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION}/resources`);
    expect(url.searchParams.get("$filter")).toBe("resourceType eq 'Microsoft.KeyVault/vaults'");
    expect(url.searchParams.get("$top")).toBe("4");
    expect(url.searchParams.get("api-version")).toBe("2015-11-01");
  });

  test("checkNameAvailability posts the vault name payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ nameAvailable: true }));
    const client = new KeyVaultClient({ fetch });
    const result = await client.checkNameAvailability(SUBSCRIPTION, {
      name: VAULT,
      type: "Microsoft.KeyVault/vaults",
    });
    expect(result.nameAvailable).toBe(true);
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: VAULT,
      type: "Microsoft.KeyVault/vaults",
    });
  });

  test("updateAccessPolicy encodes the operation kind path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ properties: { accessPolicies: [] } }));
    const client = new KeyVaultClient({ fetch });
    const result = await client.updateAccessPolicy(SUBSCRIPTION, GROUP, VAULT, "add", {
      properties: { accessPolicies: [] },
    });
    expect(result.properties.accessPolicies).toEqual([]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith(`/vaults/${VAULT}/accessPolicies/add`)).toBe(true);
    expect(calls[0]?.method).toBe("PUT");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new KeyVaultClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listDeletedVaults(SUBSCRIPTION)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new KeyVaultClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listVaultsBySubscription(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new KeyVaultClient({ fetch, maxRetries: 3 });
    await expect(client.getVault(SUBSCRIPTION, GROUP, VAULT)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new KeyVaultClient({ fetch, maxRetries: 0 });
    await expect(client.listDeletedVaults(SUBSCRIPTION)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new KeyVaultClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.listVaultsByResourceGroup(SUBSCRIPTION, GROUP, undefined, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs and unreplaced path parameters", async () => {
    const client = new KeyVaultClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/vaults")).toThrow("Unsupported protocol");
    const ok = new KeyVaultClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(ok.getVault("", GROUP, VAULT)).rejects.toThrow("Missing required path parameter");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new KeyVaultClient({ fetch, headers: { "X-Trace": "a\r\nb" } });
    await expect(client.listDeletedVaults(SUBSCRIPTION)).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(12);
    expect(new Set(keys).size).toBe(12);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("vaults_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(sampleVault));
    const tools = createMcpTools(new KeyVaultClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "vaults_get");
    if (!tool) {
      throw new Error("vaults_get tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: GROUP,
      vaultName: VAULT,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(sampleVault));
  });

  test("vaults_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new KeyVaultClient({ fetch }));
    const invalid = await server.callTool("vaults_get", { subscriptionId: SUBSCRIPTION });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("vaults_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: GROUP,
      vaultName: VAULT,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("vaults_purge_deleted reports the purged vault", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new KeyVaultClient({ fetch }));
    const result = await server.callTool("vaults_purge_deleted", {
      subscriptionId: SUBSCRIPTION,
      location: "westus",
      vaultName: VAULT,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      purged: true,
      vaultName: VAULT,
      location: "westus",
    });
    expect(calls[0]?.method).toBe("POST");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new KeyVaultClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(12);
  });
});

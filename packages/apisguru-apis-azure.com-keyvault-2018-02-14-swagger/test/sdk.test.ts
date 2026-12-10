import { describe, expect, test } from "bun:test";
import {
  ApiError,
  KeyVaultClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Vault,
} from "../src/client";
import {
  MCP_TOOLS,
  createMcpServer,
  createMcpTools,
  vaultListResultSchema,
  vaultSchema,
} from "../src/mcp";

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

const SUB = "00000000-0000-0000-0000-000000000000";
const GROUP = "sample-group";
const NAME = "sample-vault";
const VAULT: Vault = {
  id: `/subscriptions/${SUB}/resourceGroups/${GROUP}/providers/Microsoft.KeyVault/vaults/${NAME}`,
  location: "westus",
  name: NAME,
  properties: {
    sku: { family: "A", name: "standard" },
    tenantId: SUB,
    vaultUri: `https://${NAME}.vault.azure.net/`,
  },
  type: "Microsoft.KeyVault/vaults",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(12);
    expect(new Set(keys).size).toBe(12);
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.KeyVault/checkNameAvailability"
    );
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/resources");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("KeyVaultClient", () => {
  test("getVault expands path parameters and sends api-version and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(VAULT));
    const client = new KeyVaultClient({ fetch, token: "secret-token" });
    await expect(client.getVault(SUB, GROUP, NAME)).resolves.toEqual(VAULT);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${GROUP}/providers/Microsoft.KeyVault/vaults/${NAME}`
    );
    expect(url.searchParams.get("api-version")).toBe("2018-02-14");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(call?.body).toBeUndefined();
  });

  test("createOrUpdateVault sends a JSON body and honours baseUrl/apiVersion overrides", async () => {
    const { fetch, calls } = mockFetch(() => json(VAULT, 201));
    const client = createClient({
      fetch,
      baseUrl: "https://management.example.test/tenant",
      apiVersion: "2099-01-01",
    });
    const parameters = { location: "westus", properties: VAULT.properties };
    await expect(client.createOrUpdateVault(SUB, GROUP, NAME, parameters)).resolves.toEqual(VAULT);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/tenant/subscriptions/${SUB}/resourceGroups/${GROUP}/providers/Microsoft.KeyVault/vaults/${NAME}`
    );
    expect(url.searchParams.get("api-version")).toBe("2099-01-01");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(parameters);
  });

  test("listVaultsBySubscription forwards $top and listResources uses the ARM api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [VAULT] }));
    const client = createClient({ fetch });
    await expect(client.listVaultsBySubscription(SUB, { top: 3 })).resolves.toEqual({ value: [VAULT] });
    await client.listResources(SUB);
    const first = new URL(calls[0]?.url ?? "");
    expect(first.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.KeyVault/vaults`);
    expect(first.searchParams.get("$top")).toBe("3");
    const second = new URL(calls[1]?.url ?? "");
    expect(second.pathname).toBe(`/subscriptions/${SUB}/resources`);
    expect(second.searchParams.get("api-version")).toBe("2015-11-01");
    expect(second.searchParams.get("$filter")).toBe("resourceType eq 'Microsoft.KeyVault/vaults'");
  });

  test("updateAccessPolicy encodes operationKind and returns the access policy payload", async () => {
    const payload = {
      properties: { accessPolicies: [{ objectId: SUB, permissions: { keys: ["encrypt"] }, tenantId: SUB }] },
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    await expect(client.updateAccessPolicy(SUB, GROUP, NAME, "add", payload)).resolves.toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${GROUP}/providers/Microsoft.KeyVault/vaults/${NAME}/accessPolicies/add`
    );
    expect(calls[0]?.method).toBe("PUT");
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(VAULT)
    );
    const client = new KeyVaultClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getVault(SUB, GROUP, NAME)).resolves.toEqual(VAULT);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new KeyVaultClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.getVault(SUB, GROUP, NAME).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects malformed JSON, CRLF headers and bad protocols", async () => {
    const malformed = new KeyVaultClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listDeletedVaults(SUB)).rejects.toThrow("Malformed JSON response");

    const injected = new KeyVaultClient({ fetch: mockFetch(() => json({})).fetch, token: "a\r\nb" });
    await expect(injected.listDeletedVaults(SUB)).rejects.toThrow("Invalid CRLF sequence in header value");

    expect(() =>
      new KeyVaultClient({ baseUrl: "ftp://example.test" }).buildUrl("/subscriptions/x/resources")
    ).toThrow("Unsupported protocol");
  });

  test("percent-encodes path parameters so they cannot escape the path", async () => {
    const { fetch, calls } = mockFetch(() => json(VAULT));
    const client = createClient({ fetch });
    await client.getVault(SUB, "group/with slash", "vault?1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/group%2Fwith%20slash/providers/Microsoft.KeyVault/vaults/vault%3F1`
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    for (const entry of SDK_ENDPOINTS) {
      const matching = MCP_TOOLS.filter((tool) => tool.method === entry.method && tool.path === entry.path);
      expect(matching.length).toBeGreaterThan(0);
    }
    expect(MCP_TOOLS).toHaveLength(12);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(vaultListResultSchema.safeParse({ value: [VAULT] }).success).toBe(true);
    expect(vaultSchema.safeParse({ location: "westus" }).success).toBe(false);
  });

  test("keyvault_vaults_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(VAULT));
    const tools = createMcpTools(new KeyVaultClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "keyvault_vaults_get");
    if (!tool) {
      throw new Error("keyvault_vaults_get tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB, resourceGroupName: GROUP, vaultName: NAME });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(VAULT);
    expect(calls[0]?.method).toBe("GET");
  });

  test("reports HTTP failures, invalid input and unknown tools as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new KeyVaultClient({ fetch }));
    const failure = await server.callTool("keyvault_vaults_delete", {
      subscriptionId: SUB,
      resourceGroupName: GROUP,
      vaultName: NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);

    const invalid = await server.callTool("keyvault_vaults_get", { subscriptionId: SUB });
    expect(invalid.isError).toBe(true);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
  });
});

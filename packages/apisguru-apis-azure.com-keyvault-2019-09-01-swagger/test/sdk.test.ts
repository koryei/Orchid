import { describe, expect, test } from "bun:test";
import {
  ApiError,
  KeyVaultClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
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

const SUB = "00000000-0000-0000-0000-000000000000";
const RG = "sample-group";
const VAULT = "sample-vault";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(16);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(16);
    expect(keys.has(`GET /subscriptions/{subscriptionId}/resources`)).toBe(true);
    expect(
      keys.has(
        `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}/accessPolicies/{operationKind}`
      )
    ).toBe(true);
  });
});

describe("KeyVaultClient", () => {
  test("getVault interpolates path params and sends api-version", async () => {
    const vault = { id: "/vault", name: VAULT, properties: { tenantId: "t", sku: { name: "standard" } } };
    const { fetch, calls } = mockFetch(() => json(vault));
    const client = new KeyVaultClient({ fetch });
    const result = await client.getVault(SUB, RG, VAULT);
    expect(result.name).toBe(VAULT);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.KeyVault/vaults/${VAULT}`
    );
    expect(url.searchParams.get("api-version")).toBe("2019-09-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createOrUpdateVault sends a JSON body with the PUT method", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: VAULT }));
    const client = createClient({ fetch, headers: { authorization: "Bearer token" } });
    const body = {
      location: "westus",
      properties: { tenantId: "tenant", sku: { family: "A" as const, name: "standard" as const } },
    };
    await client.createOrUpdateVault(SUB, RG, VAULT, body);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("authorization")).toBe("Bearer token");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("checkNameAvailability posts the vault name payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ nameAvailable: true }));
    const client = new KeyVaultClient({ fetch });
    const result = await client.checkNameAvailability(SUB, {
      name: VAULT,
      type: "Microsoft.KeyVault/vaults",
    });
    expect(result.nameAvailable).toBe(true);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.KeyVault/checkNameAvailability`
    );
    expect(calls[0]?.method).toBe("POST");
  });

  test("listResources uses the ARM 2015-11-01 api version and forwards the filter", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new KeyVaultClient({ fetch });
    await client.listResources(SUB, { filter: "resourceType eq 'Microsoft.KeyVault/vaults'", top: 4 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/resources`);
    expect(url.searchParams.get("api-version")).toBe("2015-11-01");
    expect(url.searchParams.get("$filter")).toBe("resourceType eq 'Microsoft.KeyVault/vaults'");
    expect(url.searchParams.get("$top")).toBe("4");
  });

  test("purgeDeletedVault resolves on an empty 200 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new KeyVaultClient({ fetch });
    await expect(client.purgeDeletedVault(SUB, "westus", VAULT)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new KeyVaultClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listVaultsBySubscription(SUB)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new KeyVaultClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listDeletedVaults(SUB).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "forbidden" }, 403));
    const client = new KeyVaultClient({ fetch, maxRetries: 3 });
    await expect(client.deleteVault(SUB, RG, VAULT)).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new KeyVaultClient({ fetch, maxRetries: 0 });
    await expect(client.listVaultsByResourceGroup(SUB, RG)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new KeyVaultClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getVault(SUB, RG, VAULT, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and missing path params", () => {
    const client = new KeyVaultClient({ baseUrl: "ftp://example.test" });
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/resources", { subscriptionId: SUB })
    ).toThrow("Unsupported protocol");
    const httpsClient = new KeyVaultClient();
    expect(() => httpsClient.buildUrl("/subscriptions/{subscriptionId}/resources")).toThrow(
      "Missing path parameter: subscriptionId"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new KeyVaultClient({ fetch, headers: { "x-bad": "a\r\nb" } });
    await expect(client.listVaultsBySubscription(SUB)).rejects.toThrow("CRLF");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(16);
    const keys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(keys.size).toBe(16);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("vaults_list_by_resource_group handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: VAULT }] }));
    const tools = createMcpTools(new KeyVaultClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "vaults_list_by_resource_group");
    if (!tool) {
      throw new Error("vaults_list_by_resource_group tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB, resourceGroupName: RG });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"sample-vault"}]}');
    expect(calls).toHaveLength(1);
  });

  test("vaults_get handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new KeyVaultClient({ fetch }));
    const invalid = await server.callTool("vaults_get", { subscriptionId: SUB });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("vaults_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      vaultName: VAULT,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("vaults_create_or_update forwards the body and renders the response", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: VAULT, location: "westus" }));
    const server = createMcpServer(new KeyVaultClient({ fetch }));
    const result = await server.callTool("vaults_create_or_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      vaultName: VAULT,
      location: "westus",
      properties: { tenantId: "tenant", sku: { name: "standard" } },
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ name: VAULT, location: "westus" });
    expect(calls[0]?.method).toBe("PUT");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new KeyVaultClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(16);
  });
});

import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, fillPath, type FetchLike } from "../src/client";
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

const SUB = "sub-123";
const RG = "res6117";
const ACCT = "sto4445";

describe("SDK endpoint manifest", () => {
  test("covers all 19 OpenAPI operations with unique operation ids", () => {
    expect(SDK_ENDPOINTS).toHaveLength(19);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(19);
    expect(keys).toContain("GET /providers/Microsoft.Storage/operations");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/listKeys"
    );
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });

  test("fillPath substitutes and URL-encodes placeholders", () => {
    expect(fillPath("/a/{x}/b", { x: "hello world" })).toBe("/a/hello%20world/b");
    expect(() => fillPath("/a/{x}", {})).toThrow("Missing path parameter: x");
  });
});

describe("OrchidClient", () => {
  test("listOperations hits the operations path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "Microsoft.Storage/register/action" }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.listOperations();
    expect(result.value?.[0]?.name).toBe("Microsoft.Storage/register/action");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Storage/operations");
    expect(url.searchParams.get("api-version")).toBe("2018-11-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getStorageAccountProperties encodes path params and forwards $expand", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: ACCT, location: "eastus2(stage)" }));
    const client = createClient({ fetch, accessToken: "token-abc" });
    const account = await client.getStorageAccountProperties(SUB, RG, ACCT, { expand: "geoReplicationStats" });
    expect(account.name).toBe(ACCT);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Storage/storageAccounts/${ACCT}`
    );
    expect(url.searchParams.get("$expand")).toBe("geoReplicationStats");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
  });

  test("createStorageAccount sends a JSON PUT body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: ACCT, sku: { name: "Standard_GRS" } }));
    const client = new OrchidClient({ fetch });
    const payload = { location: "eastus2euap", sku: { name: "Standard_GRS" }, kind: "Storage" };
    const created = await client.createStorageAccount(SUB, RG, ACCT, payload);
    expect(created.sku?.name).toBe("Standard_GRS");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(payload);
  });

  test("listKeys posts to listKeys and decodes the key list", async () => {
    const { fetch, calls } = mockFetch(() => json({ keys: [{ keyName: "key1", permissions: "Full", value: "abc" }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.listKeys(SUB, RG, ACCT);
    expect(result.keys?.[0]?.keyName).toBe("key1");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith(`/storageAccounts/${ACCT}/listKeys`)).toBe(true);
  });

  test("deleteManagementPolicy resolves with no body on 200", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteManagementPolicy(SUB, RG, ACCT, "default")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/managementPolicies/default")).toBe(true);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listSkus(SUB)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listUsages(SUB, "eastus2").catch((err: unknown) => err);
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
    await expect(client.checkNameAvailability(SUB, { name: ACCT, type: "Microsoft.Storage/storageAccounts" })).rejects.toThrow(
      "HTTP 401"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.revokeUserDelegationKeys(SUB, RG, ACCT)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.regenerateKey(SUB, RG, ACCT, { keyName: "key1" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects non-http base URLs (SSRF guard)", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.Storage/operations")).toThrow("Unsupported protocol");
  });

  test("rejects header values containing CRLF", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "bad\r\nInjected: 1" }, maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(19);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("skus_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "Standard_LRS" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "skus_list");
    if (!tool) {
      throw new Error("skus_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"Standard_LRS"}]}');
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("storage_accounts_list_keys", { subscriptionId: SUB });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("storage_accounts_list_keys", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      accountName: ACCT,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("management_policies_get routes parameters into the request path", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "DefaultManagementPolicy" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("management_policies_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      accountName: ACCT,
      managementPolicyName: "default",
    });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith(`/storageAccounts/${ACCT}/managementPolicies/default`)).toBe(
      true
    );
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(19);
  });
});

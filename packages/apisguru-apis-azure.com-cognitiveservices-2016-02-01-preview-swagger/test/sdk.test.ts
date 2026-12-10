import { describe, expect, test } from "bun:test";
import {
  ApiError,
  CognitiveServicesClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Sku,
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
const RESOURCE_GROUP = "rg-orchid";
const ACCOUNT = "orchid-account";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.CognitiveServices/accounts`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CognitiveServices/accounts`,
      `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CognitiveServices/accounts/{accountName}`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CognitiveServices/accounts/{accountName}`,
      `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CognitiveServices/accounts/{accountName}`,
      `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CognitiveServices/accounts/{accountName}`,
      `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CognitiveServices/accounts/{accountName}/listKeys`,
      `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CognitiveServices/accounts/{accountName}/regenerateKey`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CognitiveServices/accounts/{accountName}/skus`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("CognitiveServicesClient", () => {
  test("listAccounts targets the management host with api-version and bearer auth", async () => {
    const payload = { value: [{ name: ACCOUNT, type: "Microsoft.CognitiveServices/accounts" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new CognitiveServicesClient({ fetch, token: "secret-token" });
    const result = await client.listAccounts(SUBSCRIPTION);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.CognitiveServices/accounts`
    );
    expect(url.searchParams.get("api-version")).toBe("2016-02-01-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("listAccountsByResourceGroup keeps the resource group in the path", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listAccountsByResourceGroup(SUBSCRIPTION, RESOURCE_GROUP);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.CognitiveServices/accounts`
    );
  });

  test("createAccount sends a JSON body on PUT and updateAccount uses PATCH", async () => {
    const sku: Sku = { name: "S0", tier: "Standard" };
    const { fetch, calls } = mockFetch(() => json({ name: ACCOUNT, sku }));
    const client = createClient({ fetch });
    const created = await client.createAccount(SUBSCRIPTION, RESOURCE_GROUP, ACCOUNT, {
      kind: "TextAnalytics",
      location: "westus",
      properties: {},
      sku,
    });
    expect(created.sku).toEqual(sku);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}").kind).toBe("TextAnalytics");

    await client.updateAccount(SUBSCRIPTION, RESOURCE_GROUP, ACCOUNT, { tags: { env: "test" } });
    expect(calls[1]?.method).toBe("PATCH");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ tags: { env: "test" } });
  });

  test("getAccount, listKeys, regenerateKey and listSkus hit the account sub-resources", async () => {
    const sku: Sku = { name: "F0", tier: "Free" };
    const { fetch, calls } = mockFetch((_url, _init, call) => {
      if (call === 1) return json({ name: ACCOUNT });
      if (call === 2) return json({ key1: "k1", key2: "k2" });
      if (call === 3) return json({ key1: "new", key2: "k2" });
      return json({ value: [{ resourceType: "Microsoft.CognitiveServices/accounts", sku }] });
    });
    const client = createClient({ fetch });

    await client.getAccount(SUBSCRIPTION, RESOURCE_GROUP, ACCOUNT);
    const keys = await client.listKeys(SUBSCRIPTION, RESOURCE_GROUP, ACCOUNT);
    expect(keys.key1).toBe("k1");
    const regenerated = await client.regenerateKey(SUBSCRIPTION, RESOURCE_GROUP, ACCOUNT, {
      keyName: "Key1",
    });
    expect(regenerated.key1).toBe("new");
    const skus = await client.listSkus(SUBSCRIPTION, RESOURCE_GROUP, ACCOUNT);
    expect(skus.value?.[0]?.sku?.name).toBe("F0");

    const base = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.CognitiveServices/accounts/${ACCOUNT}`;
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      `GET ${base}`,
      `POST ${base}/listKeys`,
      `POST ${base}/regenerateKey`,
      `GET ${base}/skus`,
    ]);
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual({ keyName: "Key1" });
  });

  test("deleteAccount resolves on 204 No Content", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = createClient({ fetch });
    await expect(client.deleteAccount(SUBSCRIPTION, RESOURCE_GROUP, ACCOUNT)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new CognitiveServicesClient({
      fetch: flaky.fetch,
      baseDelayMs: 1,
      maxRetries: 2,
    });
    await expect(client.listAccounts(SUBSCRIPTION)).resolves.toEqual({ value: [] });
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ error: { code: "Unavailable", message: "down" } }, 503));
    const failing = new CognitiveServicesClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listAccounts(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable", message: "down" } });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON, CRLF headers and cross-origin base URLs", async () => {
    const traversal = createClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getAccount(SUBSCRIPTION, "..", ACCOUNT)).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = createClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listAccounts(SUBSCRIPTION)).rejects.toThrow("Malformed JSON response");

    const injected = createClient({
      fetch: mockFetch(() => json({})).fetch,
      token: "abc\r\nX-Injected: 1",
    });
    await expect(injected.listAccounts(SUBSCRIPTION)).rejects.toThrow("Invalid CRLF sequence");

    expect(() => createClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    const sdkKeys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    const toolKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    expect(toolKeys).toEqual(sdkKeys);
    expect(new Set(toolKeys).size).toBe(toolKeys.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("accounts_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: ACCOUNT }] }));
    const tools = createMcpTools(createClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "accounts_list");
    if (!tool) {
      throw new Error("accounts_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ value: [{ name: ACCOUNT }] }));
  });

  test("accounts_create validates the body and forwards it to the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: ACCOUNT }));
    const server = createMcpServer(createClient({ fetch }));
    const invalid = await server.callTool("accounts_create", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      accountName: ACCOUNT,
      body: { kind: "Face", location: "westus" },
    });
    expect(invalid.isError).toBe(true);

    const ok = await server.callTool("accounts_create", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      accountName: ACCOUNT,
      body: { kind: "Face", location: "westus", properties: {}, sku: { name: "S0" } },
    });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}").sku).toEqual({ name: "S0" });
  });

  test("accounts_get reports HTTP failures as tool errors and unknown tools fail", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound", message: "missing" } }, 404));
    const server = createMcpServer(createClient({ fetch }));
    const failure = await server.callTool("accounts_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      accountName: ACCOUNT,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(9);
  });
});

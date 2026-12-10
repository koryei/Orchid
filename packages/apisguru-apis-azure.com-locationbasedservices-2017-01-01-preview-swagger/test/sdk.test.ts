import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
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

const SUBSCRIPTION = "21a9967a-e8a9-4656-a70b-96ff1c4d05a0";
const GROUP = "myResourceGroup";
const ACCOUNT = "myLBSAccount";

const account = {
  id: `/subscriptions/${SUBSCRIPTION}/resourceGroups/${GROUP}/providers/Microsoft.LocationBasedServices/accounts/${ACCOUNT}`,
  location: "global",
  name: ACCOUNT,
  sku: { name: "S0", tier: "Standard" },
  tags: { test: "true" },
  type: "Microsoft.LocationBasedServices/accounts",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /providers/Microsoft.LocationBasedServices/operations",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.LocationBasedServices/accounts",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/moveResources",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LocationBasedServices/accounts",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LocationBasedServices/accounts/{accountName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LocationBasedServices/accounts/{accountName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LocationBasedServices/accounts/{accountName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LocationBasedServices/accounts/{accountName}",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LocationBasedServices/accounts/{accountName}/listKeys",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LocationBasedServices/accounts/{accountName}/regenerateKey",
    ]);
    expect(new Set(keys).size).toBe(10);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("accountsListOperations hits the provider operations path with api-version", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ value: [{ name: "Microsoft.LocationBasedServices/register/action" }] })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.accountsListOperations();
    expect(result.value?.[0]?.name).toBe("Microsoft.LocationBasedServices/register/action");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.LocationBasedServices/operations");
    expect(url.searchParams.get("api-version")).toBe("2017-01-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("accountsListBySubscription uses the client subscription and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [account] }));
    const client = createClient({ fetch, subscriptionId: SUBSCRIPTION, accessToken: "token-123" });
    const result = await client.accountsListBySubscription();
    expect(result.value).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.LocationBasedServices/accounts`
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("accountsListBySubscription requires a subscription id", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await expect(client.accountsListBySubscription()).rejects.toThrow("subscriptionId is required");
  });

  test("accountsListByResourceGroup encodes path segments", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION });
    await client.accountsListByResourceGroup({ resourceGroupName: GROUP });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${GROUP}/providers/Microsoft.LocationBasedServices/accounts`
    );
  });

  test("accountsMove posts the move request body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION });
    const body = { targetResourceGroup: "destinationGroup", resourceIds: [account.id] };
    await client.accountsMove({ resourceGroupName: GROUP, body });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${GROUP}/moveResources`
    );
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
  });

  test("accountsGet returns a single account", async () => {
    const { fetch, calls } = mockFetch(() => json(account));
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION });
    const result = await client.accountsGet({ resourceGroupName: GROUP, accountName: ACCOUNT });
    expect(result.name).toBe(ACCOUNT);
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${GROUP}/providers/Microsoft.LocationBasedServices/accounts/${ACCOUNT}`
    );
  });

  test("accountsCreateOrUpdate sends PUT with the create parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(account, 201));
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION });
    const body = { location: "global", sku: { name: "S0" }, tags: { test: "true" } };
    const result = await client.accountsCreateOrUpdate({
      resourceGroupName: GROUP,
      accountName: ACCOUNT,
      body,
    });
    expect(result.sku?.name).toBe("S0");
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("accountsUpdate sends PATCH with the update parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(account));
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION });
    await client.accountsUpdate({
      resourceGroupName: GROUP,
      accountName: ACCOUNT,
      body: { sku: { name: "S1" } },
    });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ sku: { name: "S1" } });
  });

  test("accountsDelete tolerates an empty 204 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION });
    await expect(
      client.accountsDelete({ resourceGroupName: GROUP, accountName: ACCOUNT })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("accountsListKeys posts to listKeys and decodes the key pair", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: account.id, primaryKey: "p", secondaryKey: "s" }));
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION });
    const keys = await client.accountsListKeys({ resourceGroupName: GROUP, accountName: ACCOUNT });
    expect(keys).toEqual({ id: account.id, primaryKey: "p", secondaryKey: "s" });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/listKeys")).toBe(true);
  });

  test("accountsRegenerateKeys posts the key specification", async () => {
    const { fetch, calls } = mockFetch(() => json({ primaryKey: "new", secondaryKey: "s" }));
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION });
    const keys = await client.accountsRegenerateKeys({
      resourceGroupName: GROUP,
      accountName: ACCOUNT,
      body: { keyType: "primary" },
    });
    expect(keys.primaryKey).toBe("new");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ keyType: "primary" });
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/regenerateKey")).toBe(true);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "TooManyRequests" }, 429, { "Retry-After": "0" }) : json(account)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION, baseDelayMs: 1 });
    const result = await client.accountsGet({ resourceGroupName: GROUP, accountName: ACCOUNT });
    expect(result.name).toBe(ACCOUNT);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unavailable" }, 503));
    const client = new OrchidClient({
      fetch,
      subscriptionId: SUBSCRIPTION,
      baseDelayMs: 1,
      maxRetries: 1,
    });
    const error = await client
      .accountsListOperations()
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "Unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unauthorized" }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION, maxRetries: 3 });
    await expect(client.accountsListOperations()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.accountsListOperations()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.accountsListOperations({ signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and path traversal segments", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/operations")).toThrow("Unsupported protocol");
    const safe = new OrchidClient({ fetch: mockFetch(() => json({})).fetch, subscriptionId: SUBSCRIPTION });
    expect(() =>
      safe.accountsGet({ resourceGroupName: "../etc", accountName: ACCOUNT })
    ).toThrow("path separators");
  });

  test("rejects CRLF injection in configured headers", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "value\r\nInjected: 1" } });
    await expect(client.accountsListOperations()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(10);
    expect(new Set(keys).size).toBe(10);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("accounts_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(account));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION }));
    const tool = tools.find((entry) => entry.name === "accounts_get");
    if (!tool) {
      throw new Error("accounts_get tool missing");
    }
    const result = await tool.handler({ resourceGroupName: GROUP, accountName: ACCOUNT });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(account);
    expect(calls).toHaveLength(1);
  });

  test("accounts_list_keys handler returns the key pair as text", async () => {
    const { fetch } = mockFetch(() => json({ primaryKey: "p", secondaryKey: "s" }));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION }));
    const result = await server.callTool("accounts_list_keys", {
      resourceGroupName: GROUP,
      accountName: ACCOUNT,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      primaryKey: "p",
      secondaryKey: "s",
    });
  });

  test("accounts_regenerate_keys validates the key type and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION }));
    const invalid = await server.callTool("accounts_regenerate_keys", {
      resourceGroupName: GROUP,
      accountName: ACCOUNT,
      body: { keyType: "tertiary" },
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("accounts_regenerate_keys", {
      resourceGroupName: GROUP,
      accountName: ACCOUNT,
      body: { keyType: "primary" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("accounts_move handler validates its required body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION }));
    const invalid = await server.callTool("accounts_move", { resourceGroupName: GROUP });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("accounts_move", {
      resourceGroupName: GROUP,
      body: { targetResourceGroup: "destinationGroup", resourceIds: [account.id] },
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe("ok");
    expect(calls).toHaveLength(1);
  });

  test("unknown tools return an error result and listTools stays complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(10);
  });
});

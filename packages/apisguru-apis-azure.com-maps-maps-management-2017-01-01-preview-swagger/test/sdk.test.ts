import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type MapsAccount,
  type MapsAccountKeys,
  type MapsAccounts,
  type MapsOperations,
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

const ACCOUNT: MapsAccount = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Maps/accounts/myMapsAccount",
  location: "global",
  name: "myMapsAccount",
  properties: { "x-ms-client-id": "string" },
  sku: { name: "S0", tier: "Standard" },
  tags: { test: "true" },
  type: "Microsoft.Maps/accounts",
};

const ACCOUNT_LIST: MapsAccounts = { value: [ACCOUNT] };

const KEYS: MapsAccountKeys = { id: ACCOUNT.id, primaryKey: "primary-value", secondaryKey: "secondary-value" };

const OPERATIONS: MapsOperations = {
  value: [{ name: "Microsoft.Maps/accounts/write", display: { provider: "Microsoft Maps" } }],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /providers/Microsoft.Maps/operations",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Maps/accounts",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/moveResources",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Maps/accounts",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Maps/accounts/{accountName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Maps/accounts/{accountName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Maps/accounts/{accountName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Maps/accounts/{accountName}",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Maps/accounts/{accountName}/listKeys",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Maps/accounts/{accountName}/regenerateKey",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("accountsListOperations hits the operations path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const client = new OrchidClient({ fetch });
    const result = await client.accountsListOperations();
    expect(result).toEqual(OPERATIONS);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Maps/operations");
    expect(url.searchParams.get("api-version")).toBe("2017-01-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("accountsListBySubscription encodes the subscription id", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT_LIST));
    const client = createClient({ fetch });
    const result = await client.accountsListBySubscription({ subscriptionId: "sub id" });
    expect(result).toEqual(ACCOUNT_LIST);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/sub%20id/providers/Microsoft.Maps/accounts");
    expect(url.searchParams.get("api-version")).toBe("2017-01-01-preview");
  });

  test("accountsMove posts the move request body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.accountsMove({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      body: { targetResourceGroup: "other-rg", resourceIds: [ACCOUNT.id ?? ""] },
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      targetResourceGroup: "other-rg",
      resourceIds: [ACCOUNT.id ?? ""],
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/subscriptions/sub/resourceGroups/rg/moveResources");
  });

  test("accountsListByResourceGroup targets the resource-group collection", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT_LIST));
    const client = new OrchidClient({ fetch });
    await client.accountsListByResourceGroup({ subscriptionId: "sub", resourceGroupName: "rg" });
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Maps/accounts"
    );
  });

  test("accountsGet returns a single account", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT));
    const client = new OrchidClient({ fetch });
    const result = await client.accountsGet({ subscriptionId: "sub", resourceGroupName: "rg", accountName: "myMapsAccount" });
    expect(result.name).toBe("myMapsAccount");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Maps/accounts/myMapsAccount"
    );
  });

  test("accountsCreateOrUpdate issues PUT with the create body", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.accountsCreateOrUpdate({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      accountName: "myMapsAccount",
      body: { location: "global", sku: { name: "S0" }, tags: { test: "true" } },
    });
    expect(result.sku?.name).toBe("S0");
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "global",
      sku: { name: "S0" },
      tags: { test: "true" },
    });
  });

  test("accountsUpdate issues PATCH with the update body", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT));
    const client = new OrchidClient({ fetch });
    const result = await client.accountsUpdate({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      accountName: "myMapsAccount",
      body: { sku: { name: "S1" } },
    });
    expect(result.id).toBe(ACCOUNT.id);
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ sku: { name: "S1" } });
  });

  test("accountsDelete issues DELETE and tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.accountsDelete({ subscriptionId: "sub", resourceGroupName: "rg", accountName: "acc" });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("accountsListKeys posts to listKeys and returns the keys", async () => {
    const { fetch, calls } = mockFetch(() => json(KEYS));
    const client = new OrchidClient({ fetch });
    const result = await client.accountsListKeys({ subscriptionId: "sub", resourceGroupName: "rg", accountName: "acc" });
    expect(result.primaryKey).toBe("primary-value");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/accounts/acc/listKeys")).toBe(true);
  });

  test("accountsRegenerateKeys posts the key specification", async () => {
    const { fetch, calls } = mockFetch(() => json(KEYS));
    const client = new OrchidClient({ fetch });
    const result = await client.accountsRegenerateKeys({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      accountName: "acc",
      body: { keyType: "primary" },
    });
    expect(result.secondaryKey).toBe("secondary-value");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ keyType: "primary" });
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/accounts/acc/regenerateKey")).toBe(true);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(ACCOUNT)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.accountsGet({ subscriptionId: "s", resourceGroupName: "rg", accountName: "acc" })
    ).resolves.toEqual(ACCOUNT);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.accountsListOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "404", message: "not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.accountsListOperations()).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.accountsListOperations()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.Maps/operations")).toThrow("Unsupported protocol");
    expect(() =>
      client.accountsListBySubscription({ subscriptionId: "" })
    ).toThrow("Missing required path parameter");
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json(ACCOUNT));
    const client = new OrchidClient({ fetch, accessToken: "bad\r\ninjected", maxRetries: 0 });
    await expect(client.accountsListOperations()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.accountsListOperations({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(10);
    expect(keys).toContain("GET /providers/Microsoft.Maps/operations");
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Maps/accounts/{accountName}"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("accounts_list_operations handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(OPERATIONS));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "accounts_list_operations");
    if (!tool) {
      throw new Error("accounts_list_operations tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(OPERATIONS));
  });

  test("accounts_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "401", message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("accounts_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("accounts_get", {
      subscriptionId: "s",
      resourceGroupName: "rg",
      accountName: "acc",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("accounts_list_by_subscription returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(ACCOUNT_LIST)).fetch }));
    const ok = await server.callTool("accounts_list_by_subscription", { subscriptionId: "sub" });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(ACCOUNT_LIST));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(10);
  });

  test("accounts_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "accounts_delete");
    if (!tool) {
      throw new Error("accounts_delete tool missing");
    }
    const result = await tool.handler({ subscriptionId: "sub", resourceGroupName: "rg", accountName: "acc" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("accounts_regenerate_keys enforces the key type enum", async () => {
    const { fetch, calls } = mockFetch(() => json(KEYS));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const rejected = await server.callTool("accounts_regenerate_keys", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      accountName: "acc",
      body: { keyType: "tertiary" },
    });
    expect(rejected.isError).toBe(true);
    const accepted = await server.callTool("accounts_regenerate_keys", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      accountName: "acc",
      body: { keyType: "secondary" },
    });
    expect(accepted.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ keyType: "secondary" });
  });
});

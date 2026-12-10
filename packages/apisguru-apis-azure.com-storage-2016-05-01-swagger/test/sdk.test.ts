import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import path from "node:path";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type StorageAccount,
  type StorageAccountUpdateParameters,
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

function loadFixture<T>(name: string): T {
  return JSON.parse(readFileSync(path.join(import.meta.dir, name), "utf8")) as T;
}

const SUBSCRIPTION = "sub-123";
const GROUP = "rg-storage";
const ACCOUNT = "orchidsdk01";

function accountOptions(): { subscriptionId: string; resourceGroupName: string; accountName: string } {
  return { subscriptionId: SUBSCRIPTION, resourceGroupName: GROUP, accountName: ACCOUNT };
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toHaveLength(12);
    expect(new Set(keys).size).toBe(12);
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.Storage/checkNameAvailability"
    );
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Storage/usages");
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts"
    );
    expect(keys).toContain(
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/ListAccountSas"
    );
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listStorageAccounts hits the subscription path with api-version", async () => {
    const payload = { value: [{ name: ACCOUNT, location: "westeurope" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION });
    const result = await client.listStorageAccounts();
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Storage/storageAccounts`
    );
    expect(url.searchParams.get("api-version")).toBe("2016-05-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createStorageAccount sends the JSON body on PUT with an encoded account path", async () => {
    const created = { name: ACCOUNT, location: "westeurope", sku: { name: "Standard_LRS" } };
    const { fetch, calls } = mockFetch(() => json(created));
    const client = createClient({ fetch, accessToken: "token-abc" });
    const result = await client.createStorageAccount(
      { sku: { name: "Standard_LRS" }, kind: "Storage", location: "westeurope" },
      accountOptions()
    );
    expect(result).toEqual(created);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("PUT");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${GROUP}/providers/Microsoft.Storage/storageAccounts/${ACCOUNT}`
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      sku: { name: "Standard_LRS" },
      kind: "Storage",
      location: "westeurope",
    });
  });

  test("updateStorageAccount round-trips the PATCH fixture", async () => {
    const request = loadFixture<StorageAccountUpdateParameters>("update-account.json");
    const response = loadFixture<StorageAccount>("patch.txt");
    const { fetch, calls } = mockFetch(() => json(response));
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION });
    const result = await client.updateStorageAccount(request, accountOptions());
    expect(result).toEqual(response);
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(request);
  });

  test("listKeys and regenerateKey use POST without a body", async () => {
    const keys = { keys: [{ keyName: "key1", value: "c2VjcmV0" }] };
    const { fetch, calls } = mockFetch(() => json(keys));
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION });
    await client.listKeys(accountOptions());
    await client.regenerateKey({ keyName: "key2" }, accountOptions());
    expect(calls.map((c) => c.method)).toEqual(["POST", "POST"]);
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/listKeys")).toBe(true);
    expect(calls[0]?.body).toBeUndefined();
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith("/regenerateKey")).toBe(true);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ keyName: "key2" });
  });

  test("deleteStorageAccount tolerates an empty 204 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteStorageAccount(accountOptions())).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION, baseDelayMs: 1 });
    await expect(client.listUsages()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({
      fetch,
      subscriptionId: SUBSCRIPTION,
      baseDelayMs: 1,
      maxRetries: 1,
    });
    const error = await client.listStorageAccounts().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION, maxRetries: 3 });
    await expect(client.listStorageAccounts()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION, maxRetries: 0 });
    await expect(client.listStorageAccounts()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({
      fetch: fetchImpl,
      subscriptionId: SUBSCRIPTION,
      maxRetries: 0,
    });
    await expect(client.listUsages({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("requires a subscription id and rejects non-http base urls", () => {
    const client = new OrchidClient();
    expect(() => client.resolveSubscription()).toThrow("Missing subscriptionId");
    expect(client.resolveSubscription("explicit")).toBe("explicit");
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftpClient.buildUrl("/subscriptions/x")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({
      fetch,
      subscriptionId: SUBSCRIPTION,
      headers: { "X-Trace": "ok\r\nInjected: 1" },
    });
    await expect(client.listUsages()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(SDK_ENDPOINTS.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(keys).toContain(`${endpoint.method} ${endpoint.path}`);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("storage_accounts_get_properties handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ name: ACCOUNT, location: "westeurope" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "storage_accounts_get_properties");
    if (!tool) {
      throw new Error("storage_accounts_get_properties tool missing");
    }
    const result = await tool.handler(accountOptions());
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ name: ACCOUNT, location: "westeurope" }));
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION }));
    const invalid = await server.callTool("storage_accounts_list_keys", {
      resourceGroupName: GROUP,
      accountName: "ab",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("storage_accounts_list_keys", accountOptions());
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});

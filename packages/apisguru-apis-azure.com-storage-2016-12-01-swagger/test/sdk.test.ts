import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  StorageManagementClient,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_SERVER, MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

const SUB = "00000000-0000-0000-0000-000000000000";
const GROUP = "rg-orchid";
const ACCOUNT = "orchidstore01";
const BASE = "https://management.azure.com";
const ACCOUNT_PATH = `/subscriptions/${SUB}/resourceGroups/${GROUP}/providers/Microsoft.Storage/storageAccounts/${ACCOUNT}`;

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
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}"
    );
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("StorageManagementClient", () => {
  test("list hits the subscription storageAccounts path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: ACCOUNT }] }));
    const client = new StorageManagementClient({ fetch });
    const result = await client.list(SUB);
    expect(result.value?.[0]?.name).toBe(ACCOUNT);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Storage/storageAccounts`);
    expect(url.searchParams.get("api-version")).toBe("2016-12-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("authorization header is sent from a static token", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, token: "secret-token" });
    await client.listUsages(SUB);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("getToken provider is awaited per request", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: ACCOUNT }));
    let issued = 0;
    const client = new StorageManagementClient({
      fetch,
      getToken: async () => {
        issued += 1;
        return `token-${issued}`;
      },
    });
    await client.getProperties(SUB, GROUP, ACCOUNT);
    await client.getProperties(SUB, GROUP, ACCOUNT);
    expect(issued).toBe(2);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("create sends a JSON body with PUT and returns the account", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: ACCOUNT, kind: "Storage" }));
    const client = new StorageManagementClient({ fetch });
    const account = await client.create(SUB, GROUP, ACCOUNT, {
      sku: { name: "Standard_LRS" },
      kind: "Storage",
      location: "westus",
    });
    expect(account.name).toBe(ACCOUNT);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      sku: { name: "Standard_LRS" },
      kind: "Storage",
      location: "westus",
    });
  });

  test("checkNameAvailability posts the name/type body", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ nameAvailable: false, reason: "AlreadyExists" })
    );
    const client = new StorageManagementClient({ fetch });
    const result = await client.checkNameAvailability(SUB, {
      name: ACCOUNT,
      type: "Microsoft.Storage/storageAccounts",
    });
    expect(result.nameAvailable).toBe(false);
    expect(result.reason).toBe("AlreadyExists");
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: ACCOUNT,
      type: "Microsoft.Storage/storageAccounts",
    });
  });

  test("delete resolves on 204 with no body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new StorageManagementClient({ fetch });
    await expect(client.delete(SUB, GROUP, ACCOUNT)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("listKeys and regenerateKey target their sub-paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ keys: [{ keyName: "key1", value: "abc" }] }));
    const client = new StorageManagementClient({ fetch });
    const keys = await client.listKeys(SUB, GROUP, ACCOUNT);
    expect(keys.keys?.[0]?.keyName).toBe("key1");
    await client.regenerateKey(SUB, GROUP, ACCOUNT, { keyName: "key2" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${ACCOUNT_PATH}/listKeys`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${ACCOUNT_PATH}/regenerateKey`);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ keyName: "key2" });
  });

  test("ListAccountSas and ListServiceSas return tokens", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("ListAccountSas")
        ? json({ accountSasToken: "account-token" })
        : json({ serviceSasToken: "service-token" })
    );
    const client = new StorageManagementClient({ fetch });
    const account = await client.listAccountSas(SUB, GROUP, ACCOUNT, {
      signedServices: "b",
      signedResourceTypes: "s",
      signedPermission: "r",
      signedExpiry: "2024-01-01T00:00:00Z",
    });
    const service = await client.listServiceSas(SUB, GROUP, ACCOUNT, {
      canonicalizedResource: `/blob/${ACCOUNT}/container`,
      signedResource: "b",
    });
    expect(account.accountSasToken).toBe("account-token");
    expect(service.serviceSasToken).toBe("service-token");
    expect(calls).toHaveLength(2);
  });

  test("update sends PATCH with the partial body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: ACCOUNT, tags: { env: "test" } }));
    const client = new StorageManagementClient({ fetch });
    const updated = await client.update(SUB, GROUP, ACCOUNT, { tags: { env: "test" } });
    expect(updated.tags).toEqual({ env: "test" });
    expect(calls[0]?.method).toBe("PATCH");
  });

  test("listByResourceGroup fills the resource group path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new StorageManagementClient({ fetch });
    await client.listByResourceGroup(SUB, GROUP);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${GROUP}/providers/Microsoft.Storage/storageAccounts`
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new StorageManagementClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.list(SUB)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new StorageManagementClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.list(SUB).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new StorageManagementClient({ fetch, maxRetries: 3 });
    await expect(client.list(SUB)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new StorageManagementClient({ fetch, maxRetries: 0 });
    await expect(client.list(SUB)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new StorageManagementClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.list(SUB, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and missing path parameters", () => {
    const client = new StorageManagementClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
    const https = new StorageManagementClient();
    expect(() => https.buildUrl("/subscriptions/{subscriptionId}")).toThrow(
      "Missing path parameter: subscriptionId"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new StorageManagementClient({
      fetch,
      headers: { "x-test": "a\r\nInjected: 1" },
    });
    await expect(client.list(SUB)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("honours a per-call api-version override", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new StorageManagementClient({ fetch });
    await client.list(SUB, { apiVersion: "2021-01-01" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2021-01-01");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(12);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(12);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toContain("StorageAccounts_GetProperties");
  });

  test("storage_accounts_list_keys handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ keys: [{ keyName: "key1" }] }));
    const tools = createMcpTools(new StorageManagementClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "storage_accounts_list_keys");
    if (!tool) {
      throw new Error("storage_accounts_list_keys tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB,
      resourceGroupName: GROUP,
      accountName: ACCOUNT,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ keys: [{ keyName: "key1" }] });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${ACCOUNT_PATH}/listKeys`);
  });

  test("storage_accounts_create handler validates input and forwards the body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: ACCOUNT }));
    const server = createMcpServer(new StorageManagementClient({ fetch }));
    const invalid = await server.callTool("storage_accounts_create", {
      subscriptionId: SUB,
      resourceGroupName: GROUP,
      accountName: ACCOUNT,
      sku: { name: "Standard_LRS" },
      kind: "NotAKind",
      location: "westus",
    });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("storage_accounts_create", {
      subscriptionId: SUB,
      resourceGroupName: GROUP,
      accountName: ACCOUNT,
      sku: { name: "Standard_LRS" },
      kind: "Storage",
      location: "westus",
    });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}").kind).toBe("Storage");
  });

  test("storage_accounts_delete handler reports the deleted account", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 200 }));
    const tools = createMcpTools(new StorageManagementClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "storage_accounts_delete");
    if (!tool) {
      throw new Error("storage_accounts_delete tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB,
      resourceGroupName: GROUP,
      accountName: ACCOUNT,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ deleted: ACCOUNT });
  });

  test("HTTP failures surface as tool errors with the status prefix", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new StorageManagementClient({ fetch }));
    const failure = await server.callTool("storage_accounts_list", { subscriptionId: SUB });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new StorageManagementClient({ fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(MCP_SERVER.tools.length);
    expect(server.listTools().every((tool) => typeof tool.inputSchema.safeParse === "function")).toBe(
      true
    );
  });
});

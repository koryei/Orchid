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
  url: URL;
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
      url,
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

const SUB = "27de630f-e1ee-42de-8849-90def4986454";
const GROUP = "res6117";
const ACCOUNT = "sto4036";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(14);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(14);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(keys).toContain("GET /providers/Microsoft.Storage/operations");
    expect(keys).toContain(
      `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/regenerateKey`
    );
  });
});

describe("OrchidClient", () => {
  test("operationsList targets the global operations path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "Microsoft.Storage/operations/read" }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result.value?.[0]?.name).toBe("Microsoft.Storage/operations/read");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url.pathname).toBe("/providers/Microsoft.Storage/operations");
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2017-06-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("storageAccountsListKeys posts to the account listKeys path with bearer auth", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ keys: [{ keyName: "key1", permissions: "Full", value: "abc" }] })
    );
    const client = createClient({ fetch, subscriptionId: SUB, accessToken: "token-value" });
    const result = await client.storageAccountsListKeys({ resourceGroupName: GROUP, accountName: ACCOUNT });
    expect(result.keys?.[0]?.keyName).toBe("key1");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${GROUP}/providers/Microsoft.Storage/storageAccounts/${ACCOUNT}/listKeys`
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("storageAccountsCreate sends the JSON body and encodes path segments", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: ACCOUNT, location: "eastus2euap" }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const account = await client.storageAccountsCreate(
      { resourceGroupName: "group with space", accountName: ACCOUNT },
      { sku: { name: "Standard_LRS" }, kind: "Storage", location: "eastus2euap" }
    );
    expect(account.name).toBe(ACCOUNT);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.url.pathname).toContain("/resourceGroups/group%20with%20space/");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    const sent = JSON.parse(calls[0]?.body ?? "{}");
    expect(sent.sku.name).toBe("Standard_LRS");
    expect(sent.kind).toBe("Storage");
  });

  test("storageAccountsDelete resolves an empty 204 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await expect(
      client.storageAccountsDelete({ resourceGroupName: GROUP, accountName: ACCOUNT })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.skusList()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting retries on 503", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.usageList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "forbidden" }, 403));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, maxRetries: 3 });
    await expect(client.storageAccountsList()).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("requires a subscription id before building a request", () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.storageAccountsList()).toThrow("Missing required value: subscriptionId");
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.operationsList({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.Storage/operations")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "Microsoft.Storage/skus/read" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"Microsoft.Storage/skus/read"}]}');
  });

  test("storage_accounts_list_keys validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const invalid = await server.callTool("storage_accounts_list_keys", { accountName: "ab" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("storage_accounts_list_keys", {
      resourceGroupName: GROUP,
      accountName: ACCOUNT,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("storage_accounts_create handler forwards a validated body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: ACCOUNT }));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const result = await server.callTool("storage_accounts_create", {
      resourceGroupName: GROUP,
      accountName: ACCOUNT,
      location: "eastus",
      kind: "Storage",
      sku: { name: "Standard_GRS" },
    });
    expect(result.isError).toBeUndefined();
    const sent = JSON.parse(calls[0]?.body ?? "{}");
    expect(sent.location).toBe("eastus");
    expect(sent.sku.name).toBe("Standard_GRS");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});

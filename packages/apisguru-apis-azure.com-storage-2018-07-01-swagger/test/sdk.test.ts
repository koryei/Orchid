import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  StorageClient,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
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
      body: typeof init?.body === "string" ? init.body : null,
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

const SUB = "sub-1";
const RG = "rg-1";
const ACCOUNT = "sto1234";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS).toHaveLength(15);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("GET /providers/Microsoft.Storage/operations");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/listKeys"
    );
  });
});

describe("StorageClient", () => {
  test("operationsList hits the operations path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new StorageClient({ fetch });
    const result = await client.operationsList();
    expect(result).toEqual({ value: [] });
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Storage/operations");
    expect(url.searchParams.get("api-version")).toBe("2018-07-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("storageAccountsListKeys substitutes path params and posts", async () => {
    const { fetch, calls } = mockFetch(() => json({ keys: [{ keyName: "key1" }] }));
    const client = createClient({ fetch, accessToken: "token-abc" });
    const result = await client.storageAccountsListKeys(SUB, RG, ACCOUNT);
    expect(result).toEqual({ keys: [{ keyName: "key1" }] });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Storage/storageAccounts/${ACCOUNT}/listKeys`
    );
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
  });

  test("storageAccountsCreate sends the JSON body with a PUT", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: ACCOUNT }, 200));
    const client = new StorageClient({ fetch });
    const body = { sku: { name: "Standard_LRS" }, kind: "Storage", location: "eastus" };
    await client.storageAccountsCreate(SUB, RG, ACCOUNT, body);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("storageAccountsGetProperties forwards $expand only when provided", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: ACCOUNT }));
    const client = new StorageClient({ fetch });
    await client.storageAccountsGetProperties(SUB, RG, ACCOUNT);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$expand")).toBeNull();
    await client.storageAccountsGetProperties(SUB, RG, ACCOUNT, { expand: "geoReplicationStats" });
    expect(new URL(calls[1]?.url ?? "").searchParams.get("$expand")).toBe("geoReplicationStats");
  });

  test("storageAccountsDelete resolves on 204 No Content", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new StorageClient({ fetch });
    await expect(client.storageAccountsDelete(SUB, RG, ACCOUNT)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new StorageClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.skusList(SUB)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError when retries are exhausted on 503", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new StorageClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.skusList(SUB).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new StorageClient({ fetch, maxRetries: 3 });
    await expect(client.storageAccountsList(SUB)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new StorageClient({ fetch, maxRetries: 0 });
    await expect(client.skusList(SUB)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects a missing path parameter before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new StorageClient({ fetch });
    await expect(client.storageAccountsListKeys(SUB, "", ACCOUNT)).rejects.toThrow("Missing path parameter");
    expect(calls).toHaveLength(0);
  });

  test("rejects non-http base URLs", () => {
    const client = new StorageClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/skus")).toThrow("Unsupported protocol");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new StorageClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.skusList(SUB, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(15);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpectedField: true }).success).toBe(false);
    }
  });

  test("storage_accounts_list_keys handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ keys: [] }));
    const tools = createMcpTools(new StorageClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "storage_accounts_list_keys");
    if (!tool) {
      throw new Error("storage_accounts_list_keys tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB, resourceGroupName: RG, accountName: ACCOUNT });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"keys\":[]}");
    expect(calls).toHaveLength(1);
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad request" }, 400));
    const server = createMcpServer(new StorageClient({ fetch }));
    const invalid = await server.callTool("skus_list", {});
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("skus_list", { subscriptionId: SUB });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("delete handler returns an ok marker on 204", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new StorageClient({ fetch }));
    const result = await server.callTool("storage_accounts_delete", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      accountName: ACCOUNT,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("ok");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new StorageClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(15);
  });
});

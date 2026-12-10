import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type ServerKey,
  type ServerKeyListResult,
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
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

const SERVER_KEY: ServerKey = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.DBforMariaDB/servers/server/keys/vault_key_1",
  kind: "azurekeyvault",
  name: "vault_key_1",
  properties: {
    creationDate: "2019-12-01T00:00:00.0Z",
    serverKeyType: "AzureKeyVault",
    uri: "https://vault.vault.azure.net/keys/key/01234567890123456789012345678901",
  },
  type: "Microsoft.DBforMariaDB/servers/keys",
};

const KEY_LIST: ServerKeyListResult = {
  value: [SERVER_KEY],
  nextLink: "https://management.azure.com/next?page=2",
};

const BASE_PARAMS = {
  subscriptionId: "sub",
  resourceGroupName: "rg",
  serverName: "server",
};

const KEYS_PATH =
  "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.DBforMariaDB/servers/server/keys";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/keys",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/keys/{keyName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/keys/{keyName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/keys/{keyName}",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("serverKeysListByInstance hits the keys path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(KEY_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.serverKeysListByInstance(BASE_PARAMS);
    expect(result).toEqual(KEY_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(KEYS_PATH);
    expect(url.searchParams.get("api-version")).toBe("2020-01-01-privatepreview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("serverKeysGet encodes path params and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVER_KEY));
    const client = createClient({ fetch, accessToken: "token-value" });
    const result = await client.serverKeysGet({ ...BASE_PARAMS, subscriptionId: "sub id", keyName: "vault_key_1" });
    expect(result).toEqual(SERVER_KEY);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg/providers/Microsoft.DBforMariaDB/servers/server/keys/vault_key_1"
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(url.searchParams.get("api-version")).toBe("2020-01-01-privatepreview");
  });

  test("serverKeysCreateOrUpdate issues PUT with the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVER_KEY, 200));
    const client = new OrchidClient({ fetch });
    const result = await client.serverKeysCreateOrUpdate({
      ...BASE_PARAMS,
      keyName: "vault_key_1",
      body: SERVER_KEY,
      apiVersion: "2020-01-01-privatepreview",
    });
    expect(result).toEqual(SERVER_KEY);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(SERVER_KEY);
  });

  test("serverKeysDelete accepts an empty 204 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.serverKeysDelete({ ...BASE_PARAMS, keyName: "vault_key_1" });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(SERVER_KEY)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.serverKeysGet({ ...BASE_PARAMS, keyName: "k" })).resolves.toEqual(SERVER_KEY);
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting retries on 503", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.serverKeysListByInstance(BASE_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.serverKeysGet({ ...BASE_PARAMS, keyName: "k" })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.serverKeysListByInstance(BASE_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsafe path params, missing params and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl(KEYS_PATH)).toThrow("Unsupported protocol");
    const https = new OrchidClient();
    expect(() => https.serverKeysGet({ ...BASE_PARAMS, subscriptionId: "", keyName: "k" })).toThrow(
      "Missing required path parameter"
    );
    expect(() => https.serverKeysGet({ ...BASE_PARAMS, keyName: "../../etc/passwd" })).toThrow(
      "Unsafe path parameter"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.serverKeysListByInstance(BASE_PARAMS, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(4);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/keys"
    );
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/keys/{keyName}"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("server_keys_list_by_instance handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(KEY_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "server_keys_list_by_instance");
    if (!tool) {
      throw new Error("server_keys_list_by_instance tool missing");
    }
    const result = await tool.handler(BASE_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(KEY_LIST));
  });

  test("server_keys_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("server_keys_get", { subscriptionId: "sub" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("server_keys_get", { ...BASE_PARAMS, keyName: "k" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("server_keys_create_or_update forwards the body and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVER_KEY, 202));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("server_keys_create_or_update", {
      ...BASE_PARAMS,
      keyName: "vault_key_1",
      body: SERVER_KEY,
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(SERVER_KEY));
    expect(calls[0]?.method).toBe("PUT");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });

  test("server_keys_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "server_keys_delete");
    if (!tool) {
      throw new Error("server_keys_delete tool missing");
    }
    const result = await tool.handler({ ...BASE_PARAMS, keyName: "vault_key_1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });
});

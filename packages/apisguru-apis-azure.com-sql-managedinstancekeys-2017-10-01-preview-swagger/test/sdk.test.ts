import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type ManagedInstanceKey,
  type ManagedInstanceKeyListResult,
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

const KEY_NAME = "someVault_someKey_01234567890123456789012345678901";

const KEY: ManagedInstanceKey = {
  id: `/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Sql/managedInstances/mi/keys/${KEY_NAME}`,
  kind: "azurekeyvault",
  name: KEY_NAME,
  properties: {
    creationDate: "2017-05-01T00:00:00.0Z",
    serverKeyType: "AzureKeyVault",
    thumbprint: "00112233445566778899AABBCCDDEEFFAABBCCDD",
    uri: "https://someVault.vault.azure.net/keys/someKey/01234567890123456789012345678901",
  },
  type: "Microsoft.Sql/managedInstances/keys",
};

const KEY_LIST: ManagedInstanceKeyListResult = {
  value: [KEY],
  nextLink: "https://management.azure.com/next-page",
};

const SCOPE = { subscriptionId: "sub", resourceGroupName: "rg", managedInstanceName: "mi" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/keys",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/keys/{keyName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/keys/{keyName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/keys/{keyName}",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listByInstance hits the keys path with api-version and $filter", async () => {
    const { fetch, calls } = mockFetch(() => json(KEY_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.listByInstance({ ...SCOPE, filter: "kind eq 'azurekeyvault'" });
    expect(result).toEqual(KEY_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Sql/managedInstances/mi/keys"
    );
    expect(url.searchParams.get("api-version")).toBe("2017-10-01-preview");
    expect(url.searchParams.get("$filter")).toBe("kind eq 'azurekeyvault'");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("get interpolates and encodes every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(KEY));
    const client = createClient({ fetch });
    const result = await client.get({
      subscriptionId: "sub id",
      resourceGroupName: "rg/one",
      managedInstanceName: "mi",
      keyName: KEY_NAME,
      apiVersion: "2017-10-01-preview",
    });
    expect(result).toEqual(KEY);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/sub%20id/resourceGroups/rg%2Fone/providers/Microsoft.Sql/managedInstances/mi/keys/${KEY_NAME}`
    );
    expect(calls[0]?.method).toBe("GET");
  });

  test("createOrUpdate issues PUT with a JSON body and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(KEY, 201));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const body: ManagedInstanceKey = {
      properties: { serverKeyType: "AzureKeyVault", uri: KEY.properties?.uri ?? "" },
    };
    const result = await client.createOrUpdate({ ...SCOPE, keyName: KEY_NAME, body });
    expect(result).toEqual(KEY);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify(body));
  });

  test("delete issues DELETE and tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.delete({ ...SCOPE, keyName: KEY_NAME });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(KEY)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.get({ ...SCOPE, keyName: KEY_NAME })).resolves.toEqual(KEY);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listByInstance(SCOPE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 400, message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.get({ ...SCOPE, keyName: KEY_NAME })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listByInstance(SCOPE)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/sub")).toThrow("Unsupported protocol");
    expect(() => client.get({ ...SCOPE, keyName: "" })).toThrow("Missing required path parameter");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listByInstance(SCOPE, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(4);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/keys"
    );
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/keys/{keyName}"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("managed_instance_keys_list_by_instance handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(KEY_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "managed_instance_keys_list_by_instance");
    if (!tool) {
      throw new Error("managed_instance_keys_list_by_instance tool missing");
    }
    const result = await tool.handler({ ...SCOPE, $filter: "name eq 'x'" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(KEY_LIST));
  });

  test("managed_instance_keys_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("managed_instance_keys_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("managed_instance_keys_get", { ...SCOPE, keyName: KEY_NAME });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("managed_instance_keys_create_or_update sends the key body and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => json(KEY, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("managed_instance_keys_create_or_update", {
      ...SCOPE,
      keyName: KEY_NAME,
      body: { properties: { serverKeyType: "AzureKeyVault", uri: KEY.properties?.uri ?? "" } },
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(KEY));
    expect(calls[0]?.method).toBe("PUT");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });

  test("managed_instance_keys_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "managed_instance_keys_delete");
    if (!tool) {
      throw new Error("managed_instance_keys_delete tool missing");
    }
    const result = await tool.handler({ ...SCOPE, keyName: KEY_NAME });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });
});

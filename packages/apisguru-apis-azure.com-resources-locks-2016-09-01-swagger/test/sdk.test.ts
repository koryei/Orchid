import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ManagementLockClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type ManagementLockCreateOrUpdateParameters,
  type ManagementLockObject,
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
const RESOURCE_GROUP = "rg-locks";
const SCOPE = `/subscriptions/${SUBSCRIPTION}/resourcegroups/${RESOURCE_GROUP}`;
const LOCK_NAME = "delete-lock";
const LOCK: ManagementLockObject = {
  id: `${SCOPE}/providers/Microsoft.Authorization/locks/${LOCK_NAME}`,
  name: LOCK_NAME,
  type: "Microsoft.Authorization/locks",
  properties: { level: "CanNotDelete", notes: "protected" },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /providers/Microsoft.Authorization/operations",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/locks",
      "DELETE /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/locks/{lockName}",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/locks/{lockName}",
      "PUT /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/locks/{lockName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/locks",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/locks/{lockName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/locks/{lockName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/locks/{lockName}",
      "GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/locks",
      "DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/locks/{lockName}",
      "GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/locks/{lockName}",
      "PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/locks/{lockName}",
      "GET /{scope}/providers/Microsoft.Authorization/locks",
      "DELETE /{scope}/providers/Microsoft.Authorization/locks/{lockName}",
      "GET /{scope}/providers/Microsoft.Authorization/locks/{lockName}",
      "PUT /{scope}/providers/Microsoft.Authorization/locks/{lockName}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("ManagementLockClient", () => {
  test("listLocksAtSubscriptionLevel targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [LOCK], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new ManagementLockClient({ fetch, token: "secret-token" });
    const result = await client.listLocksAtSubscriptionLevel(SUBSCRIPTION, { filter: "atScope()" });
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Authorization/locks`);
    expect(url.searchParams.get("api-version")).toBe("2016-09-01");
    expect(url.searchParams.get("$filter")).toBe("atScope()");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("createOrUpdateLockAtResourceGroupLevel sends a JSON body and returns the lock", async () => {
    const body: ManagementLockCreateOrUpdateParameters = { properties: { level: "ReadOnly" } };
    const created: ManagementLockObject = { ...LOCK, properties: { level: "ReadOnly" } };
    const { fetch, calls } = mockFetch(() => json(created, 201));
    const client = createClient({ fetch });
    const result = await client.createOrUpdateLockAtResourceGroupLevel(
      SUBSCRIPTION,
      RESOURCE_GROUP,
      LOCK_NAME,
      body
    );
    expect(result).toEqual(created);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Authorization/locks/${LOCK_NAME}`
    );
  });

  test("get and delete lock by scope resolve correctly", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(LOCK) : new Response(null, { status: 204 })
    );
    const client = createClient({ fetch });
    await expect(client.getLockByScope(SCOPE, LOCK_NAME)).resolves.toEqual(LOCK);
    await expect(client.deleteLockByScope(SCOPE, LOCK_NAME)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("GET");
    expect(calls[1]?.method).toBe("DELETE");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `${SCOPE}/providers/Microsoft.Authorization/locks/${LOCK_NAME}`
    );
  });

  test("listLocksAtResourceLevel keeps multi-segment parentResourcePath and resourceType", async () => {
    const payload = { value: [LOCK] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.listLocksAtResourceLevel(
      SUBSCRIPTION,
      RESOURCE_GROUP,
      "Microsoft.Compute",
      "virtualMachines",
      "vm",
      "vm1"
    );
    expect(result).toEqual(payload);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourcegroups/${RESOURCE_GROUP}/providers/Microsoft.Compute/virtualMachines/vm/vm1/providers/Microsoft.Authorization/locks`
    );
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const operations = { value: [{ name: "Microsoft.Authorization/locks/read" }] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(operations)
    );
    const client = new ManagementLockClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listOperations()).resolves.toEqual(operations);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new ManagementLockClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listLocksByScope(SCOPE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new ManagementLockClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getLockByScope("/subscriptions/../secrets", LOCK_NAME)).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new ManagementLockClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listOperations()).rejects.toThrow("Malformed JSON response");

    expect(() => new ManagementLockClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("authorization_operations_list handler executes the SDK call", async () => {
    const payload = { value: [{ name: "Microsoft.Authorization/locks/read" }] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new ManagementLockClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "authorization_operations_list");
    if (!tool) {
      throw new Error("authorization_operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("management_locks_get_by_scope validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new ManagementLockClient({ fetch }));
    const invalid = await server.callTool("management_locks_get_by_scope", { scope: "", lockName: "x" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("management_locks_get_by_scope", { scope: SCOPE, lockName: LOCK_NAME });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("management_locks_create_or_update_by_scope forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json(LOCK, 201));
    const server = createMcpServer(new ManagementLockClient({ fetch }));
    const result = await server.callTool("management_locks_create_or_update_by_scope", {
      scope: SCOPE,
      lockName: LOCK_NAME,
      body: { properties: { level: "CanNotDelete", notes: "protected" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { level: "CanNotDelete", notes: "protected" },
    });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(17);
  });
});

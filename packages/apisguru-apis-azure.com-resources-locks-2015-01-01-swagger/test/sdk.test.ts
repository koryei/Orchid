import { describe, expect, test } from "bun:test";
import {
  ApiError,
  LocksClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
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
const RESOURCE_GROUP = "rg-orchid";
const LOCK_NAME = "readonly-lock";
const LOCK_ID = `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Authorization/locks/${LOCK_NAME}`;
const RESOURCE_PATH =
  `/subscriptions/${SUBSCRIPTION}/resourcegroups/${RESOURCE_GROUP}` +
  "/providers/Microsoft.Compute/virtualMachines/vm1";

const SAMPLE_LOCK: ManagementLockObject = {
  id: LOCK_ID,
  name: LOCK_NAME,
  type: "Microsoft.Authorization/locks",
  properties: { level: "ReadOnly", notes: "protect production" },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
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
      "PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/locks/{lockName}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("LocksClient", () => {
  test("listAtSubscriptionLevel targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [SAMPLE_LOCK], nextLink: "next-page" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new LocksClient({ fetch, token: "secret-token" });
    const result = await client.listAtSubscriptionLevel(SUBSCRIPTION, { filter: "atScope()" });
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Authorization/locks`);
    expect(url.searchParams.get("api-version")).toBe("2015-01-01");
    expect(url.searchParams.get("$filter")).toBe("atScope()");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("createOrUpdateAtResourceGroupLevel sends a JSON body and returns the created lock", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_LOCK, 201));
    const client = createClient({ fetch });
    const result = await client.createOrUpdateAtResourceGroupLevel(SUBSCRIPTION, RESOURCE_GROUP, LOCK_NAME, {
      properties: { level: "CanNotDelete" },
    });
    expect(result).toEqual(SAMPLE_LOCK);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { level: "CanNotDelete" } });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Authorization/locks/${LOCK_NAME}`
    );
  });

  test("get and delete at subscription level resolve with the expected verbs", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(SAMPLE_LOCK) : new Response(null, { status: 204 })
    );
    const client = createClient({ fetch });
    await expect(client.get(SUBSCRIPTION, LOCK_NAME)).resolves.toEqual(SAMPLE_LOCK);
    await expect(client.deleteAtSubscriptionLevel(SUBSCRIPTION, LOCK_NAME)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("GET");
    expect(calls[1]?.method).toBe("DELETE");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(LOCK_ID);
  });

  test("listAtResourceLevel keeps multi-segment parentResourcePath and resourceType", async () => {
    const payload = { value: [SAMPLE_LOCK] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.listAtResourceLevel({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      resourceProviderNamespace: "Microsoft.Compute",
      parentResourcePath: "virtualMachines/vm1",
      resourceType: "extensions",
      resourceName: "customScript",
    });
    expect(result).toEqual(payload);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourcegroups/${RESOURCE_GROUP}/providers/Microsoft.Compute/virtualMachines/vm1/extensions/customScript/providers/Microsoft.Authorization/locks`
    );
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const payload = { value: [SAMPLE_LOCK] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(payload)
    );
    const client = new LocksClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAtResourceGroupLevel(SUBSCRIPTION, RESOURCE_GROUP)).resolves.toEqual(payload);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new LocksClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.get(SUBSCRIPTION, LOCK_NAME).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = createClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.get(SUBSCRIPTION, "..")).rejects.toThrow("Path traversal segment rejected");

    const malformed = createClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.get(SUBSCRIPTION, LOCK_NAME)).rejects.toThrow("Malformed JSON response");

    expect(() => new LocksClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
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

  test("locks_list_at_subscription_level handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [SAMPLE_LOCK] }));
    const tools = createMcpTools(new LocksClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "locks_list_at_subscription_level");
    if (!tool) {
      throw new Error("locks_list_at_subscription_level tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ value: [SAMPLE_LOCK] }));
  });

  test("locks_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new LocksClient({ fetch }));
    const invalid = await server.callTool("locks_get", { subscriptionId: "", lockName: LOCK_NAME });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("locks_get", { subscriptionId: SUBSCRIPTION, lockName: LOCK_NAME });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("locks_create_or_update_at_resource_level forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_LOCK, 201));
    const server = createMcpServer(new LocksClient({ fetch }));
    const result = await server.callTool("locks_create_or_update_at_resource_level", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      resourceProviderNamespace: "Microsoft.Compute",
      parentResourcePath: "virtualMachines/vm1",
      resourceType: "extensions",
      resourceName: "customScript",
      lockName: LOCK_NAME,
      body: { properties: { level: "ReadOnly" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { level: "ReadOnly" } });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `${RESOURCE_PATH}/extensions/customScript/providers/Microsoft.Authorization/locks/${LOCK_NAME}`
    );

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(11);
  });
});

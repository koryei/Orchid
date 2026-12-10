import { describe, expect, test } from "bun:test";
import {
  ActionGroupsClient,
  ApiError,
  SDK_ENDPOINTS,
  createClient,
  type ActionGroupResource,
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

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "Default-NotificationRules";
const ACTION_GROUP = "SampleActionGroup";

const sampleGroup: ActionGroupResource = {
  location: "Global",
  properties: { groupShortName: "sample", enabled: true },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect([...SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)].sort()).toEqual(
      [
        "GET /subscriptions/{subscriptionId}/providers/microsoft.insights/actionGroups",
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/actionGroups",
        "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/actionGroups/{actionGroupName}",
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/actionGroups/{actionGroupName}",
        "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/actionGroups/{actionGroupName}",
        "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/actionGroups/{actionGroupName}",
        "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/actionGroups/{actionGroupName}/subscribe",
      ].sort()
    );
    expect(SDK_ENDPOINTS).toHaveLength(7);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("ActionGroupsClient", () => {
  test("listBySubscriptionId targets the management host with api-version", async () => {
    const payload = { value: [sampleGroup], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new ActionGroupsClient({ fetch, token: "secret-token" });
    const result = await client.listBySubscriptionId(SUBSCRIPTION);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION}/providers/microsoft.insights/actionGroups`);
    expect(url.searchParams.get("api-version")).toBe("2018-03-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("listByResourceGroup encodes the resource group path segment", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listByResourceGroup(SUBSCRIPTION, RESOURCE_GROUP);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/microsoft.insights/actionGroups`
    );
    expect(url.searchParams.get("api-version")).toBe("2018-03-01");
  });

  test("get and delete hit the action group resource path", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(sampleGroup) : new Response(null, { status: 204 })
    );
    const client = new ActionGroupsClient({ fetch });
    const fetched = await client.get(SUBSCRIPTION, RESOURCE_GROUP, ACTION_GROUP);
    expect(fetched).toEqual(sampleGroup);
    await expect(client.delete(SUBSCRIPTION, RESOURCE_GROUP, ACTION_GROUP)).resolves.toBeUndefined();
    const expected = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/microsoft.insights/actionGroups/${ACTION_GROUP}`;
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(expected);
    expect(calls[1]?.method).toBe("DELETE");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(expected);
  });

  test("createOrUpdate and update send JSON bodies", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleGroup));
    const client = createClient({ fetch });
    await client.createOrUpdate(SUBSCRIPTION, RESOURCE_GROUP, ACTION_GROUP, sampleGroup);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(sampleGroup);

    await client.update(SUBSCRIPTION, RESOURCE_GROUP, ACTION_GROUP, {
      tags: { key1: "value1" },
      properties: { enabled: false },
    });
    expect(calls[1]?.method).toBe("PATCH");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({
      tags: { key1: "value1" },
      properties: { enabled: false },
    });
  });

  test("enableReceiver posts the receiver name to the subscribe path", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new ActionGroupsClient({ fetch });
    await expect(
      client.enableReceiver(SUBSCRIPTION, RESOURCE_GROUP, ACTION_GROUP, { receiverName: "John Doe's email" })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith(`/actionGroups/${ACTION_GROUP}/subscribe`)).toBe(true);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ receiverName: "John Doe's email" });
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new ActionGroupsClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listBySubscriptionId(SUBSCRIPTION)).resolves.toEqual({ value: [] });
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new ActionGroupsClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listBySubscriptionId(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new ActionGroupsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.get(SUBSCRIPTION, "..", ACTION_GROUP)).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new ActionGroupsClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listBySubscriptionId(SUBSCRIPTION)).rejects.toThrow("Malformed JSON response");

    expect(() => new ActionGroupsClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect([...MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)].sort()).toEqual(
      [...SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)].sort()
    );
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list tool handler executes the SDK call and returns text content", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "group" }] }));
    const tools = createMcpTools(new ActionGroupsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "action_groups_list_by_subscription");
    if (!tool) {
      throw new Error("action_groups_list_by_subscription tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"group\"}]}");
  });

  test("get tool validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new ActionGroupsClient({ fetch }));
    const invalid = await server.callTool("action_groups_get", {
      subscriptionId: "",
      resourceGroupName: RESOURCE_GROUP,
      actionGroupName: ACTION_GROUP,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("action_groups_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      actionGroupName: ACTION_GROUP,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("createOrUpdate tool forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleGroup));
    const server = createMcpServer(new ActionGroupsClient({ fetch }));
    const result = await server.callTool("action_groups_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      actionGroupName: ACTION_GROUP,
      body: sampleGroup,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(sampleGroup);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(7);
  });

  test("enableReceiver tool posts the receiver name", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new ActionGroupsClient({ fetch }));
    const result = await server.callTool("action_groups_enable_receiver", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      actionGroupName: ACTION_GROUP,
      body: { receiverName: "Sample receiver" },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ receiverName: "Sample receiver" });
  });
});

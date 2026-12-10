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

const sampleActionGroup: ActionGroupResource = {
  id: `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/microsoft.insights/actionGroups/${ACTION_GROUP}`,
  location: "Global",
  name: ACTION_GROUP,
  type: "Microsoft.Insights/ActionGroups",
  tags: {},
  properties: {
    enabled: true,
    groupShortName: "sample",
    emailReceivers: [
      {
        emailAddress: "johndoe@email.com",
        name: "John Doe's email",
        status: "Enabled",
        useCommonAlertSchema: true,
      },
    ],
    smsReceivers: [
      { countryCode: "1", name: "John Doe's mobile", phoneNumber: "1234567890", status: "Disabled" },
    ],
    webhookReceivers: [
      { name: "Sample webhook", serviceUri: "http://www.example.com/webhook", useCommonAlertSchema: false },
    ],
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/microsoft.insights/actionGroups",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/actionGroups",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/actionGroups/{actionGroupName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/actionGroups/{actionGroupName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/actionGroups/{actionGroupName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/actionGroups/{actionGroupName}",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/actionGroups/{actionGroupName}/subscribe",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("ActionGroupsClient", () => {
  test("listBySubscriptionId targets the management host with api-version and auth header", async () => {
    const payload = { value: [sampleActionGroup], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new ActionGroupsClient({ fetch, token: "secret-token" });
    const result = await client.listBySubscriptionId(SUBSCRIPTION);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION}/providers/microsoft.insights/actionGroups`);
    expect(url.searchParams.get("api-version")).toBe("2019-03-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("listByResourceGroup and get resolve the resource group scoped path", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ value: [sampleActionGroup] }) : json(sampleActionGroup)
    );
    const client = createClient({ fetch });
    await client.listByResourceGroup(RESOURCE_GROUP, SUBSCRIPTION);
    const fetched = await client.get(RESOURCE_GROUP, ACTION_GROUP, SUBSCRIPTION);
    expect(fetched).toEqual(sampleActionGroup);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/microsoft.insights/actionGroups`
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/microsoft.insights/actionGroups/${ACTION_GROUP}`
    );
    expect(calls[1]?.method).toBe("GET");
  });

  test("createOrUpdate sends a JSON body, update patches tags and delete resolves on 204", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 3 ? new Response(null, { status: 204 }) : json(sampleActionGroup, call === 1 ? 201 : 200)
    );
    const client = createClient({ fetch });
    const created = await client.createOrUpdate(RESOURCE_GROUP, ACTION_GROUP, SUBSCRIPTION, sampleActionGroup);
    expect(created).toEqual(sampleActionGroup);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(sampleActionGroup);

    await client.update(SUBSCRIPTION, RESOURCE_GROUP, ACTION_GROUP, {
      properties: { enabled: false },
      tags: { key1: "value1" },
    });
    expect(calls[1]?.method).toBe("PATCH");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({
      properties: { enabled: false },
      tags: { key1: "value1" },
    });

    await expect(client.delete(RESOURCE_GROUP, ACTION_GROUP, SUBSCRIPTION)).resolves.toBeUndefined();
    expect(calls[2]?.method).toBe("DELETE");
  });

  test("enableReceiver posts the receiver name to the subscribe path", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = createClient({ fetch });
    await expect(
      client.enableReceiver(RESOURCE_GROUP, ACTION_GROUP, SUBSCRIPTION, { receiverName: "John Doe's email" })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/microsoft.insights/actionGroups/${ACTION_GROUP}/subscribe`
    );
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ receiverName: "John Doe's email" });
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new ActionGroupsClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listBySubscriptionId(SUBSCRIPTION)).resolves.toEqual({ value: [] });
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ code: "Unavailable", message: "down" }, 503));
    const failing = new ActionGroupsClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listBySubscriptionId(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "Unavailable", message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, missing parameters, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new ActionGroupsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.get("..", ACTION_GROUP, SUBSCRIPTION)).rejects.toThrow(
      "Path traversal segment rejected"
    );
    await expect(traversal.get(RESOURCE_GROUP, "", SUBSCRIPTION)).rejects.toThrow(
      "Missing path parameter: actionGroupName"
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
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("action_groups_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleActionGroup));
    const tools = createMcpTools(new ActionGroupsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "action_groups_get");
    if (!tool) {
      throw new Error("action_groups_get tool missing");
    }
    const result = await tool.handler({
      resourceGroupName: RESOURCE_GROUP,
      actionGroupName: ACTION_GROUP,
      subscriptionId: SUBSCRIPTION,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(sampleActionGroup);
    expect(calls[0]?.method).toBe("GET");
  });

  test("action_groups_create_or_update validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new ActionGroupsClient({ fetch }));
    const invalid = await server.callTool("action_groups_create_or_update", {
      resourceGroupName: RESOURCE_GROUP,
      actionGroupName: ACTION_GROUP,
      subscriptionId: SUBSCRIPTION,
      body: { location: "Global", properties: { enabled: true } },
    });
    expect(invalid.isError).toBe(true);

    const failure = await server.callTool("action_groups_create_or_update", {
      resourceGroupName: RESOURCE_GROUP,
      actionGroupName: ACTION_GROUP,
      subscriptionId: SUBSCRIPTION,
      body: sampleActionGroup,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
    expect(calls[0]?.method).toBe("PUT");
  });

  test("action_groups_enable_receiver forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new ActionGroupsClient({ fetch }));
    const result = await server.callTool("action_groups_enable_receiver", {
      resourceGroupName: RESOURCE_GROUP,
      actionGroupName: ACTION_GROUP,
      subscriptionId: SUBSCRIPTION,
      body: { receiverName: "Sample webhook" },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ receiverName: "Sample webhook" });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(7);
  });
});

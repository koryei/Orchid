import { describe, expect, test } from "bun:test";
import {
  ActionGroupsClient,
  ApiError,
  SDK_ENDPOINTS,
  buildPath,
  createClient,
  sanitizePathParam,
} from "../src/client.js";
import {
  ActionGroupCreateOrUpdateInput,
  ActionGroupEnableReceiverInput,
  MCP_TOOLS,
  createTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

const ACTION_GROUP = {
  id: "/subscriptions/sub-1/resourceGroups/rg-1/providers/microsoft.insights/actionGroups/SampleActionGroup",
  location: "Global",
  name: "SampleActionGroup",
  type: "Microsoft.Insights/ActionGroups",
  tags: {},
  properties: {
    enabled: true,
    groupShortName: "sample",
    emailReceivers: [{ emailAddress: "johndoe@email.com", name: "John Doe's email", status: "Enabled" }],
    smsReceivers: [{ countryCode: "1", name: "John Doe's mobile", phoneNumber: "1234567890", status: "Disabled" }],
    webhookReceivers: [{ name: "Sample webhook", serviceUri: "http://www.example.com/webhook" }],
  },
};

const ACTION_GROUP_LIST = { value: [ACTION_GROUP], nextLink: "https://management.azure.com/next" };

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function emptyResponse(status: number): Response {
  return new Response(null, { status });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 7 action group operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(7);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.has("GET /subscriptions/{subscriptionId}/providers/microsoft.insights/actionGroups")).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/actionGroups"
      )
    ).toBe(true);
    expect(
      keys.has(
        "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/actionGroups/{actionGroupName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/actionGroups/{actionGroupName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/actionGroups/{actionGroupName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/actionGroups/{actionGroupName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/actionGroups/{actionGroupName}/subscribe"
      )
    ).toBe(true);
  });

  test("MCP_TOOLS matches SDK_ENDPOINTS one to one", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    expect(findTool("action_groups_get")?.path).toBe(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/actionGroups/{actionGroupName}"
    );
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("path handling", () => {
  test("buildPath substitutes every template parameter", () => {
    expect(
      buildPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/actionGroups", {
        subscriptionId: "sub-1",
        resourceGroupName: "rg-1",
      })
    ).toBe("/subscriptions/sub-1/resourceGroups/rg-1/providers/microsoft.insights/actionGroups");
  });

  test("buildPath throws on a missing parameter", () => {
    expect(() => buildPath("/subscriptions/{subscriptionId}", {})).toThrow("Missing required path parameter");
  });

  test("sanitizePathParam blocks traversal and keeps slashes between segments", () => {
    expect(sanitizePathParam("/subscriptions/abc/resourceGroups/rg")).toBe("/subscriptions/abc/resourceGroups/rg");
    expect(() => sanitizePathParam("../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a%2eb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\r\nb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("")).toThrow("Unsafe path parameter");
  });
});

describe("ActionGroupsClient", () => {
  test("listBySubscriptionId calls the subscription endpoint with api-version", async () => {
    const mock = makeFetch([jsonResponse(ACTION_GROUP_LIST)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listBySubscriptionId({ subscriptionId: "sub-1" });

    expect(result?.value?.[0]?.name).toBe("SampleActionGroup");
    expect(result?.nextLink).toBe("https://management.azure.com/next");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub-1/providers/microsoft.insights/actionGroups");
    expect(url.searchParams.get("api-version")).toBe("2018-09-01");
  });

  test("listByResourceGroup scopes the path to the resource group", async () => {
    const mock = makeFetch([jsonResponse(ACTION_GROUP_LIST)]);
    const client = new ActionGroupsClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.listByResourceGroup({ subscriptionId: "sub-1", resourceGroupName: "rg-1" });

    expect(result?.value?.length).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/microsoft.insights/actionGroups"
    );
    expect(url.searchParams.get("api-version")).toBe("2018-09-01");
  });

  test("get returns the action group resource", async () => {
    const mock = makeFetch([jsonResponse(ACTION_GROUP)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.get({ subscriptionId: "sub-1", resourceGroupName: "rg-1", actionGroupName: "SampleActionGroup" });

    expect(result?.properties?.groupShortName).toBe("sample");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/microsoft.insights/actionGroups/SampleActionGroup"
    );
  });

  test("delete accepts 200 and 204 NoContent", async () => {
    const mock = makeFetch([emptyResponse(200), emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });
    const scope = { subscriptionId: "sub-1", resourceGroupName: "rg-1", actionGroupName: "SampleActionGroup" };
    await client.delete(scope);
    await client.delete(scope);

    expect(mock.calls[0]?.method).toBe("DELETE");
    expect(mock.calls.length).toBe(2);
  });

  test("update PATCHes the tags body", async () => {
    const mock = makeFetch([jsonResponse(ACTION_GROUP)]);
    const client = createClient({ fetch: mock.fetch });
    const body = { tags: { key1: "value1" }, properties: { enabled: true } };
    const result = await client.update({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      actionGroupName: "SampleActionGroup",
      body,
    });

    expect(result?.name).toBe("SampleActionGroup");
    const call = mock.calls[0];
    expect(call?.method).toBe("PATCH");
    expect(call?.body).toBe(JSON.stringify(body));
  });

  test("createOrUpdate PUTs the action group body", async () => {
    const mock = makeFetch([jsonResponse(ACTION_GROUP, 201)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.createOrUpdate({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      actionGroupName: "SampleActionGroup",
      body: { location: "Global", properties: { enabled: true, groupShortName: "sample" } },
    });

    expect(result?.location).toBe("Global");
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toContain("groupShortName");
  });

  test("enableReceiver POSTs the receiver name to the subscribe path", async () => {
    const mock = makeFetch([emptyResponse(200)]);
    const client = createClient({ fetch: mock.fetch });
    await client.enableReceiver({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      actionGroupName: "SampleActionGroup",
      body: { receiverName: "John Doe's email" },
    });

    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(new URL(call?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/microsoft.insights/actionGroups/SampleActionGroup/subscribe"
    );
    expect(call?.body).toBe(JSON.stringify({ receiverName: "John Doe's email" }));
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(ACTION_GROUP_LIST),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listBySubscriptionId({ subscriptionId: "sub-1" });

    expect(result?.value?.length).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 twice before giving up and throws ApiError", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(client.listBySubscriptionId({ subscriptionId: "sub-1" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.get({ subscriptionId: "sub-1", resourceGroupName: "rg-1", actionGroupName: "missing" })
    ).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listBySubscriptionId({ subscriptionId: "sub-1" })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an empty subscription id before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.listBySubscriptionId({ subscriptionId: "" })).rejects.toThrow("subscriptionId is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(client.listBySubscriptionId({ subscriptionId: "sub-1" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.listBySubscriptionId({ subscriptionId: "sub-1" })).rejects.toThrow("Unsupported protocol");
  });
});

describe("MCP tool handlers", () => {
  test("action_groups_list_by_subscription handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse(ACTION_GROUP_LIST)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "action_groups_list_by_subscription");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({ subscriptionId: "sub-1" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toBeDefined();
    expect(mock.calls.length).toBe(1);
  });

  test("action_groups_create_or_update handler sends the action group body", async () => {
    const mock = makeFetch([jsonResponse(ACTION_GROUP)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "action_groups_create_or_update");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      actionGroupName: "SampleActionGroup",
      body: { location: "Global", properties: { enabled: true, groupShortName: "sample" } },
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await entry.handler(parsed.data);
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toContain("sample");
  });

  test("action_groups_delete handler resolves a 204", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "action_groups_delete");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      actionGroupName: "SampleActionGroup",
    });
    expect(result).toEqual({ deleted: true });
    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("action_groups_get handler returns the action group", async () => {
    const mock = makeFetch([jsonResponse(ACTION_GROUP)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "action_groups_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      actionGroupName: "SampleActionGroup",
    });
    expect(result).toEqual(ACTION_GROUP);
  });

  test("action_groups_update handler patches tags", async () => {
    const mock = makeFetch([jsonResponse(ACTION_GROUP)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "action_groups_update");
    expect(entry).toBeDefined();
    if (!entry) return;

    await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      actionGroupName: "SampleActionGroup",
      body: { tags: { key1: "value1" } },
    });
    expect(mock.calls[0]?.method).toBe("PATCH");
    expect(mock.calls[0]?.body).toBe(JSON.stringify({ tags: { key1: "value1" } }));
  });

  test("action_groups_enable_receiver handler posts and reports success", async () => {
    const mock = makeFetch([emptyResponse(200)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "action_groups_enable_receiver");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      actionGroupName: "SampleActionGroup",
      body: { receiverName: "John Doe's email" },
    });
    expect(result).toEqual({ enabled: true });
    expect(mock.calls[0]?.method).toBe("POST");
  });

  test("action_groups_list_by_resource_group handler returns the list", async () => {
    const mock = makeFetch([jsonResponse(ACTION_GROUP_LIST)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "action_groups_list_by_resource_group");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ subscriptionId: "sub-1", resourceGroupName: "rg-1" });
    expect(result).toEqual(ACTION_GROUP_LIST);
  });
});

describe("Zod schemas", () => {
  test("ListBySubscriptionIdInput rejects unknown properties", () => {
    expect(
      MCP_TOOLS[0]?.inputSchema.safeParse({ subscriptionId: "s", unexpected: true }).success
    ).toBe(false);
  });

  test("ActionGroupCreateOrUpdateInput requires a location on the body", () => {
    expect(
      ActionGroupCreateOrUpdateInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        actionGroupName: "ag",
        body: { properties: { enabled: true, groupShortName: "sample" } },
      }).success
    ).toBe(false);
  });

  test("ActionGroupEnableReceiverInput requires the receiver name", () => {
    expect(
      ActionGroupEnableReceiverInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        actionGroupName: "ag",
        body: {},
      }).success
    ).toBe(false);
    expect(
      ActionGroupEnableReceiverInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        actionGroupName: "ag",
        body: { receiverName: "email" },
      }).success
    ).toBe(true);
  });
});

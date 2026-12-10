import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type ActionGroupList,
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

const SUB = "187f412d-1758-44d9-b052-169e2564721d";
const RG = "Default-NotificationRules";

const ACTION_GROUP: ActionGroupResource = {
  id: `/subscriptions/${SUB}/resourceGroups/${RG}/providers/microsoft.insights/actionGroups/SampleActionGroup`,
  location: "Global",
  name: "SampleActionGroup",
  properties: {
    enabled: true,
    groupShortName: "sample",
    emailReceivers: [{ name: "John Doe's email", emailAddress: "johndoe@email.com", status: "Enabled" }],
    smsReceivers: [{ name: "John Doe's mobile", countryCode: "1", phoneNumber: "1234567890", status: "Disabled" }],
    webhookReceivers: [{ name: "Sample webhook", serviceUri: "http://www.example.com/webhook" }],
  },
  tags: {},
  type: "Microsoft.Insights/ActionGroups",
};

const ACTION_GROUP_LIST: ActionGroupList = {
  value: [ACTION_GROUP],
  nextLink: "https://management.azure.com/next",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/microsoft.insights/actionGroups",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/actionGroups",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/actionGroups/{actionGroupName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/actionGroups/{actionGroupName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/actionGroups/{actionGroupName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/actionGroups/{actionGroupName}",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/actionGroups/{actionGroupName}/subscribe",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listBySubscriptionId hits the subscription path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(ACTION_GROUP_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.listBySubscriptionId({ subscriptionId: SUB });
    expect(result).toEqual(ACTION_GROUP_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/microsoft.insights/actionGroups`);
    expect(url.searchParams.get("api-version")).toBe("2017-04-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listByResourceGroup interpolates and encodes path params", async () => {
    const { fetch, calls } = mockFetch(() => json(ACTION_GROUP_LIST));
    const client = createClient({ fetch });
    await client.listByResourceGroup({ subscriptionId: "sub id", resourceGroupName: "rg/one" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%2Fone/providers/microsoft.insights/actionGroups"
    );
    expect(url.searchParams.get("api-version")).toBe("2017-04-01");
  });

  test("get sends the bearer token and targets the action group path", async () => {
    const { fetch, calls } = mockFetch(() => json(ACTION_GROUP));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.get({ subscriptionId: SUB, resourceGroupName: RG, actionGroupName: "SampleActionGroup" });
    expect(result).toEqual(ACTION_GROUP);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/microsoft.insights/actionGroups/SampleActionGroup`
    );
  });

  test("createOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(ACTION_GROUP, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdate({
      subscriptionId: SUB,
      resourceGroupName: RG,
      actionGroupName: "SampleActionGroup",
      body: ACTION_GROUP,
    });
    expect(result.name).toBe("SampleActionGroup");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(ACTION_GROUP);
  });

  test("update issues PATCH with the patch body", async () => {
    const { fetch, calls } = mockFetch(() => json(ACTION_GROUP));
    const client = new OrchidClient({ fetch });
    await client.update({
      subscriptionId: SUB,
      resourceGroupName: RG,
      actionGroupName: "SampleActionGroup",
      body: { properties: { enabled: false }, tags: { key1: "value1" } },
    });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { enabled: false },
      tags: { key1: "value1" },
    });
  });

  test("delete tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.delete({ subscriptionId: SUB, resourceGroupName: RG, actionGroupName: "SampleActionGroup" })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("enableReceiver posts to the subscribe path", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await client.enableReceiver({
      subscriptionId: SUB,
      resourceGroupName: RG,
      actionGroupName: "SampleActionGroup",
      body: { receiverName: "John Doe's email" },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.pathname.endsWith("/actionGroups/SampleActionGroup/subscribe")).toBe(true);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ receiverName: "John Doe's email" });
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(ACTION_GROUP)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.get({ subscriptionId: SUB, resourceGroupName: RG, actionGroupName: "SampleActionGroup" })
    ).resolves.toEqual(ACTION_GROUP);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .listBySubscriptionId({ subscriptionId: SUB })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "400", message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listBySubscriptionId({ subscriptionId: SUB })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listBySubscriptionId({ subscriptionId: SUB })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters, unsupported protocols and CRLF headers", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x/providers/microsoft.insights/actionGroups")).toThrow(
      "Unsupported protocol"
    );
    expect(() => client.listBySubscriptionId({ subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    const crlf = new OrchidClient({ accessToken: "bad\r\nvalue" });
    expect(() =>
      crlf.get({ subscriptionId: SUB, resourceGroupName: RG, actionGroupName: "a" })
    ).toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.listBySubscriptionId({ subscriptionId: SUB }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(7);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/microsoft.insights/actionGroups");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/actionGroups/{actionGroupName}/subscribe"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("action_groups_list_by_subscription_id handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(ACTION_GROUP_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "action_groups_list_by_subscription_id");
    if (!tool) {
      throw new Error("action_groups_list_by_subscription_id tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(ACTION_GROUP_LIST));
  });

  test("action_groups_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "401", message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("action_groups_get", { subscriptionId: SUB });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("action_groups_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      actionGroupName: "SampleActionGroup",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("action_groups_create_or_update serializes the response and unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(ACTION_GROUP)).fetch }));
    const ok = await server.callTool("action_groups_create_or_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      actionGroupName: "SampleActionGroup",
      body: ACTION_GROUP,
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(ACTION_GROUP));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(7);
  });

  test("action_groups_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "action_groups_delete");
    if (!tool) {
      throw new Error("action_groups_delete tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB,
      resourceGroupName: RG,
      actionGroupName: "SampleActionGroup",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("action_groups_enable_receiver posts the enable request", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("action_groups_enable_receiver", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      actionGroupName: "SampleActionGroup",
      body: { receiverName: "John Doe's email" },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ receiverName: "John Doe's email" });
  });
});

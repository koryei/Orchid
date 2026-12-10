import { describe, expect, test } from "bun:test";
import {
  ApiError,
  EventHubClient,
  SDK_ENDPOINTS,
  createClient,
  type AuthorizationRule,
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
const RESOURCE_GROUP = "rg-eventhub";
const NAMESPACE = "sdk-Namespace-5849";
const EVENT_HUB = "sdk-EventHub-10";
const NAMESPACE_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.EventHub/namespaces/${NAMESPACE}`;

describe("SDK endpoint manifest", () => {
  test("declares one entry per OpenAPI operation with unique method/path pairs", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(43);
    expect(new Set(keys).size).toBe(43);
    expect(keys).toContain("GET /providers/Microsoft.EventHub/operations");
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.EventHub/namespaces");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/eventhubs/{eventHubName}/authorizationRules/{authorizationRuleName}/ListKeys"
    );
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/networkRuleSets/default"
    );
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("EventHubClient", () => {
  test("listOperations targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [{ name: "Microsoft.EventHub/namespaces/read" }], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new EventHubClient({ fetch, token: "secret-token" });
    const result = await client.listOperations();
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.EventHub/operations");
    expect(url.searchParams.get("api-version")).toBe("2017-04-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("listNamespacesByResourceGroup fills path parameters and listNamespaces stays on the subscription", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listNamespacesByResourceGroup(SUBSCRIPTION, RESOURCE_GROUP);
    await client.listNamespaces(SUBSCRIPTION);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.EventHub/namespaces`
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.EventHub/namespaces`
    );
    expect(new URL(calls[1]?.url ?? "").searchParams.get("api-version")).toBe("2017-04-01");
  });

  test("listEventHubs forwards $skip and $top query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new EventHubClient({ fetch });
    await client.listEventHubs(SUBSCRIPTION, RESOURCE_GROUP, NAMESPACE, { skip: 5, top: 20 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${NAMESPACE_PATH}/eventhubs`);
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(url.searchParams.get("$top")).toBe("20");
    expect(url.searchParams.get("api-version")).toBe("2017-04-01");
  });

  test("createOrUpdateEventHub sends a JSON body and deleteEventHub resolves on 204", async () => {
    const payload = { name: EVENT_HUB, properties: { partitionCount: 4 } };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(payload) : new Response(null, { status: 204 })
    );
    const client = createClient({ fetch });
    const created = await client.createOrUpdateEventHub(SUBSCRIPTION, RESOURCE_GROUP, NAMESPACE, EVENT_HUB, payload);
    expect(created).toEqual(payload);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(payload);

    await expect(
      client.deleteEventHub(SUBSCRIPTION, RESOURCE_GROUP, NAMESPACE, EVENT_HUB)
    ).resolves.toBeUndefined();
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("namespace authorization rule keys round-trip through listKeys and regenerateKeys", async () => {
    const keys = { keyName: "sdk-Authrules-1746", primaryKey: "pk", secondaryKey: "sk" };
    const { fetch, calls } = mockFetch(() => json(keys));
    const client = new EventHubClient({ fetch });
    await client.listNamespaceKeys(SUBSCRIPTION, RESOURCE_GROUP, NAMESPACE, "rule1");
    await client.regenerateNamespaceKeys(SUBSCRIPTION, RESOURCE_GROUP, NAMESPACE, "rule1", {
      keyType: "PrimaryKey",
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${NAMESPACE_PATH}/AuthorizationRules/rule1/listKeys`);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `${NAMESPACE_PATH}/AuthorizationRules/rule1/regenerateKeys`
    );
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ keyType: "PrimaryKey" });
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new EventHubClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listEventHubs(SUBSCRIPTION, RESOURCE_GROUP, NAMESPACE)).resolves.toEqual({ value: [] });
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new EventHubClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listNamespaces(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, missing parameters, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new EventHubClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getNamespace(SUBSCRIPTION, "../secrets", NAMESPACE)).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const missing = new EventHubClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(missing.getNamespace(SUBSCRIPTION, RESOURCE_GROUP, "")).rejects.toThrow(
      "Missing path parameter: namespaceName"
    );

    const malformed = new EventHubClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listOperations()).rejects.toThrow("Malformed JSON response");

    expect(() => new EventHubClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort()).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort()
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "op" }] }));
    const tools = createMcpTools(new EventHubClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"op"}]}');
  });

  test("event_hubs_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new EventHubClient({ fetch }));
    const invalid = await server.callTool("event_hubs_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      namespaceName: NAMESPACE,
      eventHubName: "",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("event_hubs_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      namespaceName: NAMESPACE,
      eventHubName: EVENT_HUB,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("consumer_groups_create_or_update forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "$Default" }));
    const server = createMcpServer(new EventHubClient({ fetch }));
    const result = await server.callTool("consumer_groups_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      namespaceName: NAMESPACE,
      eventHubName: EVENT_HUB,
      consumerGroupName: "$Default",
      body: { properties: { userMetadata: "team-a" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `${NAMESPACE_PATH}/eventhubs/${EVENT_HUB}/consumergroups/$Default`
    );
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { userMetadata: "team-a" } });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(43);
  });

  test("namespaces_create_or_update_authorization_rule passes the rule body to the SDK", async () => {
    const body: AuthorizationRule = { properties: { rights: ["Manage", "Send"] } };
    const { fetch, calls } = mockFetch(() => json(body));
    const client = new EventHubClient({ fetch });
    const rule = await client.createOrUpdateNamespaceAuthorizationRule(
      SUBSCRIPTION,
      RESOURCE_GROUP,
      NAMESPACE,
      "rule1",
      body
    );
    expect(rule).toEqual(body);
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });
});

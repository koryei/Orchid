import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  CONSUMER_GROUP,
  CONSUMER_GROUP_LIST,
  CONSUMER_GROUP_PATH,
  CONSUMER_GROUP_RESOURCE,
  EVENT_HUB,
  EVENT_HUB_LIST,
  EVENT_HUB_PATH,
  EVENT_HUB_RESOURCE,
  EVENT_HUB_RULE_PATH,
  LOCATION,
  NAME_CHECK,
  NAMESPACE,
  NAMESPACE_LIST,
  NAMESPACE_PATH,
  NAMESPACE_RESOURCE,
  NAMESPACE_RULE_PATH,
  OPERATIONS,
  RESOURCE_GROUP,
  RULE,
  RULE_LIST,
  RULE_RESOURCE,
  SUB_ID,
} from "./fixtures";

interface Recorded {
  url: URL;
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
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

function empty(status = 204): Response {
  return new Response(null, { status });
}

const NS_PARAMS = { resourceGroupName: RESOURCE_GROUP, namespaceName: NAMESPACE } as const;
const HUB_PARAMS = { ...NS_PARAMS, eventHubName: EVENT_HUB } as const;
const RULE_PARAMS = { ...NS_PARAMS, authorizationRuleName: RULE } as const;
const HUB_RULE_PARAMS = { ...HUB_PARAMS, authorizationRuleName: RULE } as const;
const GROUP_PARAMS = { ...HUB_PARAMS, consumerGroupName: CONSUMER_GROUP } as const;

const GROUP_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/eventhubs/{eventHubName}/consumergroups/{consumerGroupName}";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(SDK_ENDPOINTS.length);
    expect(SDK_ENDPOINTS).toHaveLength(28);
    expect(keys).toContain("GET /providers/Microsoft.EventHub/operations");
    expect(keys).toContain("POST /subscriptions/{subscriptionId}/providers/Microsoft.EventHub/CheckNameAvailability");
    expect(keys).toContain(`DELETE ${GROUP_TEMPLATE}`);
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}"
    );
  });
});

describe("OrchidClient", () => {
  test("listOperations targets the provider operations path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.listOperations();
    expect(result.value?.[0]?.name).toBe("Microsoft.EventHub/namespaces/read");
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(`/subscriptions/${SUB_ID}/providers/Microsoft.EventHub/operations`);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2014-09-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("checkNameAvailability posts the name body and sends bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(NAME_CHECK));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, accessToken: "token-abc" });
    const result = await client.checkNameAvailability({ name: NAMESPACE });
    expect(result.reason).toBe("NameInUse");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/providers/Microsoft.EventHub/CheckNameAvailability`
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: NAMESPACE });
  });

  test("checkNamespaceAvailability uses the legacy namespace availability path", async () => {
    const { fetch, calls } = mockFetch(() => json(NAME_CHECK));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    await client.checkNamespaceAvailability({ name: NAMESPACE });
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/providers/Microsoft.EventHub/CheckNamespaceAvailability`
    );
  });

  test("namespace listing scopes to subscription and resource group", async () => {
    const { fetch, calls } = mockFetch(() => json(NAMESPACE_LIST));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const bySub = await client.listNamespacesBySubscription();
    expect(bySub.value?.[0]?.sku?.tier).toBe("Standard");
    const byGroup = await client.listNamespacesByResourceGroup(RESOURCE_GROUP);
    expect(byGroup.value).toHaveLength(1);
    expect(calls[0]?.url.pathname).toBe(`/subscriptions/${SUB_ID}/providers/Microsoft.EventHub/namespaces`);
    expect(calls[1]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.EventHub/namespaces`
    );
  });

  test("namespace CRUD interpolates path parameters and serializes bodies", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? empty(200) : json(NAMESPACE_RESOURCE, 201)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const fetched = await client.getNamespace(NS_PARAMS);
    expect(fetched.name).toBe(NAMESPACE);
    const created = await client.createOrUpdateNamespace(NS_PARAMS, {
      location: LOCATION,
      sku: { name: "Standard", tier: "Standard" },
    });
    expect(created.location).toBe(LOCATION);
    const updated = await client.updateNamespace(NS_PARAMS, { tags: { env: "test" } });
    expect(updated.name).toBe(NAMESPACE);
    const deleted = await client.deleteNamespace(NS_PARAMS);
    expect(deleted).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "PATCH", "DELETE"]);
    expect(calls.every((call) => call.url.pathname === NAMESPACE_PATH)).toBe(true);
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual({ tags: { env: "test" } });
  });

  test("namespace authorization rules support GET, POST, PUT and DELETE", async () => {
    const { fetch, calls } = mockFetch((_url, init) => {
      if (init?.method === "DELETE") return empty(204);
      if (init?.method === "PUT") {
        return json({ id: NAMESPACE_RULE_PATH, name: RULE, properties: { rights: ["Send"] } });
      }
      if (init?.method === "GET" && calls.length === 1) return json(RULE_LIST);
      if (init?.method === "POST" && calls.length === 2) return json(RULE_LIST);
      if (init?.method === "POST") {
        return json({ id: NAMESPACE_RULE_PATH, name: RULE, properties: { rights: ["Listen"] } });
      }
      return json(RULE_RESOURCE);
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const listed = await client.listAuthorizationRules(NS_PARAMS);
    expect(listed.value?.[0]?.properties?.rights).toEqual(["Manage", "Send", "Listen"]);
    const posted = await client.listPostAuthorizationRules(NS_PARAMS);
    expect(posted.value).toHaveLength(1);
    const rule = await client.getAuthorizationRule(RULE_PARAMS);
    expect(rule.name).toBe(RULE);
    const postRule = await client.postAuthorizationRule(RULE_PARAMS);
    expect(postRule.properties?.rights).toEqual(["Listen"]);
    const updated = await client.createOrUpdateAuthorizationRule(RULE_PARAMS, { properties: { rights: ["Send"] } });
    expect(updated.properties?.rights).toEqual(["Send"]);
    await client.deleteAuthorizationRule(RULE_PARAMS);
    expect(calls[0]?.url.pathname).toBe(`${NAMESPACE_PATH}/AuthorizationRules`);
    expect(calls[1]?.method).toBe("POST");
    expect(calls[2]?.url.pathname).toBe(NAMESPACE_RULE_PATH);
    expect(calls.map((call) => call.method)).toEqual(["GET", "POST", "GET", "POST", "PUT", "DELETE"]);
  });

  test("event hub lifecycle hits the eventhubs sub-paths", async () => {
    const { fetch, calls } = mockFetch((_url, init, call) => {
      if (init?.method === "DELETE") return empty(204);
      return call === 1 ? json(EVENT_HUB_LIST) : json(EVENT_HUB_RESOURCE);
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const listed = await client.listEventHubs(NS_PARAMS);
    expect(listed.value?.[0]?.properties?.partitionCount).toBe(4);
    const hub = await client.getEventHub(HUB_PARAMS);
    expect(hub.name).toBe(EVENT_HUB);
    const created = await client.createOrUpdateEventHub(HUB_PARAMS, {
      location: LOCATION,
      properties: { partitionCount: 2 },
    });
    expect(created.properties?.partitionCount).toBe(4);
    await client.deleteEventHub(HUB_PARAMS);
    expect(calls[0]?.url.pathname).toBe(`${NAMESPACE_PATH}/eventhubs`);
    expect(calls[1]?.url.pathname).toBe(EVENT_HUB_PATH);
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "DELETE"]);
  });

  test("event hub authorization rules dispatch on the nested rule path", async () => {
    const { fetch, calls } = mockFetch((_url, init, call) => {
      if (init?.method === "DELETE") return empty(204);
      return call === 1 ? json(RULE_LIST) : json(RULE_RESOURCE);
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const rules = await client.listEventHubAuthorizationRules(HUB_PARAMS);
    expect(rules.value).toHaveLength(1);
    await client.getEventHubAuthorizationRule(HUB_RULE_PARAMS);
    await client.postEventHubAuthorizationRule(HUB_RULE_PARAMS);
    await client.createOrUpdateEventHubAuthorizationRule(HUB_RULE_PARAMS, { properties: { rights: ["Listen"] } });
    await client.deleteEventHubAuthorizationRule(HUB_RULE_PARAMS);
    expect(calls[0]?.url.pathname).toBe(`${EVENT_HUB_PATH}/authorizationRules`);
    expect(calls[1]?.url.pathname).toBe(EVENT_HUB_RULE_PATH);
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "POST", "PUT", "DELETE"]);
  });

  test("consumer group CRUD round-trips", async () => {
    const { fetch, calls } = mockFetch((_url, init, call) => {
      if (init?.method === "DELETE") return empty(200);
      return call === 1 ? json(CONSUMER_GROUP_LIST) : json(CONSUMER_GROUP_RESOURCE);
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const listed = await client.listConsumerGroups(HUB_PARAMS);
    expect(listed.value?.[0]?.name).toBe(CONSUMER_GROUP);
    const got = await client.getConsumerGroup(GROUP_PARAMS);
    expect(got.properties?.userMetadata).toBe("metadata");
    await client.createOrUpdateConsumerGroup(GROUP_PARAMS, { location: LOCATION, name: CONSUMER_GROUP });
    await client.deleteConsumerGroup(GROUP_PARAMS);
    expect(calls[0]?.url.pathname).toBe(`${EVENT_HUB_PATH}/consumergroups`);
    expect(calls[1]?.url.pathname).toBe(CONSUMER_GROUP_PATH);
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "DELETE"]);
  });
});

describe("OrchidClient resilience", () => {
  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(NAMESPACE_RESOURCE)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getNamespace(NS_PARAMS)).resolves.toEqual(NAMESPACE_RESOURCE);
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting retries on 503", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listNamespacesBySubscription().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 3 });
    await expect(client.getNamespace(NS_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "a/b" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: SUB_ID });
    expect(() => ftpClient.buildUrl("/operations")).toThrow("Unsupported protocol");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listOperations({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(NAMESPACE_RESOURCE));
    let refreshes = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.getNamespace(NS_PARAMS);
    expect(refreshes).toBe(1);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).size).toBe(SDK_ENDPOINTS.length);
  });

  test("namespaces_list_by_subscription executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(NAMESPACE_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "namespaces_list_by_subscription");
    if (!tool) {
      throw new Error("namespaces_list_by_subscription tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB_ID });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(NAMESPACE_LIST));
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const invalid = await server.callTool("namespaces_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      namespaceName: "short",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("namespaces_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      namespaceName: NAMESPACE,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("namespace create, update and delete round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? empty(200) : json(NAMESPACE_RESOURCE)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, namespaceName: NAMESPACE };
    const created = await server.callTool("namespaces_create_or_update", {
      ...base,
      parameters: { location: LOCATION, sku: { name: "Standard", tier: "Standard" } },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(NAMESPACE);
    const updated = await server.callTool("namespaces_update", { ...base, parameters: { tags: { a: "b" } } });
    expect(updated.isError).toBeUndefined();
    const deleted = await server.callTool("namespaces_delete", base);
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);
  });

  test("event hub and consumer group tools dispatch to the right endpoints", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/consumergroups") ? json(CONSUMER_GROUP_LIST) : json(EVENT_HUB_LIST)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const hubs = await server.callTool("event_hubs_list_all", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      namespaceName: NAMESPACE,
    });
    expect(hubs.isError).toBeUndefined();
    const groups = await server.callTool("consumer_groups_list_all", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      namespaceName: NAMESPACE,
      eventHubName: EVENT_HUB,
    });
    expect(groups.isError).toBeUndefined();
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${NAMESPACE_PATH}/eventhubs`,
      `${EVENT_HUB_PATH}/consumergroups`,
    ]);
  });

  test("authorization rule tools cover GET, POST, PUT and DELETE", async () => {
    const { fetch, calls } = mockFetch((_url, init) => (init?.method === "DELETE" ? empty(204) : json(RULE_RESOURCE)));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      namespaceName: NAMESPACE,
      eventHubName: EVENT_HUB,
      authorizationRuleName: RULE,
    };
    await server.callTool("event_hubs_get_authorization_rule", base);
    await server.callTool("event_hubs_post_authorization_rule", base);
    await server.callTool("event_hubs_create_or_update_authorization_rule", {
      ...base,
      parameters: { properties: { rights: ["Manage"] } },
    });
    await server.callTool("event_hubs_delete_authorization_rule", base);
    expect(calls.map((call) => call.method)).toEqual(["GET", "POST", "PUT", "DELETE"]);
    expect(calls.every((call) => call.url.pathname === EVENT_HUB_RULE_PATH)).toBe(true);
  });

  test("check name availability tool posts the request body", async () => {
    const { fetch, calls } = mockFetch(() => json(NAME_CHECK));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const result = await server.callTool("namespaces_check_name_availability", {
      subscriptionId: SUB_ID,
      name: NAMESPACE,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").nameAvailable).toBe(false);
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/providers/Microsoft.EventHub/CheckNameAvailability`
    );
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-azure.com-eventhub-eventhub-2014-09-01-swagger");
    expect(server.version).toBe("0.0.1");
  });
});

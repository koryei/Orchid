import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  KEYS,
  NAMESPACE,
  NAMESPACE_LIST,
  NAMESPACE_NAME,
  NAMESPACE_PATH,
  OPERATIONS,
  QUEUE,
  QUEUE_LIST,
  QUEUE_PATH,
  QUEUE_RULE_PATH,
  RESOURCE_GROUP,
  RULE,
  SUB_ID,
  SUBSCRIPTION,
  SUBSCRIPTION_PATH,
  SUBSCRIPTION_RESOURCE,
  TOPIC,
  TOPIC_PATH,
  TOPIC_RESOURCE,
  TOPIC_RULE_PATH,
} from "./fixtures";
import {
  QUEUE_WORKFLOW,
  QUEUE_WORKFLOW_DELETE_QUEUE_INDEX,
  QUEUE_WORKFLOW_DELETE_RULE_INDEX,
  QUEUE_WORKFLOW_LIST_KEYS_INDEX,
  QUEUE_WORKFLOW_REGENERATE_KEYS_INDEX,
} from "./queue-assertions.patch";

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
    const headers = new Headers(init?.headers);
    calls.push({
      url,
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

const NS_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  namespaceName: NAMESPACE_NAME,
} as const;
const QUEUE_PARAMS = { ...NS_PARAMS, queueName: QUEUE } as const;
const TOPIC_PARAMS = { ...NS_PARAMS, topicName: TOPIC } as const;
const QUEUE_RULE_PARAMS = { ...QUEUE_PARAMS, authorizationRuleName: RULE } as const;
const TOPIC_RULE_PARAMS = { ...TOPIC_PARAMS, authorizationRuleName: RULE } as const;
const SUBSCRIPTION_PARAMS = { ...TOPIC_PARAMS, subscriptionName: SUBSCRIPTION } as const;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(40);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(40);
    expect(keys).toContain("GET /providers/Microsoft.ServiceBus/operations");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}/queues/{queueName}/authorizationRules/{authorizationRuleName}/ListKeys"
    );
    expect(SDK_ENDPOINTS.every((entry) => entry.method === entry.method.toUpperCase())).toBe(true);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listOperations hits the provider operations path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.listOperations();
    expect(result).toEqual(OPERATIONS);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe("/providers/Microsoft.ServiceBus/operations");
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2015-08-01");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("checkNameAvailability posts the body to the subscription path", async () => {
    const { fetch, calls } = mockFetch(() => json({ nameAvailable: true, reason: "None" }));
    const client = new OrchidClient({ fetch });
    const result = await client.checkNameAvailability({ subscriptionId: SUB_ID }, { name: NAMESPACE_NAME });
    expect(result.nameAvailable).toBe(true);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/providers/Microsoft.ServiceBus/CheckNameAvailability`
    );
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: NAMESPACE_NAME });
  });

  test("namespace CRUD interpolates path params and sends JSON bodies", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 200 }) : json(NAMESPACE)
    );
    const client = new OrchidClient({ fetch });
    await client.getNamespace(NS_PARAMS);
    await client.createOrUpdateNamespace(NS_PARAMS, { location: "West US", sku: { tier: "Standard" } });
    await client.updateNamespace(NS_PARAMS, { tags: { a: "b" } });
    await client.deleteNamespace(NS_PARAMS);
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "PATCH", "DELETE"]);
    expect(calls.every((call) => call.url.pathname === NAMESPACE_PATH)).toBe(true);
    expect(calls[1]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual({ tags: { a: "b" } });
  });

  test("listNamespacesBySubscription and listNamespacesByResourceGroup scope correctly", async () => {
    const { fetch, calls } = mockFetch(() => json(NAMESPACE_LIST));
    const client = createClient({ fetch });
    const bySub = await client.listNamespacesBySubscription({ subscriptionId: SUB_ID });
    expect(bySub.value).toHaveLength(1);
    const byRg = await client.listNamespacesByResourceGroup({
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
    });
    expect(byRg.value?.[0]?.sku?.tier).toBe("Standard");
    expect(calls[0]?.url.pathname).toBe(`/subscriptions/${SUB_ID}/providers/Microsoft.ServiceBus/namespaces`);
    expect(calls[1]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ServiceBus/namespaces`
    );
  });

  test("queue operations target the queue and authorization-rule sub-paths", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/ListKeys") || url.pathname.endsWith("/regenerateKeys")) {
        return json(KEYS);
      }
      if (url.pathname.endsWith("/authorizationRules")) {
        return json({ value: [] });
      }
      if (url.pathname.endsWith(`/queues/${QUEUE}`)) {
        return json(QUEUE_LIST.value?.[0]);
      }
      return json(QUEUE_LIST);
    });
    const client = new OrchidClient({ fetch });
    await client.listQueues(NS_PARAMS);
    await client.getQueue(QUEUE_PARAMS);
    await client.createOrUpdateQueue(QUEUE_PARAMS, { location: "West US" });
    await client.listQueueAuthorizationRules(QUEUE_PARAMS);
    await client.getQueueAuthorizationRule(QUEUE_RULE_PARAMS);
    await client.postQueueAuthorizationRule(QUEUE_RULE_PARAMS);
    const keys = await client.listQueueKeys(QUEUE_RULE_PARAMS);
    expect(keys.keyName).toBe(RULE);
    const regenerated = await client.regenerateQueueKeys(QUEUE_RULE_PARAMS, { Policykey: "PrimaryKey" });
    expect(regenerated.primaryKey).toBe(KEYS.primaryKey);
    await client.deleteQueueAuthorizationRule(QUEUE_RULE_PARAMS);
    await client.deleteQueue(QUEUE_PARAMS);
    expect(calls[0]?.url.pathname).toBe(QUEUE_WORKFLOW.listQueues);
    expect(calls[QUEUE_WORKFLOW_LIST_KEYS_INDEX]?.url.pathname).toBe(QUEUE_WORKFLOW.listKeys);
    expect(calls[QUEUE_WORKFLOW_REGENERATE_KEYS_INDEX]?.url.pathname).toBe(QUEUE_WORKFLOW.regenerateKeys);
    expect(calls[QUEUE_WORKFLOW_REGENERATE_KEYS_INDEX]?.method).toBe("POST");
    expect(calls[QUEUE_WORKFLOW_DELETE_RULE_INDEX]?.method).toBe("DELETE");
    expect(calls[QUEUE_WORKFLOW_DELETE_QUEUE_INDEX]?.url.pathname).toBe(QUEUE_WORKFLOW.deleteQueue);
    expect(calls).toHaveLength(QUEUE_WORKFLOW_DELETE_QUEUE_INDEX + 1);
  });

  test("topic, subscription and namespace authorization-rule operations route correctly", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/subscriptions")) {
        return json({ value: [SUBSCRIPTION_RESOURCE] });
      }
      if (url.pathname.includes("/subscriptions/")) {
        return json(SUBSCRIPTION_RESOURCE);
      }
      if (url.pathname.endsWith(TOPIC)) {
        return json(TOPIC_RESOURCE);
      }
      if (
        url.pathname.endsWith("/ListKeys") ||
        url.pathname.endsWith("/listKeys") ||
        url.pathname.endsWith("/regenerateKeys")
      ) {
        return json(KEYS);
      }
      return json({ value: [] });
    });
    const client = new OrchidClient({ fetch });
    await client.listTopics(NS_PARAMS);
    await client.getTopic(TOPIC_PARAMS);
    await client.createOrUpdateTopic(TOPIC_PARAMS, { location: "West US" });
    await client.listSubscriptions(TOPIC_PARAMS);
    await client.getSubscription(SUBSCRIPTION_PARAMS);
    await client.createOrUpdateSubscription(SUBSCRIPTION_PARAMS, { location: "West US" });
    await client.deleteSubscription(SUBSCRIPTION_PARAMS);
    await client.getTopicAuthorizationRule(TOPIC_RULE_PARAMS);
    await client.postTopicAuthorizationRule(TOPIC_RULE_PARAMS);
    await client.createOrUpdateTopicAuthorizationRule(TOPIC_RULE_PARAMS, { properties: { rights: ["Listen"] } });
    await client.listTopicKeys(TOPIC_RULE_PARAMS);
    await client.regenerateTopicKeys(TOPIC_RULE_PARAMS, { Policykey: "SecondaryKey" });
    await client.getNamespaceAuthorizationRule({ ...NS_PARAMS, authorizationRuleName: RULE });
    await client.listNamespaceKeys({ ...NS_PARAMS, authorizationRuleName: RULE });
    await client.regenerateNamespaceKeys({ ...NS_PARAMS, authorizationRuleName: RULE }, {});
    await client.listNamespaceAuthorizationRules(NS_PARAMS);
    await client.deleteNamespaceAuthorizationRule({ ...NS_PARAMS, authorizationRuleName: RULE });

    const paths = calls.map((call) => call.url.pathname);
    expect(paths).toContain(`${NAMESPACE_PATH}/topics`);
    expect(paths).toContain(TOPIC_PATH);
    expect(paths).toContain(`${TOPIC_PATH}/subscriptions`);
    expect(paths).toContain(SUBSCRIPTION_PATH);
    expect(paths).toContain(`${TOPIC_RULE_PATH}/ListKeys`);
    expect(paths).toContain(`${TOPIC_RULE_PATH}/regenerateKeys`);
    expect(paths).toContain(`${NAMESPACE_PATH}/AuthorizationRules/${RULE}/listKeys`);
    expect(paths).toContain(`${NAMESPACE_PATH}/AuthorizationRules/${RULE}/regenerateKeys`);
    expect(paths[paths.length - 1]).toBe(`${NAMESPACE_PATH}/AuthorizationRules/${RULE}`);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(NAMESPACE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getNamespace(NS_PARAMS)).resolves.toEqual(NAMESPACE);
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting retries on 503", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listQueues(NS_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getQueue(QUEUE_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listTopics(NS_PARAMS)).rejects.toThrow("Malformed JSON response");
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
    expect(() => ftpClient.buildUrl("/namespaces")).toThrow("Unsupported protocol");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listOperations({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(NAMESPACE));
    let refreshes = 0;
    const client = createClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.getNamespace(NS_PARAMS);
    expect(refreshes).toBe(1);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json(NAMESPACE));
    const client = new OrchidClient({ fetch, accessToken: "bad\r\nInjected: 1" });
    await expect(client.getNamespace(NS_PARAMS)).rejects.toThrow("Invalid CRLF sequence");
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

  test("MCP tool catalogue mirrors SDK_ENDPOINTS one-to-one, in order", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path} ${tool.operationId}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path} ${entry.operationId}`)
    );
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    for (const name of names) {
      expect(/^[a-z][a-z0-9_]*$/.test(name)).toBe(true);
    }
  });

  test("queues_list_all handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(QUEUE_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "queues_list_all");
    if (!tool) {
      throw new Error("queues_list_all tool missing");
    }
    const result = await tool.handler(NS_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(QUEUE_LIST));
  });

  test("queues_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("queues_get", { ...QUEUE_PARAMS, queueName: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("queues_get", QUEUE_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("namespace, queue and topic create/update/delete round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 200 }) : json(NAMESPACE)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("namespaces_create_or_update", {
      ...NS_PARAMS,
      namespace: { location: "West US", sku: { tier: "Standard" } },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(NAMESPACE_NAME);
    const updated = await server.callTool("namespaces_update", { ...NS_PARAMS, parameters: { tags: { a: "b" } } });
    expect(updated.isError).toBeUndefined();
    const queueUpdated = await server.callTool("queues_create_or_update", {
      ...QUEUE_PARAMS,
      queue: { location: "West US" },
    });
    expect(queueUpdated.isError).toBeUndefined();
    const topicUpdated = await server.callTool("topics_create_or_update", {
      ...TOPIC_PARAMS,
      topic: { location: "West US" },
    });
    expect(topicUpdated.isError).toBeUndefined();
    const deleted = await server.callTool("namespaces_delete", NS_PARAMS);
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "PUT", "PUT", "DELETE"]);
  });

  test("authorization rule and key tools dispatch to the right endpoints", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/ListKeys") ||
      url.pathname.endsWith("/listKeys") ||
      url.pathname.endsWith("/regenerateKeys")
        ? json(KEYS)
        : json({ value: [] })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    await server.callTool("namespaces_list_authorization_rules", NS_PARAMS);
    await server.callTool("namespaces_list_keys", { ...NS_PARAMS, authorizationRuleName: RULE });
    await server.callTool("namespaces_regenerate_keys", {
      ...NS_PARAMS,
      authorizationRuleName: RULE,
      parameters: { Policykey: "PrimaryKey" },
    });
    await server.callTool("queues_list_keys", QUEUE_RULE_PARAMS);
    await server.callTool("topics_regenerate_keys", {
      ...TOPIC_RULE_PARAMS,
      parameters: { Policykey: "SecondaryKey" },
    });
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${NAMESPACE_PATH}/AuthorizationRules`,
      `${NAMESPACE_PATH}/AuthorizationRules/${RULE}/listKeys`,
      `${NAMESPACE_PATH}/AuthorizationRules/${RULE}/regenerateKeys`,
      `${QUEUE_RULE_PATH}/ListKeys`,
      `${TOPIC_RULE_PATH}/regenerateKeys`,
    ]);
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual({ Policykey: "PrimaryKey" });
  });

  test("subscription tools target the topic subscription sub-paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/subscriptions") ? json({ value: [SUBSCRIPTION_RESOURCE] }) : json(SUBSCRIPTION_RESOURCE)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    await server.callTool("subscriptions_list_all", TOPIC_PARAMS);
    await server.callTool("subscriptions_get", SUBSCRIPTION_PARAMS);
    await server.callTool("subscriptions_create_or_update", {
      ...SUBSCRIPTION_PARAMS,
      parameters: { location: "West US" },
    });
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${TOPIC_PATH}/subscriptions`,
      SUBSCRIPTION_PATH,
      SUBSCRIPTION_PATH,
    ]);
    expect(calls[2]?.method).toBe("PUT");
    expect(calls[1]?.method).toBe("GET");
  });

  test("operations_list and namespaces_check_name_availability dispatch to their endpoints", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/operations") ? json(OPERATIONS) : json({ nameAvailable: false, reason: "NameInUse" })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ops = await server.callTool("operations_list", {});
    expect(ops.isError).toBeUndefined();
    const availability = await server.callTool("namespaces_check_name_availability", {
      subscriptionId: SUB_ID,
      name: NAMESPACE_NAME,
    });
    expect(availability.isError).toBeUndefined();
    expect(JSON.parse(availability.content[0]?.text ?? "{}").reason).toBe("NameInUse");
    expect(calls.map((call) => call.url.pathname)).toEqual([
      "/providers/Microsoft.ServiceBus/operations",
      `/subscriptions/${SUB_ID}/providers/Microsoft.ServiceBus/CheckNameAvailability`,
    ]);
    expect(calls[1]?.method).toBe("POST");
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});

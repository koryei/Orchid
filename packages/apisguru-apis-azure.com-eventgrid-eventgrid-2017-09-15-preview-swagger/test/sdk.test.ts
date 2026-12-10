import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type EventSubscriptionFullUrl,
  type FetchLike,
  type Topic,
  type TopicSharedAccessKeys,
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

const TOPIC: Topic = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.EventGrid/topics/exampletopic1",
  name: "exampletopic1",
  type: "Microsoft.EventGrid/topics",
  location: "westus2",
  tags: { tag1: "value1" },
  properties: {
    endpoint: "https://exampletopic1.westus2-1.eventgrid.azure.net/api/events",
    provisioningState: "Succeeded",
  },
};

const TOPIC_PATH = "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.EventGrid/topics/exampletopic1";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with unique method/path pairs", () => {
    expect(SDK_ENDPOINTS).toHaveLength(27);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(27);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
    expect(keys).toContain("GET /providers/Microsoft.EventGrid/topicTypes");
    expect(keys).toContain(
      "POST /{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}/getFullUrl"
    );
    expect(keys).toContain(
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}"
    );
  });
});

describe("OrchidClient", () => {
  test("topicTypesList hits the topic types path with the default api-version", async () => {
    const payload = { value: [{ name: "Microsoft.Storage.StorageAccounts" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.topicTypesList();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.EventGrid/topicTypes");
    expect(url.searchParams.get("api-version")).toBe("2017-09-15-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("topicsListByResourceGroup interpolates and encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [TOPIC] }));
    const client = createClient({ fetch });
    const result = await client.topicsListByResourceGroup({
      subscriptionId: "sub id",
      resourceGroupName: "rg/one",
      apiVersion: "2017-09-15-preview",
    });
    expect(result.value).toEqual([TOPIC]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%2Fone/providers/Microsoft.EventGrid/topics"
    );
    expect(url.searchParams.get("api-version")).toBe("2017-09-15-preview");
  });

  test("topicsCreateOrUpdate issues PUT with a JSON body and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(TOPIC, 201));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const payload: Topic = { location: "westus2", tags: { tag1: "value1" } };
    const result = await client.topicsCreateOrUpdate({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      topicName: "exampletopic1",
      body: payload,
    });
    expect(result).toEqual(TOPIC);
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(TOPIC_PATH);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(payload);
  });

  test("topicsUpdate issues PATCH and topicsDelete tolerates a 202 body", async () => {
    const updated: Topic = { ...TOPIC, tags: { tag2: "value2" } };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(updated) : new Response(null, { status: 202 })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.topicsUpdate({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      topicName: "exampletopic1",
      body: { tags: { tag2: "value2" } },
    });
    expect(result.tags).toEqual({ tag2: "value2" });
    expect(calls[0]?.method).toBe("PATCH");
    await expect(
      client.topicsDelete({ subscriptionId: "sub", resourceGroupName: "rg", topicName: "exampletopic1" })
    ).resolves.toBeUndefined();
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("topicsListSharedAccessKeys posts to listKeys and topicsRegenerateKey posts a key name", async () => {
    const keys: TopicSharedAccessKeys = { key1: "first-key", key2: "second-key" };
    const { fetch, calls } = mockFetch(() => json(keys));
    const client = new OrchidClient({ fetch });
    await expect(
      client.topicsListSharedAccessKeys({
        subscriptionId: "sub",
        resourceGroupName: "rg",
        topicName: "exampletopic1",
      })
    ).resolves.toEqual(keys);
    await expect(
      client.topicsRegenerateKey({
        subscriptionId: "sub",
        resourceGroupName: "rg",
        topicName: "exampletopic1",
        body: { keyName: "key2" },
      })
    ).resolves.toEqual(keys);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${TOPIC_PATH}/listKeys`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${TOPIC_PATH}/regenerateKey`);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ keyName: "key2" });
  });

  test("eventSubscriptionsGet keeps the slashes of an unencoded scope", async () => {
    const subscription = { name: "examplesubscription1", properties: { provisioningState: "Succeeded" } };
    const { fetch, calls } = mockFetch(() => json(subscription));
    const client = new OrchidClient({ fetch });
    const result = await client.eventSubscriptionsGet({
      scope: "subscriptions/5b4b650e/resourceGroups/examplerg/providers/Microsoft.EventGrid/topics/exampletopic2",
      eventSubscriptionName: "examplesubscription1",
    });
    expect(result.name).toBe("examplesubscription1");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/5b4b650e/resourceGroups/examplerg/providers/Microsoft.EventGrid/topics/exampletopic2" +
        "/providers/Microsoft.EventGrid/eventSubscriptions/examplesubscription1"
    );
  });

  test("eventSubscriptionsGetFullUrl posts to getFullUrl", async () => {
    const fullUrl: EventSubscriptionFullUrl = { endpointUrl: "https://requestb.in/15ksip71" };
    const { fetch, calls } = mockFetch(() => json(fullUrl));
    const client = new OrchidClient({ fetch });
    const result = await client.eventSubscriptionsGetFullUrl({
      scope: "subscriptions/sub",
      eventSubscriptionName: "examplesubscription3",
    });
    expect(result).toEqual(fullUrl);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/providers/Microsoft.EventGrid/eventSubscriptions/examplesubscription3/getFullUrl"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(TOPIC)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.topicsGet({ subscriptionId: "sub", resourceGroupName: "rg", topicName: "exampletopic1" })
    ).resolves.toEqual(TOPIC);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .topicsGet({ subscriptionId: "sub", resourceGroupName: "rg", topicName: "exampletopic1" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.operationsList()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.topicTypesList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.EventGrid/topics")).toThrow("Unsupported protocol");
    const httpClient = new OrchidClient();
    expect(() =>
      httpClient.topicsGet({ subscriptionId: "", resourceGroupName: "rg", topicName: "t" })
    ).toThrow("Missing required path parameter");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.topicTypesList({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(27);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(27);
    expect(keys).toContain(
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const payload = { value: [{ name: "Microsoft.EventGrid/topics/read", origin: "UserAndSystem" }] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("topics_create_or_update forwards the body and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(TOPIC, 201) : json({ message: "conflict" }, 409)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("topics_create_or_update", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      topicName: "exampletopic1",
      body: { location: "westus2" },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}")).toEqual(TOPIC);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westus2" });
    const failure = await server.callTool("topics_create_or_update", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      topicName: "exampletopic1",
      body: { location: "westus2" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("409:")).toBe(true);
  });

  test("validates input and reports schema errors as tool errors", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const invalid = await server.callTool("topics_get", { subscriptionId: "sub" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(27);
  });

  test("event_subscriptions_delete serializes an empty result as null", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "event_subscriptions_delete");
    if (!tool) {
      throw new Error("event_subscriptions_delete tool missing");
    }
    const result = await tool.handler({
      scope: "subscriptions/sub",
      eventSubscriptionName: "examplesubscription3",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });
});

import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type EventSubscription,
  type FetchLike,
  type Topic,
  type TopicsListResult,
  type WebHookEventSubscriptionDestination,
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
    calls.push({
      url: url.toString(),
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

const SUB = "5b4b650e-28b9-4790-b3ab-ddbd88d727c4";
const RG = "examplerg";
const TOPIC = "exampletopic1";
const DOMAIN = "exampledomain1";
const SCOPE = `subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.EventGrid/topics/${TOPIC}`;

const TOPIC_BODY: Topic = {
  id: `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.EventGrid/topics/${TOPIC}`,
  location: "westus2",
  name: TOPIC,
  properties: { provisioningState: "Succeeded" },
  tags: { tag1: "value1" },
  type: "Microsoft.EventGrid/topics",
};

const WEBHOOK_DESTINATION: WebHookEventSubscriptionDestination = {
  endpointType: "WebHook",
  properties: { endpointBaseUrl: "https://requestb.in/15ksip71" },
};

const EVENT_SUBSCRIPTION_BODY: EventSubscription = {
  id: `${SCOPE}/providers/Microsoft.EventGrid/eventSubscriptions/examplesubscription1`,
  name: "examplesubscription1",
  properties: {
    destination: WEBHOOK_DESTINATION,
    filter: { includedEventTypes: ["All"], isSubjectCaseSensitive: false },
    provisioningState: "Succeeded",
    topic: SCOPE,
  },
  type: "Microsoft.EventGrid/eventSubscriptions",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(SDK_ENDPOINTS).toHaveLength(40);
    expect(new Set(keys).size).toBe(40);
    expect(keys).toContain("GET /providers/Microsoft.EventGrid/operations");
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}/topics/{topicName}/providers/Microsoft.EventGrid/eventSubscriptions"
    );
    expect(keys).toContain("POST /{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}/getFullUrl");
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the provider operations path with api-version", async () => {
    const payload = { value: [{ name: "Microsoft.EventGrid/register/action", origin: "UserAndSystem" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.EventGrid/operations");
    expect(url.searchParams.get("api-version")).toBe("2019-02-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("topicsListByResourceGroup forwards $filter and $top query parameters", async () => {
    const payload: TopicsListResult = { value: [TOPIC_BODY] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.topicsListByResourceGroup({
      subscriptionId: SUB,
      resourceGroupName: RG,
      filter: "name eq 'exampletopic1'",
      top: 5,
    });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.EventGrid/topics`
    );
    expect(url.searchParams.get("$filter")).toBe("name eq 'exampletopic1'");
    expect(url.searchParams.get("$top")).toBe("5");
  });

  test("topicsGet encodes path params and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(TOPIC_BODY));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.topicsGet({
      subscriptionId: SUB,
      resourceGroupName: "example rg",
      topicName: TOPIC,
    });
    expect(result).toEqual(TOPIC_BODY);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/example%20rg/providers/Microsoft.EventGrid/topics/${TOPIC}`
    );
  });

  test("topicsCreateOrUpdate issues PUT with a JSON body and topicsUpdate issues PATCH", async () => {
    const { fetch, calls } = mockFetch(() => json(TOPIC_BODY));
    const client = new OrchidClient({ fetch });
    await client.topicsCreateOrUpdate({
      subscriptionId: SUB,
      resourceGroupName: RG,
      topicName: TOPIC,
      body: { location: "westus2", tags: { tag1: "value1" } },
    });
    await client.topicsUpdate({
      subscriptionId: SUB,
      resourceGroupName: RG,
      topicName: TOPIC,
      body: { tags: { tag2: "value2" } },
    });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[1]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westus2", tags: { tag1: "value1" } });
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ tags: { tag2: "value2" } });
  });

  test("topicsDelete issues DELETE and tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.topicsDelete({
      subscriptionId: SUB,
      resourceGroupName: RG,
      topicName: TOPIC,
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("domain key operations hit listKeys and regenerateKey", async () => {
    const keys = { key1: "first", key2: "second" };
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/listKeys") || url.pathname.endsWith("/regenerateKey") ? json(keys) : json({})
    );
    const client = new OrchidClient({ fetch });
    const base = { subscriptionId: SUB, resourceGroupName: RG, domainName: DOMAIN };
    await expect(client.domainsListSharedAccessKeys(base)).resolves.toEqual(keys);
    await expect(client.domainsRegenerateKey({ ...base, body: { keyName: "key1" } })).resolves.toEqual(keys);
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.EventGrid/domains/${DOMAIN}/listKeys`,
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.EventGrid/domains/${DOMAIN}/regenerateKey`,
    ]);
    expect(calls.every((call) => call.method === "POST")).toBe(true);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ keyName: "key1" });
  });

  test("scoped event subscription operations keep the scope unencoded segment by segment", async () => {
    const { fetch, calls } = mockFetch(() => json(EVENT_SUBSCRIPTION_BODY));
    const client = new OrchidClient({ fetch });
    const result = await client.eventSubscriptionsGet({
      scope: `/${SCOPE}`,
      eventSubscriptionName: "examplesubscription1",
    });
    expect(result).toEqual(EVENT_SUBSCRIPTION_BODY);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/${SCOPE}/providers/Microsoft.EventGrid/eventSubscriptions/examplesubscription1`
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(TOPIC_BODY)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.topicsGet({ subscriptionId: SUB, resourceGroupName: RG, topicName: TOPIC })
    ).resolves.toEqual(TOPIC_BODY);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "BadRequest", message: "bad" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.operationsList()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters, unsafe segments and unsupported protocols", () => {
    const insecure = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => insecure.buildUrl("/providers/Microsoft.EventGrid/operations")).toThrow(
      "Unsupported protocol"
    );
    const safe = new OrchidClient();
    expect(() =>
      safe.topicsGet({ subscriptionId: "", resourceGroupName: RG, topicName: TOPIC })
    ).toThrow("Missing required path parameter");
    expect(() =>
      safe.topicsGet({ subscriptionId: SUB, resourceGroupName: "../etc", topicName: TOPIC })
    ).toThrow("Unsafe path parameter");
    expect(() =>
      safe.eventSubscriptionsGet({ scope: "/../secrets", eventSubscriptionName: "sub" })
    ).toThrow("Unsafe path parameter");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.operationsList({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(SDK_ENDPOINTS.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(keys).toContain(`${endpoint.method} ${endpoint.path}`);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const payload = { value: [{ name: "Microsoft.EventGrid/register/action" }] };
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

  test("topics_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized", message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("topics_get", { subscriptionId: SUB });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("topics_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      topicName: TOPIC,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("topics_create_or_update serializes data and unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(TOPIC_BODY)).fetch }));
    const ok = await server.callTool("topics_create_or_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      topicName: TOPIC,
      body: { location: "westus2", tags: { tag1: "value1" } },
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(TOPIC_BODY));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });

  test("domain_topics_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "domain_topics_delete");
    if (!tool) {
      throw new Error("domain_topics_delete tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB,
      resourceGroupName: RG,
      domainName: DOMAIN,
      domainTopicName: "exampledomaintopic1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("event_subscriptions_create_or_update rejects an invalid destination type", async () => {
    const tools = createMcpTools(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const tool = tools.find((entry) => entry.name === "event_subscriptions_create_or_update");
    if (!tool) {
      throw new Error("event_subscriptions_create_or_update tool missing");
    }
    const result = await tool.handler({
      scope: SCOPE,
      eventSubscriptionName: "examplesubscription1",
      body: { properties: { destination: { endpointType: "Carrier pigeon" } } },
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Invalid input");
  });
});

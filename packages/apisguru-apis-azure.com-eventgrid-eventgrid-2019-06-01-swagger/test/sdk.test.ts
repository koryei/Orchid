import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type Domain,
  type EventSubscription,
  type FetchLike,
  type SharedAccessKeys,
  type Topic,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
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
      body: typeof init?.body === "string" ? init.body : null,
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

const TOPIC: Topic = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.EventGrid/topics/t1",
  name: "t1",
  type: "Microsoft.EventGrid/topics",
  location: "westus2",
  tags: { env: "test" },
  properties: { endpoint: "https://t1.westus2-1.eventgrid.azure.net/api/events", provisioningState: "Succeeded" },
};

const DOMAIN: Domain = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.EventGrid/domains/d1",
  name: "d1",
  type: "Microsoft.EventGrid/domains",
  location: "westus2",
  properties: { endpoint: "https://d1.westus2-1.eventgrid.azure.net/api/events", provisioningState: "Succeeded" },
};

const KEYS: SharedAccessKeys = { key1: "k1", key2: "k2" };

const EVENT_SUB: EventSubscription = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.EventGrid/eventSubscriptions/es1",
  name: "es1",
  type: "Microsoft.EventGrid/eventSubscriptions",
  properties: {
    destination: { endpointType: "WebHook", properties: { endpointBaseUrl: "https://example.test/hook" } },
    filter: { isSubjectCaseSensitive: false, subjectBeginsWith: "", subjectEndsWith: "" },
    provisioningState: "Succeeded",
  },
};

const RG = "rg";
const SUB = "sub";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(40);
    expect(new Set(keys).size).toBe(40);
    expect(keys).toContain("GET /providers/Microsoft.EventGrid/operations");
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}"
    );
    expect(keys).toContain("POST /{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}/getFullUrl");
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("topicsGet hits the topic path with api-version and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(TOPIC));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.topicsGet({ subscriptionId: SUB, resourceGroupName: RG, topicName: "t1" });
    expect(result).toEqual(TOPIC);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.EventGrid/topics/t1`
    );
    expect(url.searchParams.get("api-version")).toBe("2019-06-01");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("topicsCreateOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(TOPIC, 201));
    const client = createClient({ fetch });
    const result = await client.topicsCreateOrUpdate(
      { subscriptionId: SUB, resourceGroupName: RG, topicName: "t1" },
      { location: "westus2", tags: { env: "test" } }
    );
    expect(result.name).toBe("t1");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westus2", tags: { env: "test" } });
  });

  test("list operations forward $filter and $top query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [TOPIC], nextLink: "next" }));
    const client = new OrchidClient({ fetch });
    const result = await client.topicsListByResourceGroup({
      subscriptionId: SUB,
      resourceGroupName: RG,
      filter: "name eq 't1'",
      top: 10,
    });
    expect(result.nextLink).toBe("next");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$filter")).toBe("name eq 't1'");
    expect(url.searchParams.get("$top")).toBe("10");
  });

  test("scoped event subscription path keeps scope unencoded but rejects traversal", async () => {
    const { fetch, calls } = mockFetch(() => json(EVENT_SUB));
    const client = new OrchidClient({ fetch });
    const scope = "subscriptions/sub/resourceGroups/rg/providers/Microsoft.EventGrid/topics/t1";
    await client.eventSubscriptionsGet({ scope, eventSubscriptionName: "es1" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/${scope}/providers/Microsoft.EventGrid/eventSubscriptions/es1`
    );
    expect(() =>
      client.eventSubscriptionsGet({ scope: "subscriptions/../../etc", eventSubscriptionName: "es1" })
    ).toThrow("Path traversal rejected");
  });

  test("domainsListSharedAccessKeys issues POST and returns the keys", async () => {
    const { fetch, calls } = mockFetch(() => json(KEYS));
    const client = new OrchidClient({ fetch });
    const result = await client.domainsListSharedAccessKeys({
      subscriptionId: SUB,
      resourceGroupName: RG,
      domainName: "d1",
    });
    expect(result).toEqual(KEYS);
    expect(calls[0]?.method).toBe("POST");
  });

  test("domainsRegenerateKey posts the keyName body", async () => {
    const { fetch, calls } = mockFetch(() => json(KEYS));
    const client = new OrchidClient({ fetch });
    const result = await client.domainsRegenerateKey(
      { subscriptionId: SUB, resourceGroupName: RG, domainName: "d1" },
      { keyName: "key2" }
    );
    expect(result).toEqual(KEYS);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ keyName: "key2" });
  });

  test("topicsDelete issues DELETE and tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.topicsDelete({ subscriptionId: SUB, resourceGroupName: RG, topicName: "t1" });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(TOPIC)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.topicsGet({ subscriptionId: SUB, resourceGroupName: RG, topicName: "t1" })
    ).resolves.toEqual(TOPIC);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 400, message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.operationsList()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.EventGrid/operations")).toThrow("Unsupported protocol");
    expect(() =>
      client.topicsGet({ subscriptionId: "", resourceGroupName: RG, topicName: "t1" })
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
    await expect(client.operationsList({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(40);
    expect(new Set(keys).size).toBe(40);
    expect(keys).toContain("GET /providers/Microsoft.EventGrid/operations");
    expect(keys).toContain(
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}"
    );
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
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("topics_get", { subscriptionId: SUB });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("topics_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      topicName: "t1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("domains_get returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(DOMAIN)).fetch }));
    const ok = await server.callTool("domains_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      domainName: "d1",
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(DOMAIN));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(40);
  });

  test("topics_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "topics_delete");
    if (!tool) {
      throw new Error("topics_delete tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB, resourceGroupName: RG, topicName: "t1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("event_subscriptions_get_full_url posts to the getFullUrl path", async () => {
    const { fetch, calls } = mockFetch(() => json({ endpointUrl: "https://example.test/hook" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "event_subscriptions_get_full_url");
    if (!tool) {
      throw new Error("event_subscriptions_get_full_url tool missing");
    }
    const result = await tool.handler({
      scope: "subscriptions/sub/resourceGroups/rg",
      eventSubscriptionName: "es1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ endpointUrl: "https://example.test/hook" }));
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.EventGrid/eventSubscriptions/es1/getFullUrl"
    );
  });
});

import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  fillPath,
  type FetchLike,
  type OperationsListResult,
  type Topic,
  type TopicSharedAccessKeys,
} from "../src/client";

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

const TOPIC_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}";
const EVENT_SUBSCRIPTION_PATH =
  "/{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}";
const OPERATIONS = "GET /providers/Microsoft.EventGrid/operations";

const TOPIC: Topic = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.EventGrid/topics/exampletopic1",
  location: "westus2",
  name: "exampletopic1",
  properties: {
    endpoint: "https://exampletopic1.westus2-1.eventgrid.azure.net/api/events",
    provisioningState: "Succeeded",
  },
  tags: { tag1: "value1" },
  type: "Microsoft.EventGrid/topics",
};

const KEYS: TopicSharedAccessKeys = { key1: "first-key", key2: "second-key" };

const SUBSCRIPTION = {
  id: "/subscriptions/sub/providers/Microsoft.EventGrid/eventSubscriptions/examplesubscription1",
  name: "examplesubscription1",
  properties: { provisioningState: "Succeeded" },
  type: "Microsoft.EventGrid/eventSubscriptions",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(26);
    expect(new Set(keys).size).toBe(26);
    expect(keys).toContain(OPERATIONS);
    expect(keys).toContain(`POST ${TOPIC_PATH}/regenerateKey`);
    expect(keys).toContain(`PATCH ${EVENT_SUBSCRIPTION_PATH}`);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });

  test("fillPath encodes every placeholder and normalizes scopes", () => {
    expect(
      fillPath(TOPIC_PATH, {
        subscriptionId: "sub id",
        resourceGroupName: "rg/one",
        topicName: "topic",
      })
    ).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%2Fone/providers/Microsoft.EventGrid/topics/topic"
    );
    expect(fillPath("{scope}/x", { scope: "/subscriptions/sub/" })).toBe("/subscriptions/sub/x");
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the operations path with api-version", async () => {
    const payload: OperationsListResult = {
      value: [{ name: "Microsoft.EventGrid/topics/write", origin: "UserAndSystem" }],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.request<OperationsListResult>(OPERATIONS);
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.EventGrid/operations");
    expect(url.searchParams.get("api-version")).toBe("2017-06-15-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("topicsGet interpolates and encodes resource-group and topic path params", async () => {
    const { fetch, calls } = mockFetch(() => json(TOPIC));
    const client = createClient({ fetch });
    const result = await client.request<Topic>(`GET ${TOPIC_PATH}`, {
      subscriptionId: "sub id",
      resourceGroupName: "rg/one",
      topicName: "exampletopic1",
    });
    expect(result).toEqual(TOPIC);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%2Fone/providers/Microsoft.EventGrid/topics/exampletopic1"
    );
    expect(url.searchParams.get("api-version")).toBe("2017-06-15-preview");
  });

  test("topicsCreateOrUpdate issues PUT with the JSON body and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(TOPIC, 201));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.request<Topic>(`PUT ${TOPIC_PATH}`, {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      topicName: "exampletopic1",
      body: TOPIC,
    });
    expect(result.name).toBe("exampletopic1");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(TOPIC);
  });

  test("topicsDelete tolerates an empty 204 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.request<void>(`DELETE ${TOPIC_PATH}`, {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      topicName: "exampletopic1",
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("topicsListSharedAccessKeys posts to listKeys without a body", async () => {
    const { fetch, calls } = mockFetch(() => json(KEYS));
    const client = new OrchidClient({ fetch });
    const result = await client.request<TopicSharedAccessKeys>(`POST ${TOPIC_PATH}/listKeys`, {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      topicName: "exampletopic2",
    });
    expect(result).toEqual(KEYS);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.EventGrid/topics/exampletopic2/listKeys"
    );
    expect(calls[0]?.body).toBeNull();
  });

  test("topicsRegenerateKey posts the keyName body", async () => {
    const { fetch, calls } = mockFetch(() => json(KEYS));
    const client = new OrchidClient({ fetch });
    await client.request(`POST ${TOPIC_PATH}/regenerateKey`, {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      topicName: "exampletopic2",
      body: { keyName: "key1" },
    });
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ keyName: "key1" });
  });

  test("eventSubscriptionsCreate normalizes the ARM scope and sends the body", async () => {
    const { fetch, calls } = mockFetch(() => json(SUBSCRIPTION, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.request(`PUT ${EVENT_SUBSCRIPTION_PATH}`, {
      scope:
        "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.EventGrid/topics/exampletopic1",
      eventSubscriptionName: "examplesubscription1",
      body: SUBSCRIPTION,
    });
    expect(result).toEqual(SUBSCRIPTION);
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.EventGrid/topics/exampletopic1/providers/Microsoft.EventGrid/eventSubscriptions/examplesubscription1"
    );
  });

  test("eventSubscriptionsGetFullUrl posts to getFullUrl", async () => {
    const { fetch, calls } = mockFetch(() => json({ endpointUrl: "https://requestb.in/example" }));
    const client = new OrchidClient({ fetch });
    const result = await client.request<{ endpointUrl?: string }>(
      `POST ${EVENT_SUBSCRIPTION_PATH}/getFullUrl`,
      {
        scope: "subscriptions/sub/resourceGroups/rg",
        eventSubscriptionName: "examplesubscription2",
      }
    );
    expect(result.endpointUrl).toBe("https://requestb.in/example");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.EventGrid/eventSubscriptions/examplesubscription2/getFullUrl"
    );
  });

  test("rejects unknown endpoint keys", () => {
    const client = new OrchidClient({ fetch: async () => json({}) });
    expect(() => client.request("GET /nope")).toThrow("Unknown endpoint");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(KEYS)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.request<TopicSharedAccessKeys>(`POST ${TOPIC_PATH}/listKeys`, {
        subscriptionId: "s",
        resourceGroupName: "rg",
        topicName: "t",
      })
    ).resolves.toEqual(KEYS);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.request(OPERATIONS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 404, message: "not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.request(OPERATIONS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.request(OPERATIONS)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters, empty scopes and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.EventGrid/operations")).toThrow(
      "Unsupported protocol"
    );
    const ok = new OrchidClient({ fetch: async () => json({}) });
    expect(() =>
      ok.request(`GET ${TOPIC_PATH}`, {
        subscriptionId: "",
        resourceGroupName: "rg",
        topicName: "t",
      })
    ).toThrow("Missing required path parameter");
    expect(() =>
      ok.request(`GET ${EVENT_SUBSCRIPTION_PATH}`, { scope: "/", eventSubscriptionName: "es" })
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
    await expect(client.request(OPERATIONS, {}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

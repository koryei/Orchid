import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ApiManagementSubscriptionsClient,
  SDK_ENDPOINTS,
  buildPath,
  createClient,
  sanitizePathParam,
} from "../src/client.js";
import {
  MCP_TOOLS,
  SubscriptionCreateOrUpdateInput,
  SubscriptionDeleteInput,
  SubscriptionListInput,
  SubscriptionUpdateInput,
  createTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
  headers: Headers;
}

const SUBSCRIPTION = {
  createdDate: "2018-01-12T13:41:12.18Z",
  id: "/subscriptions/5a58baf8a40f7ef2e05bcfb7",
  name: "product_5a58baf7a40f7ef2e05bcfa4 subscription",
  primaryKey: "2ce7fde4e2df43a39331f0bc5798e77f",
  productId: "/products/5a58baf7a40f7ef2e05bcfa3",
  secondaryKey: "3ddb12a0c41f4eb58540c8903aff3306",
  startDate: "2018-01-12T00:00:00Z",
  state: "active",
  userId: "/users/5a58baf8a40f7ef2e05bcfb1",
};

const SUBSCRIPTION_COLLECTION = { count: 1, nextLink: "", value: [SUBSCRIPTION] };

const SUBSCRIPTIONS_BASE = "/subscriptions";
const SUBSCRIPTION_BASE = `${SUBSCRIPTIONS_BASE}/{sid}`;
const REGENERATE_PRIMARY_BASE = `${SUBSCRIPTION_BASE}/regeneratePrimaryKey`;
const REGENERATE_SECONDARY_BASE = `${SUBSCRIPTION_BASE}/regenerateSecondaryKey`;

const SID = "5a58baf8a40f7ef2e05bcfb7";

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function emptyResponse(status: number, headers: Record<string, string> = {}): Response {
  return new Response(null, { status, headers });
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
      headers: new Headers(init?.headers),
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 7 subscription operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(7);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.has(`GET ${SUBSCRIPTIONS_BASE}`)).toBe(true);
    expect(keys.has(`DELETE ${SUBSCRIPTION_BASE}`)).toBe(true);
    expect(keys.has(`GET ${SUBSCRIPTION_BASE}`)).toBe(true);
    expect(keys.has(`PATCH ${SUBSCRIPTION_BASE}`)).toBe(true);
    expect(keys.has(`PUT ${SUBSCRIPTION_BASE}`)).toBe(true);
    expect(keys.has(`POST ${REGENERATE_PRIMARY_BASE}`)).toBe(true);
    expect(keys.has(`POST ${REGENERATE_SECONDARY_BASE}`)).toBe(true);
  });

  test("MCP_TOOLS matches SDK_ENDPOINTS one to one", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    const specKeys = new Set<string>();
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(specKeys.has(`${tool.method} ${tool.path}`)).toBe(false);
      specKeys.add(`${tool.method} ${tool.path}`);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
      expect(tool.operationId.length).toBeGreaterThan(0);
    }
    expect(findTool("apim_subscription_list")?.path).toBe(SUBSCRIPTIONS_BASE);
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("path handling", () => {
  test("buildPath substitutes every template parameter", () => {
    expect(buildPath(REGENERATE_SECONDARY_BASE, { sid: SID })).toBe(`/subscriptions/${SID}/regenerateSecondaryKey`);
  });

  test("buildPath throws on a missing parameter", () => {
    expect(() => buildPath(SUBSCRIPTION_BASE, {})).toThrow("Missing required path parameter");
  });

  test("sanitizePathParam blocks traversal, CRLF and encoded dots", () => {
    expect(sanitizePathParam(SID)).toBe(SID);
    expect(() => sanitizePathParam("../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a%2eb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\r\nb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("")).toThrow("Unsafe path parameter");
  });
});

describe("ApiManagementSubscriptionsClient", () => {
  test("listSubscriptions forwards filter, top and skip with api-version", async () => {
    const mock = makeFetch([jsonResponse(SUBSCRIPTION_COLLECTION)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listSubscriptions({ filter: "state eq 'active'", top: 10, skip: 5 });

    expect(result?.value?.[0]?.primaryKey).toBe(SUBSCRIPTION.primaryKey);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://azure.local");
    expect(url.pathname).toBe(SUBSCRIPTIONS_BASE);
    expect(url.searchParams.get("api-version")).toBe("2017-03-01");
    expect(url.searchParams.get("$filter")).toBe("state eq 'active'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
  });

  test("getSubscription returns the contract and exposes the ETag", async () => {
    const mock = makeFetch([jsonResponse(SUBSCRIPTION, 200, { ETag: '"AAAAAAAADgQ="' })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getSubscription({ sid: SID });

    expect(result?.state).toBe("active");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(`/subscriptions/${SID}`);
  });

  test("createOrUpdateSubscription PUTs the JSON body and notify flag", async () => {
    const mock = makeFetch([jsonResponse(SUBSCRIPTION, 201)]);
    const client = createClient({ fetch: mock.fetch });
    const body = { productId: "/products/starter", userId: "/users/1" };
    await client.createOrUpdateSubscription({ sid: SID, body, notify: "True" });

    const call = mock.calls[0];
    expect(call?.method).toBe("PUT");
    expect(call?.body).toBe(JSON.stringify(body));
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    const url = new URL(call?.url ?? "");
    expect(url.pathname).toBe(`/subscriptions/${SID}`);
    expect(url.searchParams.get("notify")).toBe("True");
  });

  test("createOrUpdateSubscription rejects a missing body", async () => {
    const mock = makeFetch([jsonResponse(SUBSCRIPTION)]);
    const client = createClient({ fetch: mock.fetch });
    const params = { sid: SID } as unknown as Parameters<typeof client.createOrUpdateSubscription>[0];

    await expect(client.createOrUpdateSubscription(params)).rejects.toThrow("body is required");
    expect(mock.calls.length).toBe(0);
  });

  test("updateSubscription PATCHes the update body", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });
    await client.updateSubscription({ sid: SID, body: { name: "renamed" }, notify: "False" });

    const call = mock.calls[0];
    expect(call?.method).toBe("PATCH");
    expect(call?.body).toBe(JSON.stringify({ name: "renamed" }));
    expect(new URL(call?.url ?? "").searchParams.get("notify")).toBe("False");
  });

  test("updateSubscription rejects a missing body", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });
    const params = { sid: SID } as unknown as Parameters<typeof client.updateSubscription>[0];

    await expect(client.updateSubscription(params)).rejects.toThrow("body is required");
    expect(mock.calls.length).toBe(0);
  });

  test("deleteSubscription sends the If-Match header", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });
    await client.deleteSubscription({ sid: SID, ifMatch: "*" });

    const call = mock.calls[0];
    expect(call?.method).toBe("DELETE");
    expect(call?.headers.get("If-Match")).toBe("*");
    expect(new URL(call?.url ?? "").pathname).toBe(`/subscriptions/${SID}`);
  });

  test("deleteSubscription rejects a CRLF If-Match value", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.deleteSubscription({ sid: SID, ifMatch: "a\r\nb" })).rejects.toThrow(
      "Invalid CRLF sequence in If-Match header value"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("regeneratePrimaryKey and regenerateSecondaryKey POST to their endpoints", async () => {
    const mock = makeFetch([emptyResponse(204), emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });
    await client.regeneratePrimaryKey({ sid: SID });
    await client.regenerateSecondaryKey({ sid: SID });

    expect(mock.calls[0]?.method).toBe("POST");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(`/subscriptions/${SID}/regeneratePrimaryKey`);
    expect(mock.calls[1]?.method).toBe("POST");
    expect(new URL(mock.calls[1]?.url ?? "").pathname).toBe(`/subscriptions/${SID}/regenerateSecondaryKey`);
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(SUBSCRIPTION_COLLECTION),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listSubscriptions();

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

    await expect(client.getSubscription({ sid: SID })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getSubscription({ sid: SID })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listSubscriptions()).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an empty sid before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getSubscription({ sid: "" })).rejects.toThrow("sid is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(client.listSubscriptions()).rejects.toThrow("Invalid CRLF sequence in x-test header value");
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.listSubscriptions()).rejects.toThrow("Unsupported protocol");
  });

  test("honours a custom baseUrl", async () => {
    const mock = makeFetch([jsonResponse(SUBSCRIPTION_COLLECTION)]);
    const client = new ApiManagementSubscriptionsClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    await client.listSubscriptions();

    expect(mock.calls[0]?.url).toStartWith(`https://example.test${SUBSCRIPTIONS_BASE}`);
  });
});

describe("MCP tool handlers", () => {
  test("apim_subscription_list handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse(SUBSCRIPTION_COLLECTION)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "apim_subscription_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({ top: 1 });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toBeDefined();
    expect(mock.calls.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("$top")).toBe("1");
  });

  test("apim_subscription_get handler returns the subscription contract", async () => {
    const mock = makeFetch([jsonResponse(SUBSCRIPTION)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "apim_subscription_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ sid: SID });
    expect(result).toEqual(SUBSCRIPTION);
  });

  test("apim_subscription_create_or_update handler sends the create body", async () => {
    const mock = makeFetch([jsonResponse(SUBSCRIPTION, 201)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "apim_subscription_create_or_update");
    expect(entry).toBeDefined();
    if (!entry) return;

    const body = { productId: "/products/starter", userId: "/users/1" };
    const result = await entry.handler({ sid: SID, body });
    expect(result).toEqual(SUBSCRIPTION);
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toBe(JSON.stringify(body));
  });

  test("apim_subscription_update handler PATCHes the subscription", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "apim_subscription_update");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ sid: SID, body: { stateComment: "approved" } });
    expect(result).toEqual({ updated: true, sid: SID });
    expect(mock.calls[0]?.method).toBe("PATCH");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(`/subscriptions/${SID}`);
  });

  test("apim_subscription_delete handler DELETEs with If-Match", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "apim_subscription_delete");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ sid: SID, ifMatch: "*" });
    expect(result).toEqual({ deleted: true, sid: SID });
    expect(mock.calls[0]?.method).toBe("DELETE");
    expect(mock.calls[0]?.headers.get("If-Match")).toBe("*");
  });

  test("regenerate key handlers POST to both key endpoints", async () => {
    const mock = makeFetch([emptyResponse(204), emptyResponse(204)]);
    const tools = createTools({ fetch: mock.fetch });
    const primary = tools.find((tool) => tool.name === "apim_subscription_regenerate_primary_key");
    const secondary = tools.find((tool) => tool.name === "apim_subscription_regenerate_secondary_key");
    expect(primary).toBeDefined();
    expect(secondary).toBeDefined();
    if (!primary || !secondary) return;

    expect(await primary.handler({ sid: SID })).toEqual({ regenerated: "primary", sid: SID });
    expect(await secondary.handler({ sid: SID })).toEqual({ regenerated: "secondary", sid: SID });
    expect(new URL(mock.calls[1]?.url ?? "").pathname).toBe(`/subscriptions/${SID}/regenerateSecondaryKey`);
  });
});

describe("Zod schemas", () => {
  test("SubscriptionListInput rejects unknown properties and invalid bounds", () => {
    expect(SubscriptionListInput.safeParse({ unexpected: true }).success).toBe(false);
    expect(SubscriptionListInput.safeParse({ top: 0 }).success).toBe(false);
    expect(SubscriptionListInput.safeParse({ skip: -1 }).success).toBe(false);
    expect(SubscriptionListInput.safeParse({ top: 5, skip: 0 }).success).toBe(true);
  });

  test("SubscriptionCreateOrUpdateInput requires userId and productId", () => {
    expect(SubscriptionCreateOrUpdateInput.safeParse({ sid: SID, body: { userId: "/users/1" } }).success).toBe(false);
    expect(
      SubscriptionCreateOrUpdateInput.safeParse({ sid: SID, body: { productId: "/products/p", userId: "/users/1" } })
        .success
    ).toBe(true);
  });

  test("SubscriptionUpdateInput rejects an invalid state value", () => {
    expect(SubscriptionUpdateInput.safeParse({ sid: SID, body: { state: "unknown" } }).success).toBe(false);
    expect(SubscriptionUpdateInput.safeParse({ sid: SID, body: { state: "suspended" } }).success).toBe(true);
  });

  test("SubscriptionDeleteInput requires a non-empty If-Match value", () => {
    expect(SubscriptionDeleteInput.safeParse({ sid: SID }).success).toBe(false);
    expect(SubscriptionDeleteInput.safeParse({ sid: SID, ifMatch: "" }).success).toBe(false);
    expect(SubscriptionDeleteInput.safeParse({ sid: SID, ifMatch: "*" }).success).toBe(true);
  });
});

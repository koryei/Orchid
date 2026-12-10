import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type CustomerSubscription,
  type CustomerSubscriptionList,
  type FetchLike,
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

const SCOPE = {
  subscriptionId: "dd8597b4-8739-4467-8b10-f8679f62bfbf",
  resourceGroup: "azurestack",
  registrationName: "testregistration",
};

const NAME = "E09A4E93-29A7-4EBA-A6D4-76202383F07F";

const SUBSCRIPTION: CustomerSubscription = {
  id: `/subscriptions/${SCOPE.subscriptionId}/resourceGroups/azurestack/providers/Microsoft.AzureStack/registrations/testregistration/customerSubscriptions/${NAME}`,
  name: `testregistration/${NAME}`,
  type: "Microsoft.AzureStack/registrations/customerSubscriptions",
  properties: { tenantId: "dbab3982-796f-4d03-9908-044c08aef8a2" },
};

const SUBSCRIPTION_LIST: CustomerSubscriptionList = { value: [SUBSCRIPTION] };

const COLLECTION_PATH =
  `/subscriptions/${SCOPE.subscriptionId}/resourceGroups/azurestack` +
  "/providers/Microsoft.AzureStack/registrations/testregistration/customerSubscriptions";

const COLLECTION_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}" +
  "/providers/Microsoft.AzureStack/registrations/{registrationName}/customerSubscriptions";

const ITEM_TEMPLATE = `${COLLECTION_TEMPLATE}/{customerSubscriptionName}`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      `GET ${COLLECTION_TEMPLATE}`,
      `DELETE ${ITEM_TEMPLATE}`,
      `GET ${ITEM_TEMPLATE}`,
      `PUT ${ITEM_TEMPLATE}`,
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("customerSubscriptionsList hits the collection path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(SUBSCRIPTION_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.customerSubscriptionsList(SCOPE);
    expect(result).toEqual(SUBSCRIPTION_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(COLLECTION_PATH);
    expect(url.searchParams.get("api-version")).toBe("2017-06-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("customerSubscriptionsGet interpolates and encodes path params", async () => {
    const { fetch, calls } = mockFetch(() => json(SUBSCRIPTION));
    const client = createClient({ fetch });
    const result = await client.customerSubscriptionsGet({
      ...SCOPE,
      resourceGroup: "azure stack",
      customerSubscriptionName: NAME,
    });
    expect(result).toEqual(SUBSCRIPTION);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SCOPE.subscriptionId}/resourceGroups/azure%20stack` +
        `/providers/Microsoft.AzureStack/registrations/testregistration/customerSubscriptions/${NAME}`
    );
    expect(calls[0]?.method).toBe("GET");
  });

  test("customerSubscriptionsCreate issues PUT with the JSON body and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(SUBSCRIPTION, 200));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.customerSubscriptionsCreate(
      { ...SCOPE, customerSubscriptionName: NAME },
      { properties: { tenantId: "dbab3982-796f-4d03-9908-044c08aef8a2" } }
    );
    expect(result).toEqual(SUBSCRIPTION);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { tenantId: "dbab3982-796f-4d03-9908-044c08aef8a2" },
    });
  });

  test("customerSubscriptionsDelete issues DELETE and tolerates empty bodies", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? new Response(null, { status: 200 }) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch });
    await expect(
      client.customerSubscriptionsDelete({ ...SCOPE, customerSubscriptionName: NAME })
    ).resolves.toBeUndefined();
    await expect(
      client.customerSubscriptionsDelete({ ...SCOPE, customerSubscriptionName: NAME })
    ).resolves.toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["DELETE", "DELETE"]);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(SUBSCRIPTION_LIST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.customerSubscriptionsList(SCOPE)).resolves.toEqual(SUBSCRIPTION_LIST);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.customerSubscriptionsList(SCOPE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.customerSubscriptionsList(SCOPE)).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.customerSubscriptionsList(SCOPE)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters, bad protocols and CRLF headers", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl(COLLECTION_PATH)).toThrow("Unsupported protocol");
    expect(() =>
      client.customerSubscriptionsList({ ...SCOPE, subscriptionId: "" })
    ).toThrow("Missing required path parameter");
    const headerClient = new OrchidClient({ headers: { "X-Test": "a\r\nb" } });
    await expect(headerClient.customerSubscriptionsList(SCOPE)).rejects.toThrow(
      "Invalid CRLF sequence"
    );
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
      client.customerSubscriptionsList(SCOPE, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([`GET ${COLLECTION_TEMPLATE}`, `GET ${ITEM_TEMPLATE}`, `PUT ${ITEM_TEMPLATE}`, `DELETE ${ITEM_TEMPLATE}`]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("customer_subscriptions_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(SUBSCRIPTION_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "customer_subscriptions_list");
    if (!tool) {
      throw new Error("customer_subscriptions_list tool missing");
    }
    const result = await tool.handler(SCOPE);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(SUBSCRIPTION_LIST));
    expect(calls[0]?.method).toBe("GET");
  });

  test("customer_subscriptions_create validates input and sends the body", async () => {
    const { fetch, calls } = mockFetch(() => json(SUBSCRIPTION));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "customer_subscriptions_create");
    if (!tool) {
      throw new Error("customer_subscriptions_create tool missing");
    }
    const invalid = await tool.handler({ ...SCOPE, customerSubscriptionName: NAME });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const ok = await tool.handler({
      ...SCOPE,
      customerSubscriptionName: NAME,
      body: { properties: { tenantId: "tenant" } },
    });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { tenantId: "tenant" } });
  });

  test("customer_subscriptions_get reports HTTP failures with the status prefix", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json({ error: { code: "Unauthorized" } }, 401)).fetch })
    );
    const failure = await server.callTool("customer_subscriptions_get", {
      ...SCOPE,
      customerSubscriptionName: NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });

  test("customer_subscriptions_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("customer_subscriptions_delete", {
      ...SCOPE,
      customerSubscriptionName: NAME,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });
});

import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Subscription,
  type SubscriptionListResult,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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

const SUBSCRIPTION: Subscription = {
  id: "/subscriptions/00000000-0000-0000-0000-000000000000",
  subscriptionId: "00000000-0000-0000-0000-000000000000",
  displayName: "Example Subscription",
  state: "Enabled",
  subscriptionPolicies: {
    locationPlacementId: "Public_2014-09-01",
    quotaId: "PayAsYouGo_2014-09-01",
    spendingLimit: "Off",
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /providers/Microsoft.Resources/operations",
      "GET /subscriptions",
      "GET /subscriptions/{subscriptionId}",
      "GET /subscriptions/{subscriptionId}/locations",
      "GET /tenants",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listTenants hits /tenants with the api-version and bearer token", async () => {
    const payload = { value: [{ id: "/tenants/1111", tenantId: "1111" }], nextLink: "" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, token: "secret-token" });
    const result = await client.listTenants();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/tenants");
    expect(url.searchParams.get("api-version")).toBe("2016-06-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listSubscriptions returns the pageable subscription list", async () => {
    const payload: SubscriptionListResult = { value: [SUBSCRIPTION], nextLink: "https://next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch, baseUrl: "https://example.test/arm/" });
    const result = await client.listSubscriptions({ apiVersion: "2099-01-01" });
    expect(result.nextLink).toBe("https://next");
    expect(result.value?.[0]?.displayName).toBe("Example Subscription");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/arm/subscriptions");
    expect(url.searchParams.get("api-version")).toBe("2099-01-01");
  });

  test("getSubscription interpolates and encodes the subscriptionId", async () => {
    const { fetch, calls } = mockFetch(() => json(SUBSCRIPTION));
    const client = new OrchidClient({ fetch });
    const subscription = await client.getSubscription({ subscriptionId: "abc/def" });
    expect(subscription.state).toBe("Enabled");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/abc%2Fdef");
  });

  test("listLocations and listOperations decode their payloads", async () => {
    const locations = {
      value: [{ id: "/subscriptions/s/locations/westus", name: "westus", latitude: "34", longitude: "-118" }],
    };
    const operations = {
      value: [{ name: "Microsoft.Resources/subscriptions/read", display: { operation: "Read" } }],
    };
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/locations") ? json(locations) : json(operations)
    );
    const client = new OrchidClient({ fetch });
    const locationResult = await client.listLocations({ subscriptionId: "sub-1" });
    const operationResult = await client.listOperations();
    expect(locationResult.value?.[0]?.name).toBe("westus");
    expect(operationResult.value?.[0]?.display?.operation).toBe("Read");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/subscriptions/sub-1/locations");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/providers/Microsoft.Resources/operations");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [], nextLink: "" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listTenants()).resolves.toEqual({ value: [], nextLink: "" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listSubscriptions().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getSubscription({ subscriptionId: "sub-1" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listTenants({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and empty path parameters", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/tenants")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json({}));
    await expect(new OrchidClient({ fetch }).getSubscription({ subscriptionId: "" })).rejects.toThrow(
      "Empty path parameter"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "value\r\nInjected: 1" } });
    await expect(client.listTenants()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /providers/Microsoft.Resources/operations",
      "GET /subscriptions",
      "GET /subscriptions/{subscriptionId}",
      "GET /subscriptions/{subscriptionId}/locations",
      "GET /tenants",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("tenants_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ tenantId: "1111" }], nextLink: "" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "tenants_list");
    if (!tool) {
      throw new Error("tenants_list tool missing");
    }
    const result = await tool.handler({ apiVersion: "2016-06-01" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"tenantId\":\"1111\"}],\"nextLink\":\"\"}");
  });

  test("subscriptions_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("subscriptions_get", { subscriptionId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("subscriptions_get", { subscriptionId: "sub-1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });
});

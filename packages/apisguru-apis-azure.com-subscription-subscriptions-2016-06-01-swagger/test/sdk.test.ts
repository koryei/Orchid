import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  SubscriptionClient,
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /subscriptions",
      "GET /subscriptions/{subscriptionId}",
      "GET /subscriptions/{subscriptionId}/locations",
      "GET /tenants",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("SubscriptionClient", () => {
  test("listSubscriptions targets the management host with api-version and decodes JSON", async () => {
    const payload: SubscriptionListResult = {
      nextLink: "next",
      value: [{ subscriptionId: SUBSCRIPTION, displayName: "Contoso", state: "Enabled" }],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new SubscriptionClient({ fetch, token: "secret-token" });
    const result = await client.listSubscriptions();
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions");
    expect(url.searchParams.get("api-version")).toBe("2016-06-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("getSubscription resolves the subscription id into the path", async () => {
    const payload: Subscription = {
      id: `/subscriptions/${SUBSCRIPTION}`,
      subscriptionId: SUBSCRIPTION,
      subscriptionPolicies: { spendingLimit: "Off", quotaId: "MSDN" },
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    await expect(client.getSubscription(SUBSCRIPTION)).resolves.toEqual(payload);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/subscriptions/${SUBSCRIPTION}`);
    expect(calls[0]?.method).toBe("GET");
  });

  test("listLocations and listTenants decode their typed payloads", async () => {
    const locations = { value: [{ name: "westus", displayName: "West US", latitude: "37.7" }] };
    const tenants = { nextLink: "", value: [{ tenantId: "tenant-1" }] };
    const { fetch, calls } = mockFetch((url) => (url.pathname === "/tenants" ? json(tenants) : json(locations)));
    const client = createClient({ fetch });
    await expect(client.listLocations(SUBSCRIPTION)).resolves.toEqual(locations);
    await expect(client.listTenants()).resolves.toEqual(tenants);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/subscriptions/${SUBSCRIPTION}/locations`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/tenants");
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const payload = { nextLink: "", value: [{ tenantId: "tenant-1" }] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(payload)
    );
    const client = new SubscriptionClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listTenants()).resolves.toEqual(payload);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new SubscriptionClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listSubscriptions().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new SubscriptionClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getSubscription("../secrets")).rejects.toThrow("Path traversal segment rejected");
    await expect(traversal.getSubscription("")).rejects.toThrow("Missing path parameter");

    const malformed = new SubscriptionClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listSubscriptions()).rejects.toThrow("Malformed JSON response");

    expect(() => new SubscriptionClient({ baseUrl: "ftp://example.test" }).buildUrl("/subscriptions")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("subscriptions_list handler executes the SDK call", async () => {
    const payload = { nextLink: "", value: [{ subscriptionId: SUBSCRIPTION }] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new SubscriptionClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "subscriptions_list");
    if (!tool) {
      throw new Error("subscriptions_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("subscriptions_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new SubscriptionClient({ fetch }));
    const invalid = await server.callTool("subscriptions_get", { subscriptionId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("subscriptions_get", { subscriptionId: SUBSCRIPTION });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("subscriptions_list_locations forwards the id and unknown tools fail", async () => {
    const payload = { value: [{ name: "westus" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const server = createMcpServer(new SubscriptionClient({ fetch }));
    const result = await server.callTool("subscriptions_list_locations", { subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/subscriptions/${SUBSCRIPTION}/locations`);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});

import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  API_VERSION,
  LOCATION_LIST,
  OPERATION_LIST,
  SUBSCRIPTION,
  SUBSCRIPTION_LIST,
  SUB_ID,
  TENANT_LIST,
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      "GET /providers/Microsoft.Resources/operations",
      "GET /subscriptions",
      "GET /subscriptions/{subscriptionId}",
      "GET /subscriptions/{subscriptionId}/locations",
      "GET /tenants",
    ]);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(5);
  });
});

describe("OrchidClient", () => {
  test("listSubscriptions hits the subscriptions path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(SUBSCRIPTION_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.listSubscriptions();
    expect(result).toEqual(SUBSCRIPTION_LIST);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe("/subscriptions");
    expect(calls[0]?.url.searchParams.get("api-version")).toBe(API_VERSION);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("getSubscription interpolates the subscription id into the path", async () => {
    const { fetch, calls } = mockFetch(() => json(SUBSCRIPTION));
    const client = new OrchidClient({ fetch });
    const result = await client.getSubscription(SUB_ID);
    expect(result.state).toBe("Enabled");
    expect(result.subscriptionPolicies?.spendingLimit).toBe("Off");
    expect(calls[0]?.url.pathname).toBe(`/subscriptions/${SUB_ID}`);
    expect(calls[0]?.method).toBe("GET");
  });

  test("listLocations returns typed geo-locations for a subscription", async () => {
    const { fetch, calls } = mockFetch(() => json(LOCATION_LIST));
    const client = createClient({ fetch });
    const result = await client.listLocations(SUB_ID);
    expect(result.value).toHaveLength(2);
    expect(result.value?.[0]?.name).toBe("westus");
    expect(calls[0]?.url.pathname).toBe(`/subscriptions/${SUB_ID}/locations`);
  });

  test("listOperations and listTenants read their provider paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.includes("Microsoft.Resources") ? json(OPERATION_LIST) : json(TENANT_LIST)
    );
    const client = new OrchidClient({ fetch });
    const operations = await client.listOperations();
    expect(operations.value?.[0]?.display?.provider).toBe("Microsoft.Resources");
    const tenants = await client.listTenants();
    expect(tenants.value?.[0]?.domains).toContain("contoso.com");
    expect(calls.map((call) => call.url.pathname)).toEqual([
      "/providers/Microsoft.Resources/operations",
      "/tenants",
    ]);
  });

  test("honours a per-call api-version override", async () => {
    const { fetch, calls } = mockFetch(() => json(SUBSCRIPTION));
    const client = new OrchidClient({ fetch, apiVersion: "2016-06-01" });
    await client.getSubscription(SUB_ID, { apiVersion: "2018-06-01" });
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2018-06-01");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(SUBSCRIPTION)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getSubscription(SUB_ID)).resolves.toEqual(SUBSCRIPTION);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listTenants().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "SubscriptionNotFound" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getSubscription(SUB_ID)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listSubscriptions()).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}", { subscriptionId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}", { subscriptionId: "a/b" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}", { subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftpClient.buildUrl("/tenants")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(TENANT_LIST));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.listTenants()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listTenants({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(SUBSCRIPTION));
    let refreshes = 0;
    const client = createClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.getSubscription(SUB_ID);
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

  test("subscriptions_list handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(SUBSCRIPTION_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "subscriptions_list");
    if (!tool) {
      throw new Error("subscriptions_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(SUBSCRIPTION_LIST));
  });

  test("subscriptions_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "SubscriptionNotFound" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("subscriptions_get", { subscriptionId: "../escape" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("subscriptions_get", { subscriptionId: SUB_ID });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("location, operations and tenants tools dispatch to the right endpoints", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/locations")) return json(LOCATION_LIST);
      if (url.pathname.includes("Microsoft.Resources")) return json(OPERATION_LIST);
      return json(TENANT_LIST);
    });
    const server = createMcpServer(new OrchidClient({ fetch }));
    const locations = await server.callTool("subscriptions_list_locations", { subscriptionId: SUB_ID });
    expect(locations.isError).toBeUndefined();
    const operations = await server.callTool("operations_list", {});
    expect(operations.isError).toBeUndefined();
    const tenants = await server.callTool("tenants_list", { apiVersion: API_VERSION });
    expect(tenants.isError).toBeUndefined();
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `/subscriptions/${SUB_ID}/locations`,
      "/providers/Microsoft.Resources/operations",
      "/tenants",
    ]);
    expect(calls[2]?.url.searchParams.get("api-version")).toBe(API_VERSION);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});

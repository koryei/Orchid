import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type SubscriptionUsage,
  type SubscriptionUsageListResult,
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

const listExample: SubscriptionUsageListResult = {
  value: [
    {
      id: "/subscriptions/00000000-1111-2222-3333-444444444444/providers/Microsoft.Sql/locations/Onebox/usages/ServerQuota",
      name: "ServerQuota",
      type: "Microsoft.Sql/locations/usages",
      properties: {
        currentValue: 1,
        displayName: "Regional Server Quota for West US",
        limit: 20,
        unit: "Count",
      },
    },
  ],
};

const usageExample: SubscriptionUsage = {
  id: "/subscriptions/00000000-1111-2222-3333-444444444444/providers/Microsoft.Sql/locations/Onebox/usages/ServerQuota",
  name: "ServerQuota",
  type: "Microsoft.Sql/locations/usages",
  properties: {
    currentValue: 1,
    displayName: "Regional Server Quota for West US",
    limit: 20,
    unit: "Count",
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Sql/locations/{locationName}/usages",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Sql/locations/{locationName}/usages/{usageName}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("subscriptionUsagesListByLocation hits the usages path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(listExample));
    const client = new OrchidClient({ fetch });
    const result = await client.subscriptionUsagesListByLocation({
      subscriptionId: "00000000-1111-2222-3333-444444444444",
      locationName: "WestUS",
    });
    expect(result).toEqual(listExample);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/00000000-1111-2222-3333-444444444444/providers/Microsoft.Sql/locations/WestUS/usages"
    );
    expect(url.searchParams.get("api-version")).toBe("2015-05-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("subscriptionUsagesGet encodes path params and honours apiVersion override", async () => {
    const { fetch, calls } = mockFetch(() => json(usageExample));
    const client = createClient({ fetch, baseUrl: "https://example.test/" });
    const result = await client.subscriptionUsagesGet(
      {
        subscriptionId: "sub/with slash",
        locationName: "West US",
        usageName: "ServerQuota",
      },
      { apiVersion: "2020-01-01" }
    );
    expect(result).toEqual(usageExample);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(
      "/subscriptions/sub%2Fwith%20slash/providers/Microsoft.Sql/locations/West%20US/usages/ServerQuota"
    );
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("merges custom headers into every request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({
      fetch,
      headers: { Authorization: "Bearer test-token", "x-ms-client-request-id": "abc" },
    });
    await client.subscriptionUsagesGet({
      subscriptionId: "s",
      locationName: "l",
      usageName: "u",
    });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
    expect(calls[0]?.headers.get("x-ms-client-request-id")).toBe("abc");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(listExample)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.subscriptionUsagesListByLocation({ subscriptionId: "s", locationName: "l" })
    ).resolves.toEqual(listExample);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .subscriptionUsagesListByLocation({ subscriptionId: "s", locationName: "l" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad subscription" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.subscriptionUsagesGet({ subscriptionId: "s", locationName: "l", usageName: "u" })
    ).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.subscriptionUsagesListByLocation({ subscriptionId: "s", locationName: "l" })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.subscriptionUsagesListByLocation(
        { subscriptionId: "s", locationName: "l" },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });

  test("rejects empty path params and unsupported base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/usages")).toThrow("Unsupported protocol");
    expect(() =>
      client.subscriptionUsagesGet({ subscriptionId: "s", locationName: "l", usageName: "" })
    ).toThrow("Missing required path parameter: usageName");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("subscription_usages_list_by_location handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(listExample));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "subscription_usages_list_by_location");
    if (!tool) {
      throw new Error("subscription_usages_list_by_location tool missing");
    }
    const result = await tool.handler({ subscriptionId: "s", locationName: "WestUS" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(listExample));
    expect(calls).toHaveLength(1);
  });

  test("subscription_usages_get handler validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "not found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("subscription_usages_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("subscription_usages_get", {
      subscriptionId: "s",
      locationName: "l",
      usageName: "u",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});

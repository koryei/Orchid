import { describe, expect, test } from "bun:test";
import {
  API_VERSION,
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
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

const SUBSCRIPTION_ID = "00000000-1111-2222-3333-444444444444";

const usageListPayload = {
  value: [
    {
      id: `/subscriptions/${SUBSCRIPTION_ID}/providers/Microsoft.Sql/locations/Onebox/usages/ServerQuota`,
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

const singleUsagePayload = {
  id: `/subscriptions/${SUBSCRIPTION_ID}/providers/Microsoft.Sql/locations/Onebox/usages/ServerQuota`,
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
  test("listByLocation builds the management URL with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(usageListPayload));
    const client = new OrchidClient({ fetch });
    const result = await client.listByLocation({
      subscriptionId: SUBSCRIPTION_ID,
      locationName: "WestUS",
    });
    expect(result.value?.[0]?.name).toBe("ServerQuota");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION_ID}/providers/Microsoft.Sql/locations/WestUS/usages`
    );
    expect(url.searchParams.get("api-version")).toBe(API_VERSION);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("get encodes path segments and forwards a custom api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(singleUsagePayload));
    const client = createClient({ fetch });
    const usage = await client.get({
      subscriptionId: SUBSCRIPTION_ID,
      locationName: "West US/1",
      usageName: "ServerQuota",
      apiVersion: "2019-06-01-preview",
    });
    expect(usage.properties?.limit).toBe(20);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION_ID}/providers/Microsoft.Sql/locations/West%20US%2F1/usages/ServerQuota`
    );
    expect(url.searchParams.get("api-version")).toBe("2019-06-01-preview");
  });

  test("sends the bearer token and merges extra headers", async () => {
    const { fetch, calls } = mockFetch(() => json(usageListPayload));
    const client = new OrchidClient({ fetch, token: "abc123", headers: { "X-Trace": "t-1" } });
    await client.listByLocation({ subscriptionId: SUBSCRIPTION_ID, locationName: "WestUS" });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer abc123");
    expect(calls[0]?.headers.get("X-Trace")).toBe("t-1");
  });

  test("honours a custom baseUrl", async () => {
    const { fetch, calls } = mockFetch(() => json(usageListPayload));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/arm/" });
    await client.listByLocation({ subscriptionId: SUBSCRIPTION_ID, locationName: "WestUS" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname.startsWith("/arm/subscriptions/")).toBe(true);
  });

  test("rejects missing required path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(usageListPayload));
    const client = new OrchidClient({ fetch });
    await expect(
      client.listByLocation({ subscriptionId: "", locationName: "WestUS" })
    ).rejects.toThrow("Missing required path parameter: subscriptionId");
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(usageListPayload)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listByLocation({
      subscriptionId: SUBSCRIPTION_ID,
      locationName: "WestUS",
    });
    expect(result.value).toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .get({ subscriptionId: SUBSCRIPTION_ID, locationName: "WestUS", usageName: "ServerQuota" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 400, message: "bad" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.listByLocation({ subscriptionId: SUBSCRIPTION_ID, locationName: "bad" })
    ).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.listByLocation({ subscriptionId: SUBSCRIPTION_ID, locationName: "WestUS" })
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
      client.listByLocation(
        { subscriptionId: SUBSCRIPTION_ID, locationName: "WestUS" },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(usageListPayload));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(
      client.listByLocation({ subscriptionId: SUBSCRIPTION_ID, locationName: "WestUS" })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Sql/locations/{locationName}/usages",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Sql/locations/{locationName}/usages/{usageName}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("subscription_usages_list_by_location handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(usageListPayload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "subscription_usages_list_by_location");
    if (!tool) {
      throw new Error("subscription_usages_list_by_location tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION_ID, locationName: "WestUS" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(usageListPayload));
    expect(calls).toHaveLength(1);
  });

  test("subscription_usages_get handler validates input and forwards usageName", async () => {
    const { fetch, calls } = mockFetch(() => json(singleUsagePayload));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("subscription_usages_get", { usageName: 5 });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("subscription_usages_get", {
      subscriptionId: SUBSCRIPTION_ID,
      locationName: "WestUS",
      usageName: "ServerQuota",
    });
    expect(ok.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith("/usages/ServerQuota")).toBe(true);
  });

  test("list_by_location handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: 500, message: "boom" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("subscription_usages_list_by_location", {
      subscriptionId: SUBSCRIPTION_ID,
      locationName: "WestUS",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});

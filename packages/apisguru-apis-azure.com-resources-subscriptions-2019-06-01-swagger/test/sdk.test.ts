import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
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

const SUBSCRIPTIONS: SubscriptionListResult = {
  nextLink: "https://management.azure.com/subscriptions?api-version=2019-06-01&$skiptoken=1",
  value: [
    {
      authorizationSource: "RoleBased",
      displayName: "Example Subscription",
      id: "/subscriptions/291bba3f-e0a5-47bc-a099-3bdcb2a50a05",
      state: "Enabled",
      subscriptionId: "291bba3f-e0a5-47bc-a099-3bdcb2a50a05",
      tenantId: "31c75423-32d6-4322-88b7-c478bdde4858",
    },
  ],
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
  test("subscriptionsList decodes the paged payload and sends api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(SUBSCRIPTIONS));
    const client = new OrchidClient({ fetch });
    const result = await client.subscriptionsList();
    expect(result).toEqual(SUBSCRIPTIONS);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions");
    expect(url.searchParams.get("api-version")).toBe("2019-06-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("subscriptionsGet encodes the subscription id into the path", async () => {
    const { fetch, calls } = mockFetch(() => json({ subscriptionId: "abc", state: "Enabled" }));
    const client = createClient({ fetch, accessToken: "token-value" });
    const result = await client.subscriptionsGet({ subscriptionId: "291bba3f-e0a5-47bc-a099-3bdcb2a50a05" });
    expect(result.subscriptionId).toBe("abc");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/291bba3f-e0a5-47bc-a099-3bdcb2a50a05");
    expect(url.searchParams.get("api-version")).toBe("2019-06-01");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("subscriptionsListLocations and tenantsList and operationsList hit their paths", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/locations")) {
        return json({ value: [{ name: "westus", displayName: "West US" }] });
      }
      if (url.pathname === "/tenants") {
        return json({ nextLink: "", value: [{ tenantId: "t1" }] });
      }
      return json({ value: [{ name: "Microsoft.Resources/subscriptions/read" }] });
    });
    const client = new OrchidClient({ fetch, apiVersion: "2019-06-01" });
    const locations = await client.subscriptionsListLocations({ subscriptionId: "sub-1" });
    const tenants = await client.tenantsList();
    const operations = await client.operationsList();
    expect(locations.value?.[0]?.name).toBe("westus");
    expect(tenants.value?.[0]?.tenantId).toBe("t1");
    expect(operations.value?.[0]?.name).toBe("Microsoft.Resources/subscriptions/read");
    expect(calls.map((c) => new URL(c.url).pathname)).toEqual([
      "/subscriptions/sub-1/locations",
      "/tenants",
      "/providers/Microsoft.Resources/operations",
    ]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ nextLink: "", value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.tenantsList()).resolves.toEqual({ nextLink: "", value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.subscriptionsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.operationsList()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.tenantsList()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.subscriptionsList({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects cross-origin base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
  });

  test("rejects path traversal in the subscription id", () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.subscriptionsGet({ subscriptionId: "../tenants" })).toThrow("Invalid path segment");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "value\r\nInjected: 1" } });
    await expect(client.tenantsList()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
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
    const { fetch } = mockFetch(() => json({ nextLink: "", value: [{ tenantId: "t1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "tenants_list");
    if (!tool) {
      throw new Error("tenants_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"nextLink":"","value":[{"tenantId":"t1"}]}');
  });

  test("subscriptions_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("subscriptions_get", {});
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("subscriptions_get", { subscriptionId: "sub-1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });
});

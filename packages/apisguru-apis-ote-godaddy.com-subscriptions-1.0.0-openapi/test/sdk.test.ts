import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Subscription,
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
    calls.push({
      url: url.toString(),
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

const subscription: Subscription = {
  subscriptionId: "sub-1",
  status: "ACTIVE",
  createdAt: "2024-01-01T00:00:00Z",
  renewable: true,
  upgradeable: false,
  priceLocked: true,
  renewAuto: true,
  product: {
    pfid: 1,
    label: "Managed WordPress",
    renewalPfid: 2,
    renewalPeriod: 1,
    renewalPeriodUnit: "YEAR",
    productGroupKey: "hosting",
    supportBillOn: true,
    namespace: "hosting",
  },
  billing: { commitment: "PAID", renewAt: "2025-01-01T00:00:00Z", status: "CURRENT" },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /v1/subscriptions",
      "GET /v1/subscriptions/productGroups",
      "GET /v1/subscriptions/{subscriptionId}",
      "DELETE /v1/subscriptions/{subscriptionId}",
      "PATCH /v1/subscriptions/{subscriptionId}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("list forwards paging, filters and shopper headers", async () => {
    const payload = {
      subscriptions: [subscription],
      pagination: { total: 1, first: "/v1/subscriptions?offset=0" },
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch, accessToken: "jwt-token" });
    const result = await client.list({
      shopperId: "shopper-1",
      limit: 10,
      offset: 0,
      sort: "-expiresAt",
      productGroupKeys: ["hosting", "domains"],
      includes: ["addons"],
    });
    expect(result).toEqual(payload);
    const call = calls[0];
    if (!call) {
      throw new Error("no request recorded");
    }
    expect(call.method).toBe("GET");
    const url = new URL(call.url);
    expect(url.origin).toBe("https://api.ote-godaddy.com");
    expect(url.pathname).toBe("/v1/subscriptions");
    expect(url.searchParams.get("limit")).toBe("10");
    expect(url.searchParams.get("offset")).toBe("0");
    expect(url.searchParams.get("sort")).toBe("-expiresAt");
    expect(url.searchParams.get("productGroupKeys")).toBe("hosting,domains");
    expect(url.searchParams.get("includes")).toBe("addons");
    expect(call.headers.get("X-Shopper-Id")).toBe("shopper-1");
    expect(call.headers.get("Authorization")).toBe("Bearer jwt-token");
    expect(call.headers.get("Accept")).toBe("application/json");
  });

  test("productGroups hits the productGroups path with the market header", async () => {
    const groups = [{ productGroupKey: "hosting", subscriptionCount: 3 }];
    const { fetch, calls } = mockFetch(() => json(groups));
    const client = new OrchidClient({ fetch, marketId: "en-GB" });
    await expect(client.productGroups()).resolves.toEqual(groups);
    const call = calls[0];
    if (!call) {
      throw new Error("no request recorded");
    }
    expect(new URL(call.url).pathname).toBe("/v1/subscriptions/productGroups");
    expect(call.headers.get("X-Market-Id")).toBe("en-GB");
  });

  test("get encodes the subscription id path segment", async () => {
    const { fetch, calls } = mockFetch(() => json(subscription));
    const client = new OrchidClient({ fetch });
    const result = await client.get("sub/1 x");
    expect(result.subscriptionId).toBe("sub-1");
    const call = calls[0];
    if (!call) {
      throw new Error("no request recorded");
    }
    expect(new URL(call.url).pathname).toBe("/v1/subscriptions/sub%2F1%20x");
  });

  test("cancel issues DELETE and tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.cancel("sub-1")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/subscriptions/sub-1");
  });

  test("update sends a JSON PATCH body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await client.update("sub-1", { renewAuto: false, paymentProfileId: 42 });
    const call = calls[0];
    if (!call) {
      throw new Error("no request recorded");
    }
    expect(call.method).toBe("PATCH");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ renewAuto: false, paymentProfileId: 42 });
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "TOO_MANY", retryAfterSec: 0 }, 429, { "Retry-After": "0" }) : json([])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.productGroups()).resolves.toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "SERVER_ERROR" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.get("sub-1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "SERVER_ERROR" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NOT_FOUND" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.get("missing")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.productGroups()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.list({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("builds same-origin URLs and rejects CRLF header injection", async () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/v1/subscriptions")).not.toThrow();
    const { fetch } = mockFetch(() => json([]));
    const injected = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nb" }, maxRetries: 0 });
    await expect(injected.productGroups()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "GET /v1/subscriptions",
      "GET /v1/subscriptions/productGroups",
      "GET /v1/subscriptions/{subscriptionId}",
      "DELETE /v1/subscriptions/{subscriptionId}",
      "PATCH /v1/subscriptions/{subscriptionId}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_subscription handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(subscription));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_subscription");
    if (!tool) {
      throw new Error("get_subscription tool missing");
    }
    const result = await tool.handler({ subscriptionId: "sub-1" });
    expect(result.isError).toBeUndefined();
    const text = result.content[0]?.text ?? "{}";
    expect((JSON.parse(text) as { subscriptionId: string }).subscriptionId).toBe("sub-1");
  });

  test("list_subscriptions validates its input against the strict schema", async () => {
    const { fetch } = mockFetch(() => json({ subscriptions: [], pagination: {} }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("list_subscriptions", { limit: 5000 });
    expect(invalid.isError).toBe(true);
    const valid = await server.callTool("list_subscriptions", { limit: 5, includes: ["relations"] });
    expect(valid.isError).toBeUndefined();
  });

  test("cancel_subscription reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() =>
      json({ code: "NOT_FOUND", message: "Subscription not found" }, 404)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("cancel_subscription", { subscriptionId: "sub-404" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("update_subscription patches only supplied fields", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("update_subscription", {
      subscriptionId: "sub-1",
      renewAuto: true,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ renewAuto: true });
    expect(calls[0]?.method).toBe("PATCH");
  });

  test("unknown tools return an error result", async () => {
    const { fetch } = mockFetch(() => json([]));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });
});

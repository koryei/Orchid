import { describe, expect, test } from "bun:test";
import {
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

const ROOT = "https://www.googleapis.com/androidpublisher/v1.1/applications";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /{packageName}/inapp/{productId}/purchases/{token}",
      "GET /{packageName}/subscriptions/{subscriptionId}/purchases/{token}",
      "POST /{packageName}/subscriptions/{subscriptionId}/purchases/{token}/cancel",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.startsWith("androidpublisher."))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getInappPurchase hits the inapp purchase path and decodes the payload", async () => {
    const purchase = {
      kind: "androidpublisher#inappPurchase",
      purchaseState: 0,
      consumptionState: 1,
      orderId: "GPA.1234",
    };
    const { fetch, calls } = mockFetch(() => json(purchase));
    const client = new OrchidClient({ fetch, accessToken: "token-abc" });
    const result = await client.getInappPurchase({
      packageName: "com.example.app",
      productId: "sku1",
      token: "purchase-token",
    });
    expect(result).toEqual(purchase);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(`${ROOT}/com.example.app/inapp/sku1/purchases/purchase-token`);
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
  });

  test("getSubscriptionPurchase forwards Google query parameters and the API key", async () => {
    const subscription = { autoRenewing: true, validUntilTimestampMsec: "1700000000000" };
    const { fetch, calls } = mockFetch(() => json(subscription));
    const client = createClient({ fetch, apiKey: "client-key" });
    const result = await client.getSubscriptionPurchase({
      packageName: "com.example.app",
      subscriptionId: "monthly001",
      token: "sub-token",
      fields: "autoRenewing",
      quotaUser: "user-1",
      prettyPrint: true,
    });
    expect(result).toEqual(subscription);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/androidpublisher/v1.1/applications/com.example.app/subscriptions/monthly001/purchases/sub-token"
    );
    expect(url.searchParams.get("key")).toBe("client-key");
    expect(url.searchParams.get("fields")).toBe("autoRenewing");
    expect(url.searchParams.get("quotaUser")).toBe("user-1");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
  });

  test("cancelSubscriptionPurchase posts to the cancel path and tolerates an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    await expect(
      client.cancelSubscriptionPurchase({
        packageName: "com.example.app",
        subscriptionId: "monthly001",
        token: "sub-token",
      })
    ).resolves.toBeUndefined();
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(
      "https://example.test/api/com.example.app/subscriptions/monthly001/purchases/sub-token/cancel"
    );
  });

  test("encodes path parameters so traversal and separator characters stay inert", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.getInappPurchase({
      packageName: "../admin",
      productId: "sku/../1",
      token: "a b?c#d",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://www.googleapis.com");
    expect(url.pathname).toBe(
      "/androidpublisher/v1.1/applications/..%2Fadmin/inapp/sku%2F..%2F1/purchases/a%20b%3Fc%23d"
    );
    expect(url.search).toBe("");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate" }, 429, { "Retry-After": "0" }) : json({ autoRenewing: true })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.getSubscriptionPurchase({
        packageName: "com.example.app",
        subscriptionId: "monthly001",
        token: "sub-token",
      })
    ).resolves.toEqual({ autoRenewing: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .getInappPurchase({ packageName: "com.example.app", productId: "sku1", token: "t" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "bad token" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.cancelSubscriptionPurchase({
        packageName: "com.example.app",
        subscriptionId: "monthly001",
        token: "sub-token",
      })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.getInappPurchase({ packageName: "com.example.app", productId: "sku1", token: "t" })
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
      client.getSubscriptionPurchase(
        { packageName: "com.example.app", subscriptionId: "monthly001", token: "t" },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and missing path parameters", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/x")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json({}));
    await expect(
      new OrchidClient({ fetch }).getInappPurchase({ packageName: "", productId: "sku1", token: "t" })
    ).rejects.toThrow("Missing required path parameter: packageName");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /{packageName}/inapp/{productId}/purchases/{token}",
      "GET /{packageName}/subscriptions/{subscriptionId}/purchases/{token}",
      "POST /{packageName}/subscriptions/{subscriptionId}/purchases/{token}/cancel",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("inapppurchases_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ orderId: "GPA.1" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "inapppurchases_get");
    if (!tool) {
      throw new Error("inapppurchases_get tool missing");
    }
    const result = await tool.handler({
      packageName: "com.example.app",
      productId: "sku1",
      token: "t",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"orderId\":\"GPA.1\"}");
    expect(calls).toHaveLength(1);
  });

  test("purchases_cancel validates input and cancels the subscription", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("purchases_cancel", { packageName: "com.example.app" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("purchases_cancel", {
      packageName: "com.example.app",
      subscriptionId: "monthly001",
      token: "t",
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe("cancelled");
    expect(calls[0]?.method).toBe("POST");
  });

  test("purchases_get reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "bad token" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("purchases_get", {
      packageName: "com.example.app",
      subscriptionId: "monthly001",
      token: "t",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });
});

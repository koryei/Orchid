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

const PURCHASE = {
  kind: "androidpublisher#subscriptionPurchase",
  autoRenewing: true,
  initiationTimestampMsec: "1600000000000",
  validUntilTimestampMsec: "1700000000000",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /{packageName}/subscriptions/{subscriptionId}/purchases/{token}",
      "POST /{packageName}/subscriptions/{subscriptionId}/purchases/{token}/cancel",
    ]);
    expect(SDK_ENDPOINTS.map((e) => e.operationId)).toEqual([
      "androidpublisher.purchases.get",
      "androidpublisher.purchases.cancel",
    ]);
  });
});

describe("OrchidClient", () => {
  test("getSubscriptionPurchase expands path params and decodes the resource", async () => {
    const { fetch, calls } = mockFetch(() => json(PURCHASE));
    const client = new OrchidClient({ fetch });
    const result = await client.getSubscriptionPurchase({
      packageName: "com.some.thing",
      subscriptionId: "monthly001",
      token: "tok-1",
    });
    expect(result).toEqual(PURCHASE);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      "https://www.googleapis.com/androidpublisher/v1/applications/com.some.thing/subscriptions/monthly001/purchases/tok-1"
    );
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("forwards common query parameters and the API key", async () => {
    const { fetch, calls } = mockFetch(() => json(PURCHASE));
    const client = createClient({ fetch, apiKey: "client-key" });
    await client.getSubscriptionPurchase({
      packageName: "com.some.thing",
      subscriptionId: "monthly001",
      token: "tok-1",
      quotaUser: "user-1",
      prettyPrint: false,
      fields: "autoRenewing",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("key")).toBe("client-key");
    expect(url.searchParams.get("quotaUser")).toBe("user-1");
    expect(url.searchParams.get("prettyPrint")).toBe("false");
    expect(url.searchParams.get("fields")).toBe("autoRenewing");
  });

  test("sends a bearer token when an access token is configured", async () => {
    const { fetch, calls } = mockFetch(() => json(PURCHASE));
    const client = new OrchidClient({ fetch, accessToken: "ya29.token" });
    await client.getSubscriptionPurchase({
      packageName: "p",
      subscriptionId: "s",
      token: "t",
    });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer ya29.token");
  });

  test("cancelSubscriptionPurchase issues a POST to the cancel path", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.cancelSubscriptionPurchase({
        packageName: "com.some.thing",
        subscriptionId: "monthly001",
        token: "tok-1",
      })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/androidpublisher/v1/applications/com.some.thing/subscriptions/monthly001/purchases/tok-1/cancel"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(PURCHASE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.getSubscriptionPurchase({ packageName: "p", subscriptionId: "s", token: "t" })
    ).resolves.toEqual(PURCHASE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .getSubscriptionPurchase({ packageName: "p", subscriptionId: "s", token: "t" })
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
      client.getSubscriptionPurchase({ packageName: "p", subscriptionId: "s", token: "t" })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.getSubscriptionPurchase({ packageName: "p", subscriptionId: "s", token: "t" })
    ).rejects.toThrow("Malformed JSON response");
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
      client.getSubscriptionPurchase(
        { packageName: "p", subscriptionId: "s", token: "t" },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });

  test("blocks path traversal and cross-origin base URLs", () => {
    const client = new OrchidClient({ baseUrl: "https://example.test/api" });
    expect(() =>
      client.buildUrl("/x", {})
    ).not.toThrow();
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    return expect(
      client.getSubscriptionPurchase({
        packageName: "../secret",
        subscriptionId: "s",
        token: "t",
      })
    ).rejects.toThrow("Invalid path parameter: packageName");
  });
});

describe("MCP server", () => {
  test("exposes one strict-schema tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "GET /{packageName}/subscriptions/{subscriptionId}/purchases/{token}",
      "POST /{packageName}/subscriptions/{subscriptionId}/purchases/{token}/cancel",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("purchases_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(PURCHASE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "purchases_get");
    if (!tool) {
      throw new Error("purchases_get tool missing");
    }
    const result = await tool.handler({
      packageName: "com.some.thing",
      subscriptionId: "monthly001",
      token: "tok-1",
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(PURCHASE);
  });

  test("purchases_cancel handler executes and reports success", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("purchases_cancel", {
      packageName: "com.some.thing",
      subscriptionId: "monthly001",
      token: "tok-1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"ok\":true}");
    expect(calls[0]?.method).toBe("POST");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "bad token" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("purchases_get", { packageName: "p" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("purchases_get", {
      packageName: "p",
      subscriptionId: "s",
      token: "t",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});

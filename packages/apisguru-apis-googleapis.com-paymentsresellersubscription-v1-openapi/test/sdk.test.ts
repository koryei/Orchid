import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

const SUB_NAME = "partners/partner1/subscriptions/sub1";
const PARTNER = "partners/partner1";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /v1/{name}",
      "POST /v1/{name}:cancel",
      "POST /v1/{name}:entitle",
      "POST /v1/{name}:extend",
      "POST /v1/{name}:undoCancel",
      "GET /v1/{parent}/products",
      "GET /v1/{parent}/promotions",
      "POST /v1/{parent}/promotions:findEligible",
      "POST /v1/{parent}/subscriptions",
      "POST /v1/{parent}/subscriptions:provision",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.startsWith("paymentsresellersubscription."))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getSubscription hits GET /v1/{name} with the resource name and decodes JSON", async () => {
    const subscription = { name: SUB_NAME, state: "STATE_ACTIVE" };
    const { fetch, calls } = mockFetch(() => json(subscription));
    const client = new OrchidClient({ fetch, accessToken: "tok" });
    const result = await client.getSubscription(SUB_NAME, { prettyPrint: true });
    expect(result).toEqual(subscription as never);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://paymentsresellersubscription.googleapis.com");
    expect(url.pathname).toBe(`/v1/${SUB_NAME}`);
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok");
  });

  test("cancelSubscription posts the JSON body to /v1/{name}:cancel", async () => {
    const { fetch, calls } = mockFetch(() => json({ subscription: { name: SUB_NAME } }));
    const client = createClient({ fetch, apiKey: "k-1" });
    const result = await client.cancelSubscription(SUB_NAME, {
      cancelImmediately: true,
      cancellationReason: "CANCELLATION_REASON_REMORSE",
    });
    expect(result.subscription?.name).toBe(SUB_NAME);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/v1/${SUB_NAME}:cancel`);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("key")).toBe("k-1");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      cancelImmediately: true,
      cancellationReason: "CANCELLATION_REASON_REMORSE",
    });
  });

  test("entitleSubscription and undoCancelSubscription address the custom verbs", async () => {
    const { fetch, calls } = mockFetch(() => json({ subscription: { name: SUB_NAME } }));
    const client = new OrchidClient({ fetch });
    await client.entitleSubscription(SUB_NAME, { lineItemEntitlementDetails: [{ lineItemIndex: 0 }] });
    await client.undoCancelSubscription(SUB_NAME);
    expect(calls.map((c) => new URL(c.url).pathname)).toEqual([
      `/v1/${SUB_NAME}:entitle`,
      `/v1/${SUB_NAME}:undoCancel`,
    ]);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      lineItemEntitlementDetails: [{ lineItemIndex: 0 }],
    });
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({});
  });

  test("extendSubscription sends requestId and extension duration", async () => {
    const { fetch, calls } = mockFetch(() => json({ cycleEndTime: "2024-01-31T17:28:54.564Z" }));
    const client = new OrchidClient({ fetch });
    const res = await client.extendSubscription(SUB_NAME, {
      requestId: "req-1",
      extension: { partnerUserToken: "user-1", duration: { count: 1, unit: "MONTH" } },
    });
    expect(res.cycleEndTime).toBe("2024-01-31T17:28:54.564Z");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      requestId: "req-1",
      extension: { partnerUserToken: "user-1", duration: { count: 1, unit: "MONTH" } },
    });
  });

  test("listProducts and listPromotions forward pagination query params", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ products: [{ name: `${PARTNER}/products/p1` }] }) : json({ promotions: [] })
    );
    const client = new OrchidClient({ fetch });
    const products = await client.listProducts(PARTNER, { pageSize: 25, pageToken: "t-1", filter: "regionCodes:US" });
    const promotions = await client.listPromotions(PARTNER, { pageSize: 5 });
    expect(products.products?.[0]?.name).toBe(`${PARTNER}/products/p1`);
    expect(promotions.promotions).toEqual([]);
    const first = new URL(calls[0]?.url ?? "");
    expect(first.pathname).toBe(`/v1/${PARTNER}/products`);
    expect(first.searchParams.get("pageSize")).toBe("25");
    expect(first.searchParams.get("pageToken")).toBe("t-1");
    expect(first.searchParams.get("filter")).toBe("regionCodes:US");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`/v1/${PARTNER}/promotions`);
  });

  test("createSubscription and provisionSubscription pass subscriptionId", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: SUB_NAME }));
    const client = new OrchidClient({ fetch });
    await client.createSubscription(PARTNER, { partnerUserToken: "user-1" }, { subscriptionId: "sub1" });
    await client.provisionSubscription(PARTNER, { partnerUserToken: "user-2" }, { subscriptionId: "sub2" });
    expect(calls.map((c) => new URL(c.url).pathname)).toEqual([
      `/v1/${PARTNER}/subscriptions`,
      `/v1/${PARTNER}/subscriptions:provision`,
    ]);
    expect(calls.map((c) => new URL(c.url).searchParams.get("subscriptionId"))).toEqual(["sub1", "sub2"]);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ partnerUserToken: "user-1" });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ name: SUB_NAME })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getSubscription(SUB_NAME)).resolves.toEqual({ name: SUB_NAME } as never);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listProducts(PARTNER).catch((err: unknown) => err);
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
    await expect(client.getSubscription(SUB_NAME)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listPromotions(PARTNER)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getSubscription(SUB_NAME, {}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and path traversal segments", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/partners")).toThrow("Unsupported protocol");
    const safe = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => safe.getSubscription("partners/../admin")).toThrow("Unsafe path segment");
    expect(() => safe.getSubscription("")).toThrow("Missing required path parameter");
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

  test("subscriptions_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ name: SUB_NAME, state: "STATE_ACTIVE" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "subscriptions_get");
    if (!tool) {
      throw new Error("subscriptions_get tool missing");
    }
    const result = await tool.handler({ name: SUB_NAME });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ name: SUB_NAME, state: "STATE_ACTIVE" });
  });

  test("subscriptions_cancel handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("subscriptions_cancel", { name: SUB_NAME, cancellationReason: "NOPE" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("subscriptions_cancel", { name: SUB_NAME, cancelImmediately: true });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("products_list and promotions_find_eligible handlers reach the right paths", async () => {
    const seen: string[] = [];
    const { fetch } = mockFetch((url) => {
      seen.push(`${url.pathname}`);
      return json({});
    });
    const server = createMcpServer(new OrchidClient({ fetch }));
    const products = await server.callTool("products_list", { parent: PARTNER, pageSize: 10 });
    const eligible = await server.callTool("promotions_find_eligible", { parent: PARTNER, filter: "regionCodes:US" });
    expect(products.isError).toBeUndefined();
    expect(eligible.isError).toBeUndefined();
    expect(seen).toEqual([`/v1/${PARTNER}/products`, `/v1/${PARTNER}/promotions:findEligible`]);
  });

  test("unknown tools return an error result and listTools covers every tool", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
  });
});

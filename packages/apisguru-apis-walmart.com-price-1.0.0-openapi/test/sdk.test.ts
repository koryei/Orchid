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
  body: BodyInit | null | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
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
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /v3/cppreference",
      "POST /v3/feeds",
      "PUT /v3/price",
      "GET /v3/repricer/strategies",
      "POST /v3/repricer/strategy",
      "DELETE /v3/repricer/strategy/{strategyCollectionId}",
      "PUT /v3/repricer/strategy/{strategyCollectionId}",
      "POST /v3/repricerFeeds",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getStrategies performs a GET with Walmart auth headers and no body", async () => {
    const payload = { strategyCollections: [{ strategyCollectionId: "abc", enabled: true }], totalElements: 1 };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, accessToken: "token-1", channelType: "CHANNEL", correlationId: "corr-1" });
    const result = await client.getStrategies();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://marketplace.walmartapis.com/v3/repricer/strategies");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("WM_SEC.ACCESS_TOKEN")).toBe("token-1");
    expect(calls[0]?.headers.get("WM_QOS.CORRELATION_ID")).toBe("corr-1");
    expect(calls[0]?.headers.get("WM_CONSUMER.CHANNEL.TYPE")).toBe("CHANNEL");
    expect(calls[0]?.headers.get("WM_SVC.NAME")).toBe("Walmart Marketplace");
    expect(calls[0]?.body).toBeUndefined();
  });

  test("updatePrice serialises the JSON body on PUT /v3/price", async () => {
    const { fetch, calls } = mockFetch(() => json({ sku: "97964_KFTest", mart: "WALMART_US", message: "updated" }));
    const client = createClient({ fetch, baseUrl: "https://example.test/api/" });
    const body = {
      sku: "97964_KFTest",
      pricing: [{ currentPrice: { amount: 10, currency: "USD" as const }, currentPriceType: "BASE" as const }],
    };
    const result = await client.updatePrice(body);
    expect(result.sku).toBe("97964_KFTest");
    expect(result.mart).toBe("WALMART_US");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/v3/price");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual(body);
  });

  test("optCapProgramInPrice posts the CAP opt-in document", async () => {
    const { fetch, calls } = mockFetch(() => json({ martId: "WALMART_US", statusInfo: { subsidyEnrolled: true } }));
    const client = new OrchidClient({ fetch });
    const result = await client.optCapProgramInPrice({ subsidyEnrolled: true, subsidyPreference: false });
    expect(result.martId).toBe("WALMART_US");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ subsidyEnrolled: true, subsidyPreference: false });
    expect(calls[0]?.method).toBe("POST");
  });

  test("priceBulkUploads sends the feed as multipart form data with the feedType query", async () => {
    const { fetch, calls } = mockFetch(() => json({ feedId: "14066B6642344B76A8B77AC094F8C63B@AVMBAgA" }));
    const client = new OrchidClient({ fetch });
    const result = await client.priceBulkUploads({ feedType: "price", file: "<PriceFeed/>", fileName: "feed.xml" });
    expect(result.feedId).toBe("14066B6642344B76A8B77AC094F8C63B@AVMBAgA");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v3/feeds");
    expect(url.searchParams.get("feedType")).toBe("price");
    expect(calls[0]?.body instanceof FormData).toBe(true);
    const form = calls[0]?.body as FormData;
    expect(form.get("file") instanceof Blob).toBe(true);
  });

  test("deleteStrategy encodes the path parameter and tolerates an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch });
    const result = await client.deleteStrategy("41678999-a088-4fd8-9eb4-55f8d8ed4ac8");
    expect(result).toBeUndefined();
    expect(calls[0]?.url).toBe(
      "https://marketplace.walmartapis.com/v3/repricer/strategy/41678999-a088-4fd8-9eb4-55f8d8ed4ac8"
    );
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("rejects path parameters containing traversal sequences", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteStrategy("../secrets")).rejects.toThrow("Invalid path parameter");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ feedId: "ok" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getRepricerFeed({ ItemFeedHeader: { mart: "WALMART_US" } })).resolves.toEqual({ feedId: "ok" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getStrategies().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad token" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.createStrategy({ enabled: true })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getStrategies({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/v3/price")).toThrow(
      "Unsupported protocol"
    );
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nb" }, maxRetries: 0 });
    await expect(client.getStrategies()).rejects.toThrow("Invalid CRLF sequence");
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

  test("get_strategies handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ strategyCollections: [], totalElements: 0 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_strategies");
    if (!tool) {
      throw new Error("get_strategies tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"strategyCollections\":[],\"totalElements\":0}");
  });

  test("update_price handler validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad token" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("update_price", { sku: "abc", pricing: [] });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("update_price", {
      sku: "abc",
      pricing: [{ currentPrice: { amount: 1, currency: "USD" }, currentPriceType: "BASE" }],
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("delete_strategy and update_strategy route the path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "deleted", strategyCollectionId: "id-1" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const deleted = await server.callTool("delete_strategy", { strategyCollectionId: "id-1" });
    expect(deleted.isError).toBeUndefined();
    const updated = await server.callTool("update_strategy", { strategyCollectionId: "id-1", enabled: false });
    expect(updated.isError).toBeUndefined();
    expect(calls.map((c) => `${c.method} ${new URL(c.url).pathname}`)).toEqual([
      "DELETE /v3/repricer/strategy/id-1",
      "PUT /v3/repricer/strategy/id-1",
    ]);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});

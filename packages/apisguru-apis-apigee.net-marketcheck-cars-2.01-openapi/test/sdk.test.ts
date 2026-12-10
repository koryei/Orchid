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

const BASE = "https://marketcheck-prod.apigee.net/v2";

describe("SDK endpoint manifest", () => {
  test("covers all 71 OpenAPI operations with unique keys", () => {
    expect(SDK_ENDPOINTS).toHaveLength(71);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(71);
    expect(keys).toContain("GET /search/car/active");
    expect(keys).toContain("POST /search/car/active/rank");
    expect(keys).toContain("POST /client/configure/set");
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("searchActiveCars forwards filters and the API key", async () => {
    const { fetch, calls } = mockFetch(() => json({ num_found: 1, listings: [{ id: "1", vin: "VIN1234567890123" }] }));
    const client = createClient({ fetch, apiKey: "client-key" });
    const page = await client.searchActiveCars({ make: "ford", model: "f-150", rows: 5, start: 0 });
    expect(page.num_found).toBe(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin + url.pathname).toBe(`${BASE}/search/car/active`);
    expect(url.searchParams.get("make")).toBe("ford");
    expect(url.searchParams.get("model")).toBe("f-150");
    expect(url.searchParams.get("rows")).toBe("5");
    expect(url.searchParams.get("api_key")).toBe("client-key");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("path parameters are substituted and hostile ones rejected", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "42", vin: "1FTFW1EF3EKE57182" }));
    const client = new OrchidClient({ fetch });
    const listing = await client.getListing(42);
    expect(listing.id).toBe("42");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/listing/car/42");
    const entry = SDK_ENDPOINTS.find((e) => e.operationId === "getListing");
    expect(entry?.path).toBe("/listing/car/{id}");
    await expect(client.getCarHistory("bad/vin")).rejects.toThrow("Invalid path parameter");
    await expect(client.getCarHistory("..")).rejects.toThrow("Invalid path parameter");
  });

  test("POST operations send a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ num_ranked: 1, ranked_listings: [] }));
    const client = new OrchidClient({ fetch });
    const ranked = await client.rankCar({ listing_ids: ["a", "b"] });
    expect(ranked.num_ranked).toBe(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ listing_ids: ["a", "b"] });
  });

  test("setClientFilters posts a multipart form", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch });
    await client.setClientFilters("US", "rule_type,field\n");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("country")).toBe("US");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body instanceof FormData).toBe(true);
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ num_found: 0 })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.searchActiveCars()).resolves.toEqual({ num_found: 0 });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getDailyStats().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getPopularCars("used")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getSalesCount()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.decode("1FTFW1EF3EKE57182", { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http protocols and CRLF header injection", async () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/stats/car")).toThrow(
      "Unsupported protocol"
    );
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nb" } });
    await expect(client.getDailyStats()).rejects.toThrow("CRLF");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(71);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(71);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("search_active_cars handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ num_found: 2, listings: [{ id: "1" }, { id: "2" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const found = tools.find((entry) => entry.name === "search_active_cars");
    if (!found) {
      throw new Error("search_active_cars tool missing");
    }
    const result = await found.handler({ make: "honda" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(String(result.content[0]?.text))).toEqual({
      num_found: 2,
      listings: [{ id: "1" }, { id: "2" }],
    });
  });

  test("get_listing handler requires a path id and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "not found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_listing", {});
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_listing", { id: "abc" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(71);
  });
});

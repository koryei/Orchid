import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

const dealItemsResponse = {
  href: "/buy/deal/v1/deal_item?limit=2",
  limit: 2,
  offset: 0,
  total: 2,
  dealItems: [
    {
      itemId: "v1|100|0",
      title: "Refurbished laptop",
      categoryId: "177",
      commissionable: true,
      dealWebUrl: "https://www.ebay.com/deals/100",
      price: { value: "299.99", currency: "USD" },
      marketingPrice: { originalPrice: { value: "499.99", currency: "USD" }, discountPercentage: "40" },
      image: { imageUrl: "https://i.ebayimg.com/100.jpg", height: "500", width: "500" },
    },
    {
      itemId: "v1|101|0",
      title: "Wireless headphones",
      categoryId: "112529",
      commissionable: false,
      price: { value: "59.50", currency: "USD" },
    },
  ],
};

const eventsResponse = {
  href: "/buy/deal/v1/event?limit=1",
  limit: 1,
  offset: 0,
  total: 1,
  events: [
    {
      eventId: "EVT-1",
      title: "Spring Sale",
      description: "Up to 60% off",
      startDate: "2024-03-01T00:00:00Z",
      endDate: "2024-03-31T00:00:00Z",
      eventWebUrl: "https://www.ebay.com/events/EVT-1",
      images: [{ imageUrl: "https://i.ebayimg.com/evt1.jpg" }],
      terms: { summary: "While supplies last", fullText: "Full terms" },
    },
  ],
};

const eventResponse = {
  eventId: "EVT-1",
  title: "Spring Sale",
  applicableCoupons: [
    { redemptionCode: "SPRING10", terms: { summary: "10% off", fullText: "Full coupon terms" } },
  ],
  terms: { summary: "While supplies last", fullText: "Full terms" },
};

const eventItemsResponse = {
  href: "/buy/deal/v1/event_item?event_ids=EVT-1",
  limit: 1,
  offset: 0,
  total: 1,
  eventItems: [
    {
      itemId: "v1|200|0",
      eventId: "EVT-1",
      title: "Running shoes",
      price: { value: "79.00", currency: "USD" },
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /deal_item",
      "GET /event",
      "GET /event/{event_id}",
      "GET /event_item",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.method === "GET" && e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getDealItems serializes query params and hits /buy/deal/v1/deal_item", async () => {
    const { fetch, calls } = mockFetch(() => json(dealItemsResponse));
    const client = new OrchidClient({ fetch });
    const result = await client.getDealItems({ limit: "2", offset: "0", category_ids: "177" });
    expect(result.total).toBe(2);
    expect(result.dealItems?.[0]?.title).toBe("Refurbished laptop");
    expect(result.dealItems?.[0]?.marketingPrice?.discountPercentage).toBe("40");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(`${url.origin}${url.pathname}`).toBe("https://api.ebay.com/buy/deal/v1/deal_item");
    expect(url.searchParams.get("limit")).toBe("2");
    expect(url.searchParams.get("offset")).toBe("0");
    expect(url.searchParams.get("category_ids")).toBe("177");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getEvents sends the marketplace and bearer auth headers", async () => {
    const { fetch, calls } = mockFetch(() => json(eventsResponse));
    const client = createClient({
      fetch,
      accessToken: "app-token",
      marketplaceId: "EBAY_US",
      headers: { "X-Trace-Id": "abc" },
    });
    const result = await client.getEvents({ limit: "1" });
    expect(result.events?.[0]?.eventId).toBe("EVT-1");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer app-token");
    expect(calls[0]?.headers.get("X-EBAY-C-MARKETPLACE-ID")).toBe("EBAY_US");
    expect(calls[0]?.headers.get("X-Trace-Id")).toBe("abc");
  });

  test("getEvent interpolates and encodes the path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(eventResponse));
    const client = new OrchidClient({ fetch });
    const event = await client.getEvent("EVT 1/x");
    expect(event.title).toBe("Spring Sale");
    expect(event.applicableCoupons?.[0]?.redemptionCode).toBe("SPRING10");
    expect(calls[0]?.url).toBe("https://api.ebay.com/buy/deal/v1/event/EVT%201%2Fx");
  });

  test("getEventItems requires event_ids and forwards filters", async () => {
    const { fetch, calls } = mockFetch(() => json(eventItemsResponse));
    const client = new OrchidClient({ fetch, baseUrl: "https://sandbox.test/buy/deal/v1/" });
    const result = await client.getEventItems({ event_ids: "EVT-1", delivery_country: "US" }, { timeoutMs: 500 });
    expect(result.eventItems?.[0]?.itemId).toBe("v1|200|0");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin + url.pathname).toBe("https://sandbox.test/buy/deal/v1/event_item");
    expect(url.searchParams.get("event_ids")).toBe("EVT-1");
    expect(url.searchParams.get("delivery_country")).toBe("US");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(eventsResponse)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getEvents();
    expect(result.events).toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getEvent("EVT-1").catch((err: unknown) => err);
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
    await expect(client.getDealItems()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getEvents()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getEvents({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/event")).toThrow("Unsupported protocol");

    const { fetch } = mockFetch(() => json(eventsResponse));
    const injected = new OrchidClient({ fetch, marketplaceId: "EBAY_US\r\nX-Injected: 1", maxRetries: 0 });
    await expect(injected.getEvents()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "GET /deal_item",
      "GET /event",
      "GET /event/{event_id}",
      "GET /event_item",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_deal_items handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json(dealItemsResponse));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_deal_items");
    if (!tool) {
      throw new Error("get_deal_items tool missing");
    }
    const result = await tool.handler({ limit: "2" });
    expect(result.isError).toBeUndefined();
    const decoded = JSON.parse(result.content[0]?.text ?? "{}");
    expect(decoded.dealItems).toHaveLength(2);
    expect(decoded.dealItems[1].title).toBe("Wireless headphones");
    expect(calls).toHaveLength(1);
  });

  test("get_event handler requires event_id and returns the event payload", async () => {
    const { fetch, calls } = mockFetch(() => json(eventResponse));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_event", {});
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("get_event", { event_id: "EVT-1" });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(ok.content[0]?.text ?? "{}").eventId).toBe("EVT-1");
    expect(calls).toHaveLength(1);
  });

  test("HTTP failures are reported as tool errors with the status code", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("get_events", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("get_event_items validates input and lists all tools", async () => {
    const { fetch, calls } = mockFetch(() => json(eventItemsResponse));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_event_items", { event_ids: "" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const ok = await server.callTool("get_event_items", { event_ids: "EVT-1" });
    expect(ok.isError).toBeUndefined();
    expect(server.listTools().map((tool) => tool.name)).toEqual([
      "get_deal_items",
      "get_events",
      "get_event",
      "get_event_items",
    ]);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
  });
});

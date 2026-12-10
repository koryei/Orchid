import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type EventOccurrenceDetail,
  type FetchLike,
  type PlaceDetail,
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

const eventDetail: EventOccurrenceDetail = {
  "@id": "event-1",
  "@type": "Organized",
  name: "Jazz Night",
  startDate: "2024-05-01T20:00:00Z",
  category: [{ "@id": "cat-music", "@type": "EventCategory", name: "Music" }],
  at: { "@id": "place-1", "@type": "LocalBusiness", name: "Blue Note" },
  offers: [{ name: "GA", price: 25, priceCurrency: "USD", availability: "InStock" }],
};

const placeDetail: PlaceDetail = {
  "@id": "place-1",
  "@type": "LocalBusiness",
  name: "Blue Note",
  address: { locality: "New York", region: "NY", country: "US" },
  geo: { lat: 40.73, lon: -74.0 },
  openingHours: [{ dayOfWeek: [1, 2, 3], opens: "2024-01-01T18:00:00Z", open247: false }],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /events",
      "GET /events/{id}",
      "GET /places",
      "GET /places/{id}",
    ]);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("searchEvents hits /events with the documented query parameters", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ events: [eventDetail], query: { limit: 1 }, stats: { count: 1, fieldset: "context" } })
    );
    const client = new OrchidClient({ fetch, apiKey: "key-123" });
    const result = await client.searchEvents({
      category: ["cat-music", "cat-art"],
      bbox: ["40.1,-74.2", "40.9,-73.8"],
      limit: 1,
    });
    expect(result.events?.[0]?.["@id"]).toBe("event-1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api2.lotadata.com");
    expect(url.pathname).toBe("/v2/events");
    expect(url.searchParams.getAll("category")).toEqual(["cat-music", "cat-art"]);
    expect(url.searchParams.getAll("bbox")).toEqual(["40.1,-74.2", "40.9,-73.8"]);
    expect(url.searchParams.get("limit")).toBe("1");
    expect(url.searchParams.get("fieldset")).toBe("context");
    expect(url.searchParams.get("api_key")).toBe("key-123");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getEvent interpolates the path parameter and defaults the fieldset", async () => {
    const { fetch, calls } = mockFetch(() => json(eventDetail));
    const client = createClient({ fetch });
    const event = await client.getEvent("event-1");
    expect(event.name).toBe("Jazz Night");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/events/event-1");
    expect(url.searchParams.get("fieldset")).toBe("summary");
    expect(url.searchParams.has("api_key")).toBe(false);
  });

  test("searchPlaces joins form-encoded arrays and forwards scalar filters", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ places: [placeDetail], stats: { count: 1, fieldset: "detail" } })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.searchPlaces({
      ambience: ["chill", "lively"],
      tag: ["live-music"],
      exact: true,
      capacity_min: 50,
      fieldset: "detail",
    });
    expect(result.places?.[0]?.name).toBe("Blue Note");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/places");
    expect(url.searchParams.get("ambience")).toBe("chill,lively");
    expect(url.searchParams.get("tag")).toBe("live-music");
    expect(url.searchParams.get("exact")).toBe("true");
    expect(url.searchParams.get("capacity_min")).toBe("50");
    expect(url.searchParams.get("fieldset")).toBe("detail");
  });

  test("getPlace encodes the id and returns place details", async () => {
    const { fetch, calls } = mockFetch(() => json(placeDetail));
    const client = new OrchidClient({ fetch });
    const place = await client.getPlace("place 1/2");
    expect(place.address?.locality).toBe("New York");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v2/places/place%201%2F2");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ places: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.searchPlaces()).resolves.toEqual({ places: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down", status: 503 }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.searchEvents().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down", status: 503 });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getPlace("place-1")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getEvent("event-1")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.searchPlaces({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/events")).toThrow(
      "Unsupported protocol"
    );
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nb" }, maxRetries: 0 });
    await expect(client.searchEvents()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "GET /events",
      "GET /events/{id}",
      "GET /places",
      "GET /places/{id}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.description.length).toBeGreaterThan(20);
    }
  });

  test("search_events handler executes the SDK call and serialises the response", async () => {
    const { fetch, calls } = mockFetch(() => json({ events: [eventDetail] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "search_events");
    if (!tool) {
      throw new Error("search_events tool missing");
    }
    const result = await tool.handler({ category: ["cat-music"], center: "40.7,-74.0", radius: 500 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").events).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("center")).toBe("40.7,-74.0");
    expect(url.searchParams.get("radius")).toBe("500");
  });

  test("get_place handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "nope" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("get_place", { id: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_place", { id: "place-1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("get_event returns the event payload for a valid id", async () => {
    const { fetch } = mockFetch(() => json(eventDetail));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("get_event", { id: "event-1", fieldset: "detail" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")["@id"]).toBe("event-1");
  });

  test("unknown tools return an error result and listTools covers every tool", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});

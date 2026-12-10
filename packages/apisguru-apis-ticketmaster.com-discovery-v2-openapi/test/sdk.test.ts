import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DiscoveryClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import {
  EntityIdInput,
  MCP_TOOLS,
  createFindEventsTool,
  createGetEventImagesTool,
  createGetVenueTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
}

const EVENT = {
  id: "Z7r9jZ1Ado7oIJ",
  type: "event",
  name: "Los Angeles Lakers at Denver Nuggets",
  locale: "en-us",
  url: "https://www.ticketmaster.com/event/Z7r9jZ1Ado7oIJ",
  dates: {
    start: { localDate: "2024-02-22", dateTime: "2024-02-23T03:00:00Z", dateTBD: false },
    status: { code: "onsale" },
    timezone: "America/Denver",
  },
  images: [{ ratio: "16_9", url: "https://example.test/image.jpg", width: 1024, height: 576 }],
  priceRanges: [{ type: "standard", currency: "USD", min: 40, max: 900 }],
  place: {
    name: "Ball Arena",
    city: { name: "Denver" },
    state: { name: "Colorado", stateCode: "CO" },
    country: { name: "United States Of America", countryCode: "US" },
    location: { latitude: 39.7487, longitude: -105.0077 },
  },
};

const VENUE = {
  id: "KovZ9177nZd",
  type: "venue",
  name: "Ball Arena",
  locale: "en-us",
  city: { name: "Denver" },
  country: { name: "United States Of America", countryCode: "US" },
  markets: [{ id: "27" }],
  dma: [{ id: 373 }],
  timezone: "America/Denver",
  upcomingEvents: { _total: 142, ticketmaster: 138 },
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function textResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/hal+json; charset=utf-8" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 13 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(13);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("GET");
      expect(endpoint.path.startsWith("/discovery/v2/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });

  test("MCP_TOOLS covers all 13 OpenAPI operations with schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(13);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.method).toBe("GET");
    }
    expect(findTool("ticketmaster_get_event_images")?.path).toBe("/discovery/v2/events/{id}/images");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("DiscoveryClient", () => {
  test("event search sends filters, array parameters and the api key", async () => {
    const mock = makeFetch([jsonResponse({ _embedded: { events: [EVENT] } })]);
    const client = createClient({ fetch: mock.fetch, apiKey: "secret-key" });
    const result = await client.findEvents({
      keyword: "lakers",
      city: "Denver",
      classificationName: ["Sports", "Basketball"],
      page: "2",
      size: "50",
    });

    expect(Array.isArray(result)).toBe(false);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://www.ticketmaster.com");
    expect(url.pathname).toBe("/discovery/v2/events");
    expect(url.searchParams.get("keyword")).toBe("lakers");
    expect(url.searchParams.get("city")).toBe("Denver");
    expect(url.searchParams.getAll("classificationName")).toEqual(["Sports", "Basketball"]);
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.get("size")).toBe("50");
    expect(url.searchParams.get("apikey")).toBe("secret-key");
  });

  test("path parameters are encoded and detail filters forwarded", async () => {
    const mock = makeFetch([jsonResponse(VENUE)]);
    const client = new DiscoveryClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const venue = await client.getVenue("KovZ/9177 nZd", { locale: "en-us", includeLicensedContent: "yes" });

    expect(venue.name).toBe("Ball Arena");
    expect(venue.dma?.[0]?.id).toBe(373);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/discovery/v2/venues/KovZ%2F9177%20nZd");
    expect(url.searchParams.get("locale")).toBe("en-us");
    expect(url.searchParams.get("includeLicensedContent")).toBe("yes");
    expect(url.searchParams.get("apikey")).toBeNull();
  });

  test("suggest returns the raw HAL text payload", async () => {
    const payload = '{"_embedded":{"suggestions":[]}}';
    const mock = makeFetch([textResponse(payload)]);
    const client = createClient({ fetch: mock.fetch });
    const body = await client.findSuggest({ keyword: "lakers", size: "5" });

    expect(body).toBe(payload);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/discovery/v2/suggest");
  });

  test("retries a 429 response honoring Retry-After", async () => {
    const mock = makeFetch([
      jsonResponse({ fault: { faultstring: "rate limited" } }, 429, { "Retry-After": "0" }),
      jsonResponse([EVENT]),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const events = await client.findEvents({ attractionId: "K8vZ9175Tr0" });

    expect(events.length).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before succeeding", async () => {
    const mock = makeFetch([
      jsonResponse({ fault: { faultstring: "unavailable" } }, 503),
      jsonResponse(VENUE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 1 });
    const venue = await client.getVenue("KovZ9177nZd");

    expect(venue.id).toBe("KovZ9177nZd");
    expect(mock.calls.length).toBe(2);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ fault: { faultstring: "not found" } }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getEvent("nope")).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([textResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.findAttractions()).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a missing path parameter before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(VENUE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getVenue("")).rejects.toThrow("Missing path parameter: id");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("find_events handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse([EVENT])]);
    const tool = createFindEventsTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ city: "Denver", segmentName: "Basketball" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await tool.handler(parsed.data);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("city")).toBe("Denver");
    expect(url.searchParams.get("segmentName")).toBe("Basketball");
  });

  test("get_event_images handler reaches the images endpoint", async () => {
    const mock = makeFetch([jsonResponse({ id: "Z7r9jZ1Ado7oIJ", type: "event", images: [] })]);
    const tool = createGetEventImagesTool({ fetch: mock.fetch });
    const result = await tool.handler({ id: "Z7r9jZ1Ado7oIJ" });

    expect(result.type).toBe("event");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/discovery/v2/events/Z7r9jZ1Ado7oIJ/images");
  });

  test("get_venue tool exposes a strict Zod schema", async () => {
    const mock = makeFetch([jsonResponse(VENUE)]);
    const tool = createGetVenueTool({ fetch: mock.fetch });

    expect(EntityIdInput.safeParse({ id: "" }).success).toBe(false);
    expect(EntityIdInput.safeParse({ id: "KovZ9177nZd", extra: true }).success).toBe(false);
    const venue = await tool.handler({ id: "KovZ9177nZd" });
    expect(venue.markets?.[0]?.id).toBe("27");
  });
});

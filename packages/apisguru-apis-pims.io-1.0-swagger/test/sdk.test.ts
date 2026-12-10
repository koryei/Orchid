import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  fillPath,
  type Event,
  type FetchLike,
  type Venue,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

const ENDPOINT_COUNT = 28;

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
    headers: { "Content-Type": "application/hal+json", ...headers },
  });
}

const venue: Venue = {
  id: 27,
  type: { id: "SAL", label: "Venue" },
  label: "Zenith de Nantes",
  first_address: "ZAC d'Ar Mor",
  second_address: null,
  zip_code: "44800",
  city: "Saint-Herblain",
  major_city: "Nantes",
  country_code: "FR",
  creation_timestamp: 1262300401,
  last_update_timestamp: 1473008115,
};

const event: Event = {
  id: 2142,
  series_id: 263,
  label: "Alan Wilson",
  datetime: "2018-01-11T20:00:00",
  venue,
  input_type: { id: "DET", label: "Detailed sales" },
  contract: { type: { id: "COP", label: "Coprod" } },
  free: false,
  creation_timestamp: 1496903403,
  last_update_timestamp: 1516500001,
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(ENDPOINT_COUNT);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(ENDPOINT_COUNT);
    expect(keys).toContain("GET /events/{event_id}/ticket-counts/detailed/{ticket_count_id}");
    expect(keys).toContain("GET /venues/{venue_id}/events");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("fetchAllVenues forwards filters and page size as query params", async () => {
    const { fetch, calls } = mockFetch(() => json([venue]));
    const client = createClient({ fetch });
    const venues = await client.fetchAllVenues({ city: "Nantes", sort: "-label", page_size: 50 });
    expect(venues).toEqual([venue]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://demo.pims.io");
    expect(url.pathname).toBe("/api/venues");
    expect(url.searchParams.get("city")).toBe("Nantes");
    expect(url.searchParams.get("sort")).toBe("-label");
    expect(url.searchParams.get("page_size")).toBe("50");
    expect(calls[0]?.method).toBe("GET");
  });

  test("path parameters are URL-encoded and substituted", async () => {
    const { fetch, calls } = mockFetch(() => json(event));
    const client = new OrchidClient({ fetch });
    await client.fetchOneEvent({ event_id: 2142, acceptLanguage: "fr" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/events/2142");
    expect(calls[0]?.headers.get("Accept-Language")).toBe("fr");
    expect(() => fillPath("/events/{event_id}", {})).toThrow("Missing path parameter");
    expect(fillPath("/events/{event_id}", { event_id: "a/b" })).toBe("/events/a%2Fb");
  });

  test("sends HTTP basic authentication when credentials are configured", async () => {
    const { fetch, calls } = mockFetch(() => json([venue]));
    const client = new OrchidClient({ fetch, username: "demo", password: "secret" });
    await client.fetchAllVenues();
    expect(calls[0]?.headers.get("Authorization")).toBe(`Basic ${btoa("demo:secret")}`);
  });

  test("retries 429 responses honouring Retry-After then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ detail: "slow down" }, 429, { "Retry-After": "0" }) : json([venue])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.fetchAllVenues()).resolves.toEqual([venue]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ detail: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.fetchAllEvents().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ detail: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ detail: "Forbidden" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.fetchAllPromotions()).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.fetchAllSeries()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.fetchAllVenues({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsafe base URLs and CRLF header injection", async () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/venues")).toThrow(
      "Unsupported protocol"
    );
    const { fetch } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.fetchAllVenues()).rejects.toThrow("CRLF");
  });

  test("ticket-count endpoints build the nested paths", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await client.fetchAllDetailedTicketCounts({ event_id: 7, show_not_approved: true });
    await client.fetchOneTicketCount({ event_id: 7, ticket_count_id: 9 });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/events/7/ticket-counts/detailed");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("show_not_approved")).toBe("true");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/api/events/7/ticket-counts/9");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(ENDPOINT_COUNT);
    const keys = MCP_TOOLS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(ENDPOINT_COUNT);
    for (const entry of MCP_TOOLS) {
      expect(typeof entry.inputSchema.safeParse).toBe("function");
      expect(typeof entry.handler).toBe("function");
      expect(entry.inputSchema.safeParse({ unexpected_field: true }).success).toBe(false);
    }
  });

  test("fetch_all_venues handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json([venue]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const found = tools.find((entry) => entry.name === "fetch_all_venues");
    if (!found) {
      throw new Error("fetch_all_venues tool missing");
    }
    const result = await found.handler({ city: "Nantes" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify([venue]));
  });

  test("fetch_one_event validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ detail: "Entity not found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("fetch_one_event", { event_id: -1 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("fetch_one_event", { event_id: 1 });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(ENDPOINT_COUNT);
  });
});

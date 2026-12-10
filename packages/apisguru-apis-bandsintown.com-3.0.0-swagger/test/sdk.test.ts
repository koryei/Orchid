import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  fillPath,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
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
      body: typeof init?.body === "string" ? init.body : null,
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

const artistPayload = {
  id: 510,
  name: "Maroon 5",
  url: "http://www.bandsintown.com/Maroon5?came_from=67",
  image_url: "https://s3.amazonaws.com/bit-photos/large/7481529.jpeg",
  thumb_url: "https://s3.amazonaws.com/bit-photos/thumb/7481529.jpeg",
  facebook_page_url: "https://www.facebook.com/maroon5",
  mbid: "0ab49580-c84f-44d4-875f-d83760ea2cfe",
  tracker_count: 10,
  upcoming_event_count: 2,
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(2);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(2);
    expect(keys).toContain("GET /artists/{artistname}");
    expect(keys).toContain("GET /artists/{artistname}/events");
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });

  test("fillPath substitutes and encodes placeholders", () => {
    expect(fillPath("/artists/{artistname}", { artistname: "Maroon 5" })).toBe(
      "/artists/Maroon%205"
    );
    expect(fillPath("/artists/{artistname}/events", { artistname: "AC/DC" })).toBe(
      "/artists/AC%2FDC/events"
    );
    expect(() => fillPath("/artists/{artistname}", {})).toThrow("Missing path parameter: artistname");
  });
});

describe("OrchidClient", () => {
  test("getArtist builds the artist URL with the required app_id", async () => {
    const { fetch, calls } = mockFetch(() => json(artistPayload));
    const client = new OrchidClient({ fetch });
    await expect(client.getArtist({ artistname: "Maroon 5", appId: "app-1" })).resolves.toEqual(
      artistPayload
    );
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://rest.bandsintown.com");
    expect(url.pathname).toBe("/artists/Maroon%205");
    expect(url.searchParams.get("app_id")).toBe("app-1");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getArtistEvents forwards the optional date filter", async () => {
    const events = [
      {
        id: "13722599",
        artist_id: "438314",
        url: "http://www.bandsintown.com/event/13722599",
        on_sale_datetime: "2017-03-01T18:00:00",
        datetime: "2017-03-19T11:00:00",
        venue: {
          name: "Encore Beach Club",
          latitude: "36.12714",
          longitude: "-115.1629562",
          city: "Las Vegas",
          region: "NV",
          country: "United States",
        },
        offers: [{ type: "Tickets", url: "http://example.test/t", status: "available" }],
        lineup: ["Skrillex"],
      },
    ];
    const { fetch, calls } = mockFetch(() => json(events));
    const client = createClient({ fetch });
    const result = await client.getArtistEvents({
      artistname: "Skrillex",
      appId: "app-2",
      date: "2015-05-05,2017-05-05",
    });
    expect(result).toHaveLength(1);
    expect(result[0]?.venue.city).toBe("Las Vegas");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/artists/Skrillex/events");
    expect(url.searchParams.get("app_id")).toBe("app-2");
    expect(url.searchParams.get("date")).toBe("2015-05-05,2017-05-05");
  });

  test("omits the date parameter when it is not provided", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await expect(client.getArtistEvents({ artistname: "Adele", appId: "app-3" })).resolves.toEqual(
      []
    );
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.has("date")).toBe(false);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate limited" }, 429, { "Retry-After": "0" }) : json(artistPayload)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getArtist({ artistname: "Maroon 5", appId: "app" })).resolves.toEqual(
      artistPayload
    );
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError for non-retryable failures without retrying", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    const error = await client
      .getArtist({ artistname: "Nobody", appId: "app" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ message: "not found" });
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON and unsafe base URLs", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getArtist({ artistname: "X", appId: "app" })).rejects.toThrow(
      "Malformed JSON response"
    );
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/artists/x")).toThrow(
      "Unsupported protocol"
    );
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
      client.getArtist({ artistname: "X", appId: "app", signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nb" }, maxRetries: 0 });
    await expect(client.getArtist({ artistname: "X", appId: "app" })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(2);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(2);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected_field: true }).success).toBe(false);
    }
  });

  test("tool names are unique and every operationId is represented", () => {
    expect(new Set(MCP_TOOLS.map((t) => t.name)).size).toBe(2);
    expect(MCP_TOOLS.map((t) => t.operationId)).toContain("artist");
    expect(MCP_TOOLS.map((t) => t.operationId)).toContain("artistEvents");
  });

  test("get_artist handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(artistPayload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_artist");
    if (!tool) {
      throw new Error("get_artist tool missing");
    }
    const result = await tool.handler({ artistname: "Maroon 5", app_id: "app-9" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(artistPayload));
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/artists/Maroon%205");
    expect(url.searchParams.get("app_id")).toBe("app-9");
  });

  test("get_artist_events validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "boom" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("get_artist_events", { artistname: "X" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_artist_events", { artistname: "X", app_id: "a" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
    expect(server.name).toBe("apisguru-apis-bandsintown.com-3.0.0-swagger");
    expect(server.version).toBe("3.0.0");
  });
});

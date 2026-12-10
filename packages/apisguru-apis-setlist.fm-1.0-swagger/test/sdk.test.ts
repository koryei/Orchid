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

const artist = {
  disambiguation: "John, Paul, George and Ringo",
  mbid: "b10bbbfc-cf9e-42e0-be17-e2c3e1d2600d",
  name: "The Beatles",
  sortName: "Beatles, The",
  tmid: 735610,
  url: "https://www.setlist.fm/setlists/the-beatles-23d6a88b.html",
};

const setlist = {
  artist,
  eventDate: "23-08-1964",
  id: "63de4613",
  info: "Recorded and published as 'The Beatles at the Hollywood Bowl'",
  lastUpdated: "2013-10-20T05:18:08.000+0000",
  set: [{ encore: 1, name: "Acoustic set", song: [{ name: "Yesterday", tape: false }] }],
  tour: { name: "North American Tour 1964" },
  url: "https://www.setlist.fm/setlist/the-beatles/1964/hollywood-bowl-hollywood-ca-63de4613.html",
  venue: { id: "6bd6ca6e", name: "Compaq Center", url: "https://www.setlist.fm/venue/x.html" },
  versionId: "7be1aaa0",
};

const city = {
  coords: { lat: 34.0983425, long: -118.3267434 },
  country: { code: "US", name: "United States" },
  id: "5357527",
  name: "Hollywood",
  state: "California",
  stateCode: "CA",
};

const venue = { city, id: "6bd6ca6e", name: "Compaq Center", url: "https://www.setlist.fm/venue/x.html" };

const user = { url: "https://www.setlist.fm/user/abc", userId: "abc" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      "GET /1.0/artist/{mbid}",
      "GET /1.0/artist/{mbid}/setlists",
      "GET /1.0/city/{geoId}",
      "GET /1.0/search/artists",
      "GET /1.0/search/cities",
      "GET /1.0/search/countries",
      "GET /1.0/search/setlists",
      "GET /1.0/search/venues",
      "GET /1.0/setlist/version/{versionId}",
      "GET /1.0/setlist/{setlistId}",
      "GET /1.0/user/{userId}",
      "GET /1.0/user/{userId}/attended",
      "GET /1.0/user/{userId}/edited",
      "GET /1.0/venue/{venueId}",
      "GET /1.0/venue/{venueId}/setlists",
    ]);
    expect(new Set(keys).size).toBe(15);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getArtist hits the mbid path and sends the API key header", async () => {
    const { fetch, calls } = mockFetch(() => json(artist));
    const client = new OrchidClient({ fetch, apiKey: "secret-key", language: "de" });
    const result = await client.getArtist(artist.mbid);
    expect(result).toEqual(artist);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(`https://api.setlist.fm/rest/1.0/artist/${artist.mbid}`);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("x-api-key")).toBe("secret-key");
    expect(calls[0]?.headers.get("Accept-Language")).toBe("de");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("searchSetlists forwards every supported query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ itemsPerPage: 20, page: 1, setlist: [setlist], total: 1 }));
    const client = createClient({ fetch });
    const result = await client.searchSetlists({
      artistMbid: artist.mbid,
      artistName: "The Beatles",
      artistTmid: 735610,
      cityId: "5357527",
      cityName: "Hollywood",
      countryCode: "US",
      date: "23-08-1964",
      lastFm: 1164056,
      lastUpdated: "20131020051808",
      p: 2,
      state: "California",
      stateCode: "CA",
      tourName: "North American Tour 1964",
      venueId: "6bd6ca6e",
      venueName: "Compaq Center",
      year: "1964",
    });
    expect(result.total).toBe(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/rest/1.0/search/setlists");
    expect(url.searchParams.get("artistMbid")).toBe(artist.mbid);
    expect(url.searchParams.get("artistTmid")).toBe("735610");
    expect(url.searchParams.get("cityId")).toBe("5357527");
    expect(url.searchParams.get("date")).toBe("23-08-1964");
    expect(url.searchParams.get("lastFm")).toBe("1164056");
    expect(url.searchParams.get("p")).toBe("2");
    expect(url.searchParams.get("tourName")).toBe("North American Tour 1964");
    expect(url.searchParams.get("year")).toBe("1964");
  });

  test("omits undefined query parameters and honours a custom base URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ itemsPerPage: 20, page: 1, total: 0 }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.searchVenues({ name: "Compaq Center" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/1.0/search/venues");
    expect(url.searchParams.get("name")).toBe("Compaq Center");
    expect(url.searchParams.has("state")).toBe(false);
    expect(url.searchParams.has("p")).toBe(false);
  });

  test("single-resource getters decode their payloads", async () => {
    const payloads: unknown[] = [
      city,
      venue,
      setlist,
      setlist,
      user,
      { itemsPerPage: 20, page: 1, total: 1, setlist: [setlist] },
      { itemsPerPage: 20, page: 1, total: 1, setlist: [setlist] },
      { itemsPerPage: 20, page: 1, total: 1, setlist: [setlist] },
      { itemsPerPage: 20, page: 1, total: 1, setlist: [setlist] },
      { itemsPerPage: 20, page: 1, total: 1, cities: [city] },
      { itemsPerPage: 20, page: 1, total: 1, country: [{ code: "US", name: "United States" }] },
      { itemsPerPage: 20, page: 1, total: 1, venue: [venue] },
      { itemsPerPage: 20, page: 1, total: 1, artist: [artist] },
    ];
    const { fetch, calls } = mockFetch((_url, _init, call) => json(payloads[call - 1]));
    const client = new OrchidClient({ fetch });
    expect(await client.getCity("5357527")).toEqual(city);
    expect(await client.getVenue("6bd6ca6e")).toEqual(venue);
    expect(await client.getSetlist("63de4613")).toEqual(setlist);
    expect(await client.getSetlistVersion("7be1aaa0")).toEqual(setlist);
    expect(await client.getUser("abc")).toEqual(user);
    expect((await client.getArtistSetlists(artist.mbid, { p: 1 })).total).toBe(1);
    expect((await client.getUserAttended("abc")).total).toBe(1);
    expect((await client.getUserEdited("abc")).total).toBe(1);
    expect((await client.getVenueSetlists("6bd6ca6e")).total).toBe(1);
    expect((await client.searchCities({ name: "Hollywood" })).cities?.[0]?.id).toBe("5357527");
    expect((await client.searchCountries()).country?.[0]?.code).toBe("US");
    expect((await client.searchVenues()).venue?.[0]?.id).toBe("6bd6ca6e");
    expect((await client.searchArtists({ artistName: "The Beatles" })).artist?.[0]?.mbid).toBe(artist.mbid);
    expect(calls).toHaveLength(payloads.length);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(artist)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getArtist(artist.mbid)).resolves.toEqual(artist);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getVenue("6bd6ca6e").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "invalid api key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getSetlist("63de4613")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getCity("5357527")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getArtist(artist.mbid, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and path traversal", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/1.0/search/countries")).toThrow("Unsupported protocol");
    expect(() => client.getArtist("../../admin")).toThrow("Invalid path parameter");
    expect(() => client.getArtist("")).toThrow("Missing path parameter");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("search_countries handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() =>
      json({ itemsPerPage: 20, page: 1, total: 1, country: [{ code: "US", name: "United States" }] })
    );
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "search_countries");
    if (!tool) {
      throw new Error("search_countries tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("\"US\"");
  });

  test("get_setlist handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unknown setlist" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_setlist", { setlistId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_setlist", { setlistId: "63de4613" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("paged tools forward the page parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ itemsPerPage: 20, page: 3, setlist: [setlist], total: 41 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("get_venue_setlists", { venueId: "6bd6ca6e", p: 3 });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").searchParams.get("p")).toBe("3");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(15);
  });
});

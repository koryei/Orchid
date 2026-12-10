import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  fillPath,
  type FetchLike,
  type HeadSeriesOptions,
} from "../src/client";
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toHaveLength(32);
    expect(keys).toContain("GET /episodes/{id}");
    expect(keys).toContain("HEAD /series/{id}");
    expect(keys).toContain("PUT /user/ratings/{itemType}/{itemId}/{itemRating}");
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getLanguages sends auth and language headers", async () => {
    const payload = { data: [{ id: 7, abbreviation: "en", englishName: "English", name: "English" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, token: "jwt-token" });
    const result = await client.getLanguages({ language: "en" });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.thetvdb.com/languages");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer jwt-token");
    expect(calls[0]?.headers.get("Accept-Language")).toBe("en");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getEpisode interpolates the id path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: { id: 42, episodeName: "Pilot" } }));
    const client = createClient({ fetch });
    const result = await client.getEpisode(42);
    expect(result.data?.episodeName).toBe("Pilot");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/episodes/42");
  });

  test("login posts the credentials JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ token: "fresh-token" }));
    const client = new OrchidClient({ fetch, apiKey: "key-from-client" });
    const token = await client.login({ username: "user", userkey: "user-key" });
    expect(token.token).toBe("fresh-token");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      apikey: "key-from-client",
      username: "user",
      userkey: "user-key",
    });
  });

  test("searchSeries forwards only defined query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: [] }));
    const client = new OrchidClient({ fetch });
    await client.searchSeries({ name: "Firefly", slug: "firefly" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/search/series");
    expect(url.searchParams.get("name")).toBe("Firefly");
    expect(url.searchParams.get("slug")).toBe("firefly");
    expect(url.searchParams.has("imdbId")).toBe(false);
  });

  test("getUpdatedQuery requires fromTime and passes toTime", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: [{ id: 1, lastUpdated: 2 }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.getUpdatedQuery({ fromTime: "100", toTime: "200" });
    expect(result.data).toEqual([{ id: 1, lastUpdated: 2 }]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("fromTime")).toBe("100");
    expect(url.searchParams.get("toTime")).toBe("200");
  });

  test("headSeries returns status and headers without a body", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 200, headers: { "Last-Updated": "1700000000" } })
    );
    const client = new OrchidClient({ fetch });
    const opts: HeadSeriesOptions = { token: "abc" };
    const meta = await client.headSeries(5, opts);
    expect(calls[0]?.method).toBe("HEAD");
    expect(meta.status).toBe(200);
    expect(meta.headers["last-updated"]).toBe("1700000000");
  });

  test("deleteUserFavorite and addUserFavorite use DELETE and PUT", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: { favorites: ["1"] } }));
    const client = new OrchidClient({ fetch });
    await client.deleteUserFavorite(3);
    await client.addUserFavorite(4);
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[1]?.method).toBe("PUT");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/user/favorites/4");
  });

  test("updateUserRating builds the full nested path", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: [] }));
    const client = new OrchidClient({ fetch });
    await client.updateUserRating("series", 9, 8);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/user/ratings/series/9/8");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ Error: "slow down" }, 429, { "Retry-After": "0" }) : json({ data: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getLanguages()).resolves.toEqual({ data: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ Error: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getUser().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ Error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ Error: "Not Authorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getUserRatings()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getSeriesImages(1)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getMovie(1, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/languages")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, token: "bad\r\nX-Injected: 1" });
    await expect(client.getUser()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("fillPath blocks traversal and missing params", () => {
    expect(fillPath("/series/{id}", { id: 12 })).toBe("/series/12");
    expect(() => fillPath("/series/{id}", { id: "../admin" })).toThrow("Invalid path parameter");
    expect(() => fillPath("/series/{id}", {})).toThrow("Missing path parameter");
    expect(fillPath("/languages/{id}", { id: "en/us" })).toBe("/languages/en%2Fus");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(SDK_ENDPOINTS.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(keys).toContain(`${endpoint.method} ${endpoint.path}`);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_languages handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ data: [{ id: 1, abbreviation: "en" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_languages");
    if (!tool) {
      throw new Error("get_languages tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"data\":[{\"id\":1,\"abbreviation\":\"en\"}]}");
  });

  test("get_series handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ Error: "Not Authorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_series", { id: -1 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_series", { id: 5 });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("update_user_rating rejects out-of-range ratings before calling the API", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("update_user_rating", { itemType: "series", itemId: 1, itemRating: 99 });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const ok = await server.callTool("update_user_rating", { itemType: "series", itemId: 1, itemRating: 9 });
    expect(ok.isError).toBeUndefined();
    expect(calls).toHaveLength(1);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});

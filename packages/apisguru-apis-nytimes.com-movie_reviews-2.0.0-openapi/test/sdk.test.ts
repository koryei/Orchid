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

const criticsPayload = {
  copyright: "Copyright (c) 2024 The New York Times Company",
  num_results: 1,
  status: "OK",
  results: [{ display_name: "Manohla Dargis", seo_name: "manohla-dargis", sort_name: "Dargis, Manohla" }],
};

const moviesPayload = {
  copyright: "Copyright (c) 2024 The New York Times Company",
  num_results: 1,
  status: "OK",
  results: [
    {
      display_title: "Dune",
      headline: "Dune Review",
      byline: "By Manohla Dargis",
      critics_pick: 1,
      mpaa_rating: "PG-13",
      publication_date: "2021-10-22",
      summary_short: "A sweeping adaptation.",
      link: { type: "article", url: "https://www.nytimes.com/review", suggested_link_text: "Read the review" },
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /critics/{resource-type}.json",
      "GET /reviews/search.json",
      "GET /reviews/{resource-type}.json",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getCritics interpolates the path parameter and decodes the envelope", async () => {
    const { fetch, calls } = mockFetch(() => json(criticsPayload));
    const client = new OrchidClient({ fetch, apiKey: "test-key" });
    const result = await client.getCritics({ resourceType: "all" });
    expect(result).toEqual(criticsPayload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.nytimes.com");
    expect(url.pathname).toBe("/svc/movies/v2/critics/all.json");
    expect(url.searchParams.get("api-key")).toBe("test-key");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getCritics encodes reviewer names as a single path segment", async () => {
    const { fetch, calls } = mockFetch(() => json(criticsPayload));
    const client = new OrchidClient({ fetch });
    await client.getCritics({ resourceType: "Manohla Dargis" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/svc/movies/v2/critics/Manohla%20Dargis.json");
  });

  test("searchReviews forwards every supported query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(moviesPayload));
    const client = createClient({ fetch, apiKey: "client-key" });
    const result = await client.searchReviews({
      query: "dune",
      criticsPick: "Y",
      reviewer: "Manohla Dargis",
      publicationDate: "2021-01-01;2021-12-31",
      openingDate: "2021-10-22",
      offset: 20,
      order: "by-title",
    });
    expect(result.results?.[0]?.display_title).toBe("Dune");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/svc/movies/v2/reviews/search.json");
    expect(url.searchParams.get("query")).toBe("dune");
    expect(url.searchParams.get("critics-pick")).toBe("Y");
    expect(url.searchParams.get("reviewer")).toBe("Manohla Dargis");
    expect(url.searchParams.get("publication-date")).toBe("2021-01-01;2021-12-31");
    expect(url.searchParams.get("opening-date")).toBe("2021-10-22");
    expect(url.searchParams.get("offset")).toBe("20");
    expect(url.searchParams.get("order")).toBe("by-title");
    expect(url.searchParams.get("api-key")).toBe("client-key");
  });

  test("getReviews supports a custom base URL and picks resource type", async () => {
    const { fetch, calls } = mockFetch(() => json(moviesPayload));
    const client = new OrchidClient({ fetch, baseUrl: "http://localhost:8080/movies/v2/" });
    await client.getReviews({ resourceType: "picks", offset: 40, order: "by-opening-date" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("http://localhost:8080");
    expect(url.pathname).toBe("/movies/v2/reviews/picks.json");
    expect(url.searchParams.get("offset")).toBe("40");
    expect(url.searchParams.get("order")).toBe("by-opening-date");
    expect(url.searchParams.has("api-key")).toBe(false);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(moviesPayload)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getReviews({ resourceType: "all" })).resolves.toEqual(moviesPayload);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getCritics({ resourceType: "full-time" }).catch((err: unknown) => err);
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
    await expect(client.searchReviews({ query: "dune" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getReviews({ resourceType: "all" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getCritics({ resourceType: "all" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/reviews/all.json")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json(moviesPayload));
    const injected = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" }, maxRetries: 0 });
    await expect(injected.getReviews({ resourceType: "all" })).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /critics/{resource-type}.json",
      "GET /reviews/search.json",
      "GET /reviews/{resource-type}.json",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_critics handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(criticsPayload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_critics");
    if (!tool) {
      throw new Error("get_critics tool missing");
    }
    const result = await tool.handler({ resourceType: "part-time" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").num_results).toBe(1);
  });

  test("search_reviews handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("search_reviews", { offset: 7 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("search_reviews", { query: "dune" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("get_reviews handler returns serialized movies and unknown tools error", async () => {
    const { fetch } = mockFetch(() => json(moviesPayload));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("get_reviews", { resourceType: "picks", order: "by-title" });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(ok.content[0]?.text ?? "{}").results[0].display_title).toBe("Dune");
    const rejected = await server.callTool("get_reviews", { resourceType: "invalid" });
    expect(rejected.isError).toBe(true);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });
});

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

const BASE = "https://acme.vtexcommercestable.com.br/api/io/_v/api/intelligent-search";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /autocomplete_suggestions",
      "GET /banners/{facets}",
      "GET /correction_search",
      "GET /facets/{facets}",
      "GET /product_search/{facets}",
      "GET /search_suggestions",
      "GET /top_searches",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("topSearches returns the ten most searched terms and forwards locale", async () => {
    const payload = { searches: [{ term: "home", count: 14 }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, baseUrl: BASE });
    const result = await client.topSearches({ locale: "en-US" });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://acme.vtexcommercestable.com.br");
    expect(url.pathname).toBe("/api/io/_v/api/intelligent-search/top_searches");
    expect(url.searchParams.get("locale")).toBe("en-US");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("autocompleteSuggestions and searchSuggestions hit their own paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      json(url.pathname.endsWith("autocomplete_suggestions") ? { searches: [{ term: "tv" }] } : { searches: [] })
    );
    const client = createClient({ fetch, baseUrl: BASE });
    const autocomplete = await client.autocompleteSuggestions({ query: "tv" });
    expect(autocomplete.searches?.[0]?.term).toBe("tv");
    await client.searchSuggestions({ query: "bike" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/io/_v/api/intelligent-search/autocomplete_suggestions");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/api/io/_v/api/intelligent-search/search_suggestions");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("query")).toBe("bike");
  });

  test("correctionSearch decodes the correction envelope", async () => {
    const payload = { correction: { correction: true, misspelled: true, text: "mountain bike" } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, baseUrl: BASE });
    const result = await client.correctionSearch({ query: "moutain bike" });
    expect(result.correction?.text).toBe("mountain bike");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/io/_v/api/intelligent-search/correction_search");
  });

  test("banners encodes the facets path preserving separators", async () => {
    const payload = { banners: [{ id: "1", name: "summer", area: "top", html: "<div></div>" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, baseUrl: BASE });
    const result = await client.banners({ facets: "category-1/clothing/color/blue", query: "shirt" });
    expect(result.banners).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/io/_v/api/intelligent-search/banners/category-1/clothing/color/blue");
    expect(url.searchParams.get("query")).toBe("shirt");
  });

  test("facets forwards hideUnavailableItems and rejects traversal segments", async () => {
    const { fetch, calls } = mockFetch(() => json({ sampling: false, facets: [], breadcrumb: [] }));
    const client = new OrchidClient({ fetch, baseUrl: BASE });
    await client.facets({ facets: "color/red", hideUnavailableItems: true });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/io/_v/api/intelligent-search/facets/color/red");
    expect(url.searchParams.get("hideUnavailableItems")).toBe("true");
    await expect(client.facets({ facets: "color/../../admin" })).rejects.toThrow("Invalid facet path segment");
  });

  test("productSearch forwards paging, sorting and simulation params", async () => {
    const payload = { products: [], recordsFiltered: 0, operator: "and", fuzzy: "0" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, baseUrl: BASE });
    const result = await client.productSearch({
      facets: "category-1/clothing",
      query: "shirt",
      simulationBehavior: "only1P",
      count: 12,
      page: 2,
      sort: "price:asc",
      locale: "pt-BR",
      hideUnavailableItems: false,
    });
    expect(result.operator).toBe("and");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/io/_v/api/intelligent-search/product_search/category-1/clothing");
    expect(url.searchParams.get("simulationBehavior")).toBe("only1P");
    expect(url.searchParams.get("count")).toBe("12");
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.get("sort")).toBe("price:asc");
    expect(url.searchParams.get("locale")).toBe("pt-BR");
    expect(url.searchParams.get("hideUnavailableItems")).toBe("false");
  });

  test("omits undefined and empty query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ searches: [] }));
    const client = new OrchidClient({ fetch, baseUrl: BASE });
    await client.autocompleteSuggestions({ query: "", locale: undefined });
    const url = new URL(calls[0]?.url ?? "");
    expect([...url.searchParams.keys()]).toEqual([]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ searches: [] })
    );
    const client = new OrchidClient({ fetch, baseUrl: BASE, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.topSearches()).resolves.toEqual({ searches: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down", stack: "trace" }, 503));
    const client = new OrchidClient({ fetch, baseUrl: BASE, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.topSearches().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down", stack: "trace" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad facets" }, 400));
    const client = new OrchidClient({ fetch, baseUrl: BASE, maxRetries: 3 });
    await expect(client.facets({ facets: "??" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, baseUrl: BASE, maxRetries: 0 });
    await expect(client.topSearches()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, baseUrl: BASE, maxRetries: 0 });
    await expect(client.topSearches({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/top_searches")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json({}));
    const evil = new OrchidClient({ fetch, baseUrl: BASE, headers: { "X-Evil": "a\r\nb" } });
    await expect(evil.topSearches()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /autocomplete_suggestions",
      "GET /banners/{facets}",
      "GET /correction_search",
      "GET /facets/{facets}",
      "GET /product_search/{facets}",
      "GET /search_suggestions",
      "GET /top_searches",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("top_searches handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ searches: [{ term: "home", count: 14 }] }));
    const tools = createMcpTools(new OrchidClient({ fetch, baseUrl: BASE }));
    const tool = tools.find((entry) => entry.name === "top_searches");
    if (!tool) {
      throw new Error("top_searches tool missing");
    }
    const result = await tool.handler({ locale: "en-US" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"searches\":[{\"term\":\"home\",\"count\":14}]}");
  });

  test("product_search handler validates input and forwards paging params", async () => {
    const { fetch, calls } = mockFetch(() => json({ products: [], recordsFiltered: 0 }));
    const server = createMcpServer(new OrchidClient({ fetch, baseUrl: BASE }));
    const invalid = await server.callTool("product_search", { facets: "color/red", count: "many" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("product_search", { facets: "color/red", count: 10, page: 3 });
    expect(ok.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("count")).toBe("10");
    expect(url.searchParams.get("page")).toBe("3");
  });

  test("facets handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "boom", stack: "trace" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, baseUrl: BASE, maxRetries: 0 }));
    const failure = await server.callTool("facets", { facets: "color/red" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch, baseUrl: BASE }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(7);
  });
});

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

const SEARCH_PAYLOAD = {
  _type: "SearchResponse",
  queryContext: { _type: "QueryContext", originalQuery: "restaurants in seattle" },
  places: {
    _type: "Places",
    totalEstimatedMatches: 10,
    value: [
      {
        _type: "LocalBusiness",
        id: "https://api.cognitive.microsoft.com/api/v7/#Places.0",
        name: "SkyCity Restaurant",
        telephone: "(206) 905-2100",
        address: { streetAddress: "400 Broad St", addressLocality: "Seattle" },
        geo: { latitude: 47.620491027832, longitude: -122.349227905273 },
      },
    ],
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /v7.0/localbusinesses/search",
    ]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("Local_Search");
  });
});

describe("OrchidClient.localSearch", () => {
  test("hits the localbusinesses search path and decodes the payload", async () => {
    const { fetch, calls } = mockFetch(() => json(SEARCH_PAYLOAD));
    const client = new OrchidClient({ fetch });
    const response = await client.localSearch({ q: "restaurants in seattle" });
    expect(response.places?.value[0]?.name).toBe("SkyCity Restaurant");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      "https://api.cognitive.microsoft.com/bing/v7.0/localbusinesses/search?q=restaurants+in+seattle"
    );
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("X-BingApis-SDK")).toBe("true");
  });

  test("forwards query parameters and header parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(SEARCH_PAYLOAD));
    const client = createClient({ fetch, apiKey: "sub-key" });
    await client.localSearch({
      q: "hotels",
      mkt: "en-us",
      count: "5",
      first: "0",
      safeSearch: "Strict",
      responseFormat: "JsonLd",
      setLang: "en",
      localcategories: "EatDrink",
      localcircularview: "47.61503,-122.1719,5000",
      localmapview: "47.64,-122.13,47.63,-122.12",
      cc: "us",
      acceptLanguage: "en-US",
      pragma: "no-cache",
      userAgent: "orchid-test",
      clientId: "client-1",
      clientIp: "127.0.0.1",
      location: "lat:47.6;long:-122.3;re:22",
      accept: "application/ld+json",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/bing/v7.0/localbusinesses/search");
    expect(url.searchParams.get("q")).toBe("hotels");
    expect(url.searchParams.get("mkt")).toBe("en-us");
    expect(url.searchParams.get("count")).toBe("5");
    expect(url.searchParams.get("first")).toBe("0");
    expect(url.searchParams.get("SafeSearch")).toBe("Strict");
    expect(url.searchParams.get("ResponseFormat")).toBe("JsonLd");
    expect(url.searchParams.get("SetLang")).toBe("en");
    expect(url.searchParams.get("localcategories")).toBe("EatDrink");
    expect(url.searchParams.get("localcircularview")).toBe("47.61503,-122.1719,5000");
    expect(url.searchParams.get("localmapview")).toBe("47.64,-122.13,47.63,-122.12");
    expect(url.searchParams.get("cc")).toBe("us");
    const headers = calls[0]?.headers;
    expect(headers?.get("Ocp-Apim-Subscription-Key")).toBe("sub-key");
    expect(headers?.get("Accept-Language")).toBe("en-US");
    expect(headers?.get("Pragma")).toBe("no-cache");
    expect(headers?.get("User-Agent")).toBe("orchid-test");
    expect(headers?.get("X-MSEdge-ClientID")).toBe("client-1");
    expect(headers?.get("X-MSEdge-ClientIP")).toBe("127.0.0.1");
    expect(headers?.get("X-Search-Location")).toBe("lat:47.6;long:-122.3;re:22");
    expect(headers?.get("Accept")).toBe("application/ld+json");
  });

  test("rejects an empty search term without performing a request", async () => {
    const { fetch, calls } = mockFetch(() => json(SEARCH_PAYLOAD));
    const client = new OrchidClient({ fetch });
    await expect(client.localSearch({ q: "  " })).rejects.toThrow("q is required");
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ errors: [] }, 429, { "Retry-After": "0" }) : json(SEARCH_PAYLOAD)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const response = await client.localSearch({ q: "coffee" });
    expect(response.places?.totalEstimatedMatches).toBe(10);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ errors: [{ code: "ServerError", message: "down" }] }, 503)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.localSearch({ q: "pizza" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ errors: [{ code: "ServerError", message: "down" }] });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ errors: [] }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.localSearch({ q: "bars" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.localSearch({ q: "shops" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.localSearch({ q: "museums" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects cross-origin base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v7.0/localbusinesses/search")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["GET /v7.0/localbusinesses/search"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({}).success).toBe(false);
    }
  });

  test("local_search handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(SEARCH_PAYLOAD));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "local_search");
    if (!tool) {
      throw new Error("local_search tool missing");
    }
    const result = await tool.handler({ q: "restaurants in seattle" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("SkyCity Restaurant");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("q")).toBe("restaurants in seattle");
  });

  test("local_search handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ errors: [] }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("local_search", { q: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("local_search", { q: "sushi" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});

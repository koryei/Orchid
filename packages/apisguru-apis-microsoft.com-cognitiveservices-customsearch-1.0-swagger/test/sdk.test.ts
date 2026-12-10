import { describe, expect, test } from "bun:test";
import { ApiError, CustomSearchClient, SDK_ENDPOINTS, createClient } from "../src/client.js";
import { MCP_TOOLS, SearchInput, createSearchTool, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Record<string, string>;
}

const SAMPLE = {
  _type: "SearchResponse",
  queryContext: { _type: "QueryContext", originalQuery: "cortana", adultIntent: false },
  webPages: {
    _type: "Web/WebAnswer",
    totalEstimatedMatches: 1,
    isFamilyFriendly: true,
    someResultsRemoved: false,
    webSearchUrl: "https://www.bing.com/search?q=cortana",
    value: [
      {
        _type: "WebPage",
        id: "https://api.cognitive.microsoft.com/api/v7/#WebPages.0",
        name: "Cortana Skills - microsoft.com",
        displayUrl: "https://www.microsoft.com/en-us/cortana/skills/all",
        snippet: "Ask Cortana to guess who I am thinking of.",
        url: "https://www.microsoft.com/en-us/cortana/skills/all",
        dateLastCrawled: "2017-11-27T14:12:00.0000000Z",
        searchTags: [{ name: "search.assetId", content: "abc" }],
        deepLinks: [{ _type: "WebPage", name: "Related", url: "https://example.test/related" }],
      },
    ],
  },
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headers: Record<string, string> = {};
    new Headers(init?.headers).forEach((value, key) => {
      headers[key.toLowerCase()] = value;
    });
    calls.push({ url: String(input), method: init?.method ?? "GET", headers });
    return queue.shift() ?? jsonResponse({ errors: [{ code: "None", message: "unexpected call" }] }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS and MCP_TOOLS both cover GET /search", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    const endpoint = SDK_ENDPOINTS[0];
    expect(endpoint?.method).toBe("GET");
    expect(endpoint?.path).toBe("/search");
    expect(endpoint?.operationId).toBe("CustomInstance_Search");

    const tool = MCP_TOOLS.find((entry) => entry.method === "GET" && entry.path === "/search");
    expect(tool).toBeDefined();
    expect(typeof tool?.handler).toBe("function");
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
    expect(findTool("custom_search")?.path).toBe("/search");
  });
});

describe("CustomSearchClient", () => {
  test("sends the subscription key, SDK header and query parameters", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, apiKey: "secret-key" });
    const result = await client.search({
      customConfig: "123456",
      q: "cortana",
      count: 10,
      offset: 0,
      mkt: "en-us",
      safeSearch: "Moderate",
      setLang: "en",
      textDecorations: true,
      textFormat: "Raw",
    });

    expect(result.queryContext?.originalQuery).toBe("cortana");
    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("GET");
    expect(call?.headers["ocp-apim-subscription-key"]).toBe("secret-key");
    expect(call?.headers["x-bingapis-sdk"]).toBe("true");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://api.cognitive.microsoft.com");
    expect(url.pathname).toBe("/bingcustomsearch/v7.0/search");
    expect(url.searchParams.get("customConfig")).toBe("123456");
    expect(url.searchParams.get("q")).toBe("cortana");
    expect(url.searchParams.get("count")).toBe("10");
    expect(url.searchParams.get("offset")).toBe("0");
    expect(url.searchParams.get("mkt")).toBe("en-us");
    expect(url.searchParams.get("safeSearch")).toBe("Moderate");
    expect(url.searchParams.get("setLang")).toBe("en");
    expect(url.searchParams.get("textDecorations")).toBe("true");
    expect(url.searchParams.get("textFormat")).toBe("Raw");
  });

  test("forwards optional Bing headers and parses the web pages answer", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = new CustomSearchClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.search({
      customConfig: "cfg",
      q: "cortana",
      headers: {
        acceptLanguage: "en-US",
        clientId: "client-1",
        clientIp: "203.0.113.7",
        location: "lat:47.6;long:-122.3;re:100",
        userAgent: "orchid-test",
      },
    });

    expect(result.webPages?.value[0]?.name).toBe("Cortana Skills - microsoft.com");
    expect(result.webPages?.value[0]?.deepLinks?.[0]?.url).toBe("https://example.test/related");
    expect(result.webPages?.totalEstimatedMatches).toBe(1);
    const call = mock.calls[0];
    expect(call?.url).toStartWith("https://example.test/search?");
    expect(call?.headers["accept-language"]).toBe("en-US");
    expect(call?.headers["x-msedge-clientid"]).toBe("client-1");
    expect(call?.headers["x-msedge-clientip"]).toBe("203.0.113.7");
    expect(call?.headers["x-search-location"]).toBe("lat:47.6;long:-122.3;re:100");
    expect(call?.headers["user-agent"]).toBe("orchid-test");
  });

  test("retries a 429 response honouring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ code: "RateLimitExceeded", message: "slow down" }] }, 429, {
        "Retry-After": "0",
      }),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.search({ customConfig: "cfg", q: "cortana" });

    expect(result._type).toBe("SearchResponse");
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 responses before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ code: "ServerError", message: "unavailable" }] }, 503),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 1 });
    const result = await client.search({ customConfig: "cfg", q: "cortana" });

    expect(result.webPages?.value.length).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("throws ApiError with the error body on a 401 without retrying", async () => {
    const errorBody = {
      _type: "ErrorResponse",
      errors: [{ code: "InvalidAuthorization", message: "Access denied" }],
    };
    const mock = makeFetch([jsonResponse(errorBody, 401)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    const failure = client.search({ customConfig: "cfg", q: "cortana" });
    await expect(failure).rejects.toBeInstanceOf(ApiError);
    await failure.catch((error: ApiError) => {
      expect(error.status).toBe(401);
      expect((error.body as typeof errorBody).errors[0]?.code).toBe("InvalidAuthorization");
    });
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a successful response contains malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.search({ customConfig: "cfg", q: "cortana" })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects missing required parameters before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.search({ customConfig: "", q: "cortana" })).rejects.toThrow(
      "customConfig is required"
    );
    await expect(client.search({ customConfig: "cfg", q: "" })).rejects.toThrow("q is required");
    expect(mock.calls.length).toBe(0);
  });

  test("blocks header values containing CRLF sequences", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Test": "a\r\nInjected: 1" } });

    await expect(client.search({ customConfig: "cfg", q: "cortana" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("custom_search handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const tool = createSearchTool({ fetch: mock.fetch, apiKey: "tool-key" });
    const parsed = tool.inputSchema.safeParse({
      customConfig: "cfg",
      q: "cortana",
      count: 5,
      acceptLanguage: "en-US",
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.queryContext?.originalQuery).toBe("cortana");
    expect(mock.calls.length).toBe(1);
    const call = mock.calls[0];
    expect(call?.headers["ocp-apim-subscription-key"]).toBe("tool-key");
    expect(call?.headers["accept-language"]).toBe("en-US");
    const url = new URL(call?.url ?? "");
    expect(url.searchParams.get("count")).toBe("5");
    expect(url.searchParams.get("customConfig")).toBe("cfg");
  });

  test("a per-call apiKey overrides the client key", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const tool = createSearchTool({ fetch: mock.fetch, apiKey: "client-key" });
    const parsed = SearchInput.parse({ customConfig: "cfg", q: "cortana", apiKey: "call-key" });
    await tool.handler(parsed);

    expect(mock.calls[0]?.headers["ocp-apim-subscription-key"]).toBe("call-key");
  });

  test("custom_search schema rejects empty required fields", () => {
    expect(SearchInput.safeParse({ customConfig: "", q: "cortana" }).success).toBe(false);
    expect(SearchInput.safeParse({ customConfig: "cfg", q: "" }).success).toBe(false);
  });

  test("custom_search schema rejects unknown properties and invalid enums", () => {
    expect(SearchInput.safeParse({ customConfig: "cfg", q: "x", unexpected: true }).success).toBe(false);
    expect(SearchInput.safeParse({ customConfig: "cfg", q: "x", safeSearch: "Loose" }).success).toBe(false);
    expect(SearchInput.safeParse({ customConfig: "cfg", q: "x", count: 51 }).success).toBe(false);
  });
});

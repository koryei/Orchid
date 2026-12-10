import { describe, expect, test } from "bun:test";
import {
  ApiError,
  AutoSuggestClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import { AutoSuggestInput, MCP_TOOLS, createAutoSuggestTool, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
}

const SAMPLE = {
  _type: "Suggestions",
  queryContext: { _type: "QueryContext", originalQuery: "a" },
  suggestionGroups: [
    {
      _type: "Suggestions/SuggestionGroup",
      name: "Web",
      searchSuggestions: [
        {
          _type: "SearchAction",
          displayText: "amazon",
          query: "amazon",
          searchKind: "WebSearch",
          url: "https://www.bing.com/search?q=amazon&FORM=USBAPI",
        },
        {
          _type: "SearchAction",
          displayText: "alaska airlines",
          query: "alaska airlines",
          searchKind: "WebSearch",
          url: "https://www.bing.com/search?q=alaska+airlines&FORM=USBAPI",
        },
      ],
    },
  ],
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
  test("SDK_ENDPOINTS and MCP_TOOLS both cover GET /Suggestions", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    const endpoint = SDK_ENDPOINTS[0];
    expect(endpoint?.method).toBe("GET");
    expect(endpoint?.path).toBe("/Suggestions");
    expect(endpoint?.operationId).toBe("AutoSuggest");

    const tool = MCP_TOOLS.find((entry) => entry.method === "GET" && entry.path === "/Suggestions");
    expect(tool).toBeDefined();
    expect(typeof tool?.handler).toBe("function");
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
    expect(findTool("auto_suggest")?.path).toBe("/Suggestions");
  });
});

describe("AutoSuggestClient", () => {
  test("sends q, market and safeSearch query parameters with auth headers", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.autoSuggest({
      subscriptionKey: "secret-key",
      q: "a",
      mkt: "en-us",
      safeSearch: "Moderate",
      setLang: "en",
    });

    expect(result.suggestionGroups[0]?.searchSuggestions.length).toBe(2);
    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://api.cognitive.microsoft.com");
    expect(url.pathname).toBe("/bing/v7.0/Suggestions");
    expect(url.searchParams.get("q")).toBe("a");
    expect(url.searchParams.get("mkt")).toBe("en-us");
    expect(url.searchParams.get("safeSearch")).toBe("Moderate");
    expect(url.searchParams.get("setLang")).toBe("en");
    expect(call?.headers.get("Ocp-Apim-Subscription-Key")).toBe("secret-key");
    expect(call?.headers.get("X-BingApis-SDK")).toBe("true");
  });

  test("serializes ResponseFormat and optional headers", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = new AutoSuggestClient({ fetch: mock.fetch, baseUrl: "https://example.test/bing/v7.0" });
    const result = await client.autoSuggest({
      subscriptionKey: "k",
      q: "bing",
      cc: "us",
      acceptLanguage: "en-US",
      accept: "application/ld+json",
      pragma: "no-cache",
      userAgent: "orchid-test",
      clientId: "client-42",
      clientIp: "10.0.0.1",
      location: "lat:47.6;long:-122.3;re:22",
      responseFormat: ["Json", "JsonLd"],
    });

    expect(result.queryContext?.originalQuery).toBe("a");
    const call = mock.calls[0];
    const url = new URL(call?.url ?? "");
    expect(url.searchParams.get("ResponseFormat")).toBe("Json,JsonLd");
    expect(url.searchParams.get("cc")).toBe("us");
    expect(call?.headers.get("Accept-Language")).toBe("en-US");
    expect(call?.headers.get("Accept")).toBe("application/ld+json");
    expect(call?.headers.get("Pragma")).toBe("no-cache");
    expect(call?.headers.get("User-Agent")).toBe("orchid-test");
    expect(call?.headers.get("X-MSEdge-ClientID")).toBe("client-42");
    expect(call?.headers.get("X-MSEdge-ClientIP")).toBe("10.0.0.1");
    expect(call?.headers.get("X-Search-Location")).toBe("lat:47.6;long:-122.3;re:22");
    expect(call?.url).toStartWith("https://example.test/bing/v7.0/Suggestions?");
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.autoSuggest({ subscriptionKey: "k", q: "a" });

    expect(result._type).toBe("Suggestions");
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.autoSuggest({ subscriptionKey: "k", q: "a" });

    expect(result.suggestionGroups[0]?.name).toBe("Web");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 401 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ errors: [{ code: "InvalidAuthorization" }] }, 401)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.autoSuggest({ subscriptionKey: "k", q: "a" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.autoSuggest({ subscriptionKey: "k", q: "a" })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a missing subscription key or query before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.autoSuggest({ subscriptionKey: "", q: "a" })).rejects.toThrow(
      "subscriptionKey is required"
    );
    await expect(client.autoSuggest({ subscriptionKey: "k", q: "" })).rejects.toThrow("q is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF header injection attempt", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.autoSuggest({ subscriptionKey: "k", q: "a", clientIp: "1.2.3.4\r\nX-Evil: 1" })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("auto_suggest handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const tool = createAutoSuggestTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ subscriptionKey: "k", q: "alaska" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.suggestionGroups[0]?.searchSuggestions[0]?.displayText).toBe("amazon");
    expect(mock.calls.length).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("q")).toBe("alaska");
  });

  test("auto_suggest schema rejects an empty subscription key", () => {
    const parsed = AutoSuggestInput.safeParse({ subscriptionKey: "", q: "a" });
    expect(parsed.success).toBe(false);
  });

  test("auto_suggest schema rejects unknown properties and bad enums", () => {
    expect(AutoSuggestInput.safeParse({ subscriptionKey: "k", q: "a", unexpected: true }).success).toBe(false);
    expect(AutoSuggestInput.safeParse({ subscriptionKey: "k", q: "a", safeSearch: "Loose" }).success).toBe(false);
    expect(AutoSuggestInput.safeParse({ subscriptionKey: "k", q: "a", bingApisSdk: "false" }).success).toBe(false);
  });
});

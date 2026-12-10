import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  SpellCheckClient,
  createClient,
} from "../src/client.js";
import { MCP_TOOLS, SpellCheckInput, createSpellCheckTool, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
}

const SAMPLE = {
  _type: "SpellCheck",
  flaggedTokens: [
    {
      offset: 0,
      token: "micosoft",
      type: "UnknownToken",
      suggestions: [{ suggestion: "microsoft", score: 1 }],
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
    return queue.shift() ?? jsonResponse({ errors: [{ code: "UnexpectedError" }] }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS and MCP_TOOLS both cover POST /spellcheck", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    const endpoint = SDK_ENDPOINTS[0];
    expect(endpoint?.method).toBe("POST");
    expect(endpoint?.path).toBe("/spellcheck");
    expect(endpoint?.operationId).toBe("SpellChecker");

    const tool = MCP_TOOLS.find((entry) => entry.method === "POST" && entry.path === "/spellcheck");
    expect(tool).toBeDefined();
    expect(typeof tool?.handler).toBe("function");
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
    expect(findTool("spell_check")?.path).toBe("/spellcheck");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("SpellCheckClient", () => {
  test("posts to /spellcheck with query parameters and required headers", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, subscriptionKey: "secret-key" });
    const result = await client.spellCheck({
      text: "micosoft",
      preContextText: "the",
      postContextText: "corp",
      mode: "proof",
      market: "en-US",
      setLang: "en",
      actionType: "Edit",
      docId: "doc-1",
      sessionId: "session-1",
      userId: "user-1",
      clientMachineName: "laptop",
      appName: "orchid",
      pragma: "no-cache",
      acceptLanguage: "en-US",
      countryCode: "us",
      userAgent: "orchid-sdk",
      clientId: "client-42",
      clientIp: "10.0.0.7",
      location: "lat:47.6;long:-122.3;re:22",
    });

    expect(result.flaggedTokens[0]?.suggestions?.[0]?.suggestion).toBe("microsoft");
    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("POST");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://api.cognitive.microsoft.com");
    expect(url.pathname).toBe("/bing/v7.0/spellcheck");
    expect(url.searchParams.get("Text")).toBe("micosoft");
    expect(url.searchParams.get("PreContextText")).toBe("the");
    expect(url.searchParams.get("PostContextText")).toBe("corp");
    expect(url.searchParams.get("Mode")).toBe("proof");
    expect(url.searchParams.get("mkt")).toBe("en-US");
    expect(url.searchParams.get("SetLang")).toBe("en");
    expect(url.searchParams.get("ActionType")).toBe("Edit");
    expect(url.searchParams.get("DocId")).toBe("doc-1");
    expect(url.searchParams.get("SessionId")).toBe("session-1");
    expect(url.searchParams.get("UserId")).toBe("user-1");
    expect(url.searchParams.get("ClientMachineName")).toBe("laptop");
    expect(url.searchParams.get("AppName")).toBe("orchid");
    expect(url.searchParams.get("cc")).toBe("us");
    expect(call?.headers.get("Ocp-Apim-Subscription-Key")).toBe("secret-key");
    expect(call?.headers.get("X-BingApis-SDK")).toBe("true");
    expect(call?.headers.get("Pragma")).toBe("no-cache");
    expect(call?.headers.get("Accept-Language")).toBe("en-US");
    expect(call?.headers.get("User-Agent")).toBe("orchid-sdk");
    expect(call?.headers.get("X-MSEdge-ClientID")).toBe("client-42");
    expect(call?.headers.get("X-MSEdge-ClientIP")).toBe("10.0.0.7");
    expect(call?.headers.get("X-Search-Location")).toBe("lat:47.6;long:-122.3;re:22");
  });

  test("honours a custom base URL and omits undefined query parameters", async () => {
    const mock = makeFetch([jsonResponse({ _type: "SpellCheck", flaggedTokens: [] })]);
    const client = new SpellCheckClient({
      fetch: mock.fetch,
      subscriptionKey: "k",
      baseUrl: "https://westus.api.cognitive.microsoft.com/bing/v7.0",
    });
    const result = await client.spellCheck({ text: "nws", accept: "application/ld+json" });

    expect(result.flaggedTokens.length).toBe(0);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://westus.api.cognitive.microsoft.com");
    expect(url.pathname).toBe("/bing/v7.0/spellcheck");
    expect(url.searchParams.get("Text")).toBe("nws");
    expect(url.searchParams.has("Mode")).toBe(false);
    expect(url.searchParams.has("mkt")).toBe(false);
    expect(mock.calls[0]?.headers.get("Accept")).toBe("application/ld+json");
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ code: "RateLimitExceeded" }] }, 429, { "Retry-After": "0" }),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, subscriptionKey: "k", baseDelayMs: 1 });
    const result = await client.spellCheck({ text: "micosoft" });

    expect(result.flaggedTokens[0]?.token).toBe("micosoft");
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ code: "ServerError" }] }, 503),
      jsonResponse({ errors: [{ code: "ServerError" }] }, 503),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, subscriptionKey: "k", baseDelayMs: 1, maxRetries: 2 });
    const result = await client.spellCheck({ text: "micosoft" });

    expect(result._type).toBe("SpellCheck");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 401 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ errors: [{ code: "InvalidAuthorization" }] }, 401)]);
    const client = createClient({ fetch: mock.fetch, subscriptionKey: "k", baseDelayMs: 1 });

    await expect(client.spellCheck({ text: "micosoft" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, subscriptionKey: "k", baseDelayMs: 1 });

    await expect(client.spellCheck({ text: "micosoft" })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects missing text or subscription key before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.spellCheck({ text: "" })).rejects.toThrow("text is required");
    await expect(client.spellCheck({ text: "nws" })).rejects.toThrow("subscriptionKey is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects CRLF sequences in header values", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, subscriptionKey: "k", baseDelayMs: 1 });

    await expect(client.spellCheck({ text: "nws", pragma: "no-cache\r\nX-Injected: 1" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects non-http base URL protocols", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, subscriptionKey: "k", baseUrl: "file:///etc/passwd" });

    await expect(client.spellCheck({ text: "nws" })).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("spell_check handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const tool = createSpellCheckTool({ fetch: mock.fetch, subscriptionKey: "k" });
    const parsed = tool.inputSchema.safeParse({ text: "micosoft", mode: "spell" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.flaggedTokens.length).toBe(1);
    expect(mock.calls.length).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("Text")).toBe("micosoft");
    expect(url.searchParams.get("Mode")).toBe("spell");
  });

  test("spell_check schema rejects an empty text value", () => {
    const parsed = SpellCheckInput.safeParse({ text: "" });
    expect(parsed.success).toBe(false);
  });

  test("spell_check schema rejects unknown properties", () => {
    const parsed = SpellCheckInput.safeParse({ text: "nws", unexpected: true });
    expect(parsed.success).toBe(false);
  });

  test("spell_check schema rejects an unsupported mode", () => {
    const parsed = SpellCheckInput.safeParse({ text: "nws", mode: "grammar" });
    expect(parsed.success).toBe(false);
  });
});

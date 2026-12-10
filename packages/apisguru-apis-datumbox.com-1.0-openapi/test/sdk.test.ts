import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string;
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
      body: typeof init?.body === "string" ? init.body : "",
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

const OK_BODY = { status: 1, result: { positive: 0.91, negative: 0.09 }, output: "positive" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(14);
    expect(SDK_ENDPOINTS.every((entry) => entry.method === "POST")).toBe(true);
    expect(SDK_ENDPOINTS.map((entry) => entry.path)).toContain("/1.0/SentimentAnalysis.json");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("sentimentAnalysis posts a form-encoded body and decodes the JSON envelope", async () => {
    const { fetch, calls } = mockFetch(() => json(OK_BODY));
    const client = new OrchidClient({ fetch, apiKey: "client-key" });
    const result = await client.sentimentAnalysis({ text: "I love this product" });
    expect(result).toEqual(OK_BODY as never);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("http://api.datumbox.com/1.0/SentimentAnalysis.json");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    const body = new URLSearchParams(calls[0]?.body ?? "");
    expect(body.get("api_key")).toBe("client-key");
    expect(body.get("text")).toBe("I love this product");
  });

  test("keywordExtraction forwards n-gram count and a per-call key override", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: 1, result: [] }));
    const client = createClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.keywordExtraction({ text: "machine learning rocks", n: 3, apiKey: "call-key" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/1.0/KeywordExtraction.json");
    const body = new URLSearchParams(calls[0]?.body ?? "");
    expect(body.get("api_key")).toBe("call-key");
    expect(body.get("n")).toBe("3");
  });

  test("documentSimilarity sends both texts", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: 1, result: { similarity: 0.5 } }));
    const client = new OrchidClient({ fetch, apiKey: "k" });
    await client.documentSimilarity({ original: "first text", copy: "second text" });
    const body = new URLSearchParams(calls[0]?.body ?? "");
    expect(body.get("original")).toBe("first text");
    expect(body.get("copy")).toBe("second text");
    expect(body.get("api_key")).toBe("k");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "slow down" }, 429, { "Retry-After": "0" }) : json(OK_BODY)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.languageDetection({ text: "bonjour le monde" });
    expect(result.output).toBe("positive");
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.spamDetection({ text: "buy now" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.topicClassification({ text: "sports news" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.textExtraction({ text: "<p>hi</p>" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.genderDetection({ text: "hello" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects non-HTTP base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/1.0/SentimentAnalysis.json")).toThrow("Unsupported protocol");
  });

  test("rejects header values containing CRLF", async () => {
    const { fetch } = mockFetch(() => json(OK_BODY));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.sentimentAnalysis({ text: "hi" })).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(14);
    expect(keys).toContain("POST /1.0/AdultContentDetection.json");
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("sentiment_analysis handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(OK_BODY));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "sentiment_analysis");
    if (!tool) {
      throw new Error("sentiment_analysis tool missing");
    }
    const result = await tool.handler({ text: "great" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(OK_BODY));
  });

  test("keyword_extraction validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("keyword_extraction", { n: 9 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("keyword_extraction", { text: "abc", n: 2 });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({ status: 1 })).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(14);
  });
});

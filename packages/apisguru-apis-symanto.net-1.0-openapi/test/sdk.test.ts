import { describe, expect, test } from "bun:test";
import { ApiError, SDK_ENDPOINTS, SymantoClient, createClient } from "../src/client.js";
import {
  CommunicationInput,
  LanguageDetectionInput,
  MCP_TOOLS,
  TopicSentimentInput,
  createCommunicationTool,
  createLanguageDetectionTool,
  createTopicSentimentTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string;
}

const POSTS = [{ id: "1", language: "en", text: "I love the service" }];

const PREDICTION_SAMPLE = [
  { id: "1", predictions: [{ prediction: "positive", probability: 0.98 }] },
];

const LANGUAGE_SAMPLE = [{ id: "1", detected_language: "en" }];

const TOPIC_SAMPLE = [
  {
    id: "1",
    language: "en",
    text: "The room was clean but the service was slow.",
    topics: [{ category: "room", topic: "room", polarity: 0.7, start: 4, end: 8, text: "room" }],
    sentiments: [{ category: "clean", scale: 0.7, positive: true, start: 13, end: 18 }],
    topicSentiments: [
      {
        sentence: "The room was clean but the service was slow.",
        topic: { topic: "room", polarity: 0.7 },
        sentiment: { category: "clean", scale: 0.7, positive: true },
      },
    ],
  },
];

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
      body: typeof init?.body === "string" ? init.body : "",
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all seven POST operations of the specification", () => {
    expect(SDK_ENDPOINTS.length).toBe(7);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(keys).toEqual([
      "POST /communication",
      "POST /ekman-emotion",
      "POST /emotion",
      "POST /language-detection",
      "POST /personality",
      "POST /sentiment",
      "POST /topic-sentiment",
    ]);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(typeof endpoint.operationId).toBe("string");
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });

  test("MCP_TOOLS covers the same seven endpoints with schemas and handlers", () => {
    const toolKeys = MCP_TOOLS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(toolKeys).toEqual(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`).sort());
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    expect(findTool("topic_sentiment")?.path).toBe("/topic-sentiment");
    expect(findTool("missing")).toBeUndefined();
  });
});

describe("SymantoClient", () => {
  test("communication posts the body to /communication and parses predictions", async () => {
    const mock = makeFetch([jsonResponse(PREDICTION_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, apiKey: "secret-key" });
    const result = await client.communication(POSTS, { all: true });

    expect(result[0]?.predictions[0]?.prediction).toBe("positive");
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://api.symanto.net");
    expect(url.pathname).toBe("/v1/communication");
    expect(url.searchParams.get("all")).toBe("true");
    expect(JSON.parse(call?.body ?? "{}")).toEqual(POSTS);
  });

  test("omits the all query parameter when it is not provided", async () => {
    const mock = makeFetch([jsonResponse(PREDICTION_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test/v1" });
    await client.sentiment(POSTS);

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.has("all")).toBe(false);
    expect(url.pathname).toBe("/v1/sentiment");
  });

  test("languageDetection posts the detection list and returns detected languages", async () => {
    const mock = makeFetch([jsonResponse(LANGUAGE_SAMPLE)]);
    const client = new SymantoClient({ fetch: mock.fetch });
    const result = await client.languageDetection([{ id: "1", text: "hello world" }]);

    expect(result[0]?.detected_language).toBe("en");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/language-detection");
    expect(JSON.parse(mock.calls[0]?.body ?? "[]")).toEqual([{ id: "1", text: "hello world" }]);
  });

  test("topicSentiment forwards the domain query parameter", async () => {
    const mock = makeFetch([jsonResponse(TOPIC_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.topicSentiment(POSTS, { domain: "Hotel" });

    expect(result[0]?.topics?.[0]?.topic).toBe("room");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("domain")).toBe("Hotel");
  });

  test("rejects an unsupported domain before requesting", async () => {
    const mock = makeFetch([jsonResponse(TOPIC_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.topicSentiment(POSTS, { domain: "Pharmacy" as never })
    ).rejects.toThrow('Invalid domain "Pharmacy"');
    expect(mock.calls.length).toBe(0);
  });

  test("rejects an empty post list and more than 32 posts", async () => {
    const mock = makeFetch([jsonResponse(PREDICTION_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.emotion([])).rejects.toThrow("posts must contain at least 1 entry");
    const many = Array.from({ length: 33 }, () => ({ language: "en", text: "hi" }));
    await expect(client.emotion(many)).rejects.toThrow("posts must contain at most 32 entries");
    expect(mock.calls.length).toBe(0);
  });

  test("retries a 429 response honouring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ detail: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(PREDICTION_SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.personality(POSTS);

    expect(result[0]?.id).toBe("1");
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ detail: "unavailable" }, 503),
      jsonResponse({ detail: "unavailable" }, 503),
      jsonResponse(PREDICTION_SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.ekmanEmotion(POSTS);

    expect(result.length).toBe(1);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 422 validation error without retrying", async () => {
    const mock = makeFetch([
      jsonResponse(
        { detail: [{ loc: ["body"], msg: "field required", type: "value_error.missing" }] },
        422
      ),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.sentiment(POSTS)).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.communication(POSTS)).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse(PREDICTION_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Test": "a\r\nb" } });

    await expect(client.emotion(POSTS)).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a non http base url protocol", async () => {
    const mock = makeFetch([jsonResponse(PREDICTION_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "ftp://example.test" });

    await expect(client.emotion(POSTS)).rejects.toThrow("Unsupported protocol: ftp:");
  });
});

describe("MCP tool handlers", () => {
  test("communication tool validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse(PREDICTION_SAMPLE)]);
    const tool = createCommunicationTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ posts: POSTS, all: false });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result[0]?.predictions[0]?.probability).toBe(0.98);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("all")).toBe("false");
  });

  test("language detection tool forwards the texts", async () => {
    const mock = makeFetch([jsonResponse(LANGUAGE_SAMPLE)]);
    const tool = createLanguageDetectionTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ items: [{ text: "bonjour" }] });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result[0]?.detected_language).toBe("en");
    expect(mock.calls.length).toBe(1);
  });

  test("topic sentiment tool forwards the domain", async () => {
    const mock = makeFetch([jsonResponse(TOPIC_SAMPLE)]);
    const tool = createTopicSentimentTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ posts: POSTS, domain: "Ecom" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await tool.handler(parsed.data);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("domain")).toBe("Ecom");
  });

  test("schemas reject invalid payloads", () => {
    expect(CommunicationInput.safeParse({ posts: [] }).success).toBe(false);
    expect(CommunicationInput.safeParse({ posts: POSTS, unexpected: true }).success).toBe(false);
    expect(LanguageDetectionInput.safeParse({ items: [] }).success).toBe(false);
    expect(
      TopicSentimentInput.safeParse({ posts: POSTS, domain: "Pharmacy" }).success
    ).toBe(false);
    expect(
      TopicSentimentInput.safeParse({ posts: [{ language: "en", text: "" }] }).success
    ).toBe(false);
  });
});

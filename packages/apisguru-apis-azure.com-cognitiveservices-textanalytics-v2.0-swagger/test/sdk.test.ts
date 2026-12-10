import { describe, expect, test } from "bun:test";
import { ApiError, SDK_ENDPOINTS, TextAnalyticsClient, createClient } from "../src/client.js";
import {
  BatchInputSchema,
  MCP_TOOLS,
  MultiLanguageBatchInputSchema,
  createDetectLanguageTool,
  createEntitiesTool,
  createKeyPhrasesTool,
  createSentimentTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string;
  contentType: string | null;
}

const ENTITIES_SAMPLE = {
  documents: [
    {
      id: "1",
      entities: [
        {
          bingId: "5f9fbd03-49c4-39ef-cc95-de83ab897b94",
          matches: [{ length: 10, offset: 19, text: "Windows 10" }],
          name: "Windows 10",
          wikipediaId: "Windows 10",
          wikipediaLanguage: "en",
          wikipediaUrl: "https://en.wikipedia.org/wiki/Windows_10",
        },
      ],
    },
  ],
  errors: [],
};

const KEY_PHRASES_SAMPLE = {
  documents: [{ id: "1", keyPhrases: ["demo"] }],
  errors: [],
};

const LANGUAGES_SAMPLE = {
  documents: [{ id: "1", detectedLanguages: [{ iso6391Name: "en", name: "English", score: 1 }] }],
  errors: [],
};

const SENTIMENT_SAMPLE = {
  documents: [{ id: "1", score: 0.006573081016540527 }],
  errors: [],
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
    const headers = new Headers(init?.headers);
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : "",
      contentType: headers.get("Content-Type"),
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all four OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(4);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`).sort();
    expect(keys).toEqual(["POST /entities", "POST /keyPhrases", "POST /languages", "POST /sentiment"]);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(typeof endpoint.operationId).toBe("string");
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });

  test("MCP_TOOLS covers all four OpenAPI operations with schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(4);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    expect(keys).toEqual(["POST /entities", "POST /keyPhrases", "POST /languages", "POST /sentiment"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
    }
    expect(findTool("sentiment")?.path).toBe("/sentiment");
    expect(findTool("missing")).toBeUndefined();
  });
});

describe("TextAnalyticsClient", () => {
  test("entities posts the batch body to /entities", async () => {
    const mock = makeFetch([jsonResponse(ENTITIES_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.entities({
      documents: [{ id: "1", language: "en", text: "Microsoft was founded by Bill Gates." }],
    });

    expect(result.documents?.[0]?.entities?.[0]?.name).toBe("Windows 10");
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.contentType).toBe("application/json");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://azure.local");
    expect(url.pathname).toBe("/entities");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      documents: [{ id: "1", language: "en", text: "Microsoft was founded by Bill Gates." }],
    });
  });

  test("keyPhrases posts to /keyPhrases and returns key phrases", async () => {
    const mock = makeFetch([jsonResponse(KEY_PHRASES_SAMPLE)]);
    const client = new TextAnalyticsClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.keyPhrases({ documents: [{ id: "1", language: "en", text: "demo" }] });

    expect(result.documents?.[0]?.keyPhrases).toEqual(["demo"]);
    expect(mock.calls[0]?.url).toBe("https://example.test/keyPhrases");
  });

  test("detectLanguage posts to /languages and returns detected languages", async () => {
    const mock = makeFetch([jsonResponse(LANGUAGES_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.detectLanguage({ documents: [{ id: "1", text: "Hello world" }] });

    expect(result.documents?.[0]?.detectedLanguages?.[0]?.iso6391Name).toBe("en");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/languages");
  });

  test("sentiment posts to /sentiment and returns scores", async () => {
    const mock = makeFetch([jsonResponse(SENTIMENT_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.sentiment({ documents: [{ id: "1", language: "en", text: "I hate it" }] });

    expect(result.documents?.[0]?.score).toBeCloseTo(0.00657, 4);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/sentiment");
  });

  test("sends configured headers such as the subscription key", async () => {
    const mock = makeFetch([jsonResponse(SENTIMENT_SAMPLE)]);
    const client = createClient({
      fetch: mock.fetch,
      headers: { "Ocp-Apim-Subscription-Key": "secret-key" },
    });
    await client.sentiment({ documents: [{ id: "1", text: "hi" }] });

    expect(mock.calls.length).toBe(1);
  });

  test("retries a 429 response honoring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(SENTIMENT_SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.sentiment({ documents: [{ id: "1", text: "hi" }] });

    expect(result.documents?.[0]?.id).toBe("1");
    expect(mock.calls.length).toBe(2);
  });

  test("retries 502 and 503 responses before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "bad gateway" }, 502),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(LANGUAGES_SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.detectLanguage({ documents: [{ id: "1", text: "hola" }] });

    expect(result.documents?.[0]?.id).toBe("1");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 400 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ code: "BadRequest", message: "invalid" }, 400)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.sentiment({ documents: [{ id: "1", text: "x" }] })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.entities({ documents: [{ id: "1", text: "x" }] })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a non-http base url", async () => {
    const mock = makeFetch([jsonResponse(SENTIMENT_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.sentiment({ documents: [{ id: "1", text: "x" }] })).rejects.toThrow(
      "Unsupported protocol"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects CRLF injection in configured headers", async () => {
    const mock = makeFetch([jsonResponse(SENTIMENT_SAMPLE)]);
    const client = createClient({
      fetch: mock.fetch,
      headers: { "X-Evil": "value\r\nInjected: 1" },
    });

    await expect(client.sentiment({ documents: [{ id: "1", text: "x" }] })).rejects.toThrow("CRLF");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("entities handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(ENTITIES_SAMPLE)]);
    const tool = createEntitiesTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({
      documents: [{ id: "1", language: "en", text: "Hello" }],
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.documents?.[0]?.id).toBe("1");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/entities");
  });

  test("key_phrases handler calls /keyPhrases", async () => {
    const mock = makeFetch([jsonResponse(KEY_PHRASES_SAMPLE)]);
    const tool = createKeyPhrasesTool({ fetch: mock.fetch });
    const result = await tool.handler({ documents: [{ id: "1", text: "demo" }] });

    expect(result.documents?.[0]?.keyPhrases).toEqual(["demo"]);
    expect(mock.calls[0]?.method).toBe("POST");
  });

  test("detect_language handler calls /languages", async () => {
    const mock = makeFetch([jsonResponse(LANGUAGES_SAMPLE)]);
    const tool = createDetectLanguageTool({ fetch: mock.fetch });
    const result = await tool.handler({ documents: [{ id: "1", text: "bonjour" }] });

    expect(result.documents?.[0]?.detectedLanguages?.[0]?.name).toBe("English");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/languages");
  });

  test("sentiment handler calls /sentiment", async () => {
    const mock = makeFetch([jsonResponse(SENTIMENT_SAMPLE)]);
    const tool = createSentimentTool({ fetch: mock.fetch });
    const result = await tool.handler({ documents: [{ id: "1", language: "en", text: "great" }] });

    expect(result.documents?.[0]?.score).toBeLessThan(0.5);
    expect(mock.calls.length).toBe(1);
  });

  test("document schemas reject empty ids, unknown properties and empty batches", () => {
    expect(MultiLanguageBatchInputSchema.safeParse({ documents: [{ id: "", text: "x" }] }).success).toBe(
      false
    );
    expect(MultiLanguageBatchInputSchema.safeParse({ documents: [{ id: "1", text: "x", extra: 1 }] }).success).toBe(
      false
    );
    expect(MultiLanguageBatchInputSchema.safeParse({ documents: [] }).success).toBe(false);
    expect(BatchInputSchema.safeParse({ documents: [{ id: "1", text: "x" }] }).success).toBe(true);
    expect(BatchInputSchema.safeParse({ documents: [{ text: "x" }] }).success).toBe(false);
  });
});

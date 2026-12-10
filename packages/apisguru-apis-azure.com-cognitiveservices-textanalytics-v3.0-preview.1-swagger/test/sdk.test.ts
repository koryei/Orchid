import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  TextAnalyticsClient,
  createClient,
  type FetchLike,
} from "../src/client";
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
    const body = typeof init?.body === "string" ? init.body : "";
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const languageResult = {
  documents: [{ id: "1", detectedLanguages: [{ name: "English", iso6391Name: "en", score: 1 }] }],
  errors: [],
  modelVersion: "2019-10-01",
};

const sentimentResult = {
  documents: [
    {
      id: "1",
      sentiment: "positive",
      documentScores: { positive: 0.99, neutral: 0.01, negative: 0 },
      sentences: [
        {
          sentiment: "positive",
          sentenceScores: { positive: 0.99, neutral: 0.01, negative: 0 },
          offset: 0,
          length: 12,
        },
      ],
    },
  ],
  errors: [],
  modelVersion: "2019-10-01",
};

const entitiesResult = {
  documents: [
    { id: "1", entities: [{ text: "Seattle", type: "Location", offset: 26, length: 7, score: 0.8 }] },
  ],
  errors: [],
  modelVersion: "2019-10-01",
};

const linkingResult = {
  documents: [
    {
      id: "1",
      entities: [
        {
          name: "Seattle",
          matches: [{ score: 0.15, text: "Seattle", offset: 26, length: 7 }],
          language: "en",
          url: "https://en.wikipedia.org/wiki/Seattle",
          dataSource: "Wikipedia",
          id: "Seattle",
        },
      ],
    },
  ],
  errors: [],
  modelVersion: "2019-10-01",
};

const keyPhrasesResult = {
  documents: [{ id: "1", keyPhrases: ["world", "input text"] }],
  errors: [],
  modelVersion: "2019-10-01",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "POST /entities/linking",
      "POST /entities/recognition/general",
      "POST /entities/recognition/pii",
      "POST /keyPhrases",
      "POST /languages",
      "POST /sentiment",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("TextAnalyticsClient", () => {
  test("languages posts JSON to /languages and decodes the envelope", async () => {
    const { fetch, calls } = mockFetch(() => json(languageResult));
    const client = new TextAnalyticsClient({ fetch, apiKey: "secret-key" });
    const result = await client.languages({
      documents: [{ id: "1", text: "Hello", countryHint: "us" }],
    });
    expect(result).toEqual(languageResult);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.url).toBe("https://azure.local/languages");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(call?.headers.get("Ocp-Apim-Subscription-Key")).toBe("secret-key");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      documents: [{ id: "1", text: "Hello", countryHint: "us" }],
    });
  });

  test("sentiment forwards model-version and showStats query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(sentimentResult));
    const client = createClient({ fetch, baseUrl: "https://example.test/api/" });
    const result = await client.sentiment({
      documents: [{ id: "1", text: "Great product" }],
      modelVersion: "2019-10-01",
      showStats: true,
    });
    expect(result.documents[0]?.sentiment).toBe("positive");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/sentiment");
    expect(url.searchParams.get("model-version")).toBe("2019-10-01");
    expect(url.searchParams.get("showStats")).toBe("true");
  });

  test("entity recognition endpoints hit their own paths", async () => {
    const { fetch, calls } = mockFetch(() => json(entitiesResult));
    const client = new TextAnalyticsClient({ fetch });
    await client.entitiesRecognitionGeneral({ documents: [{ id: "1", text: "Seattle" }] });
    await client.entitiesRecognitionPii({ documents: [{ id: "2", text: "859-98-0987" }] });
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/entities/recognition/general",
      "/entities/recognition/pii",
    ]);
  });

  test("keyPhrases and entityLinking decode their document shapes", async () => {
    const { fetch } = mockFetch((url) =>
      new URL(url).pathname === "/keyPhrases" ? json(keyPhrasesResult) : json(linkingResult)
    );
    const client = new TextAnalyticsClient({ fetch });
    const phrases = await client.keyPhrases({ documents: [{ id: "1", text: "input text" }] });
    const linked = await client.entityLinking({ documents: [{ id: "1", text: "Seattle" }] });
    expect(phrases.documents[0]?.keyPhrases).toEqual(["world", "input text"]);
    expect(linked.documents[0]?.entities[0]?.dataSource).toBe("Wikipedia");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "slow down" }, 429, { "Retry-After": "0" }) : json(languageResult)
    );
    const client = new TextAnalyticsClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.languages({ documents: [{ id: "1", text: "Bonjour" }] })).resolves.toEqual(
      languageResult
    );
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new TextAnalyticsClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .sentiment({ documents: [{ id: "1", text: "x" }] })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "bad key" }, 401));
    const client = new TextAnalyticsClient({ fetch, maxRetries: 3 });
    await expect(client.keyPhrases({ documents: [{ id: "1", text: "x" }] })).rejects.toThrow(
      "HTTP 401"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new TextAnalyticsClient({ fetch, maxRetries: 0 });
    await expect(client.languages({ documents: [{ id: "1", text: "x" }] })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via caller signal and rejects cross-origin base URLs", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new TextAnalyticsClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.languages({ documents: [{ id: "1", text: "x" }] }, { signal: controller.signal })
    ).rejects.toThrow("aborted");

    const badProtocol = new TextAnalyticsClient({ baseUrl: "ftp://example.test" });
    expect(() => badProtocol.buildUrl("/languages")).toThrow("Unsupported protocol");
  });

  test("endpoint option expands the versioned service path", () => {
    const client = new TextAnalyticsClient({
      endpoint: "https://westus.api.cognitive.microsoft.com",
    });
    expect(client.buildUrl("/sentiment").toString()).toBe(
      "https://westus.api.cognitive.microsoft.com/text/analytics/v3.0-preview.1/sentiment"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(
        tool.inputSchema.safeParse({ documents: [{ id: "1", text: "x" }], bogus: 1 }).success
      ).toBe(false);
      expect(tool.inputSchema.safeParse({ documents: [] }).success).toBe(false);
    }
  });

  test("detect_language handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(languageResult));
    const tools = createMcpTools(new TextAnalyticsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "detect_language");
    if (!tool) {
      throw new Error("detect_language tool missing");
    }
    const result = await tool.handler({
      documents: [{ id: "1", text: "Hello", countryHint: "us" }],
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(languageResult);
  });

  test("sentiment handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "bad key" }, 401));
    const server = createMcpServer(new TextAnalyticsClient({ fetch }));
    const invalid = await server.callTool("sentiment", { documents: [{ id: "", text: "x" }] });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text.startsWith("Invalid input:")).toBe(true);
    const failure = await server.callTool("sentiment", { documents: [{ id: "1", text: "x" }] });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("every tool handler round-trips through the mock service", async () => {
    const { fetch, calls } = mockFetch(() => json(entitiesResult));
    const server = createMcpServer(new TextAnalyticsClient({ fetch }));
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of server.tools) {
      const result = await server.callTool(tool.name, { documents: [{ id: "1", text: "Seattle" }] });
      expect(result.isError).toBeUndefined();
    }
    expect(calls).toHaveLength(SDK_ENDPOINTS.length);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(
      new TextAnalyticsClient({ fetch: mockFetch(() => json({})).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});

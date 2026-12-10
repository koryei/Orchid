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

const sampleDocuments = [{ id: "1", text: "Hello world", language: "en" }];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "POST /entities",
      "POST /keyPhrases",
      "POST /languages",
      "POST /sentiment",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("TextAnalyticsClient", () => {
  test("sentiment posts the batch body to /sentiment with auth and JSON headers", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ documents: [{ id: "1", score: 0.9 }], errors: [] })
    );
    const client = new TextAnalyticsClient({ fetch, subscriptionKey: "secret-key" });
    const result = await client.sentiment({ documents: sampleDocuments });
    expect(result.documents?.[0]?.score).toBe(0.9);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://azure.local/text/analytics/v2.1/sentiment");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Ocp-Apim-Subscription-Key")).toBe("secret-key");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ documents: sampleDocuments });
  });

  test("entities and keyPhrases hit their paths and forward showStats", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/entities")
        ? json({ documents: [{ id: "1", entities: [{ name: "Seattle" }] }] })
        : json({ documents: [{ id: "1", keyPhrases: ["hello"] }] })
    );
    const client = createClient({ fetch });
    const entities = await client.entities({ documents: sampleDocuments }, { showStats: true });
    expect(entities.documents?.[0]?.entities?.[0]?.name).toBe("Seattle");
    const phrases = await client.keyPhrases({ documents: sampleDocuments });
    expect(phrases.documents?.[0]?.keyPhrases).toEqual(["hello"]);
    expect(new URL(calls[0]?.url ?? "").search).toBe("?showStats=true");
    expect(new URL(calls[1]?.url ?? "").search).toBe("");
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/text/analytics/v2.1/entities",
      "/text/analytics/v2.1/keyPhrases",
    ]);
  });

  test("detectLanguage posts language documents to /languages", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ documents: [{ id: "1", detectedLanguages: [{ name: "English", score: 1 }] }] })
    );
    const client = new TextAnalyticsClient({ fetch, baseUrl: "https://example.test/analytics/" });
    const result = await client.detectLanguage({
      documents: [{ id: "1", text: "Hello", countryHint: "US" }],
    });
    expect(result.documents?.[0]?.detectedLanguages?.[0]?.iso6391Name).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/analytics/languages");
  });

  test("rejects unsupported protocols and foreign origins", () => {
    expect(() =>
      new TextAnalyticsClient({ baseUrl: "ftp://example.test" }).buildUrl("/sentiment")
    ).toThrow("Unsupported protocol");
    const client = new TextAnalyticsClient({ baseUrl: "https://example.test/v2.1" });
    expect(client.buildUrl("/languages").toString()).toBe("https://example.test/v2.1/languages");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ documents: [] })
    );
    const client = new TextAnalyticsClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.sentiment({ documents: sampleDocuments })).resolves.toEqual({
      documents: [],
    });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unavailable" }, 503));
    const client = new TextAnalyticsClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.keyPhrases({ documents: sampleDocuments }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "Unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "BadRequest" }, 400));
    const client = new TextAnalyticsClient({ fetch, maxRetries: 3 });
    await expect(client.entities({ documents: sampleDocuments })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new TextAnalyticsClient({ fetch, maxRetries: 0 });
    await expect(client.sentiment({ documents: sampleDocuments })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects CRLF header injection", async () => {
    const client = new TextAnalyticsClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.sentiment({ documents: sampleDocuments })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("forwards custom headers and aborts via the caller signal", async () => {
    const controller = new AbortController();
    const seen: Headers[] = [];
    const fetchImpl: FetchLike = (_input, init) => {
      seen.push(new Headers(init?.headers));
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    };
    const client = new TextAnalyticsClient({
      fetch: fetchImpl,
      headers: { "X-Trace": "abc" },
      maxRetries: 0,
    });
    await expect(
      client.sentiment({ documents: sampleDocuments }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
    expect(seen[0]?.get("X-Trace")).toBe("abc");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("sentiment handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ documents: [{ id: "1", score: 0.5 }] }));
    const tools = createMcpTools(new TextAnalyticsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "sentiment");
    if (!tool) {
      throw new Error("sentiment tool missing");
    }
    const result = await tool.handler({ documents: [{ id: "1", text: "Neutral" }] });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"documents\":[{\"id\":\"1\",\"score\":0.5}]}");
  });

  test("detect_language validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unauthorized" }, 401));
    const server = createMcpServer(new TextAnalyticsClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("detect_language", { documents: [{ id: "1" }] });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("detect_language", {
      documents: [{ id: "1", text: "Hello" }],
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new TextAnalyticsClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe(
      "apisguru-apis-azure.com-cognitiveservices-textanalytics-v2.1-swagger"
    );
  });
});

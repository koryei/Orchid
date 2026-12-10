import { describe, expect, test } from "bun:test";
import {
  ApiError,
  LanguageClient,
  SDK_ENDPOINTS,
  buildUrl,
  createClient,
  type FetchLike,
} from "../src/client.js";
import { MCP_TOOLS, callTool, createToolContext, listTools } from "../src/mcp.js";

interface CapturedRequest {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

interface MockResponse {
  readonly status?: number;
  readonly body?: string;
  readonly headers?: Record<string, string>;
}

function mockFetch(responses: MockResponse[]): { fetch: FetchLike; calls: CapturedRequest[] } {
  const calls: CapturedRequest[] = [];
  let index = 0;
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: input,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    const next = responses[Math.min(index, responses.length - 1)] ?? {};
    index += 1;
    return new Response(next.body ?? "", {
      status: next.status ?? 200,
      headers: next.headers ?? { "content-type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

const SANDBOX = "https://language.sandbox.test";

describe("SDK endpoint manifest", () => {
  test("declares one unique operation per OpenAPI path with non-empty operationIds", () => {
    expect(SDK_ENDPOINTS.length).toBe(7);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(7);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.method === "POST")).toBe(true);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.startsWith("language.documents."))).toBe(true);
  });
});

describe("LanguageClient", () => {
  test("analyzes entities and posts the document as JSON", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify({ language: "en", entities: [{ name: "Google", type: "ORGANIZATION", salience: 0.9 }] }) },
    ]);
    const client = createClient({ baseUrl: SANDBOX, fetch });
    const response = await client.analyzeEntities({
      document: { type: "PLAIN_TEXT", content: "Google is in California." },
      encodingType: "UTF8",
    });
    expect(response.language).toBe("en");
    expect(response.entities?.[0]?.name).toBe("Google");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(`${SANDBOX}/v1beta2/documents:analyzeEntities`);
    expect(calls[0]?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}").encodingType).toBe("UTF8");
  });

  test("forwards system query parameters onto the URL", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ score: 0.5, magnitude: 1.5 }) }]);
    const client = new LanguageClient({ baseUrl: SANDBOX, fetch });
    await client.analyzeSentiment(
      { document: { type: "PLAIN_TEXT", content: "I love this." } },
      { query: { prettyPrint: true, quotaUser: "unit-test", alt: "json" } }
    );
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta2/documents:analyzeSentiment");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("quotaUser")).toBe("unit-test");
    expect(url.searchParams.get("alt")).toBe("json");
  });

  test("covers syntax, entity sentiment and annotation calls", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify({ language: "en", tokens: [{ lemma: "run" }] }) },
      { body: JSON.stringify({ language: "en", entities: [] }) },
      { body: JSON.stringify({ language: "en", categories: [{ name: "/Computers", confidence: 0.8 }] }) },
    ]);
    const client = createClient({ baseUrl: SANDBOX, fetch });
    await client.analyzeSyntax({ document: { type: "PLAIN_TEXT", content: "I run." } });
    await client.analyzeEntitySentiment({ document: { type: "PLAIN_TEXT", content: "I run." } });
    const annotated = await client.annotateText({
      document: { type: "PLAIN_TEXT", content: "I run." },
      features: { extractSyntax: true, classifyText: true },
    });
    expect(annotated.categories?.[0]?.confidence).toBe(0.8);
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/v1beta2/documents:analyzeSyntax",
      "/v1beta2/documents:analyzeEntitySentiment",
      "/v1beta2/documents:annotateText",
    ]);
  });

  test("classifies and moderates documents", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify({ categories: [{ name: "/Arts", confidence: 0.7 }] }) },
      { body: JSON.stringify({ moderationCategories: [{ name: "Toxic", confidence: 0.2 }] }) },
    ]);
    const client = createClient({ baseUrl: SANDBOX, fetch });
    const classified = await client.classifyText({
      document: { type: "PLAIN_TEXT", content: "A poem." },
      classificationModelOptions: { v2Model: { contentCategoriesVersion: "V2" } },
    });
    const moderated = await client.moderateText({ document: { type: "PLAIN_TEXT", content: "A poem." } });
    expect(classified.categories?.[0]?.name).toBe("/Arts");
    expect(moderated.moderationCategories?.[0]?.name).toBe("Toxic");
    expect(calls.length).toBe(2);
  });

  test("retries 429 responses honouring Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockFetch([
      { status: 429, headers: { "retry-after": "0" }, body: "[]" },
      { body: JSON.stringify({ language: "en" }) },
    ]);
    const client = createClient({ baseUrl: SANDBOX, fetch, baseDelayMs: 1 });
    const response = await client.analyzeEntities({ document: { type: "PLAIN_TEXT", content: "x" } });
    expect(response.language).toBe("en");
    expect(calls.length).toBe(2);
  });

  test("throws ApiError for a non-retryable failure", async () => {
    const { fetch } = mockFetch([{ status: 400, body: JSON.stringify({ error: { message: "bad document" } }) }]);
    const client = createClient({ baseUrl: SANDBOX, fetch, baseDelayMs: 1 });
    const failure = client.moderateText({ document: { type: "PLAIN_TEXT", content: "x" } });
    await expect(failure).rejects.toBeInstanceOf(ApiError);
    try {
      await failure;
    } catch (error) {
      expect((error as ApiError).status).toBe(400);
    }
  });

  test("sends api key and bearer token headers", async () => {
    const { fetch, calls } = mockFetch([{ body: "{}" }]);
    const client = createClient({ baseUrl: SANDBOX, fetch, apiKey: "key-123", token: "tok-456" });
    await client.classifyText({ document: { type: "PLAIN_TEXT", content: "x" } });
    expect(calls[0]?.headers.get("x-goog-api-key")).toBe("key-123");
    expect(calls[0]?.headers.get("authorization")).toBe("Bearer tok-456");
  });

  test("rejects CRLF header injection and unsafe paths", () => {
    expect(() => createClient({ token: "abc\r\nX-Evil: 1" })).toThrow();
    expect(() => createClient({ headers: { "X-Test": "a\nb" } })).toThrow();
    expect(() => buildUrl(SANDBOX, "/v1beta2/../../admin")).toThrow();
    expect(() => buildUrl("ftp://language.test", "/v1beta2/documents:annotateText")).toThrow();
  });

  test("aborts the request when the timeout elapses", async () => {
    const hanging: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = createClient({ baseUrl: SANDBOX, fetch: hanging, timeoutMs: 5, maxRetries: 0 });
    await expect(client.analyzeSyntax({ document: { type: "PLAIN_TEXT", content: "x" } })).rejects.toThrow();
  });
});

describe("MCP server tools", () => {
  test("exposes one tool per endpoint with strict schemas and executable handlers", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    const covered = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(covered.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
    expect(listTools().length).toBe(MCP_TOOLS.length);
  });

  test("invokes the SDK client through a tool handler", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify({ language: "en", documentSentiment: { score: -0.4, magnitude: 0.4 } }) },
    ]);
    const context = createToolContext({ baseUrl: SANDBOX, fetch });
    const result = await callTool(
      "language_analyzeSentiment",
      { document: { type: "PLAIN_TEXT", content: "This is bad." }, encodingType: "UTF16" },
      context
    );
    expect(result).toEqual({ language: "en", documentSentiment: { score: -0.4, magnitude: 0.4 } });
    expect(calls[0]?.url).toBe(`${SANDBOX}/v1beta2/documents:analyzeSentiment`);
    expect(JSON.parse(calls[0]?.body ?? "{}").encodingType).toBe("UTF16");
  });

  test("passes system query parameters from tool input", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ categories: [] }) }]);
    const context = createToolContext({ baseUrl: SANDBOX, fetch });
    await callTool(
      "language_classifyText",
      { document: { type: "PLAIN_TEXT", content: "hello" }, key: "api-key", prettyPrint: false },
      context
    );
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("key")).toBe("api-key");
    expect(url.searchParams.get("prettyPrint")).toBe("false");
  });

  test("rejects unknown tools and invalid input", async () => {
    const context = createToolContext({ baseUrl: SANDBOX, fetch: mockFetch([{ body: "{}" }]).fetch });
    await expect(callTool("language_missing", {}, context)).rejects.toThrow("Unknown MCP tool");
    await expect(
      callTool("language_analyzeEntities", { document: { type: "NOT_A_TYPE" } }, context)
    ).rejects.toThrow();
    await expect(
      callTool("language_analyzeEntities", { document: {}, extra: 1 }, context)
    ).rejects.toThrow();
  });

  test("annotates text through the tool registry", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify({ language: "en", tokens: [{ lemma: "hi" }], categories: [] }) },
    ]);
    const context = createToolContext({ baseUrl: SANDBOX, fetch });
    const result = await callTool(
      "language_annotateText",
      {
        document: { type: "HTML", content: "<p>hi</p>" },
        features: { extractSyntax: true, extractEntities: true, moderateText: true },
      },
      context
    );
    expect(result).toEqual({ language: "en", tokens: [{ lemma: "hi" }], categories: [] });
    expect(calls[0]?.url).toBe(`${SANDBOX}/v1beta2/documents:annotateText`);
    expect(JSON.parse(calls[0]?.body ?? "{}").features.extractSyntax).toBe(true);
  });
});

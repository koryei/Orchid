import { describe, expect, test } from "bun:test";
import {
  ApiError,
  GeneeaClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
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
      body: typeof init?.body === "string" ? init.body : undefined,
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

const ALL_ENDPOINTS = [
  "GET /account",
  "GET /s1/correction",
  "POST /s1/correction",
  "GET /s1/entities",
  "POST /s1/entities",
  "GET /s1/lemmatize",
  "POST /s1/lemmatize",
  "GET /s1/sentiment",
  "POST /s1/sentiment",
  "GET /s1/topic",
  "POST /s1/topic",
  "GET /status",
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(ALL_ENDPOINTS);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("GeneeaClient", () => {
  test("getInfo hits /account and sends the user_key authorization header", async () => {
    const payload = { type: "trial", remainingQuotas: [{ key: 10 }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new GeneeaClient({ fetch, apiKey: "secret-key" });
    const info = await client.getInfo();
    expect(info).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.geneea.com/account");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("user_key secret-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("correctionGet forwards analysis query params and the diacritize option", async () => {
    const { fetch, calls } = mockFetch(() => json({ correctedText: "Příliš", language: "cs" }));
    const client = createClient({ fetch });
    const result = await client.correctionGet({
      text: "Prilis",
      language: "cs",
      extractor: "article",
      returnTextInfo: true,
      diacritize: "yes",
    });
    expect(result.correctedText).toBe("Příliš");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/s1/correction");
    expect(url.searchParams.get("text")).toBe("Prilis");
    expect(url.searchParams.get("language")).toBe("cs");
    expect(url.searchParams.get("extractor")).toBe("article");
    expect(url.searchParams.get("returnTextInfo")).toBe("true");
    expect(url.searchParams.get("diacritize")).toBe("yes");
  });

  test("correctionPost serializes the JSON request body", async () => {
    const { fetch, calls } = mockFetch(() => json({ correctedText: "Hello", language: "en" }));
    const client = new GeneeaClient({ fetch });
    await client.correctionPost({ text: "Hello", id: "doc-1", diacritize: "no" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      text: "Hello",
      id: "doc-1",
      diacritize: "no",
    });
  });

  test("entitiesGet decodes the named-entity response", async () => {
    const payload = {
      entities: [{ entity: "Prague", links: { dbpedia: "Prague" }, textOffset: 0, type: "location" }],
      language: "en",
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new GeneeaClient({ fetch });
    const result = await client.entitiesGet({ url: "https://example.test/doc" });
    expect(result.entities).toHaveLength(1);
    expect(result.entities[0]?.type).toBe("location");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/s1/entities");
    expect(url.searchParams.get("url")).toBe("https://example.test/doc");
  });

  test("entitiesPost forwards the options object", async () => {
    const { fetch, calls } = mockFetch(() => json({ entities: [], language: "en" }));
    const client = new GeneeaClient({ fetch });
    await client.entitiesPost({ text: "Hello", options: { ner: "strict" } });
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ text: "Hello", options: { ner: "strict" } });
  });

  test("lemmatizeGet and lemmatizePost both reach /s1/lemmatize", async () => {
    const { fetch, calls } = mockFetch(() => json({ language: "en", lemmatizedText: "be" }));
    const client = new GeneeaClient({ fetch });
    const fromGet = await client.lemmatizeGet({ text: "was" });
    const fromPost = await client.lemmatizePost({ text: "was" });
    expect(fromGet.lemmatizedText).toBe("be");
    expect(fromPost.lemmatizedText).toBe("be");
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      "GET /s1/lemmatize",
      "POST /s1/lemmatize",
    ]);
  });

  test("sentimentGet returns the numeric sentiment", async () => {
    const { fetch } = mockFetch(() => json({ language: "en", sentiment: -0.5 }));
    const client = new GeneeaClient({ fetch });
    await expect(client.sentimentGet({ text: "bad" })).resolves.toEqual({
      language: "en",
      sentiment: -0.5,
    });
  });

  test("sentimentPost and topicPost send JSON bodies to their endpoints", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("topic")
        ? json({ confidence: 0.9, labels: [{ confidence: 0.9, label: "sport" }], language: "en", topic: "sport" })
        : json({ language: "en", sentiment: 0.4 })
    );
    const client = new GeneeaClient({ fetch });
    const sentiment = await client.sentimentPost({ text: "good" });
    const topic = await client.topicPost({ text: "match" });
    expect(sentiment.sentiment).toBe(0.4);
    expect(topic.topic).toBe("sport");
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      "POST /s1/sentiment",
      "POST /s1/topic",
    ]);
  });

  test("topicGet returns the label distribution", async () => {
    const payload = {
      confidence: 0.7,
      labels: [{ confidence: 0.7, label: "finance" }],
      language: "en",
      topic: "finance",
    };
    const { fetch } = mockFetch(() => json(payload));
    const client = new GeneeaClient({ fetch });
    const result = await client.topicGet({ id: "doc-9" });
    expect(result.labels[0]?.label).toBe("finance");
  });

  test("getStatus decodes a plain-text status response", async () => {
    const { fetch, calls } = mockFetch(() => new Response("OK", { status: 200 }));
    const client = new GeneeaClient({ fetch });
    await expect(client.getStatus()).resolves.toBe("OK");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/status");
  });

  test("omits undefined and empty query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ language: "en", sentiment: 0 }));
    const client = new GeneeaClient({ fetch });
    await client.sentimentGet({ text: "", language: undefined });
    const url = new URL(calls[0]?.url ?? "");
    expect([...url.searchParams.keys()]).toEqual([]);
  });

  test("honours a custom baseUrl", async () => {
    const { fetch, calls } = mockFetch(() => json({ language: "en", sentiment: 0 }));
    const client = new GeneeaClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.sentimentGet({ text: "hi" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/s1/sentiment");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ type: "trial" })
    );
    const client = new GeneeaClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getInfo()).resolves.toEqual({ type: "trial" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ exception: "Down", message: "down" }, 503));
    const client = new GeneeaClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getStatus().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ exception: "Down", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ exception: "Forbidden", message: "no key" }, 403));
    const client = new GeneeaClient({ fetch, maxRetries: 3 });
    await expect(client.getInfo()).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new GeneeaClient({ fetch, maxRetries: 0 });
    await expect(client.getInfo()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new GeneeaClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getInfo({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new GeneeaClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/status")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new GeneeaClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.getInfo()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("request() dispatches by method and path from the manifest", async () => {
    const { fetch, calls } = mockFetch(() => json({ language: "en", sentiment: 0.1 }));
    const client = new GeneeaClient({ fetch });
    const result = await client.request<{ language: string }>("get", "/s1/sentiment", { text: "ok" });
    expect(result.language).toBe("en");
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("text")).toBe("ok");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(ALL_ENDPOINTS);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_account_info handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ type: "trial" }));
    const tools = createMcpTools(new GeneeaClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_account_info");
    if (!tool) {
      throw new Error("get_account_info tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"type\":\"trial\"}");
  });

  test("correct_text_get validates input and forwards diacritize", async () => {
    const { fetch, calls } = mockFetch(() => json({ correctedText: "Hi", language: "en" }));
    const server = createMcpServer(new GeneeaClient({ fetch }));
    const invalid = await server.callTool("correct_text_get", { diacritize: "maybe" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("correct_text_get", { text: "Hi", diacritize: "auto" });
    expect(ok.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("diacritize")).toBe("auto");
    expect(url.searchParams.get("text")).toBe("Hi");
  });

  test("correct_text_post forwards the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ correctedText: "Hi", language: "en" }));
    const server = createMcpServer(new GeneeaClient({ fetch }));
    const result = await server.callTool("correct_text_post", { text: "Hi", id: "d1" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ text: "Hi", id: "d1" });
  });

  test("every analysis tool reaches its own endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json({ language: "en" }));
    const server = createMcpServer(new GeneeaClient({ fetch }));
    const names = [
      "recognize_entities_get",
      "recognize_entities_post",
      "lemmatize_get",
      "lemmatize_post",
      "analyse_sentiment_get",
      "analyse_sentiment_post",
      "detect_topic_get",
      "detect_topic_post",
      "get_service_status",
    ];
    for (const name of names) {
      const result = await server.callTool(name, {});
      expect(result.isError).toBeUndefined();
    }
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      "GET /s1/entities",
      "POST /s1/entities",
      "GET /s1/lemmatize",
      "POST /s1/lemmatize",
      "GET /s1/sentiment",
      "POST /s1/sentiment",
      "GET /s1/topic",
      "POST /s1/topic",
      "GET /status",
    ]);
  });

  test("analysis tools report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ exception: "Boom", message: "boom" }, 500));
    const server = createMcpServer(new GeneeaClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("analyse_sentiment_get", { text: "jazz" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new GeneeaClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(ALL_ENDPOINTS.length);
  });
});

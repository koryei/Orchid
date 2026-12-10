import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /v2",
      "POST /v2",
      "GET /v2/detect",
      "POST /v2/detect",
      "GET /v2/languages",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listTranslations sends repeated q params and the target language", async () => {
    const payload = { translations: [{ translatedText: "Hola", detectedSourceLanguage: "en" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, apiKey: "client-key" });
    const result = await client.listTranslations({ q: ["hello", "world"], target: "es" });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://translation.googleapis.com");
    expect(url.pathname).toBe("/language/translate/v2");
    expect(url.searchParams.getAll("q")).toEqual(["hello", "world"]);
    expect(url.searchParams.get("target")).toBe("es");
    expect(url.searchParams.get("key")).toBe("client-key");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listTranslations forwards cid, format, model, source and common params", async () => {
    const { fetch, calls } = mockFetch(() => json({ translations: [] }));
    const client = createClient({ fetch });
    await client.listTranslations({
      q: "hello",
      target: "de",
      cid: ["one", "two"],
      format: "text",
      model: "nmt",
      source: "en",
      xgafv: "2",
      alt: "json",
      prettyPrint: true,
      quotaUser: "bucket",
      fields: "translations",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.getAll("cid")).toEqual(["one", "two"]);
    expect(url.searchParams.get("format")).toBe("text");
    expect(url.searchParams.get("model")).toBe("nmt");
    expect(url.searchParams.get("source")).toBe("en");
    expect(url.searchParams.get("$.xgafv")).toBe("2");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("quotaUser")).toBe("bucket");
    expect(url.searchParams.get("fields")).toBe("translations");
  });

  test("translateText POSTs a JSON body and sets the content type", async () => {
    const payload = { translations: [{ translatedText: "Bonjour" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    const result = await client.translateText({ q: ["hi"], target: "fr", format: "text" });
    expect(result).toEqual(payload);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ q: ["hi"], target: "fr", format: "text" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v2");
  });

  test("listDetections and detectLanguage hit /v2/detect with GET and POST", async () => {
    const detections = { detections: [[{ language: "en", confidence: 0.9, isReliable: true }]] };
    const { fetch, calls } = mockFetch(() => json(detections));
    const client = new OrchidClient({ fetch });
    expect(await client.listDetections({ q: ["hello", "world"] })).toEqual(detections);
    expect(await client.detectLanguage({ q: ["hello"] })).toEqual(detections);
    expect(calls.map((call) => call.method)).toEqual(["GET", "POST"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/language/translate/v2/detect");
    expect(new URL(calls[0]?.url ?? "").searchParams.getAll("q")).toEqual(["hello", "world"]);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ q: ["hello"] });
  });

  test("listLanguages returns supported languages and honours key override", async () => {
    const payload = { languages: [{ language: "en", name: "English" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, apiKey: "client-key" });
    const result = await client.listLanguages({ target: "en", key: "call-key" });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/language/translate/v2/languages");
    expect(url.searchParams.get("target")).toBe("en");
    expect(url.searchParams.get("key")).toBe("call-key");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ error: { message: "rate" } }, 429, { "Retry-After": "0" })
        : json({ languages: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listLanguages()).resolves.toEqual({ languages: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listLanguages().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "bad key" } }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.translateText({ q: ["hi"], target: "fr" })).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listLanguages()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listLanguages({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols in the base URL", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v2/languages")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF injection in configured headers", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "ok\r\nInjected: 1" }, maxRetries: 0 });
    await expect(client.listLanguages()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "GET /v2",
      "POST /v2",
      "GET /v2/detect",
      "POST /v2/detect",
      "GET /v2/languages",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_languages handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ languages: [{ language: "en", name: "English" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_languages");
    if (!tool) {
      throw new Error("list_languages tool missing");
    }
    const result = await tool.handler({ target: "en" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"languages":[{"language":"en","name":"English"}]}');
  });

  test("translate_text handler validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "bad key" } }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("translate_text", { q: [] });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("translate_text", { q: ["hi"], target: "fr" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("detection handlers cover both methods", async () => {
    const { fetch, calls } = mockFetch(() => json({ detections: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    expect((await server.callTool("list_detections", { q: "hello" })).isError).toBeUndefined();
    expect((await server.callTool("detect_language", { q: ["hello"] })).isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "POST"]);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });
});

import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type CheckSpellingResult,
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
    const body = typeof init?.body === "string" ? init.body : undefined;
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

const SPELLING_PAYLOAD: CheckSpellingResult = {
  text: "\u0414\u043e\u0431\u0440\u044b\u0439 \u0432\u0435\u0435!",
  corrected: "\u0414\u043e\u0431\u0440\u044b\u0439 \u0432\u0435\u0447\u0435\u0440!",
  lang_code: "ru",
  suggestions: [{ pos: 7, len: 3, word: "\u0432\u0435\u0435", s: ["\u0432\u0435\u0447\u0435\u0440", "\u0432\u0435\u0441"] }],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(["POST /check_spelling"]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("checkSpellingRussian posts the text and language as JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(SPELLING_PAYLOAD));
    const client = new OrchidClient({ fetch });
    const result = await client.checkSpellingRussian({
      text: "\u0414\u043e\u0431\u0440\u044b\u0439 \u0432\u0435\u0435!",
      langCode: "ru",
    });
    expect(result.corrected).toBe(SPELLING_PAYLOAD.corrected);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://spellcheckpro.p.rapidapi.com/check_spelling");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      text: "\u0414\u043e\u0431\u0440\u044b\u0439 \u0432\u0435\u0435!",
      lang_code: "ru",
    });
  });

  test("forwards the RapidAPI key from client options and per-call params", async () => {
    const { fetch, calls } = mockFetch(() => json(SPELLING_PAYLOAD));
    const client = createClient({ fetch, rapidApiKey: "client-key" });
    await client.checkSpellingRussian({ text: "abc" });
    expect(calls[0]?.headers.get("X-RapidAPI-Key")).toBe("client-key");
    await client.checkSpellingRussian({ text: "abc", rapidApiKey: "call-key" });
    expect(calls[1]?.headers.get("X-RapidAPI-Key")).toBe("call-key");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ text: "abc" });
  });

  test("honours a custom baseUrl and normalises the trailing slash", async () => {
    const { fetch, calls } = mockFetch(() => json(SPELLING_PAYLOAD));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.checkSpellingRussian({ text: "abc", langCode: "ru" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/check_spelling");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(SPELLING_PAYLOAD)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.checkSpellingRussian({ text: "abc" })).resolves.toEqual(SPELLING_PAYLOAD);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.checkSpellingRussian({ text: "abc" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 400, message: "bad text" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.checkSpellingRussian({ text: "" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.checkSpellingRussian({ text: "abc" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.checkSpellingRussian({ text: "abc" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/check_spelling")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(SPELLING_PAYLOAD));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.checkSpellingRussian({ text: "abc" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(["POST /check_spelling"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("check_spelling_russian handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(SPELLING_PAYLOAD));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "check_spelling_russian");
    if (!tool) {
      throw new Error("check_spelling_russian tool missing");
    }
    const result = await tool.handler({ text: "\u043f\u0440\u0438\u0432\u0435\u0442", langCode: "ru" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(SPELLING_PAYLOAD);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      text: "\u043f\u0440\u0438\u0432\u0435\u0442",
      lang_code: "ru",
    });
  });

  test("validates input before calling the API", async () => {
    const { fetch, calls } = mockFetch(() => json(SPELLING_PAYLOAD));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("check_spelling_russian", { text: "" });
    expect(invalid.isError).toBe(true);
    const wrongLang = await server.callTool("check_spelling_russian", { text: "abc", langCode: "1" });
    expect(wrongLang.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: 500, message: "boom" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("check_spelling_russian", { text: "abc" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(SPELLING_PAYLOAD)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});

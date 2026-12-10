import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DEFAULT_BASE_URL,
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
  body: unknown;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body: init?.body });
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
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(["POST /recognize-language/"]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });

  test("defaults to the OpenAPI server URL", () => {
    expect(new OrchidClient().baseUrl).toBe(DEFAULT_BASE_URL);
    expect(DEFAULT_BASE_URL).toBe("https://language-identification-prediction.p.rapidapi.com/v1");
  });
});

describe("OrchidClient", () => {
  test("recognizeLanguage posts multipart text and decodes JSON", async () => {
    const { fetch, calls } = mockFetch(() => json({ language: "French", confidence: 0.98 }));
    const client = new OrchidClient({ fetch, rapidApiKey: "test-key" });
    const result = await client.recognizeLanguage({ text: "Bonjour le monde" });
    expect(result).toEqual({ language: "French", confidence: 0.98 });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(
      "https://language-identification-prediction.p.rapidapi.com/v1/recognize-language/"
    );
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("X-RapidAPI-Key")).toBe("test-key");
    expect(calls[0]?.headers.get("X-RapidAPI-Host")).toBe(
      "language-identification-prediction.p.rapidapi.com"
    );
    const body = calls[0]?.body;
    expect(body instanceof FormData).toBe(true);
    if (body instanceof FormData) {
      expect(body.get("text")).toBe("Bonjour le monde");
    }
  });

  test("recognizeLanguage honours a custom base URL and header overrides", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = createClient({
      fetch,
      baseUrl: "https://example.test/api/",
      rapidApiHost: "custom.host",
      headers: { "X-Trace": "abc" },
    });
    const result = await client.recognizeLanguage({ text: "hello" });
    expect(result).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/recognize-language/");
    expect(calls[0]?.headers.get("X-RapidAPI-Host")).toBe("custom.host");
    expect(calls[0]?.headers.get("X-Trace")).toBe("abc");
    expect(calls[0]?.headers.get("X-RapidAPI-Key")).toBeNull();
  });

  test("recognizeLanguage rejects empty text before calling the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.recognizeLanguage({ text: "" })).rejects.toThrow(
      "recognizeLanguage requires a non-empty text parameter"
    );
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json({ language: "English" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.recognizeLanguage({ text: "hello" })).resolves.toEqual({
      language: "English",
    });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.recognizeLanguage({ text: "hello" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.recognizeLanguage({ text: "hello" })).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.recognizeLanguage({ text: "hello" })).rejects.toThrow(
      "Malformed JSON response"
    );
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
      client.recognizeLanguage({ text: "hello" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/recognize-language/")).toThrow("Unsupported protocol");

    const { fetch } = mockFetch(() => json({}));
    const injected = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nB: c" } });
    await expect(injected.recognizeLanguage({ text: "hello" })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "POST /recognize-language/",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("recognize_language handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ language: "German" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "recognize_language");
    if (!tool) {
      throw new Error("recognize_language tool missing");
    }
    const result = await tool.handler({ text: "Guten Tag" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"language\":\"German\"}");
    expect(calls).toHaveLength(1);
  });

  test("recognize_language per-call key override keeps the client transport", async () => {
    const { fetch, calls } = mockFetch(() => json({ language: "Spanish" }));
    const tools = createMcpTools(new OrchidClient({ fetch, rapidApiKey: "client-key" }));
    const tool = tools.find((entry) => entry.name === "recognize_language");
    if (!tool) {
      throw new Error("recognize_language tool missing");
    }
    await tool.handler({ text: "Hola", rapidApiKey: "call-key" });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.headers.get("X-RapidAPI-Key")).toBe("call-key");
  });

  test("recognize_language validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("recognize_language", { text: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("recognize_language", { text: "hello" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
    expect(server.name).toBe("apisguru-apis-rapidapi.com-language-identification-1.0.0-swagger");
  });
});

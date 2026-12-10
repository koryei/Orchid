import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type TranslationResponse,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers) });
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

const YODA_OK: TranslationResponse = {
  success: { total: 1 },
  contents: {
    translated: "Lost a planet,  master obiwan has. ",
    text: "Master Obiwan has lost a planet.",
    translation: "yoda",
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every FunTranslations OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(36);
    expect(new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).size).toBe(36);
    expect(SDK_ENDPOINTS.every((e) => e.method === "GET" && e.path.startsWith("/translate/"))).toBe(true);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(SDK_ENDPOINTS.map((e) => e.path)).toContain("/translate/morse/audio");
  });
});

describe("OrchidClient", () => {
  test("translateYoda sends text as a query parameter and decodes the envelope", async () => {
    const { fetch, calls } = mockFetch(() => json(YODA_OK));
    const client = new OrchidClient({ fetch });
    const result = await client.translateYoda("Master Obiwan has lost a planet.");
    expect(result.contents?.translation).toBe("yoda");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("http://api.funtranslations.com");
    expect(url.pathname).toBe("/translate/yoda");
    expect(url.searchParams.get("text")).toBe("Master Obiwan has lost a planet.");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("sends the API secret header when an api key is configured", async () => {
    const { fetch, calls } = mockFetch(() => json(YODA_OK));
    const client = createClient({ fetch, apiKey: "secret-key" });
    await client.translatePirate("Hello sir!");
    expect(calls[0]?.headers.get("X-Funtranslations-Api-Secret")).toBe("secret-key");
  });

  test("translateMorseAudio forwards text, speed and tone", async () => {
    const { fetch, calls } = mockFetch(() => json({ success: { total: 1 }, contents: { speed: "5 WPM" } }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    const result = await client.translateMorseAudio({ text: "sos", speed: 5, tone: 700 });
    expect(result.contents?.speed).toBe("5 WPM");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/translate/morse/audio");
    expect(url.searchParams.get("text")).toBe("sos");
    expect(url.searchParams.get("speed")).toBe("5");
    expect(url.searchParams.get("tone")).toBe("700");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(YODA_OK)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.translateYoda("hi");
    expect(result.contents?.translation).toBe("yoda");
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 503, message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.translateSith("hi").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: 503, message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 unauthorised responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 401, message: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.translateYoda("hi")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.translateMinion("hi")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via a caller supplied signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.translateYoda("hi", { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects cross-origin and non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/translate/yoda")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const toolKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    const sdkKeys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`).sort();
    expect(toolKeys).toEqual(sdkKeys);
    expect(new Set(toolKeys).size).toBe(36);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("text tool handlers execute the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(YODA_OK));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "translate_yoda");
    if (!tool) {
      throw new Error("translate_yoda tool missing");
    }
    const result = await tool.handler({ text: "Master Obiwan has lost a planet." });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(YODA_OK));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/translate/yoda");
  });

  test("morse audio tool validates numeric input", async () => {
    const { fetch, calls } = mockFetch(() => json({ success: { total: 1 } }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("translate_morse_audio", { text: "sos", speed: "fast", tone: 700 });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const valid = await server.callTool("translate_morse_audio", { text: "sos", speed: 5, tone: 700 });
    expect(valid.isError).toBeUndefined();
    expect(calls).toHaveLength(1);
  });

  test("HTTP failures and unknown tools return error results", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: 401, message: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("translate_yoda", { text: "hi" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(36);
  });
});

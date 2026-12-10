import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type BrailleCharacterResponse,
  type BrailleDisplayResponse,
  type FetchLike,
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
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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

const displayPayload: BrailleDisplayResponse = {
  success: { total: 1 },
  contents: {
    translated: "  ,fun ,transl,ns has \"s?+ =\r\n\"ey\"o4\r\n",
    text: "Fun Translations has something for everyone.",
    translation: { source: "english", destination: "braille display" },
  },
};

const unicodePayload: BrailleCharacterResponse = {
  success: { total: 1 },
  contents: {
    translated: ["⠀", "⠠", "⠋"],
    text: "Fun",
    translation: { source: "english", destination: "braille unicode" },
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /translate/braille",
      "GET /translate/braille/dots",
      "GET /translate/braille/html",
      "GET /translate/braille/image",
      "GET /translate/braille/unicode",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("translateBraille hits /translate/braille with the text query and decodes the envelope", async () => {
    const { fetch, calls } = mockFetch(() => json(displayPayload));
    const client = new OrchidClient({ fetch, apiSecret: "secret-value" });
    const result = await client.translateBraille({ text: "Fun Translations" });
    expect(result).toEqual(displayPayload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.funtranslations.com");
    expect(url.pathname).toBe("/translate/braille");
    expect(url.searchParams.get("text")).toBe("Fun Translations");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("X-Funtranslations-Api-Secret")).toBe("secret-value");
  });

  test("translateBrailleDots, Html, Image and Unicode call their own paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      json({
        success: { total: 1 },
        contents: {
          translated: [url.pathname],
          text: "x",
          translation: { source: "english", destination: url.pathname },
        },
      })
    );
    const client = createClient({ fetch });
    const dots = await client.translateBrailleDots({ text: "x" });
    const html = await client.translateBrailleHtml({ text: "x" });
    const image = await client.translateBrailleImage({ text: "x" });
    const unicode = await client.translateBrailleUnicode({ text: "x" });
    expect(dots.contents.translated[0]).toBe("/translate/braille/dots");
    expect(html.contents.translated[0]).toBe("/translate/braille/html");
    expect(image.contents.translated[0]).toBe("/translate/braille/image");
    expect(unicode.contents.translated[0]).toBe("/translate/braille/unicode");
    expect(calls.map((c) => new URL(c.url).pathname)).toEqual([
      "/translate/braille/dots",
      "/translate/braille/html",
      "/translate/braille/image",
      "/translate/braille/unicode",
    ]);
  });

  test("translateBrailleUnicode decodes a character list response", async () => {
    const { fetch } = mockFetch(() => json(unicodePayload));
    const client = new OrchidClient({ fetch });
    const result = await client.translateBrailleUnicode({ text: "Fun" });
    expect(result.contents.translated).toEqual(["⠀", "⠠", "⠋"]);
    expect(result.contents.translation.destination).toBe("braille unicode");
  });

  test("omits the secret header when no secret is configured", async () => {
    const { fetch, calls } = mockFetch(() => json(displayPayload));
    const client = new OrchidClient({ fetch });
    await client.translateBraille({ text: "hello" });
    expect(calls[0]?.headers.get("X-Funtranslations-Api-Secret")).toBeNull();
  });

  test("rejects empty text before performing any request", async () => {
    const { fetch, calls } = mockFetch(() => json(displayPayload));
    const client = new OrchidClient({ fetch });
    await expect(client.translateBraille({ text: "" })).rejects.toThrow(
      "Missing required query parameter: text"
    );
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(displayPayload)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.translateBraille({ text: "hi" })).resolves.toEqual(displayPayload);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.translateBrailleDots({ text: "hi" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 unauthorized responses", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ error: { code: 401, message: "Unauthorized" } }, 401)
    );
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.translateBrailleHtml({ text: "hi" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.translateBrailleImage({ text: "hi" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.translateBraille({ text: "hi" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/translate/braille")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /translate/braille",
      "GET /translate/braille/dots",
      "GET /translate/braille/html",
      "GET /translate/braille/image",
      "GET /translate/braille/unicode",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("translate_braille handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(displayPayload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "translate_braille");
    if (!tool) {
      throw new Error("translate_braille tool missing");
    }
    const result = await tool.handler({ text: "Fun Translations" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(displayPayload));
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: 401 } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("translate_braille_unicode", { text: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("translate_braille_unicode", { text: "Fun" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });
});

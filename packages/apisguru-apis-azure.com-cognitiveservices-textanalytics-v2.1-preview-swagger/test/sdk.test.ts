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
  body: unknown;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const rawBody = typeof init?.body === "string" ? init.body : null;
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: rawBody === null ? null : JSON.parse(rawBody),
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

const entitiesPayload = {
  documents: [
    {
      id: "1",
      entities: [
        {
          name: "Microsoft",
          type: "Organization",
          matches: [{ text: "Microsoft", offset: 0, length: 9 }],
        },
      ],
    },
  ],
  errors: [],
};

const keyPhrasesPayload = {
  documents: [{ id: "1", keyPhrases: ["demo"] }],
  errors: [],
};

const languagesPayload = {
  documents: [
    { id: "1", detectedLanguages: [{ iso6391Name: "en", name: "English", score: 1 }] },
  ],
  errors: [],
};

const sentimentPayload = {
  documents: [{ id: "1", score: 0.9733303189277649 }],
  errors: [],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /entities",
      "POST /keyPhrases",
      "POST /languages",
      "POST /sentiment",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("entities posts the batch body and decodes the JSON envelope", async () => {
    const { fetch, calls } = mockFetch(() => json(entitiesPayload));
    const client = new OrchidClient({ fetch, subscriptionKey: "sub-key" });
    const result = await client.entities({
      documents: [{ id: "1", language: "en", text: "Microsoft was founded in 1975" }],
    });
    expect(result).toEqual(entitiesPayload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/text/analytics/v2.1-preview/entities");
    expect(calls[0]?.headers.get("Ocp-Apim-Subscription-Key")).toBe("sub-key");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.body).toEqual({
      documents: [{ id: "1", language: "en", text: "Microsoft was founded in 1975" }],
    });
  });

  test("keyPhrases hits /keyPhrases and returns parsed phrases", async () => {
    const { fetch, calls } = mockFetch(() => json(keyPhrasesPayload));
    const client = createClient({ fetch });
    const result = await client.keyPhrases({ documents: [{ id: "1", text: "demo text" }] });
    expect(result.documents?.[0]?.keyPhrases).toEqual(["demo"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/text/analytics/v2.1-preview/keyPhrases");
  });

  test("detectLanguage hits /languages with a plain batch body", async () => {
    const { fetch, calls } = mockFetch(() => json(languagesPayload));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/text/analytics/v2.1-preview/" });
    const result = await client.detectLanguage({ documents: [{ id: "1", text: "Hello world" }] });
    expect(result).toEqual(languagesPayload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/text/analytics/v2.1-preview/languages");
    expect(calls[0]?.body).toEqual({ documents: [{ id: "1", text: "Hello world" }] });
  });

  test("sentiment hits /sentiment and returns document scores", async () => {
    const { fetch } = mockFetch(() => json(sentimentPayload));
    const client = new OrchidClient({ fetch });
    const result = await client.sentiment({ documents: [{ id: "1", language: "en", text: "I love it" }] });
    expect(result).toEqual(sentimentPayload);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(sentimentPayload)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.sentiment({ documents: [{ id: "1", text: "ok" }] })).resolves.toEqual(
      sentimentPayload
    );
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.keyPhrases({ documents: [{ id: "1", text: "x" }] }).catch(
      (err: unknown) => err
    );
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "Unavailable", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.detectLanguage({ documents: [{ id: "1", text: "x" }] })).rejects.toThrow(
      "HTTP 401"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.entities({ documents: [{ id: "1", text: "x" }] })).rejects.toThrow(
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
      client.sentiment({ documents: [{ id: "1", text: "x" }] }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/languages")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF injection in configured headers", async () => {
    const { fetch } = mockFetch(() => json(languagesPayload));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" }, maxRetries: 0 });
    await expect(client.detectLanguage({ documents: [{ id: "1", text: "x" }] })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "POST /entities",
      "POST /keyPhrases",
      "POST /languages",
      "POST /sentiment",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("detect_language handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(languagesPayload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "detect_language");
    if (!tool) {
      throw new Error("detect_language tool missing");
    }
    const result = await tool.handler({ documents: [{ id: "1", text: "Hello" }] });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(languagesPayload));
  });

  test("entities handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("entities", { documents: [] });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("entities", { documents: [{ id: "1", text: "x" }] });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("sentiment and key_phrases handlers return mocked payloads", async () => {
    const { fetch } = mockFetch((url) =>
      json(url.pathname.endsWith("/sentiment") ? sentimentPayload : keyPhrasesPayload)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const sentiment = await server.callTool("sentiment", { documents: [{ id: "1", text: "great" }] });
    expect(sentiment.isError).toBeUndefined();
    expect(sentiment.content[0]?.text).toBe(JSON.stringify(sentimentPayload));
    const phrases = await server.callTool("key_phrases", { documents: [{ id: "1", text: "demo" }] });
    expect(phrases.isError).toBeUndefined();
    expect(phrases.content[0]?.text).toBe(JSON.stringify(keyPhrasesPayload));
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});

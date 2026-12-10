import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  SedraClient,
  createClient,
  fillPath,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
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
      body: typeof init?.body === "string" ? init.body : null,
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

const LEXEME = {
  lexeme: { id: 1, uri: "https://sedra.bethmardutho.org/api/lexeme/1.json" },
  syriac: "ܐܒܪܐ",
  categoryType: "noun",
  glosses: { english: ["father"] },
};

const WORDS = [
  {
    word: { id: 2, uri: "https://sedra.bethmardutho.org/api/word/2.json" },
    lexeme: { id: 1, uri: "https://sedra.bethmardutho.org/api/lexeme/1.json" },
    syriac: "ܐܒܪܐ",
    state: "emphatic",
    number: "singular",
  },
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(2);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(2);
    expect(keys).toContain("GET /lexeme/{id}");
    expect(keys).toContain("GET /word/{id}");
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });

  test("fillPath substitutes and encodes placeholders", () => {
    expect(fillPath("/lexeme/{id}", { id: 30862 })).toBe("/lexeme/30862");
    expect(fillPath("/word/{id}", { id: "ܐܒܪܐ" })).toBe(`/word/${encodeURIComponent("ܐܒܪܐ")}`);
    expect(() => fillPath("/word/{id}", {})).toThrow("Missing path parameter: id");
  });
});

describe("SedraClient", () => {
  test("getLexeme requests the lexeme path and decodes JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(LEXEME));
    const client = new SedraClient({ fetch });
    await expect(client.getLexeme({ id: 30862 })).resolves.toEqual(LEXEME);
    expect(calls[0]?.url).toBe("https://sedra.bethmardutho.org/api/lexeme/30862");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getWord accepts Syriac text and returns the word array", async () => {
    const { fetch, calls } = mockFetch(() => json(WORDS));
    const client = createClient({ fetch });
    await expect(client.getWord({ id: "ܐܒܪܐ" })).resolves.toEqual(WORDS);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://sedra.bethmardutho.org");
    expect(url.pathname).toBe(`/api/word/${encodeURIComponent("ܐܒܪܐ")}`);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(LEXEME)
    );
    const client = new SedraClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getLexeme({ id: 1 })).resolves.toEqual(LEXEME);
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError for non-retryable failures without retrying", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "not found" }, 404));
    const client = new SedraClient({ fetch, maxRetries: 3 });
    const error = await client.getWord({ id: 9 }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ message: "not found" });
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON and unsafe base URLs", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new SedraClient({ fetch, maxRetries: 0 });
    await expect(client.getLexeme({ id: 1 })).rejects.toThrow("Malformed JSON response");
    expect(() => new SedraClient({ baseUrl: "ftp://example.test" }).buildUrl("/word/1")).toThrow(
      "Unsupported protocol"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new SedraClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getWord({ id: 1, signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new SedraClient({ fetch, headers: { "X-Bad": "a\r\nb" }, maxRetries: 0 });
    await expect(client.getLexeme({ id: 1 })).rejects.toThrow("Invalid CRLF sequence");
  });

  test("normalizes dot segments inside the configured origin", () => {
    const client = new SedraClient();
    const url = client.buildUrl("/word/../../evil", { q: "x" });
    expect(url.origin).toBe("https://sedra.bethmardutho.org");
    expect(url.pathname).toBe("/evil");
    expect(url.searchParams.get("q")).toBe("x");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(2);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(2);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected_field: true }).success).toBe(false);
    }
  });

  test("tool names are unique and every endpoint is represented", () => {
    expect(new Set(MCP_TOOLS.map((t) => t.name)).size).toBe(2);
    expect(MCP_TOOLS.map((t) => t.operationId)).toContain("getWord");
  });

  test("get_lexeme handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(LEXEME));
    const tools = createMcpTools(new SedraClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_lexeme");
    if (!tool) {
      throw new Error("get_lexeme tool missing");
    }
    const result = await tool.handler({ id: 30862 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(LEXEME);
    expect(calls[0]?.url).toBe("https://sedra.bethmardutho.org/api/lexeme/30862");
  });

  test("get_word validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "boom" }, 500));
    const server = createMcpServer(new SedraClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("get_word", {});
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_word", { id: 4 });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new SedraClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
    expect(server.name).toBe("apisguru-apis-bethmardutho.org-1.0.0-swagger");
  });
});

import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

const NEWS_PAYLOAD = {
  getLatestNews: [
    {
      title: "Market rallies",
      subtitle: "Indexes up",
      ref: "https://news.example.test/a",
      thumbnail: "https://news.example.test/a.png",
      created: "2024-05-01T10:00:00Z",
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /services?funcs=GetLatestNewsForChatGPT&mobile=1",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getLatestNews decodes the news envelope", async () => {
    const { fetch, calls } = mockFetch(() => json(NEWS_PAYLOAD));
    const client = new OrchidClient({ fetch });
    const result = await client.getLatestNews({ language: "US" });
    expect(result.getLatestNews).toHaveLength(1);
    expect(result.getLatestNews[0]?.title).toBe("Market rallies");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("keeps the spec path and forwards language, category and keyword", async () => {
    const { fetch, calls } = mockFetch(() => json(NEWS_PAYLOAD));
    const client = createClient({ fetch });
    await client.getLatestNews({ language: "TW", category: "technology", keyword: "chip" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://staging2.freetv-app.com");
    expect(url.pathname).toBe("/services");
    expect(url.searchParams.get("funcs")).toBe("GetLatestNewsForChatGPT");
    expect(url.searchParams.get("mobile")).toBe("1");
    expect(url.searchParams.get("language")).toBe("TW");
    expect(url.searchParams.get("category")).toBe("technology");
    expect(url.searchParams.get("keyword")).toBe("chip");
  });

  test("omits undefined optional query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(NEWS_PAYLOAD));
    const client = new OrchidClient({ fetch });
    await client.getLatestNews({ language: "JP", category: undefined, keyword: undefined });
    const url = new URL(calls[0]?.url ?? "");
    expect([...url.searchParams.keys()]).toEqual(["funcs", "mobile", "language"]);
  });

  test("honours a custom baseUrl", async () => {
    const { fetch, calls } = mockFetch(() => json(NEWS_PAYLOAD));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.getLatestNews({ language: "US" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/services");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(NEWS_PAYLOAD)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getLatestNews({ language: "US" })).resolves.toEqual(NEWS_PAYLOAD);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getLatestNews({ language: "US" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getLatestNews({ language: "US" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getLatestNews({ language: "US" })).rejects.toThrow(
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
      client.getLatestNews({ language: "US" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/services")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(NEWS_PAYLOAD));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.getLatestNews({ language: "US" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["GET /services?funcs=GetLatestNewsForChatGPT&mobile=1"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_latest_news handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(NEWS_PAYLOAD));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_latest_news");
    if (!tool) {
      throw new Error("get_latest_news tool missing");
    }
    const result = await tool.handler({ language: "US" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(NEWS_PAYLOAD));
  });

  test("get_latest_news validates input and forwards category and keyword", async () => {
    const { fetch, calls } = mockFetch(() => json(NEWS_PAYLOAD));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_latest_news", { language: "FR" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("get_latest_news", {
      language: "JP",
      category: "sports",
      keyword: "tennis",
    });
    expect(ok.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("language")).toBe("JP");
    expect(url.searchParams.get("category")).toBe("sports");
    expect(url.searchParams.get("keyword")).toBe("tennis");
  });

  test("get_latest_news reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "boom" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("get_latest_news", { language: "US" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(NEWS_PAYLOAD)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});

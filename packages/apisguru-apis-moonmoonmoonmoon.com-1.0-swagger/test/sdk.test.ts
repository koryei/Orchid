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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(["GET /api/hashtags", "GET /api/marks"]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getHashtags hits /api/hashtags without query params by default", async () => {
    const { fetch, calls } = mockFetch(() => json([{ tag: "moon", count: 12 }]));
    const client = new OrchidClient({ fetch });
    const hashtags = await client.getHashtags();
    expect(hashtags).toEqual([{ tag: "moon", count: 12 }]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("http://moonmoonmoonmoon.com/api/hashtags");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getHashtags forwards the tag filter", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = createClient({ fetch });
    await client.getHashtags({ tag: "drawing" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/hashtags");
    expect(url.searchParams.get("tag")).toBe("drawing");
  });

  test("getMarks maps every documented query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json([{ id: 1, x: 2, y: 3 }]));
    const client = new OrchidClient({ fetch });
    const marks = await client.getMarks({
      before: "abc",
      popular: true,
      lastPopularId: "pop-1",
      featured: false,
      x: 10,
      y: 20,
      user: "u-1",
      collection: "c-1",
    });
    expect(marks).toEqual([{ id: 1, x: 2, y: 3 }]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/marks");
    expect(url.searchParams.get("before")).toBe("abc");
    expect(url.searchParams.get("popular")).toBe("true");
    expect(url.searchParams.get("last_popular_id")).toBe("pop-1");
    expect(url.searchParams.get("featured")).toBe("false");
    expect(url.searchParams.get("x")).toBe("10");
    expect(url.searchParams.get("y")).toBe("20");
    expect(url.searchParams.get("user")).toBe("u-1");
    expect(url.searchParams.get("collection")).toBe("c-1");
  });

  test("getMarks omits unset parameters", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/" });
    await client.getMarks({ featured: true });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/marks");
    expect([...url.searchParams.keys()]).toEqual(["featured"]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([{ tag: "moon" }])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getHashtags()).resolves.toEqual([{ tag: "moon" }]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getMarks().catch((err: unknown) => err);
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
    await expect(client.getMarks({ x: 1 })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getHashtags()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getMarks({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/api/marks")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "ok\r\nInjected: 1" }, maxRetries: 0 });
    await expect(client.getHashtags()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["GET /api/hashtags", "GET /api/marks"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_hashtags handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json([{ tag: "moon", count: 3 }]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_hashtags");
    if (!tool) {
      throw new Error("get_hashtags tool missing");
    }
    const result = await tool.handler({ tag: "moon" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("[{\"tag\":\"moon\",\"count\":3}]");
  });

  test("get_marks handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad request" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_marks", { x: "not-a-number" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_marks", { x: 1, y: 2 });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});

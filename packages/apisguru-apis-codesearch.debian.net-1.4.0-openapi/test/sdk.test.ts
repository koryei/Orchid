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

const hit = {
  context: '        i3Font cursor_font = load_font("cursor", false);',
  context_after: ["        xcb_create_glyph_cursor("],
  context_before: ["    } else {"],
  line: 1313,
  package: "i3-wm_4.18-1",
  path: "i3bar/src/xcb.c",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /search",
      "GET /searchperpackage",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("search decodes the result array and forwards query params", async () => {
    const { fetch, calls } = mockFetch(() => json([hit]));
    const client = new OrchidClient({ fetch, apiKey: "secret-key" });
    const results = await client.search({ query: "load_font", matchMode: "literal" });
    expect(results).toEqual([hit]);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://codesearch.debian.net");
    expect(url.pathname).toBe("/api/v1/search");
    expect(url.searchParams.get("query")).toBe("load_font");
    expect(url.searchParams.get("match_mode")).toBe("literal");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("x-dcs-apikey")).toBe("secret-key");
  });

  test("searchPerPackage hits /searchperpackage and defaults to regexp", async () => {
    const payload = [{ package: "i3-wm_4.18-1", results: [hit] }];
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch, baseUrl: "https://example.test/api/v1/" });
    const results = await client.searchPerPackage({ query: "who knows" });
    expect(results).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/v1/searchperpackage");
    expect(url.searchParams.get("query")).toBe("who knows");
    expect(url.searchParams.has("match_mode")).toBe(false);
  });

  test("omits an empty query string value", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await client.search({ query: "" });
    const url = new URL(calls[0]?.url ?? "");
    expect([...url.searchParams.keys()]).toEqual([]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([hit])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.search({ query: "a" })).resolves.toEqual([hit]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.search({ query: "a" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry a 403 invalid API key response", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 403 }));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.search({ query: "a" })).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.search({ query: "a" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.search({ query: "a" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/search")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.search({ query: "a" })).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["GET /search", "GET /searchperpackage"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("search_code handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json([hit]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "search_code");
    if (!tool) {
      throw new Error("search_code tool missing");
    }
    const result = await tool.handler({ query: "load_font", matchMode: "regexp" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "[]")).toEqual([hit]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("match_mode")).toBe("regexp");
  });

  test("search_code rejects an invalid match mode", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const invalid = await server.callTool("search_code", { query: "a", matchMode: "fuzzy" });
    expect(invalid.isError).toBe(true);
  });

  test("search_code_per_package handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "boom" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("search_code_per_package", { query: "a" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});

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

const EXTRACTOR = "00000000-0000-0000-0000-000000000000";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /extractor/{extractorId}/cancel",
      "POST /extractor/{extractorId}/start",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("startCrawl posts to the extractor start path with the api key", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "started" }));
    const client = new OrchidClient({ fetch, apiKey: "client-key" });
    const result = await client.startCrawl({ extractorId: EXTRACTOR });
    expect(result).toEqual({ message: "started" });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://run.import.io");
    expect(url.pathname).toBe(`/extractor/${EXTRACTOR}/start`);
    expect(url.searchParams.get("_apikey")).toBe("client-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("cancelCrawl targets the cancel path and honours per-call key override", async () => {
    const { fetch, calls } = mockFetch(() => json({ cancelled: "true" }));
    const client = createClient({ fetch, apiKey: "client-key", baseUrl: "https://example.test/api/" });
    const result = await client.cancelCrawl({ extractorId: EXTRACTOR, apiKey: "call-key" });
    expect(result).toEqual({ cancelled: "true" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(`/api/extractor/${EXTRACTOR}/cancel`);
    expect(url.searchParams.get("_apikey")).toBe("call-key");
  });

  test("encodes path parameters and rejects empty extractor ids", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.startCrawl({ extractorId: "a/b c" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/extractor/a%2Fb%20c/start");
    await expect(client.startCrawl({ extractorId: "" })).rejects.toThrow("must not be empty");
    expect(calls).toHaveLength(1);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ ok: "true" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.startCrawl({ extractorId: EXTRACTOR })).resolves.toEqual({ ok: "true" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.cancelCrawl({ extractorId: EXTRACTOR }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
      expect(error.payload?.message).toBe("down");
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 401, message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.startCrawl({ extractorId: EXTRACTOR })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.cancelCrawl({ extractorId: EXTRACTOR })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.startCrawl({ extractorId: EXTRACTOR }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects cross-origin and non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/extractor/x/start")).toThrow("Unsupported protocol");
    const fine = new OrchidClient({ baseUrl: "https://run.import.io" });
    expect(fine.buildUrl("/extractor/x/start").href).toBe("https://run.import.io/extractor/x/start");
  });

  test("rejects header values containing CRLF", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nb" } });
    await expect(client.startCrawl({ extractorId: EXTRACTOR })).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "POST /extractor/{extractorId}/cancel",
      "POST /extractor/{extractorId}/start",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ extractorId: EXTRACTOR }).success).toBe(true);
    }
  });

  test("start_crawl handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "launched" }));
    const tools = createMcpTools(new OrchidClient({ fetch, apiKey: "k" }));
    const tool = tools.find((entry) => entry.name === "start_crawl");
    if (!tool) {
      throw new Error("start_crawl tool missing");
    }
    const result = await tool.handler({ extractorId: EXTRACTOR });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"message\":\"launched\"}");
    expect(calls[0]?.method).toBe("POST");
  });

  test("cancel_crawl handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: 404, message: "missing" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("cancel_crawl", { extractorId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("cancel_crawl", { extractorId: EXTRACTOR });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});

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

function csv(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "text/csv" } });
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /extractor/{extractorId}/csv/latest",
      "GET /extractor/{extractorId}/json/latest",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getLatestCrawlCsv returns raw CSV and hits the documented path", async () => {
    const { fetch, calls } = mockFetch(() => csv("url,name\nhttp://x,A\n"));
    const client = new OrchidClient({ fetch, apiKey: "client-key" });
    const body = await client.getLatestCrawlCsv({ extractorId: "ext-1" });
    expect(body).toBe("url,name\nhttp://x,A\n");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://data.import.io");
    expect(url.pathname).toBe("/extractor/ext-1/csv/latest");
    expect(url.searchParams.get("_apikey")).toBe("client-key");
    expect(calls[0]?.headers.get("Accept")).toBe("text/csv");
  });

  test("getLatestCrawlJson decodes the JSON object map and forwards a per-call key", async () => {
    const { fetch, calls } = mockFetch(() => json({ "http://example.test": "value", second: "2" }));
    const client = createClient({ fetch, baseUrl: "https://data.import.io/" });
    const result = await client.getLatestCrawlJson({ extractorId: "ext-2", apiKey: "call-key" });
    expect(result).toEqual({ "http://example.test": "value", second: "2" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/extractor/ext-2/json/latest");
    expect(url.searchParams.get("_apikey")).toBe("call-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("encodes extractor ids and rejects traversal sequences", async () => {
    const { fetch, calls } = mockFetch(() => json({ rows: "1" }));
    const client = new OrchidClient({ fetch });
    await client.getLatestCrawlJson({ extractorId: "ext 3" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/extractor/ext%203/json/latest");
    await expect(client.getLatestCrawlCsv({ extractorId: "../etc/passwd" })).rejects.toThrow(
      "path separators or traversal"
    );
    await expect(client.getLatestCrawlJson({ extractorId: "   " })).rejects.toThrow(
      "extractorId must not be empty"
    );
    expect(calls).toHaveLength(1);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : csv("a,b\n")
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getLatestCrawlCsv({ extractorId: "ext-1" })).resolves.toBe("a,b\n");
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getLatestCrawlJson({ extractorId: "ext-1" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 401, message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getLatestCrawlCsv({ extractorId: "ext-1" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getLatestCrawlJson({ extractorId: "ext-1" })).rejects.toThrow(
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
      client.getLatestCrawlCsv({ extractorId: "ext-1" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/extractor/x/json/latest")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /extractor/{extractorId}/csv/latest",
      "GET /extractor/{extractorId}/json/latest",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ extractorId: "" }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ extractorId: "ext-1" }).success).toBe(true);
    }
  });

  test("get_latest_crawl_json handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ rows: "3" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_latest_crawl_json");
    if (!tool) {
      throw new Error("get_latest_crawl_json tool missing");
    }
    const result = await tool.handler({ extractorId: "ext-1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"rows\":\"3\"}");
  });

  test("get_latest_crawl_csv handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_latest_crawl_csv", { extractorId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_latest_crawl_csv", { extractorId: "ext-1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});

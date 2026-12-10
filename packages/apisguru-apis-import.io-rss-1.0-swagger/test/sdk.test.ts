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

function xml(body: string, status = 200): Response {
  return new Response(body, {
    status,
    headers: { "Content-Type": "application/xml" },
  });
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const FEED_XML = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>Extractor runs</title>
    <item>
      <title>run-1</title>
      <guid>11111111-1111-1111-1111-111111111111</guid>
    </item>
  </channel>
</rss>`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /extractor/{extractorId}/runs",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getExtractorRuns requests the templated path and returns the XML feed", async () => {
    const { fetch, calls } = mockFetch(() => xml(FEED_XML));
    const client = new OrchidClient({ fetch });
    const feed = await client.getExtractorRuns({ extractorId: "ext-42" });

    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/extractor/ext-42/runs");
    expect(calls[0]?.headers.get("Accept")).toBe("application/xml, application/json");
    expect(feed.status).toBe(200);
    expect(feed.contentType).toBe("application/xml");
    expect(feed.raw).toBe(FEED_XML);
    expect(feed.runs).toEqual([]);
  });

  test("forwards the API key as the _apikey query parameter with per-call override", async () => {
    const { fetch, calls } = mockFetch(() => xml(FEED_XML));
    const client = createClient({ fetch, apiKey: "client-key" });
    await client.getExtractorRuns({ extractorId: "ext-1" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("_apikey")).toBe("client-key");

    await client.getExtractorRuns({ extractorId: "ext-1", apiKey: "call-key" });
    expect(new URL(calls[1]?.url ?? "").searchParams.get("_apikey")).toBe("call-key");
  });

  test("encodes the extractor id and honours a custom base URL", async () => {
    const { fetch, calls } = mockFetch(() => xml(FEED_XML));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.getExtractorRuns({ extractorId: "a b/c" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/extractor/a%20b%2Fc/runs");
  });

  test("parses crawl runs out of a JSON payload", async () => {
    const { fetch } = mockFetch(() =>
      json({
        runs: [
          {
            extractorId: "ext-1",
            guid: "run-guid",
            rowCount: 12,
            state: "FINISHED",
            startedAt: 1_700_000_000,
            totalUrlCount: "20",
          },
        ],
      })
    );
    const client = new OrchidClient({ fetch });
    const feed = await client.getExtractorRuns({ extractorId: "ext-1" });
    expect(feed.runs).toHaveLength(1);
    expect(feed.runs[0]?.guid).toBe("run-guid");
    expect(feed.runs[0]?.rowCount).toBe(12);
    expect(feed.runs[0]?.totalUrlCount).toBe(20);
    expect(feed.runs[0]?.state).toBe("FINISHED");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : xml(FEED_XML)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const feed = await client.getExtractorRuns({ extractorId: "ext-1" });
    expect(feed.raw).toBe(FEED_XML);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getExtractorRuns({ extractorId: "ext-1" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getExtractorRuns({ extractorId: "ext-1" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects an empty extractor id without issuing a request", async () => {
    const { fetch, calls } = mockFetch(() => xml(FEED_XML));
    const client = new OrchidClient({ fetch });
    await expect(client.getExtractorRuns({ extractorId: "" })).rejects.toThrow(
      "extractorId is required"
    );
    expect(calls).toHaveLength(0);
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
      client.getExtractorRuns({ extractorId: "ext-1" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/extractor/ext-1/runs")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["GET /extractor/{extractorId}/runs"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_extractor_runs handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => xml(FEED_XML));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_extractor_runs");
    if (!tool) {
      throw new Error("get_extractor_runs tool missing");
    }
    const result = await tool.handler({ extractorId: "ext-9" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").status).toBe(200);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/extractor/ext-9/runs");
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_extractor_runs", { extractorId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_extractor_runs", { extractorId: "ext-1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => xml(FEED_XML)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});

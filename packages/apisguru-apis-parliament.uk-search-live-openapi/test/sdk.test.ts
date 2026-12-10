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

function xml(body: string): Response {
  return new Response(body, {
    status: 200,
    headers: { "Content-Type": "application/opensearchdescription+xml" },
  });
}

const DESCRIPTION = "<OpenSearchDescription><ShortName>Parliament</ShortName></OpenSearchDescription>";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /description",
      "GET /query",
      "GET /query.{extension}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getDescription returns the OpenSearch description document", async () => {
    const { fetch, calls } = mockFetch(() => xml(DESCRIPTION));
    const client = new OrchidClient({ fetch });
    const document = await client.getDescription();
    expect(document).toBe(DESCRIPTION);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.parliament.uk/search/description");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")?.includes("application/json")).toBe(true);
  });

  test("search forwards q/start/count/subdomains/inUrlPrefixes as query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ results: [] }));
    const client = createClient({ fetch });
    const payload = await client.search({
      q: "housing",
      start: 2,
      count: 10,
      subdomains: "www.parliament.uk",
      inUrlPrefixes: "https://www.parliament.uk/business/",
    });
    expect(payload.json).toEqual({ results: [] });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/search/query");
    expect(url.searchParams.get("q")).toBe("housing");
    expect(url.searchParams.get("start")).toBe("2");
    expect(url.searchParams.get("count")).toBe("10");
    expect(url.searchParams.get("subdomains")).toBe("www.parliament.uk");
    expect(url.searchParams.get("inUrlPrefixes")).toBe("https://www.parliament.uk/business/");
  });

  test("search requires a non-empty q parameter", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.search({ q: "  " })).rejects.toThrow("q is required");
  });

  test("searchWithExtension builds /query.{extension} and keeps XML bodies as text", async () => {
    const { fetch, calls } = mockFetch(() =>
      new Response("<rss><channel/></rss>", {
        status: 200,
        headers: { "Content-Type": "application/rss+xml" },
      })
    );
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    const payload = await client.searchWithExtension("rss", { q: "lords" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/query.rss");
    expect(payload.contentType).toBe("application/rss+xml");
    expect(payload.json).toBeUndefined();
    expect(payload.text).toBe("<rss><channel/></rss>");
  });

  test("searchWithExtension rejects unsupported extensions", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.searchWithExtension("yaml", { q: "commons" })).rejects.toThrow(
      "Unsupported search extension: yaml"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json({ results: ["ok"] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const payload = await client.search({ q: "housing" });
    expect(payload.json).toEqual({ results: ["ok"] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.search({ q: "housing" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(String(error.body)).toContain("down");
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.search({ q: "housing" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.search({ q: "housing" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/query")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.search({ q: "housing" })).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "GET /description",
      "GET /query",
      "GET /query.{extension}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_description handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => xml(DESCRIPTION));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_description");
    if (!tool) {
      throw new Error("get_description tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(DESCRIPTION);
  });

  test("search handler returns the JSON payload as text", async () => {
    const { fetch } = mockFetch(() => json({ results: [{ url: "https://www.parliament.uk/" }] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("search", { q: "housing", count: 5 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "null")).toEqual({
      results: [{ url: "https://www.parliament.uk/" }],
    });
  });

  test("search_with_extension validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad request" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("search_with_extension", { extension: "yaml", q: "x" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("search_with_extension", { extension: "json", q: "x" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });
});

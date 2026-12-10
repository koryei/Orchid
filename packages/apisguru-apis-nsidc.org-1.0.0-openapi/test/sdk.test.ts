import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DEFAULT_BASE_URL,
  NsidcClient,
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

function xml(body: string, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(body, {
    status,
    headers: { "Content-Type": "application/xml", ...headers },
  });
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /Facets",
      "GET /OpenSearch",
      "GET /OpenSearchDescription",
      "GET /suggest",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("NsidcClient", () => {
  test("openSearch returns the Atom XML body and forwards every query parameter", async () => {
    const { fetch, calls } = mockFetch(() => xml("<feed/>"));
    const client = new NsidcClient({ fetch });
    const body = await client.openSearch({
      searchTerms: "sea ice",
      count: 10,
      startIndex: 3,
      spatial: "-180,-90,180,90",
      sortKeys: "updated,,desc",
      startDate: "2020-01-01",
      endDate: "2020-12-31",
      facetFilters: '{"type":["glacier"]}',
      source: "ADE",
    });
    expect(body).toBe("<feed/>");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("http://nsidc.org");
    expect(url.pathname).toBe("/api/dataset/2/OpenSearch");
    expect(url.searchParams.get("searchTerms")).toBe("sea ice");
    expect(url.searchParams.get("count")).toBe("10");
    expect(url.searchParams.get("startIndex")).toBe("3");
    expect(url.searchParams.get("spatial")).toBe("-180,-90,180,90");
    expect(url.searchParams.get("sortKeys")).toBe("updated,,desc");
    expect(url.searchParams.get("startDate")).toBe("2020-01-01");
    expect(url.searchParams.get("endDate")).toBe("2020-12-31");
    expect(url.searchParams.get("facetFilters")).toBe('{"type":["glacier"]}');
    expect(url.searchParams.get("source")).toBe("ADE");
  });

  test("facets hits /Facets and omits undefined or empty parameters", async () => {
    const { fetch, calls } = mockFetch(() => xml("<facets/>"));
    const client = createClient({ fetch });
    await client.facets({ searchTerms: "", source: undefined, count: 5 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/dataset/2/Facets");
    expect([...url.searchParams.keys()]).toEqual(["count"]);
    expect(url.searchParams.get("count")).toBe("5");
  });

  test("openSearchDescription sends no query parameters", async () => {
    const { fetch, calls } = mockFetch(() => xml("<OpenSearchDescription/>"));
    const client = new NsidcClient({ fetch });
    const body = await client.openSearchDescription();
    expect(body).toBe("<OpenSearchDescription/>");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/dataset/2/OpenSearchDescription");
    expect(url.search).toBe("");
    expect(DEFAULT_BASE_URL).toBe("http://nsidc.org/api/dataset/2");
  });

  test("suggest requires q and source and encodes them", async () => {
    const { fetch, calls } = mockFetch(() => new Response('["sea",["sea ice"]]', { status: 200 }));
    const client = new NsidcClient({ fetch, baseUrl: "https://example.test/api/" });
    const body = await client.suggest({ q: "sea", source: "NSIDC" });
    expect(body).toBe('["sea",["sea ice"]]');
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/suggest");
    expect(url.searchParams.get("q")).toBe("sea");
    expect(url.searchParams.get("source")).toBe("NSIDC");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? xml("slow down", 429, { "Retry-After": "0" }) : xml("<feed/>")
    );
    const client = new NsidcClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.openSearch({ searchTerms: "ice" })).resolves.toBe("<feed/>");
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => xml("unavailable", 503));
    const client = new NsidcClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.facets().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toBe("unavailable");
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => xml("bad", 400));
    const client = new NsidcClient({ fetch, maxRetries: 3 });
    await expect(client.suggest({ q: "ab", source: "NSIDC" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new NsidcClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.facets({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new NsidcClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/Facets")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => xml("<feed/>"));
    const client = new NsidcClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.openSearch()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("rejects path traversal in endpoint paths", () => {
    const client = new NsidcClient();
    expect(() => client.buildUrl("/../admin")).toThrow("Unsafe endpoint path");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /Facets",
      "GET /OpenSearch",
      "GET /OpenSearchDescription",
      "GET /suggest",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("open_search handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => xml("<feed/>"));
    const tools = createMcpTools(new NsidcClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "open_search");
    if (!tool) {
      throw new Error("open_search tool missing");
    }
    const result = await tool.handler({ searchTerms: "glacier", count: 10 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("<feed/>");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/dataset/2/OpenSearch");
    expect(url.searchParams.get("searchTerms")).toBe("glacier");
  });

  test("suggest handler validates input and forwards source", async () => {
    const { fetch, calls } = mockFetch(() => new Response('["sea",[]]', { status: 200 }));
    const server = createMcpServer(new NsidcClient({ fetch }));
    const invalid = await server.callTool("suggest", { q: "s", source: "NSIDC" });
    expect(invalid.isError).toBe(true);
    const missingSource = await server.callTool("suggest", { q: "sea" });
    expect(missingSource.isError).toBe(true);
    const ok = await server.callTool("suggest", { q: "sea", source: "ADE" });
    expect(ok.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("q")).toBe("sea");
    expect(url.searchParams.get("source")).toBe("ADE");
  });

  test("facets handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => xml("boom", 500));
    const server = createMcpServer(new NsidcClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("facets", { searchTerms: "ice" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("opensearch_description handler succeeds and unknown tools error", async () => {
    const { fetch } = mockFetch(() => xml("<OpenSearchDescription/>"));
    const server = createMcpServer(new NsidcClient({ fetch }));
    const ok = await server.callTool("opensearch_description", {});
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe("<OpenSearchDescription/>");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});

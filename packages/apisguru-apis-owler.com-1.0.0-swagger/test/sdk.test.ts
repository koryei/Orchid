import { describe, expect, test } from "bun:test";
import { ApiError, OwlerClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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
    expect(SDK_ENDPOINTS).toHaveLength(13);
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /v1/company/basicsearch",
      "GET /v1/company/competitor/id/{companyId}",
      "GET /v1/company/competitor/url/{website}",
      "GET /v1/company/competitorpremium/id/{companyId}",
      "GET /v1/company/competitorpremium/url/{website}",
      "GET /v1/company/fuzzysearch",
      "GET /v1/company/id/{companyId}",
      "GET /v1/company/search",
      "GET /v1/company/url/{website}",
      "GET /v1/companypremium/id/{companyId}",
      "GET /v1/companypremium/url/{website}",
      "GET /v1/feed",
      "GET /v1/feed/url",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((e) => e.operationId)).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OwlerClient", () => {
  test("searchCompany sends q, fields, limit and the user_key header", async () => {
    const { fetch, calls } = mockFetch(() => json({ pagination_id: "next" }));
    const client = createClient({ fetch, apiKey: "secret-key" });
    const result = await client.searchCompany({ q: "owler", fields: ["name", "website"], limit: "5" });
    expect(result).toEqual({ pagination_id: "next" });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("user_key")).toBe("secret-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.owler.com");
    expect(url.pathname).toBe("/v1/company/search");
    expect(url.searchParams.get("q")).toBe("owler");
    expect(url.searchParams.get("fields")).toBe("name,website");
    expect(url.searchParams.get("limit")).toBe("5");
  });

  test("getCompanyById interpolates and encodes the path segment", async () => {
    const { fetch, calls } = mockFetch(() => json({ company_id: 42, name: "Acme" }));
    const client = new OwlerClient({ fetch });
    const company = await client.getCompanyById({ companyId: "a b/42", format: "xml" });
    expect(company.name).toBe("Acme");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/company/id/a%20b%2F42");
    expect(url.searchParams.get("format")).toBe("xml");
    expect(calls[0]?.headers.get("user_key")).toBeNull();
  });

  test("getCompetitorsPremiumByUrl forwards pagination and decodes competitors", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ competitor: [{ company_id: 1, name: "Rival", score: 9 }], pagination_id: "p2" })
    );
    const client = new OwlerClient({ fetch });
    const result = await client.getCompetitorsPremiumByUrl({ website: "example.com", pagination_id: "p1" });
    expect(result.competitor?.[0]?.name).toBe("Rival");
    expect(result.pagination_id).toBe("p2");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/company/competitorpremium/url/example.com");
    expect(url.searchParams.get("pagination_id")).toBe("p1");
  });

  test("getFeeds joins company ids and categories", async () => {
    const { fetch, calls } = mockFetch(() => json({ feeds: [{ id: "f1", title: "News" }] }));
    const client = new OwlerClient({ fetch });
    const result = await client.getFeeds({
      company_id: ["1", "2"],
      category: ["NEWS", "BLOG"],
      limit: "10",
      pagination_id: "*",
    });
    expect(result.feeds?.[0]?.id).toBe("f1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/feed");
    expect(url.searchParams.get("company_id")).toBe("1,2");
    expect(url.searchParams.get("category")).toBe("NEWS,BLOG");
    expect(url.searchParams.get("pagination_id")).toBe("*");
  });

  test("getFeedsByUrl joins domains", async () => {
    const { fetch, calls } = mockFetch(() => json({ feeds: [] }));
    const client = new OwlerClient({ fetch });
    await client.getFeedsByUrl({ domain: ["a.com", "b.com"] });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/feed/url");
    expect(url.searchParams.get("domain")).toBe("a.com,b.com");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ company_id: 7 })
    );
    const client = new OwlerClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getCompanyPremiumById({ companyId: "7" })).resolves.toEqual({ company_id: 7 });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OwlerClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getCompanyByUrl({ website: "example.com" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 403));
    const client = new OwlerClient({ fetch, maxRetries: 3 });
    await expect(client.basicCompanySearch({ q: "acme" })).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OwlerClient({ fetch, maxRetries: 0 });
    await expect(client.getCompetitorsById({ companyId: "1" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OwlerClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.fuzzyCompanySearch({ q: "acme", fields: ["name"] }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new OwlerClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/feed")).toThrow("Unsupported protocol");
    const injecting = new OwlerClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "x-test": "a\r\nb" },
    });
    await expect(injecting.getFeeds({ company_id: ["1"] })).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_company_by_id handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ company_id: 5, name: "Acme" }));
    const tools = createMcpTools(new OwlerClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_company_by_id");
    if (!tool) {
      throw new Error("get_company_by_id tool missing");
    }
    const result = await tool.handler({ companyId: "5" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ company_id: 5, name: "Acme" }));
  });

  test("search_company validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 403));
    const server = createMcpServer(new OwlerClient({ fetch }));
    const invalid = await server.callTool("search_company", { q: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("search_company", { q: "acme" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("get_feeds requires at least one company id", async () => {
    const server = createMcpServer(new OwlerClient({ fetch: mockFetch(() => json({ feeds: [] })).fetch }));
    const invalid = await server.callTool("get_feeds", { company_id: [] });
    expect(invalid.isError).toBe(true);
    const valid = await server.callTool("get_feeds", { company_id: ["1"] });
    expect(valid.isError).toBeUndefined();
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OwlerClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(13);
  });
});

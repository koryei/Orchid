import { describe, expect, test } from "bun:test";
import {
  ApiError,
  CustomSearchClient,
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
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers) });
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

const searchResponse = {
  kind: "customsearch#search",
  url: { type: "application/json", template: "https://www.googleapis.com/customsearch/v1?q={searchTerms}" },
  queries: {
    request: [
      { title: "Google Custom Search - orchid", totalResults: "12", searchTerms: "orchid", count: 1 },
    ],
  },
  searchInformation: {
    searchTime: 0.31,
    formattedSearchTime: "0.31",
    totalResults: "12",
    formattedTotalResults: "12",
  },
  spelling: { correctedQuery: "orchid api" },
  items: [
    {
      kind: "customsearch#result",
      title: "Orchid",
      htmlTitle: "<b>Orchid</b>",
      link: "https://example.test/orchid",
      displayLink: "example.test",
      snippet: "Zero-dependency SDKs",
      mime: "text/html",
      pagemap: { metatags: [{ "og:title": "Orchid" }] },
      labels: [{ name: "lang_en", displayName: "English", label_with_op: "more:en" }],
      image: { width: 10, height: 20, thumbnailWidth: 5, thumbnailHeight: 5 },
    },
  ],
  promotions: [{ title: "Promo", link: "https://example.test/promo", bodyLines: [{ title: "Body" }] }],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /customsearch/v1",
      "GET /customsearch/v1/siterestrict",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("CustomSearchClient", () => {
  test("search hits the default base URL and forwards query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(searchResponse));
    const client = new CustomSearchClient({ fetch });
    const result = await client.search({ cx: "engine-id", q: "orchid", num: 5, start: 11 });
    expect(result.kind).toBe("customsearch#search");
    expect(result.items?.[0]?.title).toBe("Orchid");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://customsearch.googleapis.com");
    expect(url.pathname).toBe("/customsearch/v1");
    expect(url.searchParams.get("cx")).toBe("engine-id");
    expect(url.searchParams.get("q")).toBe("orchid");
    expect(url.searchParams.get("num")).toBe("5");
    expect(url.searchParams.get("start")).toBe("11");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("searchSiteRestricted targets the siterestrict path", async () => {
    const { fetch, calls } = mockFetch(() => json(searchResponse));
    const client = createClient({ fetch });
    await client.searchSiteRestricted({ q: "orchid" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/customsearch/v1/siterestrict");
  });

  test("global envelope parameters are sent with their wire names", async () => {
    const { fetch, calls } = mockFetch(() => json(searchResponse));
    const client = new CustomSearchClient({
      fetch,
      key: "api-key",
      oauthToken: "oauth",
      accessToken: "access",
      prettyPrint: false,
      quotaUser: "user-1",
      alt: "json",
      fields: "items",
      callback: "cb",
      xgafv: "2",
      uploadProtocol: "raw",
      uploadType: "media",
    });
    await client.search({ q: "orchid" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("key")).toBe("api-key");
    expect(url.searchParams.get("oauth_token")).toBe("oauth");
    expect(url.searchParams.get("access_token")).toBe("access");
    expect(url.searchParams.get("prettyPrint")).toBe("false");
    expect(url.searchParams.get("quotaUser")).toBe("user-1");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("fields")).toBe("items");
    expect(url.searchParams.get("callback")).toBe("cb");
    expect(url.searchParams.get("$.xgafv")).toBe("2");
    expect(url.searchParams.get("upload_protocol")).toBe("raw");
    expect(url.searchParams.get("uploadType")).toBe("media");
  });

  test("validates num and start ranges before any request", async () => {
    const { fetch, calls } = mockFetch(() => json(searchResponse));
    const client = new CustomSearchClient({ fetch });
    await expect(client.search({ num: 0 })).rejects.toThrow("num must be an integer between 1 and 10");
    await expect(client.search({ num: 11 })).rejects.toThrow("num must be an integer between 1 and 10");
    await expect(client.search({ num: 1.5 })).rejects.toThrow("num must be an integer between 1 and 10");
    await expect(client.search({ start: 0 })).rejects.toThrow("start must be a positive integer");
    expect(calls).toHaveLength(0);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { message: "slow down" } }, 429, { "Retry-After": "0" }) : json(searchResponse)
    );
    const client = new CustomSearchClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.search({ q: "orchid" });
    expect(result.kind).toBe("customsearch#search");
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new CustomSearchClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.search({ q: "orchid" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "bad key" } }, 403));
    const client = new CustomSearchClient({ fetch, maxRetries: 3 });
    await expect(client.search({ q: "orchid" })).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new CustomSearchClient({ fetch, maxRetries: 0 });
    await expect(client.search({ q: "orchid" })).rejects.toThrow("Malformed JSON response");
  });

  test("forwards custom headers and aborts via the caller signal", async () => {
    const controller = new AbortController();
    const seen: Headers[] = [];
    const fetchImpl: FetchLike = (_input, init) => {
      seen.push(new Headers(init?.headers));
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    };
    const client = new CustomSearchClient({ fetch: fetchImpl, headers: { "X-Trace": "abc" }, maxRetries: 0 });
    await expect(client.search({ q: "orchid" }, { signal: controller.signal })).rejects.toThrow("aborted");
    expect(seen[0]?.get("X-Trace")).toBe("abc");
  });

  test("builds same-origin URLs with a custom base path", () => {
    expect(() => new CustomSearchClient({ baseUrl: "ftp://example.test" }).buildUrl("/customsearch/v1")).toThrow(
      "Unsupported protocol"
    );
    const custom = new CustomSearchClient({ baseUrl: "https://example.test/api" });
    expect(custom.buildUrl("/customsearch/v1", { q: "a b" }).toString()).toBe(
      "https://example.test/api/customsearch/v1?q=a+b"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(searchResponse));
    const client = new CustomSearchClient({ fetch, headers: { "X-Bad": "a\r\nInjected: 1" }, maxRetries: 0 });
    await expect(client.search({ q: "orchid" })).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("search_cse handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(searchResponse));
    const tools = createMcpTools(new CustomSearchClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "search_cse");
    if (!tool) {
      throw new Error("search_cse tool missing");
    }
    const result = await tool.handler({ q: "orchid", num: 3 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(searchResponse);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("num")).toBe("3");
  });

  test("search_cse_siterestrict handler hits the siterestrict endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json(searchResponse));
    const tools = createMcpTools(new CustomSearchClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "search_cse_siterestrict");
    if (!tool) {
      throw new Error("search_cse_siterestrict tool missing");
    }
    const result = await tool.handler({ q: "orchid" });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/customsearch/v1/siterestrict");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "nope" } }, 401));
    const server = createMcpServer(new CustomSearchClient({ fetch, maxRetries: 0 }));
    const badType = await server.callTool("search_cse", { num: "5" });
    expect(badType.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const tooMany = await server.callTool("search_cse", { num: 11 });
    expect(tooMany.isError).toBe(true);
    const failure = await server.callTool("search_cse", { q: "orchid" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers every endpoint", async () => {
    const { fetch } = mockFetch(() => json(searchResponse));
    const server = createMcpServer(new CustomSearchClient({ fetch }));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-customsearch-v1-openapi");
    expect(server.version).toBe("1.0");
  });
});

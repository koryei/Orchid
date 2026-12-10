import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type ClaimReviewMarkupPage,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : null,
    });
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

const samplePage: ClaimReviewMarkupPage = {
  name: "pages/1234",
  pageUrl: "https://example.com/fact",
  publishDate: "2024-01-02",
  versionId: "v1",
  claimReviewAuthor: { name: "Awesome Fact Checks", imageUrl: "https://example.com/a.png" },
  claimReviewMarkups: [
    {
      claimReviewed: "Crime has doubled.",
      claimDate: "2024-01-01",
      claimLocation: "Internet",
      claimAppearances: ["https://example.com/a"],
      claimFirstAppearance: "https://example.com/first",
      claimAuthor: { name: "John Doe", jobTitle: "Pundit", sameAs: "https://example.com/jd" },
      rating: { textualRating: "False", ratingValue: 1, bestRating: 5, worstRating: 1 },
      url: "https://example.com/fact#one",
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /v1alpha1/claims:search",
      "GET /v1alpha1/pages",
      "POST /v1alpha1/pages",
      "DELETE /v1alpha1/{name}",
      "GET /v1alpha1/{name}",
      "PUT /v1alpha1/{name}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("searchClaims forwards every documented query parameter", async () => {
    const payload = { claims: [{ text: "Crime has doubled.", claimant: "John Doe" }], nextPageToken: "n1" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, key: "api-key" });
    const result = await client.searchClaims({
      languageCode: "en-US",
      maxAgeDays: 30,
      offset: 10,
      pageSize: 5,
      pageToken: "prev",
      query: "crime",
      reviewPublisherSiteFilter: "nytimes.com",
    });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://factchecktools.googleapis.com");
    expect(url.pathname).toBe("/v1alpha1/claims:search");
    expect(url.searchParams.get("languageCode")).toBe("en-US");
    expect(url.searchParams.get("maxAgeDays")).toBe("30");
    expect(url.searchParams.get("offset")).toBe("10");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("pageToken")).toBe("prev");
    expect(url.searchParams.get("query")).toBe("crime");
    expect(url.searchParams.get("reviewPublisherSiteFilter")).toBe("nytimes.com");
    expect(url.searchParams.get("key")).toBe("api-key");
  });

  test("listPages sends organization filters and omits empty parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ claimReviewMarkupPages: [samplePage] }));
    const client = createClient({ fetch, prettyPrint: false, alt: "json" });
    const result = await client.listPages({ organization: "site.com", pageSize: 10 });
    expect(result.claimReviewMarkupPages?.[0]?.name).toBe("pages/1234");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1alpha1/pages");
    expect(url.searchParams.get("organization")).toBe("site.com");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("prettyPrint")).toBe("false");
    expect(url.searchParams.has("offset")).toBe(false);
    expect(url.searchParams.has("url")).toBe(false);
  });

  test("createPage posts a JSON body and returns the created page", async () => {
    const { fetch, calls } = mockFetch(() => json(samplePage));
    const client = new OrchidClient({ fetch });
    const created = await client.createPage({ pageUrl: "https://example.com/fact" }, { quotaUser: "q-1" });
    expect(created).toEqual(samplePage);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ pageUrl: "https://example.com/fact" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("quotaUser")).toBe("q-1");
  });

  test("getPage keeps the resource name as path segments", async () => {
    const { fetch, calls } = mockFetch(() => json(samplePage));
    const client = new OrchidClient({ fetch });
    await client.getPage("pages/1234");
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1alpha1/pages/1234");
  });

  test("deletePage returns the empty protobuf payload", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    const result = await client.deletePage({ name: "pages/99" });
    expect(result).toEqual({});
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1alpha1/pages/99");
  });

  test("updatePage performs a full PUT replacement", async () => {
    const { fetch, calls } = mockFetch(() => json(samplePage));
    const client = new OrchidClient({ fetch });
    const updated = await client.updatePage("pages/1234", samplePage);
    expect(updated).toEqual(samplePage);
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(samplePage);
  });

  test("sends bearer tokens and custom headers", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, bearerToken: "tok", headers: { "X-Trace": "abc" } });
    await client.listPages();
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok");
    expect(calls[0]?.headers.get("X-Trace")).toBe("abc");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ claims: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.searchClaims({ query: "x" })).resolves.toEqual({ claims: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listPages().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getPage("pages/1")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listPages()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listPages({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs, traversal and empty names", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1alpha1/pages")).toThrow("Unsupported protocol");
    const safe = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(safe.getPage("pages/../../etc/passwd")).rejects.toThrow("Path traversal blocked");
    await expect(safe.getPage("")).rejects.toThrow("Page name is required");
    await expect(safe.getPage("pages/%2e%2e/secret")).rejects.toThrow("Path traversal blocked");
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nb" } });
    await expect(client.listPages()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /v1alpha1/claims:search",
      "GET /v1alpha1/pages",
      "POST /v1alpha1/pages",
      "GET /v1alpha1/{name}",
      "DELETE /v1alpha1/{name}",
      "PUT /v1alpha1/{name}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("search_claims handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ claims: [{ text: "Claim" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "search_claims");
    if (!tool) {
      throw new Error("search_claims tool missing");
    }
    const result = await tool.handler({ query: "claim", pageSize: 1 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"claims":[{"text":"Claim"}]}');
    expect(new URL(calls[0]?.url ?? "").searchParams.get("query")).toBe("claim");
  });

  test("list_pages handler returns serialized list responses", async () => {
    const { fetch } = mockFetch(() => json({ claimReviewMarkupPages: [samplePage] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_pages");
    if (!tool) {
      throw new Error("list_pages tool missing");
    }
    const result = await tool.handler({ url: "https://example.com/fact" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ claimReviewMarkupPages: [samplePage] });
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("create_page", { body: { unknownField: 1 } });
    expect(invalid.isError).toBe(true);
    const badName = await server.callTool("get_page", { name: "not-a-page" });
    expect(badName.isError).toBe(true);
    const failure = await server.callTool("get_page", { name: "pages/1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("update_page and delete_page handlers hit the resource path", async () => {
    const { fetch, calls } = mockFetch(() => json(samplePage));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const updated = await server.callTool("update_page", {
      name: "pages/7",
      body: { pageUrl: "https://a.test" },
    });
    expect(updated.isError).toBeUndefined();
    const deleted = await server.callTool("delete_page", { name: "pages/7" });
    expect(deleted.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "DELETE"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1alpha1/pages/7");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/v1alpha1/pages/7");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});

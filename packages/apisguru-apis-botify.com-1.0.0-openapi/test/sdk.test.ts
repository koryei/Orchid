import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(26);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(26);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(keys).toContain("POST /analyses/{username}/{project_slug}/{analysis_slug}/urls/aggs");
    expect(keys).toContain("GET /projects/{username}/{project_slug}/filters/{identifier}");
  });
});

describe("OrchidClient", () => {
  test("getUserProjects encodes path params, query params and the auth header", async () => {
    const payload = { count: 1, results: [{ slug: "my-project" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, token: "secret-token" });
    const result = await client.getUserProjects("jdoe", { page: 2, size: 50 });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.botify.com");
    expect(url.pathname).toBe("/v1/projects/jdoe");
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.get("size")).toBe("50");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Token secret-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getUrlDetail encodes the URL path segment and comma-joins fields", async () => {
    const { fetch, calls } = mockFetch(() => json({ url: "https://example.com/a" }));
    const client = createClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.getUrlDetail("jdoe", "proj", "20240101", "https://example.com/a", { fields: ["url", "http_code"] });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(
      "/api/analyses/jdoe/proj/20240101/urls/https%3A%2F%2Fexample.com%2Fa"
    );
    expect(url.searchParams.get("fields")).toBe("url,http_code");
  });

  test("getUrls posts a JSON body with the area query parameter", async () => {
    const body = { fields: ["url"], filters: { http_code: 404 }, sort: [{ url: "asc" }] };
    const { fetch, calls } = mockFetch(() => json({ count: 0, results: [] }));
    const client = new OrchidClient({ fetch });
    await client.getUrls("jdoe", "proj", "20240101", body, { area: "new", page: 1, size: 10 });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.searchParams.get("area")).toBe("new");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("getProjectUrlsAggs sends an array payload and clamps query options", async () => {
    const queries = [{ aggs: [{ http_code: "avg" }], filters: { visited: true } }];
    const { fetch, calls } = mockFetch(() => json({ ok: true }, 201));
    const client = new OrchidClient({ fetch });
    await client.getProjectUrlsAggs("jdoe", "proj", queries, {
      area: "disappeared",
      last_analysis_slug: "20240101",
      nb_analyses: 20,
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/projects/jdoe/proj/urls/aggs");
    expect(url.searchParams.get("area")).toBe("disappeared");
    expect(url.searchParams.get("last_analysis_slug")).toBe("20240101");
    expect(url.searchParams.get("nb_analyses")).toBe("20");
    expect(JSON.parse(calls[0]?.body ?? "[]")).toEqual(queries);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ pages_known: 5 })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getCrawlStatistics("jdoe", "proj", "20240101")).resolves.toEqual({ pages_known: 5 });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when attempts are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getSavedFilters("jdoe", "proj").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "bad token" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getAnalysisSummary("jdoe", "proj", "a")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getSitemapsReport("jdoe", "proj", "a")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getLinksPercentiles("jdoe", "proj", "a", { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and missing path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/projects/{username}", { username: "jdoe" })).toThrow("Unsupported protocol");
    const httpClient = new OrchidClient({ baseUrl: "https://api.botify.com/v1" });
    expect(() => httpClient.buildUrl("/projects/{username}")).toThrow("Missing path parameter: username");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(26);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(26);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_saved_filter handler executes the SDK call", async () => {
    const payload = { name: "404", identifier: "abc", filters: { http_code: 404 } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_saved_filter");
    if (!tool) {
      throw new Error("get_saved_filter tool missing");
    }
    const result = await tool.handler({ username: "jdoe", project_slug: "proj", identifier: "abc" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/projects/jdoe/proj/filters/abc");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "bad token" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_urls", {
      username: "jdoe",
      project_slug: "proj",
      analysis_slug: "a",
      body: { unknown_field: true },
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_urls", {
      username: "jdoe",
      project_slug: "proj",
      analysis_slug: "a",
      body: { fields: ["url"] },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools matches the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(26);
    expect(server.name).toBe("apisguru-apis-botify.com-1.0.0-openapi");
  });
});

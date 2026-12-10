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
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(51);
    expect(new Set(keys).size).toBe(51);
    expect(keys).toContain("GET /advisors/{id}");
    expect(keys).toContain("PUT /sources/{id}");
    expect(keys).toContain("POST /sessions");
    expect(keys).toContain("DELETE /sessions/{id}");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("findSources hits the default server and forwards auth tokens", async () => {
    const { fetch, calls } = mockFetch(() => json({ sources: [] }));
    const client = new OrchidClient({ fetch, authToken: "vest-token", accessToken: "oauth-token" });
    await client.findSources();
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://staging.vestorly.com");
    expect(url.pathname).toBe("/api/v2/sources");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(url.searchParams.get("vestorly_auth")).toBe("vest-token");
    expect(url.searchParams.get("access_token")).toBe("oauth-token");
  });

  test("findAdvisorByID substitutes and encodes the path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ advisor: { id: "abc", name: "Jo" } }));
    const client = createClient({ fetch });
    const advisor = await client.findAdvisorByID("abc 123", { vestorly_auth: "t" });
    expect(advisor).toEqual({ advisor: { id: "abc", name: "Jo" } });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v2/advisors/abc%20123");
    expect(url.searchParams.get("vestorly_auth")).toBe("t");
  });

  test("createCustomFeed posts a JSON body with the right method", async () => {
    const { fetch, calls } = mockFetch(() => json({ custom_feed: { _id: "1", label: "Mine" } }));
    const client = new OrchidClient({ fetch });
    const created = await client.createCustomFeed({ label: "Mine" });
    expect(created).toEqual({ custom_feed: { _id: "1", label: "Mine" } });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe("{\"label\":\"Mine\"}");
  });

  test("findCustomFeedArticles passes pagination query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ articles: [] }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.findCustomFeedArticles("feed1", { limit: 5, start: 10, sort_by: "created_at" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/custom_feeds/feed1/articles");
    expect(url.searchParams.get("limit")).toBe("5");
    expect(url.searchParams.get("start")).toBe("10");
    expect(url.searchParams.get("sort_by")).toBe("created_at");
  });

  test("login sends credentials as query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ _id: "sess", "vestorly-auth": "tok" }));
    const client = new OrchidClient({ fetch });
    const session = await client.login({ username: "u", password: "p" });
    expect(session["vestorly-auth"]).toBe("tok");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v2/sessions");
    expect(url.searchParams.get("username")).toBe("u");
    expect(url.searchParams.get("password")).toBe("p");
    expect(calls[0]?.method).toBe("POST");
  });

  test("retries 429 honouring Retry-After then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ groups: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.findGroups()).resolves.toEqual({ groups: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.findMembers().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.findPosts()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.findEvents()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.findNewsletters({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsafe path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/sources/{id}", { id: "1" })).toThrow("Unsupported protocol");
    const https = new OrchidClient();
    expect(() => https.buildUrl("/sources/{id}", { id: "../etc/passwd" })).toThrow("Unsafe path parameter");
    expect(() => https.buildUrl("/sources/{id}")).toThrow("Missing required path parameter");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(51);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(51);
    expect(keys).toContain("GET /advisors/{id}");
    expect(keys).toContain("PUT /sources/{id}");
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected_field: true }).success).toBe(false);
    }
  });

  test("find_sources handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ sources: [{ _id: "s1", name: "Feed" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "find_sources");
    if (!tool) {
      throw new Error("find_sources tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"sources\":[{\"_id\":\"s1\",\"name\":\"Feed\"}]}");
  });

  test("create_source validates input and forwards the body", async () => {
    const { fetch, calls } = mockFetch(() => json({ source: { _id: "s2" } }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("create_source", {});
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("create_source", { body: { name: "Blog", url: "https://x.test" } });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toBe("{\"name\":\"Blog\",\"url\":\"https://x.test\"}");
  });

  test("HTTP failures are reported as tool errors with the status prefix", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad token" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("find_groups", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(51);
  });
});

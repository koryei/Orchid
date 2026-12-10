import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DevToClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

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

const sampleArticle = {
  id: 791,
  title: "Ah, Wilderness!",
  description: "Thundercats iphone mumblecore",
  slug: "ah-wilderness",
  path: "/username387/ah-wilderness",
  url: "https://dev.to/username387/ah-wilderness",
  canonical_url: "https://dev.to/username387/ah-wilderness",
  cover_image: null,
  readable_publish_date: "Apr 7",
  social_image: "https://dev.to/social.png",
  tag_list: ["discuss"],
  tags: "discuss",
  type_of: "article",
  created_at: "2023-04-07T11:16:58Z",
  edited_at: null,
  crossposted_at: null,
  published_at: "2023-04-07T11:16:58Z",
  last_comment_at: "2023-04-07T11:16:58Z",
  published_timestamp: "2023-04-07T11:16:58Z",
  reading_time_minutes: 1,
  comments_count: 0,
  positive_reactions_count: 0,
  public_reactions_count: 0,
  user: {
    name: "Arden Gorczany",
    username: "username387",
    profile_image: "/uploads/user/profile_image/1826/a.jpeg",
    profile_image_90: "/uploads/user/profile_image/1826/a.jpeg",
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(40);
    expect(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).size).toBe(40);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(
      SDK_ENDPOINTS.some((entry) => entry.method === "POST" && entry.path === "/api/articles")
    ).toBe(true);
    expect(
      SDK_ENDPOINTS.some((entry) => entry.method === "DELETE" && entry.path === "/api/pages/{id}")
    ).toBe(true);
  });
});

describe("DevToClient", () => {
  test("getArticles sends query filters and decodes the article list", async () => {
    const { fetch, calls } = mockFetch(() => json([sampleArticle]));
    const client = new DevToClient({ fetch });
    const articles = await client.getArticles({ tag: "discuss", page: 2, per_page: 10 });
    expect(articles[0]?.id).toBe(791);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://dev.to");
    expect(url.pathname).toBe("/api/articles");
    expect(url.searchParams.get("tag")).toBe("discuss");
    expect(url.searchParams.get("page")).toBe("2");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("sends the api-key header and JSON body on writes", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleArticle, 201));
    const client = createClient({ fetch, apiKey: "secret-key" });
    const created = await client.createArticle({ article: { title: "New article" } });
    expect(created.title).toBe("Ah, Wilderness!");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("api-key")).toBe("secret-key");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ article: { title: "New article" } });
  });

  test("path parameters are encoded into the URL", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleArticle));
    const client = new DevToClient({ fetch });
    await client.getArticleById(42);
    await client.getArticleByPath("user name", "my-slug");
    await client.deletePage(7);
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/api/articles/42",
      "/api/articles/user%20name/my-slug",
      "/api/pages/7",
    ]);
    expect(calls[2]?.method).toBe("DELETE");
  });

  test("rejects path traversal, missing params, bad protocols and foreign origins", async () => {
    const client = new DevToClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.getArticleById("../secret")).rejects.toThrow("Unsafe path parameter");
    await expect(client.getArticleByPath("user", "a/b")).rejects.toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/api/articles/{id}", {})).toThrow(
      "Missing required path parameter"
    );
    expect(() => new DevToClient({ baseUrl: "ftp://example.test" }).buildUrl("/api/tags")).toThrow(
      "Unsupported protocol"
    );
    expect(client.buildUrl("/api/tags", {}, { page: 1 }).toString()).toBe(
      "https://dev.to/api/tags?page=1"
    );
  });

  test("retries 429 honouring Retry-After and 503 before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) => {
      if (call === 1) return json({ error: "slow down" }, 429, { "Retry-After": "0" });
      if (call === 2) return json({ error: "down" }, 503);
      return json([]);
    });
    const client = new DevToClient({ fetch, baseDelayMs: 1, maxRetries: 3 });
    await expect(client.getTags()).resolves.toEqual([]);
    expect(calls).toHaveLength(3);
  });

  test("surfaces ApiError when retries are exhausted and never retries 4xx", async () => {
    const failing = mockFetch(() => json({ error: "down" }, 503));
    const client = new DevToClient({ fetch: failing.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getTags().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(failing.calls).toHaveLength(2);

    const notFound = mockFetch(() => json({ error: "not found" }, 404));
    await expect(
      new DevToClient({ fetch: notFound.fetch, maxRetries: 3 }).getUserMe()
    ).rejects.toThrow("HTTP 404");
    expect(notFound.calls).toHaveLength(1);
  });

  test("rejects malformed JSON, CRLF header injection and aborts on caller signal", async () => {
    const broken = new DevToClient({
      fetch: mockFetch(() => new Response("{not-json", { status: 200 })).fetch,
      maxRetries: 0,
    });
    await expect(broken.getTags()).rejects.toThrow("Malformed JSON response");

    const injected = new DevToClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(injected.getTags()).rejects.toThrow("Invalid CRLF sequence in header value");

    const controller = new AbortController();
    const aborting: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new DevToClient({ fetch: aborting, maxRetries: 0 });
    await expect(client.getTags({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("put endpoints without response bodies return empty payloads", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new DevToClient({ fetch });
    await expect(client.suspendUser(5)).resolves.toBeUndefined();
    await expect(client.unpublishArticle(9, "spam")).resolves.toBeUndefined();
    const url = new URL(calls[1]?.url ?? "");
    expect(url.pathname).toBe("/api/articles/9/unpublish");
    expect(url.searchParams.get("note")).toBe("spam");
    expect(calls[0]?.method).toBe("PUT");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort()).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort()
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_followed_tags handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json([{ id: 1532, name: "tag3", points: 1 }]));
    const server = createMcpServer(new DevToClient({ fetch }));
    const result = await server.callTool("get_followed_tags", {});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('[{"id":1532,"name":"tag3","points":1}]');
  });

  test("validates input before calling the API and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const server = createMcpServer(new DevToClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("create_reaction", { category: "like" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const rejected = await server.callTool("get_article_by_id", { id: -3 });
    expect(rejected.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("get_user_me", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools error and listTools covers every endpoint", async () => {
    const server = createMcpServer(new DevToClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-dev.to-1.0.0-openapi");
    expect(server.version).toBe("1.0.0");
  });
});

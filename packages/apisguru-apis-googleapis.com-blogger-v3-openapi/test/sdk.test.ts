import { describe, expect, test } from "bun:test";
import {
  ApiError,
  BloggerClient,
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

const sampleBlog = {
  id: "b_1",
  name: "Orchid",
  url: "https://orchid.example.com",
  status: "LIVE",
  kind: "blogger#blog",
};

const samplePost = {
  id: "p_1",
  title: "Hello",
  content: "<p>Hello</p>",
  status: "LIVE",
  kind: "blogger#post",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(33);
    expect(new Set(keys).size).toBe(33);
    expect(keys).toContain("GET /v3/blogs/byurl");
    expect(keys).toContain("DELETE /v3/blogs/{blogId}/posts/{postId}");
    expect(keys).toContain("POST /v3/blogs/{blogId}/posts/{postId}/comments/{commentId}/spam");
    expect(keys).toContain("GET /v3/users/{userId}/blogs/{blogId}/posts/{postId}");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.startsWith("blogger."))).toBe(true);
  });
});

describe("BloggerClient", () => {
  test("blogsGet hits the blog path and forwards common query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleBlog));
    const client = new BloggerClient({ fetch, apiKey: "api-key", accessToken: "token" });
    const blog = await client.blogsGet({ blogId: "b_1", maxPosts: 3, prettyPrint: true });
    expect(blog.name).toBe("Orchid");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://blogger.googleapis.com");
    expect(url.pathname).toBe("/v3/blogs/b_1");
    expect(url.searchParams.get("maxPosts")).toBe("3");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(calls[0]?.headers.get("X-Goog-Api-Key")).toBe("api-key");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("array query parameters are repeated and path parameters encoded", async () => {
    const { fetch, calls } = mockFetch(() => json({ items: [] }));
    const client = createClient({ fetch });
    await client.pagesList({
      blogId: "blog 1",
      status: ["LIVE", "DRAFT"],
      fetchBodies: false,
      maxResults: 10,
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v3/blogs/blog%201/pages");
    expect(url.searchParams.getAll("status")).toEqual(["LIVE", "DRAFT"]);
    expect(url.searchParams.get("fetchBodies")).toBe("false");
    expect(url.searchParams.get("maxResults")).toBe("10");
  });

  test("postsInsert sends a JSON body and content type", async () => {
    const { fetch, calls } = mockFetch(() => json(samplePost));
    const client = new BloggerClient({ fetch });
    const post = await client.postsInsert({ blogId: "b_1", isDraft: true }, { title: "Hello" });
    expect(post.id).toBe("p_1");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ title: "Hello" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("isDraft")).toBe("true");
  });

  test("patch, put, publish and revert verbs address the right methods", async () => {
    const { fetch, calls } = mockFetch(() => json(samplePost));
    const client = new BloggerClient({ fetch });
    await client.postsPatch({ blogId: "b_1", postId: "p_1", publish: true }, { title: "A" });
    await client.postsUpdate({ blogId: "b_1", postId: "p_1", revert: true }, { title: "B" });
    await client.postsPublish({ blogId: "b_1", postId: "p_1", publishDate: "2024-01-01" });
    await client.postsRevert({ blogId: "b_1", postId: "p_1" });
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "PUT", "POST", "POST"]);
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/v3/blogs/b_1/posts/p_1",
      "/v3/blogs/b_1/posts/p_1",
      "/v3/blogs/b_1/posts/p_1/publish",
      "/v3/blogs/b_1/posts/p_1/revert",
    ]);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("publish")).toBe("true");
    expect(new URL(calls[2]?.url ?? "").searchParams.get("publishDate")).toBe("2024-01-01");
  });

  test("delete operations resolve to undefined", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new BloggerClient({ fetch });
    await expect(client.postsDelete({ blogId: "b_1", postId: "p_1" })).resolves.toBeUndefined();
    await expect(
      client.commentsDelete({ blogId: "b_1", postId: "p_1", commentId: "c_1" })
    ).resolves.toBeUndefined();
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      "DELETE /v3/blogs/b_1/posts/p_1",
      "DELETE /v3/blogs/b_1/posts/p_1/comments/c_1",
    ]);
  });

  test("retries 429 honouring Retry-After and surfaces ApiError for exhausted 503", async () => {
    const retrying = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "slow" }, 429, { "Retry-After": "0" }) : json(sampleBlog)
    );
    const client = new BloggerClient({ fetch: retrying.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.blogsGet({ blogId: "b_1" })).resolves.toEqual(sampleBlog as never);
    expect(retrying.calls).toHaveLength(2);

    const failing = mockFetch(() => json({ message: "down" }, 503));
    const broken = new BloggerClient({ fetch: failing.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await broken.blogsGet({ blogId: "b_1" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(failing.calls).toHaveLength(2);
  });

  test("rejects path traversal, CRLF injection and unsupported protocols", async () => {
    const client = new BloggerClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.blogsGet({ blogId: "../secret" })).rejects.toThrow("Unsafe path parameter");
    await expect(client.postsGet({ blogId: "a/b", postId: "p" })).rejects.toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/v3/blogs/{blogId}", {})).toThrow("Missing required path parameter");
    expect(() => new BloggerClient({ baseUrl: "ftp://example.test" }).buildUrl("/v3/blogs")).toThrow(
      "Unsupported protocol"
    );
    const crlf = new BloggerClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(crlf.blogsGet({ blogId: "b_1" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("normalizes the base path and rejects malformed JSON", async () => {
    const client = new BloggerClient({ baseUrl: "https://example.test/v3/" });
    expect(client.buildUrl("/v3/users/{userId}", { userId: "u_1" }).toString()).toBe(
      "https://example.test/v3/v3/users/u_1"
    );
    const malformed = new BloggerClient({
      fetch: mockFetch(() => new Response("{not-json", { status: 200 })).fetch,
      maxRetries: 0,
    });
    await expect(malformed.usersGet({ userId: "u_1" })).rejects.toThrow("Malformed JSON response");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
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

  test("blogs_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(sampleBlog));
    const tools = createMcpTools(new BloggerClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "blogs_get");
    if (!tool) {
      throw new Error("blogs_get tool missing");
    }
    const result = await tool.handler({ blogId: "b_1" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").id).toBe("b_1");
  });

  test("validation errors and HTTP failures become tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "nope" }, 401));
    const server = createMcpServer(new BloggerClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("posts_list", { blogId: "" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("users_get", { userId: "u_1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("write handlers run end to end and report deletions", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/posts") ? json(samplePost) : new Response("", { status: 200 })
    );
    const server = createMcpServer(new BloggerClient({ fetch }));
    const created = await server.callTool("posts_insert", {
      blogId: "b_1",
      body: { title: "Hello", labels: ["a"] },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").title).toBe("Hello");
    const published = await server.callTool("posts_publish", { blogId: "b_1", postId: "p_1" });
    expect(published.isError).toBeUndefined();
    const deleted = await server.callTool("posts_delete", { blogId: "b_1", postId: "p_1" });
    expect(deleted.content[0]?.text).toBe("{\"deleted\":\"p_1\"}");
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST", "DELETE"]);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new BloggerClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-blogger-v3-openapi");
    expect(server.version).toBe("v3");
  });
});

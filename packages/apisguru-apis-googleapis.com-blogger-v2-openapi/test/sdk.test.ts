import { describe, expect, test } from "bun:test";
import {
  BloggerApiError,
  BloggerClient,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
import { MCP_TOOLS, callTool, findTool, listTools } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
}

type Responder = (call: RecordedCall) => Response | Promise<Response>;

function mockFetch(responder: Responder): {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
} {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const call: RecordedCall = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
    };
    calls.push(call);
    return responder(call);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const BASE = "https://blogger.googleapis.com";

describe("BloggerClient", () => {
  test("defaults to the documented Blogger base URL", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    const client = createClient();
    expect(client.buildUrl("/v2/blogs/123")).toBe(`${BASE}/v2/blogs/123`);
  });

  test("getBlog GETs the blog path and parses the response", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ id: "42", name: "My blog", kind: "blogger#blog", status: "LIVE" })
    );
    const client = new BloggerClient({ fetch, headers: { "X-Test": "1" } });

    const blog = await client.getBlog({ blogId: "42" });

    expect(blog.name).toBe("My blog");
    expect(blog.status).toBe("LIVE");
    expect(calls).toHaveLength(1);
    const call = calls[0] as RecordedCall;
    expect(call.url).toBe(`${BASE}/v2/blogs/42`);
    expect(call.method).toBe("GET");
    expect(call.headers.get("X-Test")).toBe("1");
    expect(call.headers.get("Accept")).toBe("application/json");
  });

  test("path parameters are percent-encoded and query parameters are serialized", async () => {
    const { fetch, calls } = mockFetch(() => json({ items: [] }));
    const client = new BloggerClient({ fetch });

    await client.listPosts({
      blogId: "a/b",
      fetchBodies: true,
      maxResults: 5,
      pageToken: "tok en",
      startDate: "2020-01-01T00:00:00Z",
    });

    const url = new URL((calls[0] as RecordedCall).url);
    expect(url.pathname).toBe("/v2/blogs/a%2Fb/posts");
    expect(url.searchParams.get("fetchBodies")).toBe("true");
    expect(url.searchParams.get("maxResults")).toBe("5");
    expect(url.searchParams.get("pageToken")).toBe("tok en");
    expect(url.searchParams.get("startDate")).toBe("2020-01-01T00:00:00Z");
  });

  test("api key and access token are injected using their wire names", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new BloggerClient({ fetch, apiKey: "k-1", accessToken: "t-1" });

    await client.getUser({ userId: "u1", prettyPrint: false });

    const url = new URL((calls[0] as RecordedCall).url);
    expect(url.searchParams.get("key")).toBe("k-1");
    expect(url.searchParams.get("access_token")).toBe("t-1");
    expect(url.searchParams.get("prettyPrint")).toBe("false");
  });

  test("dollarXgafv is sent as $.xgafv", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new BloggerClient({ fetch });

    await client.getBlog({ blogId: "1", dollarXgafv: "2" });

    const url = new URL((calls[0] as RecordedCall).url);
    expect(url.searchParams.get("$.xgafv")).toBe("2");
  });

  test("retries a 503 response and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("unavailable", { status: 503 });
      }
      return json({ id: "1", kind: "blogger#user" });
    });
    const client = new BloggerClient({ fetch, maxRetries: 2 });

    const user = await client.getUser({ userId: "u1" });

    expect(user.kind).toBe("blogger#user");
    expect(calls).toHaveLength(2);
  });

  test("throws BloggerApiError with the parsed body on 404", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ error: { code: 404, message: "Not Found" } }, 404)
    );
    const client = new BloggerClient({ fetch });

    let caught: unknown;
    try {
      await client.getPage({ blogId: "1", pageId: "2" });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(BloggerApiError);
    const apiError = caught as BloggerApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as JsonObject).error).toEqual({ code: 404, message: "Not Found" });
    expect(calls).toHaveLength(1);
  });

  test("gives up after maxRetries on a persistent 500", async () => {
    const { fetch, calls } = mockFetch(() => new Response("boom", { status: 500 }));
    const client = new BloggerClient({ fetch, maxRetries: 1 });

    await expect(client.getComment({ blogId: "1", postId: "2", commentId: "3" })).rejects.toBeInstanceOf(
      BloggerApiError
    );
    expect(calls).toHaveLength(2);
  });

  test("rejects an empty path parameter before any request is sent", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new BloggerClient({ fetch });

    await expect(client.getBlog({ blogId: "" })).rejects.toThrow(/Empty path parameter/);
    expect(calls).toHaveLength(0);
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new BloggerClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.listBlogs({ userId: "u1" })).rejects.toThrow();
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares the nine Blogger GET operations with unique keys", () => {
    expect(SDK_ENDPOINTS).toHaveLength(9);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(9);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("GET");
      expect(endpoint.path.startsWith("/v2/")).toBe(true);
      expect(endpoint.operationId.startsWith("blogger.")).toBe(true);
    }
  });
});

describe("MCP_TOOLS", () => {
  test("covers exactly the SDK endpoint surface with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    const toolKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(toolKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
      expect(new Set(MCP_TOOLS.map((other) => other.name)).size).toBe(MCP_TOOLS.length);
    }
  });

  test("listTools exposes name, description and input schema", () => {
    const listed = listTools();
    expect(listed).toHaveLength(MCP_TOOLS.length);
    for (const entry of listed) {
      expect(entry.name.length).toBeGreaterThan(0);
      expect(entry.description.length).toBeGreaterThan(0);
      expect(typeof entry.inputSchema.safeParse).toBe("function");
    }
  });

  test("input schemas reject invalid payloads", () => {
    const getComment = findTool("blogger_comments_get");
    expect(getComment).toBeDefined();
    expect(getComment?.inputSchema.safeParse({ blogId: "1", postId: "2" }).success).toBe(false);
    expect(
      getComment?.inputSchema.safeParse({ blogId: "1", postId: "2", commentId: "3" }).success
    ).toBe(true);
    expect(findTool("blogger_posts_list")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("blogger_posts_list")?.inputSchema.safeParse({ blogId: "1" }).success).toBe(true);
    expect(
      findTool("blogger_posts_list")?.inputSchema.safeParse({ blogId: "1", maxResults: 0 }).success
    ).toBe(false);
    expect(findTool("missingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ id: "7", title: "Hello", kind: "blogger#post" })
    );
    const client = new BloggerClient({ fetch });

    const result = await callTool("blogger_posts_get", { blogId: "1", postId: "7" }, client);

    expect((result as JsonObject).title).toBe("Hello");
    expect((calls[0] as RecordedCall).url).toBe(`${BASE}/v2/blogs/1/posts/7`);
    expect((calls[0] as RecordedCall).method).toBe("GET");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new BloggerClient({ fetch });

    await expect(callTool("blogger_blogs_get", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});

import { describe, expect, test } from "bun:test";
import {
  ApiError,
  BloggerClient,
  assertSafeStructure,
  createClient,
  redactError,
  sanitizeHeaderValue,
  sanitizePathParam,
  serializeBody,
  type FetchLike,
} from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";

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

const sampleBlog = { id: "b_1", name: "Orchid", status: "LIVE", kind: "blogger#blog" };

describe("redteam: SSRF and origin override", () => {
  test("blocks origin override attempts through baseUrl and userinfo", () => {
    expect(() =>
      new BloggerClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/v3/users/{userId}", {
        userId: "u",
      })
    ).toThrow("Unsupported protocol");
    expect(() =>
      new BloggerClient({ baseUrl: "https://user:secret@blogger.googleapis.com" }).buildUrl(
        "/v3/users/{userId}",
        { userId: "u" }
      )
    ).toThrow("Embedded credentials");
    const url = new BloggerClient({}).buildUrl("/v3/blogs/{blogId}", { blogId: "@evil.example.com" });
    expect(url.origin).toBe("https://blogger.googleapis.com");
    expect(url.hostname).toBe("blogger.googleapis.com");
  });

  test("keeps requests same-origin when path parameters look like host names", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleBlog));
    const client = createClient({ fetch });
    await client.blogsGet({ blogId: "evil.example.com" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://blogger.googleapis.com");
    expect(url.pathname).toBe("/v3/blogs/evil.example.com");
  });
});

describe("redteam: path traversal", () => {
  test("rejects dot segments, encoded dot segments and separators", () => {
    for (const value of ["../etc/passwd", "..%2fetc", "%2e%2e%2fadmin", "a/b", "a\\b", "..", "%00"]) {
      expect(() => sanitizePathParam(value)).toThrow("Unsafe path parameter");
    }
    expect(sanitizePathParam("b_1")).toBe("b_1");
    expect(sanitizePathParam("blog 1")).toBe("blog%201");
  });

  test("oversized path parameters and control characters are rejected", async () => {
    expect(() => sanitizePathParam("x".repeat(1025))).toThrow("Path parameter too long");
    expect(() => sanitizePathParam("a\nb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("")).toThrow("Empty path parameter");
    const client = new BloggerClient({ fetch: mockFetch(() => json({})).fetch, maxRetries: 0 });
    await expect(client.postsGet({ blogId: "b", postId: "%2e%2e" })).rejects.toThrow(
      "Unsafe path parameter"
    );
  });
});

describe("redteam: prototype pollution", () => {
  test("rejects __proto__ and constructor keys in request bodies", () => {
    const polluted = JSON.parse('{"title":"x","__proto__":{"polluted":true}}');
    expect(() => serializeBody(polluted)).toThrow("Unsafe object key");
    const nested = JSON.parse('{"a":{"constructor":{"prototype":{"polluted":true}}}}');
    expect(() => serializeBody(nested)).toThrow("Unsafe object key");
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
    expect(serializeBody({ title: "safe" })).toBe('{"title":"safe"}');
  });

  test("rejects pollution attempts through query names and deep nesting", () => {
    const client = new BloggerClient({});
    expect(() =>
      client.buildUrl("/v3/users/{userId}", { userId: "u" }, { ["__proto__"]: "x" })
    ).toThrow("Unsafe query parameter name");
    let deep: Record<string, unknown> = { leaf: true };
    for (let i = 0; i < 20; i += 1) {
      deep = { nested: deep };
    }
    expect(() => assertSafeStructure(deep)).toThrow("Payload nesting too deep");
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects raw and encoded CRLF in header values and query strings", async () => {
    expect(() => sanitizeHeaderValue("a\r\nX-Evil: 1")).toThrow("Invalid CRLF sequence");
    expect(() => sanitizeHeaderValue("a%0d%0aX-Evil: 1")).toThrow("Invalid CRLF sequence");
    expect(() => sanitizeHeaderValue("a\u0000b")).toThrow("Invalid CRLF sequence");
    const client = new BloggerClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Bad": "value\r\nX-Injected: 1" },
      maxRetries: 0,
    });
    await expect(client.usersGet({ userId: "u" })).rejects.toThrow("Invalid CRLF sequence");
    const queryClient = new BloggerClient({ fetch: mockFetch(() => json({})).fetch, maxRetries: 0 });
    expect(() => queryClient.buildUrl("/v3/blogs/{blogId}", { blogId: "b" }, { q: "a\r\nb" })).toThrow(
      "Invalid CRLF sequence"
    );
  });

  test("rejects malformed header names and keeps auth headers single-valued", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleBlog));
    const bad = new BloggerClient({ fetch, headers: { "Bad Name": "x" }, maxRetries: 0 });
    await expect(bad.blogsGet({ blogId: "b_1" })).rejects.toThrow("Invalid header name");
    const client = new BloggerClient({ fetch, accessToken: "token-1" });
    await client.blogsGet({ blogId: "b_1" });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });
});

describe("redteam: ReDoS and oversized payloads in MCP schemas", () => {
  test("rejects oversized strings, deep nesting and cyclic input quickly", async () => {
    const tools = createMcpTools(new BloggerClient({ fetch: mockFetch(() => json({})).fetch }));
    const search = tools.find((entry) => entry.name === "posts_search");
    if (!search) {
      throw new Error("posts_search tool missing");
    }
    const started = Date.now();
    const oversized = await search.handler({ blogId: "b_1", q: "a".repeat(100_000) });
    expect(oversized.isError).toBe(true);
    let deep: Record<string, unknown> = { value: "x" };
    for (let i = 0; i < 40; i += 1) {
      deep = { nested: deep };
    }
    const nested = await search.handler({ blogId: "b_1", q: "x", fields: deep });
    expect(nested.isError).toBe(true);
    expect(nested.content[0]?.text).toContain("nesting too deep");
    const cyclic: Record<string, unknown> = { blogId: "b_1", q: "x" };
    cyclic["self"] = cyclic;
    const looped = await search.handler(cyclic);
    expect(looped.isError).toBe(true);
    expect(Date.now() - started).toBeLessThan(1000);
  });

  test("rejects prototype keys and control characters arriving through MCP input", async () => {
    const tools = createMcpTools(new BloggerClient({ fetch: mockFetch(() => json({})).fetch }));
    const get = tools.find((entry) => entry.name === "blogs_get");
    if (!get) {
      throw new Error("blogs_get tool missing");
    }
    const polluted = JSON.parse('{"blogId":"b_1","__proto__":{"polluted":true}}');
    const result = await get.handler(polluted);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Unsafe object key");
    const control = await get.handler({ blogId: "b\u0007_1" });
    expect(control.isError).toBe(true);
    const tooLong = await get.handler({ blogId: "b".repeat(201) });
    expect(tooLong.isError).toBe(true);
  });
});

describe("redteam: auth token leakage and OAuth refresh races", () => {
  test("redacts bearer tokens and api keys from error messages", async () => {
    const { fetch } = mockFetch(() =>
      json({ error: { message: "denied Bearer secret-token-123" } }, 401)
    );
    const client = new BloggerClient({ fetch, accessToken: "secret-token-123", maxRetries: 0 });
    const error = await client.usersGet({ userId: "u" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).not.toContain("secret-token-123");
      expect(error.message).toContain("[redacted]");
    }
    const redacted = redactError(new Error("failed access_token=abc123&key=AIzaabcdefghijklmnop"));
    expect(redacted.message).not.toContain("abc123");
    expect(redacted.message).not.toContain("AIzaabcdefghijklmnop");
  });

  test("concurrent calls share a single OAuth refresh and reuse the fresh token", async () => {
    let refreshes = 0;
    const { fetch, calls } = mockFetch(() => json(sampleBlog));
    const client = new BloggerClient({
      fetch,
      getAccessToken: async () => {
        refreshes += 1;
        const issued = refreshes;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `token-${issued}`;
      },
    });
    await Promise.all([
      client.blogsGet({ blogId: "b_1" }),
      client.blogsGet({ blogId: "b_2" }),
      client.blogsGet({ blogId: "b_3" }),
    ]);
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(3);
    expect(calls.every((call) => call.headers.get("Authorization") === "Bearer token-1")).toBe(true);
    await client.blogsGet({ blogId: "b_4" });
    expect(refreshes).toBe(2);
  });

  test("token provider failures surface redacted errors without retry storms", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleBlog));
    const client = new BloggerClient({
      fetch,
      maxRetries: 0,
      getAccessToken: async () => {
        throw new Error("refresh failed for Bearer leaked-token");
      },
    });
    const error = await client.blogsGet({ blogId: "b_1" }).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain("leaked-token");
    }
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: MCP server hardening end to end", () => {
  test("hostile payloads never reach the transport", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new BloggerClient({ fetch }));
    const invalid = await server.callTool("posts_delete", { blogId: "", postId: "" });
    expect(invalid.isError).toBe(true);
    const hostile = await server.callTool("posts_get", { blogId: "../admin", postId: "p_1" });
    expect(hostile.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const missing = await server.callTool("nope", {});
    expect(missing.isError).toBe(true);
  });
});

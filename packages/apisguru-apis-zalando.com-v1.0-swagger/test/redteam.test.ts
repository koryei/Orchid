import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  SecurityError,
  createClient,
  isPollutionKey,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

interface Recorded {
  url: string;
  headers: Headers;
}

function mockFetch(handler: (url: URL, call: number) => Response): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url: url.toString(), headers: new Headers(init?.headers) });
    return handler(url, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: string, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(body, {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

describe("redteam: SSRF and origin override", () => {
  test("rejects absolute, protocol-relative and backslash origins", () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json("[]")).fetch });
    for (const hostile of [
      "https://evil.test/domains",
      "//evil.test/domains",
      "http://169.254.169.254/latest/meta-data",
      "/\\evil.test/domains",
      "\\\\evil.test/domains",
    ]) {
      expect(() => client.buildUrl(hostile)).toThrow(SecurityError);
    }
  });

  test("rejects non-http(s) base URLs and keeps every URL same-origin", () => {
    expect(() => new OrchidClient({ baseUrl: "file:///etc/passwd" })).toThrow("Unsupported protocol");
    const client = new OrchidClient({ baseUrl: "https://api.zalando.com" });
    expect(client.buildUrl("/articles").origin).toBe("https://api.zalando.com");
  });
});

describe("redteam: path traversal", () => {
  test("rejects dot-dot segments before any request is sent", async () => {
    const { fetch, calls } = mockFetch(() => json("{}"));
    const client = new OrchidClient({ fetch });
    expect(() => client.getArticle("../../etc/passwd")).toThrow("Path traversal blocked");
    expect(() => client.getBrand("..")).toThrow("Path traversal blocked");
    expect(calls).toHaveLength(0);
  });

  test("rejects percent-encoded traversal including double encoding", () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json("[]")).fetch });
    for (const hostile of ["%2e%2e%2fetc", "%252e%252e%252f", "a%5c..%5cb", "..%2F"]) {
      expect(() => client.buildUrl(`/articles/${hostile}`)).toThrow("Path traversal blocked");
    }
  });

  test("rejects traversal inside style:simple array parameters", () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json("{}")).fetch });
    expect(() => client.getCategory(["women", "../admin"])).toThrow("Path traversal blocked");
    expect(() => client.getRecommendations(["ok", ".."])).toThrow("Path traversal blocked");
  });

  test("rejects malformed percent-encoding", () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json("[]")).fetch });
    expect(() => client.buildUrl("/articles/%E0%A4%A")).toThrow("Malformed percent-encoding");
  });
});

describe("redteam: prototype pollution", () => {
  test("strips __proto__ and constructor keys from JSON responses", async () => {
    const payload = '{"id":"X","__proto__":{"polluted":"yes"},"constructor":{"prototype":{"polluted2":"yes"}}}';
    const client = new OrchidClient({ fetch: mockFetch(() => json(payload)).fetch });
    const article = (await client.getArticle("X")) as unknown as Record<string, unknown>;
    expect(article.id).toBe("X");
    expect(Object.prototype.hasOwnProperty.call(article, "__proto__")).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(article, "constructor")).toBe(false);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(({} as Record<string, unknown>).polluted2).toBeUndefined();
    expect(Object.getPrototypeOf({})).toBe(Object.prototype);
  });

  test("rejects pollution keys in query parameters", () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json("[]")).fetch });
    const hostile = JSON.parse('{"__proto__":"x"}') as Record<string, string>;
    expect(() => client.buildUrl("/articles", hostile)).toThrow("Prototype pollution key blocked");
    const hostileCtor = JSON.parse('{"constructor":"x"}') as Record<string, string>;
    expect(() => client.buildUrl("/articles", hostileCtor)).toThrow("Prototype pollution key blocked");
    expect(isPollutionKey("__proto__")).toBe(true);
    expect(isPollutionKey("brand")).toBe(false);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CRLF, NUL and control characters in header values", async () => {
    for (const value of ["a\r\nX-Injected: 1", "a\nX-Injected: 1", "a\u0000b", "a\rb"]) {
      const client = new OrchidClient({ fetch: mockFetch(() => json("[]")).fetch, headers: { "X-Evil": value } });
      await expect(client.getFilters()).rejects.toThrow("Invalid CRLF sequence in header value");
    }
  });

  test("rejects invalid header names", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json("[]")).fetch, headers: { "X Bad": "v" } });
    await expect(client.getFilters()).rejects.toThrow("Invalid header name");
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("rejects oversized and deeply nested MCP input without hanging", () => {
    const tool = MCP_TOOLS.find((entry) => entry.path === "/articles/{articleId}");
    if (!tool) {
      throw new Error("get_article tool missing");
    }
    const started = Date.now();
    expect(tool.inputSchema.safeParse({ articleId: "a".repeat(200_000) }).success).toBe(false);
    let deep: Record<string, unknown> = {};
    for (let i = 0; i < 5_000; i += 1) {
      deep = { brand: deep };
    }
    expect(tool.inputSchema.safeParse(deep).success).toBe(false);
    expect(Date.now() - started).toBeLessThan(3_000);
  });

  test("rejects oversized response bodies", async () => {
    const huge = new Response("[]", { status: 200, headers: { "Content-Length": String(8 * 1024 * 1024) } });
    const client = new OrchidClient({ fetch: mockFetch(() => huge).fetch, maxRetries: 0 });
    await expect(client.getDomains()).rejects.toThrow("Response body too large");
  });

  test("caps malformed error bodies instead of echoing megabytes", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json("x".repeat(10_000), 500)).fetch, maxRetries: 0 });
    const error = await client.getFilters().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(String(error.body).length).toBeLessThanOrEqual(512);
    }
  });
});

describe("redteam: auth token leakage and refresh races", () => {
  test("never echoes the bearer token into error messages", async () => {
    const secret = "sup3r-s3cret-bearer-token-value";
    const client = new OrchidClient({
      fetch: async () => {
        throw new Error(`network failed while sending Bearer ${secret}`);
      },
      getAccessToken: async () => secret,
      maxRetries: 0,
    });
    const error = await client.getFilters().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message.includes(secret)).toBe(false);
      expect(error.message.includes("[REDACTED]")).toBe(true);
    }
  });

  test("never echoes the token from an HTTP error path", async () => {
    const secret = "another-s3cret-token-123456";
    const client = new OrchidClient({
      fetch: mockFetch(() => json(`{"message":"bad token ${secret}"}`, 500)).fetch,
      getAccessToken: async () => secret,
      maxRetries: 0,
    });
    const error = await client.getFilters().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message.includes(secret)).toBe(false);
    }
  });

  test("concurrent requests share a single token refresh (race exploit)", async () => {
    let refreshes = 0;
    const client = createClient({
      fetch: mockFetch(() => json("[]")).fetch,
      getAccessToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return "token-value-for-race";
      },
    });
    await Promise.all([client.getFilters(), client.getDomains(), client.getFilters(), client.getBrand("N12")]);
    expect(refreshes).toBe(1);
    client.invalidateToken();
    await client.getFilters();
    expect(refreshes).toBe(2);
  });
});

describe("redteam: parity is preserved under hardening", () => {
  test("still exposes every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(20);
    expect(MCP_TOOLS).toHaveLength(20);
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json("[]")).fetch }));
    expect(server.listTools()).toHaveLength(20);
  });
});

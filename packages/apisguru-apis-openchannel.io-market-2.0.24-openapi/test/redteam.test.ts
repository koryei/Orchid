import { describe, expect, test } from "bun:test";
import { OrchidClient, createClient, type FetchLike, type QueryParams } from "../src/client";
import { MAX_INPUT_DEPTH, MAX_INPUT_LENGTH, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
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

/** Build a record that really owns a "__proto__" key (object literals do not). */
function hostileQuery(): QueryParams {
  return JSON.parse('{"__proto__":"polluted","constructor":"polluted"}');
}

describe("redteam: SSRF and origin override", () => {
  test("rejects an absolute URL smuggled through a path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    expect(() => client.buildUrl("/apps/https://evil.test/steal")).toThrow("SSRF blocked");
    await expect(client.getApp("https://evil.test/steal")).rejects.toThrow("SSRF blocked");
    await expect(client.getApp("//evil.test/steal")).rejects.toThrow("SSRF blocked");
    expect(calls).toHaveLength(0);
  });

  test("rejects protocol-relative, credential-bearing and non-HTTP base URLs", () => {
    const client = new OrchidClient({ baseUrl: "https://market.openchannel.io/v2" });
    expect(() => client.buildUrl("//evil.test/v2/users")).toThrow("SSRF blocked");
    const withCreds = new OrchidClient({ baseUrl: "https://user:pass@market.openchannel.io/v2" });
    expect(() => withCreds.buildUrl("/users")).toThrow("Credentials in URL are not allowed");
    const fileScheme = new OrchidClient({ baseUrl: "file:///etc/passwd" });
    expect(() => fileScheme.buildUrl("/users")).toThrow("Unsupported protocol");
  });

  test("keeps every request pinned to the configured origin", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch, baseUrl: "https://market.openchannel.io/v2" });
    await client.getMarket();
    expect(new URL(calls[0]?.url ?? "").origin).toBe("https://market.openchannel.io");
    expect(() => client.buildUrl("//../../etc/passwd")).toThrow("SSRF blocked");
    expect(() => client.buildUrl("/../../etc/passwd")).toThrow();
  });
});

describe("redteam: path traversal", () => {
  test("rejects dot-segment traversal in path parameters", () => {
    const client = createClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.call("GET", "/apps/{appId}", { appId: "../admin" })).toThrow("Path traversal");
    expect(() => client.call("GET", "/apps/{appId}", { appId: "..%2fadmin" })).toThrow("Path traversal");
    expect(() => client.call("GET", "/apps/{appId}", { appId: "%2e%2e/admin" })).toThrow("Path traversal");
  });

  test("rejects encoded slashes, backslashes and control characters", () => {
    const client = createClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.call("GET", "/apps/{appId}", { appId: "a\\b" })).toThrow("Backslash");
    expect(() => client.call("GET", "/apps/{appId}", { appId: "a\r\nHost: evil.test" })).toThrow(
      "Control characters"
    );
    expect(() => client.call("GET", "/apps/{appId}", { appId: "%00null" })).toThrow("Control characters");
  });

  test("still encodes benign separators into a single segment", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createClient({ fetch });
    await client.getApp("app id/1");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v2/apps/app%20id%2F1");
  });
});

describe("redteam: prototype pollution", () => {
  test("rejects __proto__ and constructor keys in query parameters", () => {
    const client = createClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.buildUrl("/users", hostileQuery())).toThrow("Unsafe query parameter");
    expect(() => client.buildUrl("/users", { constructor: "polluted" })).toThrow("Unsafe query parameter");
    expect(() => client.buildUrl("/users", { prototype: "polluted" })).toThrow("Unsafe query parameter");
  });

  test("does not pollute Object.prototype through MCP input", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const hostile = JSON.parse('{"path":{"userId":"u1"},"query":{"__proto__":{"polluted":true}}}');
    const result = await server.callTool("get_user", hostile);
    expect(result.isError).toBe(true);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("benign query parameters still reach the URL intact", () => {
    const client = createClient({ fetch: mockFetch(() => json({})).fetch });
    const url = client.buildUrl("/users", { limit: 5, sort: "name" });
    expect(url.searchParams.get("limit")).toBe("5");
    expect(Object.prototype.hasOwnProperty.call(Object.prototype, "limit")).toBe(false);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CRLF in custom headers", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nX-Evil: 1" } });
    await expect(client.getMarket()).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });

  test("rejects malformed header names and control characters in credentials", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "Bad Header": "v" } });
    await expect(client.getMarket()).rejects.toThrow("Invalid header name");
    expect(calls).toHaveLength(0);
    expect(() => new OrchidClient({ username: "key\r\nX-Evil: 1" })).toThrow("Invalid control character");
    expect(() => new OrchidClient({ token: "abc\r\nX-Evil: 1" })).toThrow("Invalid bearer token");
  });

  test("never emits a header containing a newline", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, username: "key", password: "secret" });
    await client.getMarket();
    for (const [name, value] of calls[0]?.headers ?? []) {
      expect(name).not.toContain("\n");
      expect(value).not.toContain("\n");
    }
  });
});

describe("redteam: ReDoS and payload limits", () => {
  test("rejects oversized MCP string fields before parsing", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const huge = "a".repeat(MAX_INPUT_LENGTH + 1);
    const result = await server.callTool("get_user", { path: { userId: huge } });
    expect(result.isError).toBe(true);
  });

  test("rejects deeply nested payloads without stack exhaustion", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    let nested: Record<string, unknown> = { value: 1 };
    for (let i = 0; i <= MAX_INPUT_DEPTH + 2; i += 1) {
      nested = { child: nested };
    }
    const result = await server.callTool("get_user", { path: { userId: "u1" }, query: nested });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("nesting too deep");
  });

  test("handles a catastrophic-backtracking style input in linear time", () => {
    const tools = createMcpTools(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const tool = tools.find((entry) => entry.name === "list_apps");
    if (!tool) {
      throw new Error("list_apps tool missing");
    }
    const evil = `${"a".repeat(2000)}${"!".repeat(2000)}`;
    const started = Date.now();
    const parsed = tool.inputSchema.safeParse({ query: { query: evil } });
    expect(parsed.success).toBe(true);
    expect(Date.now() - started).toBeLessThan(1000);
  });
});

describe("redteam: auth leakage and refresh races", () => {
  test("redacts credentials echoed back by a hostile server", async () => {
    const { fetch } = mockFetch(
      () => json({ message: "Authorization: Basic c2VjcmV0OmtleQ== leaked" }, 400)
    );
    const server = createMcpServer(new OrchidClient({ fetch, username: "secret", password: "key" }));
    const result = await server.callTool("get_market", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain("c2VjcmV0OmtleQ==");
    expect(result.content[0]?.text).toContain("[REDACTED]");
  });

  test("concurrent 401 responses share a single token refresh", async () => {
    let refreshes = 0;
    const { fetch } = mockFetch((_url, init) => {
      const auth = new Headers(init?.headers).get("Authorization");
      return auth === "Bearer fresh" ? json({ ok: true }) : json({ message: "expired" }, 401);
    });
    const client = new OrchidClient({
      fetch,
      maxRetries: 2,
      baseDelayMs: 1,
      getToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return "fresh";
      },
    });
    const results = await Promise.all([client.getMarket(), client.getMarket(), client.getMarket()]);
    expect(results).toHaveLength(3);
    expect(refreshes).toBe(1);
  });

  test("does not leak the bearer token through a thrown transport error", async () => {
    const fetchImpl: FetchLike = async () => {
      throw new Error("connect failed for Bearer supersecretvalue");
    };
    const client = new OrchidClient({ fetch: fetchImpl, token: "supersecretvalue", maxRetries: 0 });
    const error = await client.getMarket().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain("supersecretvalue");
    }
  });
});

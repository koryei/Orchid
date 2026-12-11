import { describe, expect, test } from "bun:test";
import { DisplayVideoClient, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  MAX_DEPTH,
  neutralizeJson,
  parseJsonSafely,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizePathParam,
} from "../src/security";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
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

function campaignTool(): (typeof MCP_TOOLS)[number] {
  const tool = MCP_TOOLS.find(
    (entry) => entry.operationId === "displayvideo.advertisers.campaigns.get"
  );
  if (!tool) {
    throw new Error("campaigns.get tool missing");
  }
  return tool;
}

describe("redteam: SSRF and origin override", () => {
  test("rejects base URLs with embedded credentials or non-HTTP protocols", () => {
    const client = new DisplayVideoClient();
    expect(() => client.buildUrl("/v2/users", {}, {})).not.toThrow();
    expect(() =>
      new DisplayVideoClient({ baseUrl: "ftp://evil.test" }).buildUrl("/v2/users")
    ).toThrow("Unsupported protocol");
    expect(() =>
      new DisplayVideoClient({ baseUrl: "https://user:pw@evil.test" }).buildUrl("/v2/users")
    ).toThrow("Credentials in base URL");
  });

  test("path parameters cannot override the origin or host", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new DisplayVideoClient({ fetch });
    for (const attack of ["//evil.test/x", "https://evil.test/x", "..%2f..%2fevil", "%2e%2e/admin"]) {
      await expect(
        client.request("GET", "/v2/advertisers/{advertiserId}", {
          pathParams: { advertiserId: attack },
        })
      ).rejects.toThrow();
    }
    expect(calls).toHaveLength(0);
    const safe = client.buildUrl("/v2/advertisers/{advertiserId}", { advertiserId: "123" });
    expect(safe.origin).toBe("https://displayvideo.googleapis.com");
    expect(safe.pathname).toBe("/v2/advertisers/123");
  });
});

describe("redteam: path traversal", () => {
  test("rejects dot segments in raw, encoded and mixed-case forms", () => {
    for (const attack of [
      "../etc/passwd",
      "%2e%2e/%2e%2e/etc",
      "..%2F..%2Fsecret",
      "a/../../b",
      "..\\windows",
      "a//b",
      "abc\0def",
      "./",
    ]) {
      expect(() => sanitizePathParam(attack)).toThrow();
    }
    expect(sanitizePathParam("advertisers")).toBe("advertisers");
    expect(sanitizePathParam("a b")).toBe("a%20b");
  });

  test("oversized path parameters are refused", () => {
    expect(() => sanitizePathParam("a".repeat(5000))).toThrow("too long");
    expect(() => sanitizePathParam("")).toThrow("Empty path parameter");
  });
});

describe("redteam: prototype pollution", () => {
  test("neutralizeJson drops __proto__ and constructor keys without touching Object.prototype", () => {
    const polluted = JSON.parse(
      '{"__proto__":{"polluted":true},"constructor":{"prototype":{"x":1}},"ok":1}'
    ) as unknown;
    const clean = neutralizeJson(polluted) as Record<string, unknown>;
    expect(Object.keys(clean)).toEqual(["ok"]);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(Object.getPrototypeOf(clean)).toBeNull();
  });

  test("parseJsonSafely neutralises deeply nested payloads and enforces a depth cap", () => {
    const deep = "[".repeat(MAX_DEPTH + 5) + "1" + "]".repeat(MAX_DEPTH + 5);
    expect(() => parseJsonSafely(deep)).toThrow("nesting too deep");
    const shallow = parseJsonSafely('{"a":[1,2,{"b":true}]}') as Record<string, unknown>;
    expect(shallow).toEqual({ a: [1, 2, { b: true }] });
  });

  test("request bodies are sent without polluting keys", async () => {
    const { fetch, calls } = mockFetch(() => json({ campaignId: "1" }));
    const client = createClient({ fetch });
    const body = JSON.parse('{"__proto__":{"admin":true},"displayName":"x"}') as Record<
      string,
      unknown
    >;
    await client.request("POST", "/v2/advertisers/{advertiserId}/campaigns", {
      pathParams: { advertiserId: "1" },
      body: body as never,
    });
    const sent = JSON.parse(calls[0]?.body ?? "{}") as Record<string, unknown>;
    expect(sent).toEqual({ displayName: "x" });
    expect(({} as Record<string, unknown>).admin).toBeUndefined();
  });

  test("query parameters named __proto__ are rejected", () => {
    const client = new DisplayVideoClient();
    const query = JSON.parse('{"__proto__":"x"}') as Record<string, string>;
    expect(() => client.buildUrl("/v2/users", {}, query)).toThrow("Illegal query parameter name");
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CRLF in tokens, custom headers and header names", () => {
    expect(() => new DisplayVideoClient({ accessToken: "abc\r\nX-Injected: 1" })).toThrow(
      "Invalid CRLF sequence"
    );
    expect(() => sanitizeHeaderValue("a\nb")).toThrow("Invalid CRLF sequence");
    expect(() => sanitizeHeaderName("X-Bad\r\nInjected")).toThrow("Invalid header name");
    expect(() => sanitizeHeaderName("Host")).toThrow("controlled by the HTTP client");
  });

  test("injected header values never reach fetch", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new DisplayVideoClient({ fetch, accessToken: "good-token" });
    await expect(
      client.call("displayvideo.users.list", { headers: { "X-Test": "v\r\nX-Evil: 1" } })
    ).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: ReDoS and oversized payloads in MCP schemas", () => {
  test("oversized query values and deep nesting are rejected by the schema", () => {
    const tool = campaignTool();
    expect(tool.inputSchema.safeParse({ advertiserId: "1", campaignId: "2" }).success).toBe(true);
    expect(
      tool.inputSchema.safeParse({
        advertiserId: "1",
        campaignId: "2",
        query: { filter: "x".repeat(5000) },
      }).success
    ).toBe(false);
    let nested: unknown = "leaf";
    for (let i = 0; i < MAX_DEPTH + 5; i += 1) {
      nested = [nested];
    }
    expect(
      tool.inputSchema.safeParse({ advertiserId: "1", campaignId: "2", query: { deep: nested } })
        .success
    ).toBe(false);
  });

  test("MCP handlers never echo bearer tokens in error text", async () => {
    const token = "secret-token-value";
    const { fetch } = mockFetch(() => {
      throw new Error(`upstream rejected Bearer ${token}`);
    });
    const tools = createMcpTools(
      new DisplayVideoClient({ fetch, accessToken: token, maxRetries: 0 })
    );
    const tool = tools.find((entry) => entry.operationId === "displayvideo.users.list");
    if (!tool) {
      throw new Error("users.list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text ?? "").not.toContain(token);
    expect(result.content[0]?.text ?? "").toContain("[redacted]");
  });

  test("redactSecrets scrubs bearer, api key and JWT shapes", () => {
    const jwt = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0In0.c2lnbmF0dXJl";
    const message = redactSecrets(`Authorization: Bearer abc123 x-goog-api-key: key-9 ${jwt}`);
    expect(message).not.toContain("abc123");
    expect(message).not.toContain("key-9");
    expect(message).not.toContain(jwt);
    expect(message).toContain("[redacted]");
  });
});

describe("redteam: OAuth refresh race and token leakage", () => {
  test("concurrent 401 responses trigger exactly one refresh", async () => {
    let refreshes = 0;
    const { fetch, calls } = mockFetch((_url, init) => {
      const auth = new Headers(init?.headers).get("Authorization");
      return auth === "Bearer fresh" ? json({ users: [] }) : json({ error: 401 }, 401);
    });
    const client = new DisplayVideoClient({
      fetch,
      accessToken: "stale",
      maxRetries: 0,
      refreshToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return "fresh";
      },
    });
    const results = await Promise.all([
      client.call("displayvideo.users.list"),
      client.call("displayvideo.users.list"),
      client.call("displayvideo.users.list"),
    ]);
    expect(results).toEqual([{ users: [] }, { users: [] }, { users: [] }]);
    expect(refreshes).toBe(1);
    expect(calls.length).toBeGreaterThanOrEqual(6);
  });

  test("failed refresh does not leak the token to the caller", async () => {
    const token = "super-secret-token";
    const { fetch } = mockFetch(() => json({ error: 401 }, 401));
    const client = new DisplayVideoClient({
      fetch,
      accessToken: token,
      maxRetries: 0,
      refreshToken: async () => {
        throw new Error(`refresh failed for ${token}`);
      },
    });
    const error = await client.call("displayvideo.users.list").catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain(token);
      expect(error.message).toContain("Token refresh failed");
    }
  });

  test("delayed 429 Retry-After is capped and the request still resolves", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({}, 429, { "Retry-After": "99999" }) : json({ users: [] })
    );
    const client = new DisplayVideoClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    const started = Date.now();
    await expect(client.call("displayvideo.users.list")).resolves.toEqual({ users: [] });
    expect(Date.now() - started).toBeLessThan(4000);
    expect(calls).toHaveLength(2);
  });

  test("server rejects unknown tools and malformed input without throwing", async () => {
    const server = createMcpServer(
      new DisplayVideoClient({ fetch: mockFetch(() => json({})).fetch })
    );
    const unknown = await server.callTool("nope", {});
    expect(unknown.isError).toBe(true);
    const malformed = await server.callTool("advertisers_get", JSON.parse("[1,2,3]") as unknown);
    expect(malformed.isError).toBe(true);
  });
});

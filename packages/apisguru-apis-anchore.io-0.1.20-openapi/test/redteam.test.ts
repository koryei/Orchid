import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";
import { OAuthTokenManager, createOAuthFetch } from "../src/oauth";
import { assertMaxDepth, isPrototypePollutingKey, redactSecrets, sanitizeJsonValue } from "../src/security";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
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
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

function okClient(): OrchidClient {
  return new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
}

/** Deeply nested payload built without any suppression directive. */
function nested(depth: number): unknown {
  let value: unknown = "leaf";
  for (let i = 0; i < depth; i += 1) {
    value = { child: value };
  }
  return value;
}

describe("redteam: SSRF and origin override", () => {
  test("blocks a protocol-relative or absolute path parameter from switching host", () => {
    const client = okClient();
    expect(() => client.buildUrl("/images/{imageDigest}", { imageDigest: "//evil.test/x" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/images/{imageDigest}", { imageDigest: "https://evil.test/x" })).toThrow(
      "Unsafe path parameter"
    );
  });

  test("rejects a base URL with embedded credentials or a non-http scheme", () => {
    expect(() => new OrchidClient({ baseUrl: "https://user:pass@engine.test/v1" }).buildUrl("/status")).toThrow(
      "Credentials in the base URL are rejected"
    );
    expect(() => new OrchidClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/status")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new OrchidClient({ baseUrl: "gopher://engine.test/v1" }).buildUrl("/status")).toThrow(
      "Unsupported protocol"
    );
  });

  test("keeps the request on the configured origin after path substitution", () => {
    const client = new OrchidClient({ baseUrl: "https://engine.test/v1" });
    const url = client.buildUrl("/accounts/{accountname}", { accountname: "team-a" });
    expect(url.origin).toBe("https://engine.test");
    expect(url.pathname).toBe("/v1/accounts/team-a");
  });
});

describe("redteam: path traversal", () => {
  test("refuses dot-dot, encoded separators and backslash traversal", () => {
    const client = okClient();
    for (const attack of ["../../etc/passwd", "..%2f..%2fetc", "%2e%2e%2fetc", "a/b", "a\\b", "a?x=1", "a#frag"]) {
      expect(() => client.buildUrl("/images/{imageDigest}", { imageDigest: attack })).toThrow(
        "Unsafe path parameter"
      );
    }
  });

  test("refuses CRLF and control characters in a path segment", () => {
    const client = okClient();
    expect(() => client.buildUrl("/images/{imageDigest}", { imageDigest: "sha256:1\r\nX-Evil: 1" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/images/{imageDigest}", { imageDigest: "sha256:1\u0000" })).toThrow(
      "Unsafe path parameter"
    );
  });

  test("refuses an oversized path segment", () => {
    const client = okClient();
    expect(() => client.buildUrl("/images/{imageDigest}", { imageDigest: "a".repeat(9_000) })).toThrow(
      "Oversized path parameter"
    );
  });
});

describe("redteam: prototype pollution", () => {
  test("refuses __proto__ and constructor.prototype keys in a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    const protoPayload = JSON.parse('{"__proto__":{"polluted":true}}') as Record<string, unknown>;
    await expect(client.addImage(protoPayload)).rejects.toThrow("Unsafe object key");
    const ctorPayload = JSON.parse('{"constructor":{"prototype":{"polluted":true}}}') as Record<string, unknown>;
    await expect(client.createAccount(ctorPayload)).rejects.toThrow("Unsafe object key");
    expect(calls).toHaveLength(0);
  });

  test("never leaves a polluted prototype behind after a refused payload", () => {
    const probe: Record<string, unknown> = {};
    expect(probe.polluted).toBeUndefined();
    const payload = JSON.parse('{"__proto__":{"polluted":true}}') as Record<string, unknown>;
    expect(() => sanitizeJsonValue(payload)).toThrow("Unsafe object key");
    expect(probe.polluted).toBeUndefined();
    expect(isPrototypePollutingKey("__proto__")).toBe(true);
    expect(isPrototypePollutingKey("constructor")).toBe(true);
    expect(isPrototypePollutingKey("prototype")).toBe(true);
    expect(isPrototypePollutingKey("name")).toBe(false);
  });

  test("copies a hostile nested payload into null-prototype containers", () => {
    const payload = JSON.parse('{"a":{"b":[{"c":1}]}}') as Record<string, unknown>;
    const clean = sanitizeJsonValue(payload) as Record<string, Record<string, unknown>>;
    const inner = clean.a as Record<string, unknown>;
    expect(Object.getPrototypeOf(clean)).toBeNull();
    expect(Object.getPrototypeOf(inner)).toBeNull();
    expect(JSON.stringify(clean)).toBe('{"a":{"b":[{"c":1}]}}');
  });
});

describe("redteam: CRLF and header injection", () => {
  test("refuses CRLF in a custom header value", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nX-Evil: 1" } });
    await expect(client.getStatus()).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });

  test("refuses CRLF in the account scope, token and per-call headers", async () => {
    const { fetch } = mockFetch(() => json({}));
    await expect(new OrchidClient({ fetch, account: "team\r\nX-Evil: 1" }).listAccounts()).rejects.toThrow(
      "Invalid CRLF sequence"
    );
    await expect(new OrchidClient({ fetch, token: "tok\r\nX-Evil: 1" }).getStatus()).rejects.toThrow(
      "Invalid CRLF sequence"
    );
    await expect(new OrchidClient({ fetch }).getStatus({ headers: { "X-Trace": "a\nb" } })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
  });

  test("refuses a header name with separators or CRLF", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X Bad\r\nName": "v" } });
    await expect(client.getStatus()).rejects.toThrow("Invalid header name");
  });

  test("refuses CRLF in a query parameter value", () => {
    const client = okClient();
    expect(() => client.buildUrl("/events", undefined, { level: "info\r\nX-Evil: 1" })).toThrow(
      "Invalid CRLF sequence"
    );
    expect(() => client.buildUrl("/events", undefined, { level: "lone-\ud800-surrogate" })).toThrow(
      "Malformed query parameter encoding"
    );
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("rejects a body nested far beyond the depth limit without a stack overflow", () => {
    expect(() => assertMaxDepth(nested(5_000))).toThrow("Payload nesting deeper than");
    expect(() => assertMaxDepth(nested(3))).not.toThrow();
  });

  test("rejects a deeply nested JSON body before any request is made", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.addPolicy(nested(5_000) as Record<string, unknown>)).rejects.toThrow(
      "Payload nesting deeper than"
    );
    expect(calls).toHaveLength(0);
  });

  test("parses a hostile path template in linear time", () => {
    const client = okClient();
    const started = Date.now();
    const hostileTemplate = "/x" + "{".repeat(20_000);
    const resolved = client.buildUrl(hostileTemplate);
    expect(resolved.pathname.startsWith("/v1/x")).toBe(true);
    const manyPlaceholders = "/x" + "{a}".repeat(5_000);
    const long = client.buildUrl(manyPlaceholders, { a: "v" });
    expect(long.pathname.length).toBeGreaterThan(5_000);
    expect(Date.now() - started).toBeLessThan(1_000);
  });

  test("MCP schema rejects oversized path parameters and deep bodies", async () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "get_image");
    if (!tool) throw new Error("get_image tool missing");
    expect(tool.inputSchema.safeParse({ imageDigest: "a".repeat(4_000) }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ imageDigest: "../../etc/passwd" }).success).toBe(false);
    const server = createMcpServer(okClient());
    const deep = await server.callTool("add_policy", { body: nested(5_000) });
    expect(deep.isError).toBe(true);
    expect(deep.content[0]?.text).toContain("Payload nesting deeper than");
  });
});

describe("redteam: auth token leakage and refresh races", () => {
  test("redactSecrets removes bearer, basic and JWT material", () => {
    const message = "failed Bearer abc.def.ghi Basic dXNlcjpwYXNz token=supersecret password=hunter2";
    const redacted = redactSecrets(message);
    expect(redacted).not.toContain("abc.def.ghi");
    expect(redacted).not.toContain("dXNlcjpwYXNz");
    expect(redacted).not.toContain("supersecret");
    expect(redacted).not.toContain("hunter2");
  });

  test("API error messages never contain the token", async () => {
    const secret = "s3cr3t-token-value";
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, token: secret, maxRetries: 0 });
    const error = await client.getStatus().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain(secret);
    }
  });

  test("MCP tool errors never echo the bearer token", async () => {
    const secret = "s3cr3t-token-value";
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, token: secret, maxRetries: 0 }));
    const result = await server.callTool("get_status", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain(secret);
  });

  test("a failed refresh rejects every waiter with a redacted message", async () => {
    const secret = "rotated-secret-token";
    const manager = new OAuthTokenManager({
      getToken: () => "stale",
      refreshToken: async () => {
        throw new Error(`rotation rejected token=${secret}`);
      },
    });
    const results = await Promise.allSettled([manager.refresh(), manager.refresh(), manager.refresh()]);
    expect(manager.refreshAttempts).toBe(1);
    for (const result of results) {
      expect(result.status).toBe("rejected");
      if (result.status === "rejected") {
        expect(String((result.reason as Error).message)).not.toContain(secret);
      }
    }
  });

  test("concurrent 401 responses trigger exactly one refresh and never leak the old token", async () => {
    let refreshes = 0;
    const seen: string[] = [];
    const manager = new OAuthTokenManager({
      getToken: () => "old-token",
      refreshToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `new-token-${refreshes}`;
      },
    });
    const inner: FetchLike = async (_input, init) => {
      const header = new Headers(init?.headers).get("Authorization") ?? "";
      seen.push(header);
      return header === "Bearer old-token" ? json({ message: "expired" }, 401) : json({ ok: true });
    };
    const oauthFetch = createOAuthFetch(manager, inner);
    const responses = await Promise.all(
      Array.from({ length: 20 }, () => oauthFetch("https://engine.test/v1/user", { method: "GET" }))
    );
    expect(responses.every((response) => response.status === 200)).toBe(true);
    expect(refreshes).toBe(1);
    expect(seen.filter((header) => header === "Bearer old-token")).toHaveLength(20);
  });
});

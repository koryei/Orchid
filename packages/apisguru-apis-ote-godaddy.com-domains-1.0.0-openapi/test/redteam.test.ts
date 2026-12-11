import { describe, expect, test } from "bun:test";
import { buildUrl, createClient, type FetchLike } from "../src/client.js";
import { SecureDomainsClient, buildSecureUrl, createSecureClient } from "../src/secure.js";
import { callTool, createToolContext } from "../src/mcp.js";
import { TokenCache, redact } from "../src/security.js";

const BASE = "https://api.ote.test";
const SECRET = "s3cr3t-oauth-token-value";

interface Captured {
  readonly url: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

function capture(status = 200, body = "{}"): { fetch: FetchLike; calls: Captured[] } {
  const calls: Captured[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: input,
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return new Response(body, { status, headers: { "content-type": "application/json" } });
  };
  return { fetch: fetchImpl, calls };
}

function deepNested(depth: number): unknown {
  let value: unknown = "leaf";
  for (let i = 0; i < depth; i++) value = { child: value };
  return value;
}

describe("redteam: SSRF and origin override", () => {
  test("rejects non-http base URL protocols and embedded credentials", () => {
    expect(() => buildUrl("file:///etc/passwd", "/v1/domains")).toThrow("Unsupported protocol");
    expect(() => buildUrl("gopher://evil.test", "/v1/domains")).toThrow("Unsupported protocol");
    expect(() => buildSecureUrl("https://user:pass@evil.test", "/v1/domains")).toThrow();
    expect(() => createSecureClient({ baseUrl: "file:///etc/passwd" })).toThrow();
    expect(() => new SecureDomainsClient({ baseUrl: "https://user:secret@evil.test" })).toThrow();
  });

  test("keeps the request on the configured origin when a path parameter looks like a host", () => {
    const url = buildUrl(BASE, "/v1/domains/{domain}", { domain: "evil.test:8080" });
    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe("/v1/domains/evil.test%3A8080");
  });

  test("does not follow a redirect target hidden in a forwarding FQDN", () => {
    const url = buildSecureUrl(BASE, "/v2/customers/{customerId}/domains/forwards/{fqdn}", {
      customerId: "c1",
      fqdn: "www.example.com",
    });
    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe("/v2/customers/c1/domains/forwards/www.example.com");
  });
});

describe("redteam: path traversal", () => {
  const payloads = ["../admin", "..%2fadmin", "%2e%2e/admin", "a/../../b", "..\\..\\windows", "x%00y", "%2fetc%2fpasswd"];

  test("refuses raw and encoded traversal in path parameters", () => {
    for (const payload of payloads) {
      expect(() => buildSecureUrl(BASE, "/v1/domains/{domain}", { domain: payload })).toThrow();
    }
  });

  test("refuses encoded traversal through the secure client before any request is sent", async () => {
    const { fetch, calls } = capture();
    const client = createSecureClient({ baseUrl: BASE, fetch });
    await expect(client.getDomain("%2e%2e%2fadmin")).rejects.toThrow();
    await expect(client.getDomain("..%2fadmin")).rejects.toThrow();
    expect(calls.length).toBe(0);
  });
});

describe("redteam: prototype pollution", () => {
  test("refuses __proto__ and constructor.prototype keys in a request body", async () => {
    const { fetch, calls } = capture();
    const client = createSecureClient({ baseUrl: BASE, fetch });
    const polluted = JSON.parse('{"domain":"a.com","__proto__":{"isAdmin":true}}') as Record<string, unknown>;
    await expect(client.updateDomain("a.com", polluted as never)).rejects.toThrow();
    const ctor = JSON.parse('{"constructor":{"prototype":{"isAdmin":true}}}') as Record<string, unknown>;
    await expect(client.updateDomain("a.com", ctor as never)).rejects.toThrow();
    expect(calls.length).toBe(0);
    expect(({} as Record<string, unknown>).isAdmin).toBeUndefined();
  });

  test("refuses prototype-polluting keys in MCP input", async () => {
    const context = createToolContext({ baseUrl: BASE, fetch: capture().fetch });
    const input = JSON.parse('{"customerId":"c1","domain":"a.com","__proto__":{"polluted":true}}') as Record<
      string,
      unknown
    >;
    await expect(callTool("godaddy_getV2", input, context)).rejects.toThrow();
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("refuses CRLF in per-request headers and constructor credentials", async () => {
    const { fetch, calls } = capture();
    const client = createSecureClient({ baseUrl: BASE, fetch, baseDelayMs: 1, maxRetries: 0 });
    expect(() => createClient({ accessToken: "abc\r\nX-Evil: 1" })).toThrow();
    expect(() => createClient({ apiKey: "k", apiSecret: "s\nX-Evil: 1" })).toThrow();
    expect(() => createSecureClient({ headers: { "X-Test": "a\r\nX-Evil: 1" } })).toThrow();
    expect(() => createSecureClient({ headers: { "Bad Name": "v" } })).toThrow();
    await expect(
      client.send("GET", "/v1/domains", undefined, { headers: { "X-Trace": "ok\r\nX-Evil: 1" } })
    ).rejects.toThrow();
    expect(calls.length).toBe(0);
  });

  test("never emits a response-splitting header on a successful request", async () => {
    const { fetch, calls } = capture();
    const client = createSecureClient({ baseUrl: BASE, fetch });
    await client.send("GET", "/v1/domains", undefined, { headers: { "X-Trace": "clean-value" } });
    expect(calls[0]?.headers.get("x-trace")).toBe("clean-value");
    expect(calls[0]?.headers.get("x-evil")).toBeNull();
  });
});

describe("redteam: ReDoS and denial of service", () => {
  test("rejects deeply nested MCP input without exhausting the stack", async () => {
    const context = createToolContext({ baseUrl: BASE, fetch: capture().fetch });
    const nested = deepNested(400);
    await expect(callTool("godaddy_getV2", { customerId: "c1", domain: "a.com", includes: nested }, context)).rejects.toThrow();
  });

  test("rejects oversized payloads and pathological string lengths", async () => {
    const { fetch, calls } = capture();
    const client = createSecureClient({ baseUrl: BASE, fetch });
    const huge = "a".repeat(1_000_001);
    await expect(client.validatePurchase({ domain: huge })).rejects.toThrow();
    const records = Array.from({ length: 501 }, () => ({ name: "n", data: "d" }));
    const context = createToolContext({ baseUrl: BASE, fetch });
    await expect(callTool("godaddy_recordReplace", { domain: "a.com", records }, context)).rejects.toThrow();
    expect(calls.length).toBe(0);
  });
});

describe("redteam: auth token leakage and refresh races", () => {
  test("redacts credentials from untrusted error text", () => {
    const text = `failed for sso-key abc:def and Bearer ${SECRET} with authCode=XYZ123`;
    const safe = redact(text);
    expect(safe).not.toContain("abc:def");
    expect(safe).not.toContain(SECRET);
    expect(safe).not.toContain("XYZ123");
  });

  test("scrubs a token echoed by a failing transport", async () => {
    const leaky: FetchLike = async () => {
      throw new Error(`upstream rejected Bearer ${SECRET}`);
    };
    const client = createSecureClient({ baseUrl: BASE, fetch: leaky, accessToken: SECRET, maxRetries: 0, baseDelayMs: 1 });
    try {
      await client.getDomain("a.com");
      throw new Error("expected the request to fail");
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      expect(message).not.toContain(SECRET);
      expect(message).toContain("[redacted]");
    }
  });

  test("shares a single refresh across concurrent callers", async () => {
    let refreshes = 0;
    let now = 1_000;
    const cache = new TokenCache(
      async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return { token: `tok-${refreshes}`, expiresAt: now + 600_000 };
      },
      30_000,
      () => now
    );
    const tokens = await Promise.all(Array.from({ length: 25 }, () => cache.get()));
    expect(refreshes).toBe(1);
    expect(new Set(tokens).size).toBe(1);
    now += 10_000_000;
    await cache.get();
    expect(refreshes).toBe(2);
  });

  test("never leaks the token when a refresh fails", async () => {
    const cache = new TokenCache(async () => {
      throw new Error(`refresh rejected for ${SECRET}`);
    });
    try {
      await cache.get();
      throw new Error("expected the refresh to fail");
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      expect(message).not.toContain(SECRET);
      expect(message).toContain("token refresh failed");
    }
  });
});

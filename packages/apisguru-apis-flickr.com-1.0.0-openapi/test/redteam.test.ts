import { describe, expect, test } from "bun:test";
import { FlickrClient, type FetchLike } from "../src/client";
import { createMcpTools } from "../src/mcp";
import {
  CredentialStore,
  assertBoundedInput,
  assertSafeRequestPath,
  isDangerousKey,
  parseJsonSafely,
  redactSecrets,
  safeQueryEntries,
  sanitizeHeaderName,
  sanitizeHeaderValue,
} from "../src/security";

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function recordingFetch(
  handler: (url: URL, init: RequestInit | undefined) => Response = () => json({ stat: "ok" })
): { fetch: FetchLike; urls: URL[] } {
  const urls: URL[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    urls.push(url);
    return handler(url, init);
  };
  return { fetch: fetchImpl, urls };
}

describe("red-team: SSRF / origin override", () => {
  test("absolute, protocol-relative and credential-bearing paths stay pinned to the base origin", async () => {
    const { fetch, urls } = recordingFetch();
    const client = new FlickrClient({ fetch, baseUrl: "https://api.flickr.com/services", maxRetries: 0 });

    await client.echo({ echo: "abs" });
    expect(urls[0]?.origin).toBe("https://api.flickr.com");

    const protocolRelative = client.buildUrl("//evil.test/rest?method=flickr.test.echo");
    expect(protocolRelative.origin).toBe("https://api.flickr.com");
    expect(protocolRelative.host).toBe("api.flickr.com");

    expect(() => client.buildUrl("/\\evil.test/rest")).toThrow("Backslash in request path rejected");

    const credentialBase = new FlickrClient({ baseUrl: "https://user:pw@api.flickr.com/services", fetch });
    expect(() => credentialBase.buildUrl("/rest")).toThrow("Credentials in base URL are rejected");

    const garbled = client.buildUrl("/rest", { method: "flickr.test.echo", api_key: "k" });
    expect(garbled.origin).toBe("https://api.flickr.com");
  });

  test("javascript: and file: origins are rejected before any request is issued", () => {
    expect(() => new FlickrClient({ baseUrl: "javascript:alert(1)" }).buildUrl("/rest")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new FlickrClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/rest")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("red-team: path traversal", () => {
  test("encoded, double-encoded and backslash traversal sequences are rejected", () => {
    expect(() => assertSafeRequestPath("/rest/%2e%2e/%2e%2e/admin")).toThrow(
      "Encoded path traversal sequence rejected"
    );
    expect(() => assertSafeRequestPath("/rest/%252e%252e/admin")).toThrow(
      "Encoded path traversal sequence rejected"
    );
    expect(() => assertSafeRequestPath("/rest/..%2f..%2fadmin")).toThrow(
      "Encoded path traversal sequence rejected"
    );
    expect(() => assertSafeRequestPath("/rest\\..\\admin")).toThrow("Backslash in request path rejected");
    expect(() => assertSafeRequestPath("/rest\r\nX-Injected: 1")).toThrow("Control characters");

    const client = new FlickrClient({ baseUrl: "https://api.flickr.com/services" });
    const normalised = client.buildUrl("/../../evil.test/rest");
    expect(normalised.origin).toBe("https://api.flickr.com");
    expect(normalised.pathname.startsWith("/")).toBe(true);
  });
});

describe("red-team: prototype pollution", () => {
  test("hostile keys are rejected while Object.prototype stays clean", () => {
    expect(isDangerousKey("__proto__")).toBe(true);
    expect(isDangerousKey("constructor")).toBe(true);
    expect(isDangerousKey("prototype")).toBe(true);
    expect(isDangerousKey("api_key")).toBe(false);

    const parsed = parseJsonSafely('{"stat":"ok","__proto__":{"polluted":true},"safe":{"x":1}}');
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(parsed).toEqual({ stat: "ok", safe: { x: 1 } });

    const nested = parseJsonSafely('{"a":{"constructor":{"prototype":{"polluted":true}}}}');
    expect(JSON.stringify(nested)).toBe('{"a":{}}');
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();

    const hostileQuery = JSON.parse('{"method":"flickr.test.echo","__proto__":{"api_key":"evil"}}') as Record<
      string,
      string
    >;
    const entries = safeQueryEntries(hostileQuery);
    expect(entries).toEqual([["method", "flickr.test.echo"]]);

    const client = new FlickrClient({ baseUrl: "https://api.flickr.com/services" });
    const url = client.buildUrl("/rest", hostileQuery);
    expect(url.searchParams.get("api_key")).toBeNull();
    expect(({} as Record<string, unknown>).api_key).toBeUndefined();
  });
});

describe("red-team: CRLF / header injection", () => {
  test("CRLF, NUL and malformed header names are refused", async () => {
    expect(() => sanitizeHeaderValue("a\r\nX-Evil: 1")).toThrow("Invalid CRLF sequence in header value");
    expect(() => sanitizeHeaderValue("a\nX-Evil: 1")).toThrow("Invalid CRLF sequence in header value");
    expect(() => sanitizeHeaderValue("a\u0000b")).toThrow("Invalid CRLF sequence in header value");
    expect(() => sanitizeHeaderName("X-Evil\r\nInjected")).toThrow("Invalid header name");
    expect(() => sanitizeHeaderName("X Bad Name")).toThrow("Invalid header name");
    expect(sanitizeHeaderValue("application/json")).toBe("application/json");

    const { fetch } = recordingFetch();
    const injectedName = new FlickrClient({ fetch, headers: { "X-Test\r\nInjected": "1" }, maxRetries: 0 });
    await expect(injectedName.echo()).rejects.toThrow("Invalid header name");

    const injectedValue = new FlickrClient({ fetch, headers: { "X-Test": "v\r\nInjected: 1" }, maxRetries: 0 });
    await expect(injectedValue.echo()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("red-team: ReDoS / oversized payload / deep nesting", () => {
  test("bounded-input guard rejects deep nesting, huge payloads and long strings quickly", async () => {
    let deep: unknown = { leaf: true };
    for (let i = 0; i < 64; i += 1) {
      deep = { nested: deep };
    }
    expect(() => assertBoundedInput(deep)).toThrow("nesting too deep");
    expect(() => assertBoundedInput({ text: "x".repeat(70_000) })).toThrow("string too long");
    expect(() => assertBoundedInput({ chunks: Array.from({ length: 30 }, () => "x".repeat(3_000)) })).toThrow(
      "payload too large"
    );
    expect(() =>
      assertBoundedInput(JSON.parse('{"__proto__":{"polluted":true}}') as Record<string, unknown>)
    ).toThrow('unsafe key "__proto__"');

    const tools = createMcpTools(new FlickrClient({ fetch: recordingFetch().fetch }));
    const tool = tools.find((entry) => entry.name === "echo");
    if (!tool) {
      throw new Error("echo tool missing");
    }
    const deepResult = await tool.handler(deep);
    expect(deepResult.isError).toBe(true);
    expect(deepResult.content[0]?.text).toContain("nesting too deep");

    const longResult = await tool.handler({ echo: "y".repeat(5_000) });
    expect(longResult.isError).toBe(true);

    const started = Date.now();
    const adversarial = "a".repeat(60_000);
    await tool.handler({ echo: adversarial });
    expect(Date.now() - started).toBeLessThan(2_000);

    const protoResult = await tool.handler(JSON.parse('{"__proto__":{"polluted":true}}') as unknown);
    expect(protoResult.isError).toBe(true);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("red-team: auth token leakage and OAuth refresh race", () => {
  test("secrets are redacted from text and from MCP error results", async () => {
    const redacted = redactSecrets(
      "GET https://api.flickr.com/services/rest?api_key=SECRET123&oauth_token=TOK456&method=x Authorization: Bearer abc.def"
    );
    expect(redacted).not.toContain("SECRET123");
    expect(redacted).not.toContain("TOK456");
    expect(redacted).not.toContain("abc.def");
    expect(redacted).toContain("method=x");

    const tools = createMcpTools(
      new FlickrClient({
        fetch: recordingFetch(() => json({ stat: "fail", message: "bad key api_key=LEAKED" }, 401)).fetch,
      })
    );
    const tool = tools.find((entry) => entry.name === "get_photo_licenses");
    if (!tool) {
      throw new Error("get_photo_licenses tool missing");
    }
    const failure = await tool.handler({});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("concurrent refreshes collapse into a single flight and stale results cannot clobber newer tokens", async () => {
    let refreshes = 0;
    let release: (value: { token: string; secret: string }) => void = () => undefined;
    const store = new CredentialStore(() => {
      refreshes += 1;
      return new Promise((resolve) => {
        release = resolve;
      });
    });

    const waiters = Array.from({ length: 8 }, () => store.refresh());
    expect(refreshes).toBe(1);

    release({ token: "fresh-token", secret: "fresh-secret" });
    const results = await Promise.all(waiters);
    expect(results.every((entry) => entry.token === "fresh-token")).toBe(true);
    expect(refreshes).toBe(1);

    let lateRelease: (value: { token: string; secret: string }) => void = () => undefined;
    const racing = new CredentialStore(() => {
      return new Promise((resolve) => {
        lateRelease = resolve;
      });
    });
    const stale = racing.refresh();
    racing.set({ token: "newer-token", secret: "newer-secret" });
    lateRelease({ token: "stale-token", secret: "stale-secret" });
    await stale;
    expect(racing.get()?.token).toBe("newer-token");

    expect(store.toString()).toBe("CredentialStore(configured)");
    expect(JSON.stringify(store)).toBe('{"token":"[redacted]","secret":"[redacted]"}');
    expect(String(store)).not.toContain("fresh-token");
    expect(JSON.stringify(store)).not.toContain("fresh-secret");

    store.clear();
    expect(store.get()).toBeNull();
    expect(store.toString()).toBe("CredentialStore(empty)");
  });
});

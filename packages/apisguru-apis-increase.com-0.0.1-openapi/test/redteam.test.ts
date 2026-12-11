import { describe, expect, test } from "bun:test";
import {
  ApiError,
  TokenSource,
  buildUrl,
  createClient,
  encodePathSegment,
  sanitizeJson,
  type FetchLike,
} from "../src/client.js";
import { callTool, createToolContext } from "../src/mcp.js";

interface Captured {
  readonly url: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

function capture(body = "{}", status = 200): { fetch: FetchLike; calls: Captured[] } {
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

const BASE = "https://sandbox.increase.test";

describe("redteam: SSRF and origin override", () => {
  test("rejects absolute, scheme-relative and backslash path templates", () => {
    expect(() => buildUrl(BASE, "https://evil.test/accounts")).toThrow();
    expect(() => buildUrl(BASE, "//evil.test/accounts")).toThrow();
    expect(() => buildUrl(BASE, "\\\\evil.test/accounts")).toThrow();
    expect(() => buildUrl(BASE, "/accounts/../../evil")).toThrow();
  });

  test("rejects non-http protocols and embedded credentials in the base URL", () => {
    expect(() => buildUrl("file:///etc/passwd", "/accounts")).toThrow();
    expect(() => buildUrl("javascript:alert(1)", "/accounts")).toThrow();
    expect(() => buildUrl("https://user:pass@api.increase.test", "/accounts")).toThrow();
  });

  test("keeps the resolved URL on the configured origin", () => {
    const url = buildUrl(BASE, "/accounts/{account_id}", { account_id: "account_1" });
    expect(url.origin).toBe(BASE);
  });
});

describe("redteam: path traversal", () => {
  test("rejects raw, encoded and double-encoded traversal segments", () => {
    expect(() => encodePathSegment("../admin")).toThrow();
    expect(() => encodePathSegment("%2e%2e%2fadmin")).toThrow();
    expect(() => encodePathSegment("%252e%252e%252fadmin")).toThrow();
    expect(() => encodePathSegment("..%5cadmin")).toThrow();
    expect(() => encodePathSegment("a/b")).toThrow();
    expect(() => encodePathSegment(".")).toThrow();
  });

  test("rejects traversal supplied through a client method", async () => {
    const { fetch } = capture();
    const client = createClient({ baseUrl: BASE, fetch });
    await expect(client.getAccountsAccountId("%2e%2e%2fadmin")).rejects.toThrow();
  });
});

describe("redteam: prototype pollution", () => {
  test("rejects __proto__ and constructor.prototype keys in JSON bodies", () => {
    const protoPayload: unknown = JSON.parse('{"__proto__":{"polluted":true}}');
    const constructorPayload: unknown = JSON.parse('{"constructor":{"prototype":{"polluted":true}}}');
    expect(() => sanitizeJson(protoPayload)).toThrow();
    expect(() => sanitizeJson(constructorPayload)).toThrow();
    expect(({} as { polluted?: boolean }).polluted).toBeUndefined();
  });

  test("rejects pollution keys in query strings and keeps the global prototype clean", async () => {
    const { fetch, calls } = capture();
    const client = createClient({ baseUrl: BASE, fetch });
    const query: unknown = JSON.parse('{"__proto__":"x"}');
    await expect(
      client.request("GET", "/accounts", undefined, { query: query as Record<string, string> })
    ).rejects.toThrow();
    expect(calls.length).toBe(0);
    expect(Object.prototype.hasOwnProperty.call(Object.prototype, "x")).toBe(false);
  });

  test("builds a null-prototype-free copy that drops inherited properties", () => {
    const inherited = Object.create({ injected: "yes" }) as Record<string, unknown>;
    inherited.keep = "value";
    const clean = sanitizeJson(inherited) as Record<string, unknown>;
    expect(clean.keep).toBe("value");
    expect(clean.injected).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CRLF in api keys, configured headers and per-request headers", async () => {
    expect(() => createClient({ apiKey: "token\r\nX-Evil: 1" })).toThrow();
    expect(() => createClient({ headers: { "X-Test": "a\nb" } })).toThrow();
    expect(() => createClient({ headers: { "X-Bad\r\nName": "value" } })).toThrow();
    const { fetch } = capture();
    const client = createClient({ baseUrl: BASE, fetch });
    await expect(
      client.request("GET", "/accounts", undefined, { headers: { "X-Test": "a\r\nb" } })
    ).rejects.toThrow();
  });

  test("does not let a header value forge an extra header", async () => {
    const { fetch, calls } = capture();
    const client = createClient({ baseUrl: BASE, fetch });
    await client.request("GET", "/accounts", undefined, { headers: { "X-Trace": "safe-value" } });
    expect(calls[0]?.headers.get("x-evil")).toBeNull();
    expect(calls[0]?.headers.get("x-trace")).toBe("safe-value");
  });
});

describe("redteam: ReDoS and oversized MCP payloads", () => {
  test("rejects deeply nested JSON in MCP schemas without hanging", async () => {
    const context = createToolContext({ baseUrl: BASE, fetch: capture().fetch });
    let nested = "0";
    for (let index = 0; index < 200; index += 1) nested = `{"a":${nested}}`;
    const body: unknown = JSON.parse(nested);
    const started = Date.now();
    await expect(callTool("increase_postAccounts", { body }, context)).rejects.toThrow();
    expect(Date.now() - started).toBeLessThan(2_000);
  });

  test("rejects oversized keys and unsafe path parameters at the schema layer", async () => {
    const context = createToolContext({ baseUrl: BASE, fetch: capture().fetch });
    const hugeKey = "k".repeat(5_000);
    const body: unknown = JSON.parse(`{"${hugeKey}":1}`);
    await expect(callTool("increase_postAccounts", { body }, context)).rejects.toThrow();
    await expect(callTool("increase_getAccountsAccountId", { account_id: "../../admin" }, context)).rejects.toThrow();
    await expect(
      callTool("increase_getAccountsAccountId", JSON.parse('{"account_id":"ok","__proto__":{"x":1}}'), context)
    ).rejects.toThrow();
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("redacts the bearer token from error bodies", async () => {
    const secret = "sk_live_super_secret";
    const { fetch } = capture(JSON.stringify({ code: "unauthorized", echo: `Bearer ${secret}` }), 401);
    const client = createClient({ baseUrl: BASE, fetch, apiKey: secret, maxRetries: 0 });
    try {
      await client.getGroupsCurrent();
      throw new Error("expected failure");
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      const body = JSON.stringify((error as ApiError).body);
      expect(body.includes(secret)).toBe(false);
      expect(body.includes("[redacted]")).toBe(true);
      expect((error as Error).message.includes(secret)).toBe(false);
    }
  });

  test("mints one token for concurrent refreshes", async () => {
    let mints = 0;
    const source = new TokenSource(async () => {
      mints += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `token_${mints}`;
    });
    const tokens = await Promise.all(Array.from({ length: 20 }, () => source.refresh()));
    expect(mints).toBe(1);
    expect(new Set(tokens).size).toBe(1);
    expect(source.cached).toBe(tokens[0] as string);
  });

  test("sends the single refreshed token on concurrent requests", async () => {
    let mints = 0;
    const source = new TokenSource(async () => {
      mints += 1;
      return "token_single";
    });
    const { fetch, calls } = capture();
    const client = createClient({ baseUrl: BASE, fetch, tokenSource: source });
    await Promise.all(Array.from({ length: 10 }, () => client.getGroupsCurrent()));
    expect(mints).toBe(1);
    expect(calls.every((call) => call.headers.get("authorization") === "Bearer token_single")).toBe(true);
  });
});

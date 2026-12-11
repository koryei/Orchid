import { describe, expect, test } from "bun:test";
import { RefreshingAuth, tokenProvider } from "../src/auth";
import { OxfordDictionariesClient, type FetchLike } from "../src/client";
import { createHardenedClient, createHardenedMcpServer, safeErrorMessage, safeTokenProvider } from "../src/guard";
import { createMcpServer } from "../src/mcp";
import { assertBoundedInput, encodePathValue, sanitizeAccessToken, sanitizeHeaderName } from "../src/security";

/**
 * Hostile red-team regression suite. Every test injects an exploit payload and
 * asserts that it is refused or neutralised, never forwarded.
 */

interface Recorded {
  readonly url: string;
  readonly headers: Headers;
}

function recordingFetch(body: unknown = { results: {} }): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({ url: String(input), headers: new Headers(init?.headers) });
    return new Response(JSON.stringify(body), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

const SECRET = "sup3r-secret-app-key";

describe("redteam: SSRF and origin override", () => {
  test("a path parameter cannot rewrite the request origin", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new OxfordDictionariesClient({ fetch, baseUrl: "https://api.example.test/v1" });
    await expect(client.getEntry("en", "https://evil.test/steal")).rejects.toThrow("Unsafe path parameter");
    await expect(client.getEntry("en", "//evil.test")).rejects.toThrow("Unsafe path parameter");
    await expect(client.getEntry("en", "@evil.test")).resolves.toBeDefined();
    expect(calls).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").origin).toBe("https://api.example.test");
  });

  test("a base URL with a non-http protocol or embedded credentials is refused", () => {
    const { fetch } = recordingFetch();
    expect(() => new OxfordDictionariesClient({ fetch, baseUrl: "file:///etc/passwd" }).buildUrl("/filters")).toThrow(
      "Unsupported protocol"
    );
    expect(
      () => new OxfordDictionariesClient({ fetch, baseUrl: "https://user:pass@api.example.test" }).buildUrl("/filters")
    ).toThrow("must not embed credentials");
  });
});

describe("redteam: path traversal", () => {
  const payloads = [
    "../secret",
    "..%2fsecret",
    "%2e%2e%2fsecret",
    "%252e%252e%252fsecret",
    "..\\secret",
    "a/b",
    "en%00",
  ];

  test("every traversal encoding is refused by the SDK", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new OxfordDictionariesClient({ fetch });
    for (const payload of payloads) {
      await expect(client.getEntry("en", payload)).rejects.toThrow();
    }
    expect(calls).toHaveLength(0);
  });

  test("encodePathValue refuses escapes but keeps documented separators", () => {
    for (const payload of payloads) {
      expect(() => encodePathValue(payload)).toThrow();
    }
    expect(encodePathValue("grammaticalFeatures=plural;lexicalCategory=noun")).toBe(
      "grammaticalFeatures=plural;lexicalCategory=noun"
    );
  });

  test("an unsafe path parameter name is refused", () => {
    const client = createHardenedClient({ fetch: recordingFetch().fetch });
    const params = JSON.parse('{"__proto__": "en"}') as Record<string, string>;
    expect(() => client.buildUrl("/entries/{source_lang}", params)).toThrow("Unsafe parameter name");
  });
});

describe("redteam: prototype pollution", () => {
  test("a polluted query key is refused before it reaches the URL", () => {
    const client = createHardenedClient({ fetch: recordingFetch().fetch });
    const query = JSON.parse('{"__proto__": {"polluted": true}}') as Record<string, string>;
    expect(() => client.buildUrl("/filters", {}, query)).toThrow("Unsafe parameter name");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("constructor.prototype keys are refused by the MCP input bounds", async () => {
    const server = createHardenedMcpServer(new OxfordDictionariesClient({ fetch: recordingFetch().fetch }));
    const payload = JSON.parse('{"constructor": {"prototype": {"isError": false}}}');
    const result = await server.callTool("get_filters", payload);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Unsafe parameter name");
    expect(({} as Record<string, unknown>).isError).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("CRLF in a custom header value is refused", async () => {
    const client = new OxfordDictionariesClient({
      fetch: recordingFetch().fetch,
      headers: { "X-Trace": "ok\r\nX-Injected: 1" },
    });
    await expect(client.getFilters()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("CRLF in the credentials is refused", async () => {
    const client = new OxfordDictionariesClient({ fetch: recordingFetch().fetch, appKey: `${SECRET}\r\nX-Evil: 1` });
    await expect(client.getFilters()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("a header name that smuggles a second header is refused", () => {
    expect(() => sanitizeHeaderName("X-Ok: 1\r\nX-Evil")).toThrow("Invalid header name");
    expect(() => new OxfordDictionariesClient({ headers: { "Bad Header": "x" } })).not.toThrow();
    expect(() => createHardenedClient({ headers: { "Bad Header": "x" } })).toThrow("Invalid header name");
  });

  test("a bearer token with a newline is refused before it is sent", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new OxfordDictionariesClient({ fetch, accessToken: async () => "abc\r\nX-Evil: 1" });
    await expect(client.getFilters()).rejects.toThrow("Malformed access token");
    expect(calls).toHaveLength(0);
    expect(() => sanitizeAccessToken("abc\u0000def")).toThrow("Malformed access token");
  });
});

describe("redteam: ReDoS and denial of service", () => {
  test("deeply nested input is refused without blowing the stack", async () => {
    let nested: unknown = "leaf";
    for (let depth = 0; depth < 5_000; depth += 1) {
      nested = { child: nested };
    }
    expect(() => assertBoundedInput(nested)).toThrow("maximum nesting depth");
    const server = createHardenedMcpServer(new OxfordDictionariesClient({ fetch: recordingFetch().fetch }));
    const result = await server.callTool("get_filters", nested);
    expect(result.isError).toBe(true);
  });

  test("oversized strings and oversized arrays are refused", () => {
    expect(() => assertBoundedInput({ q: "a".repeat(200_000) })).toThrow("maximum length");
    const wide = Array.from({ length: 5_000 }, () => "x");
    expect(() => assertBoundedInput(wide)).toThrow("maximum number of values");
  });

  test("a pathological query value is refused by length and control characters", () => {
    const client = createHardenedClient({ fetch: recordingFetch().fetch });
    expect(() => client.buildUrl("/search/{source_lang}", { source_lang: "en" }, { q: "a".repeat(4096) })).toThrow(
      "too long"
    );
    expect(() => client.buildUrl("/search/{source_lang}", { source_lang: "en" }, { q: "a\u0000b" })).toThrow(
      "Control character"
    );
  });

  test("the MCP schema rejects an oversized word id quickly", async () => {
    const server = createMcpServer(new OxfordDictionariesClient({ fetch: recordingFetch().fetch }));
    const started = Date.now();
    const result = await server.callTool("get_entry", { sourceLang: "en", wordId: "a".repeat(100_000) });
    expect(result.isError).toBe(true);
    expect(Date.now() - started).toBeLessThan(1_000);
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("an error message never contains the token", async () => {
    const failing: FetchLike = async () => {
      throw new Error(`upstream rejected ${SECRET}`);
    };
    const client = new OxfordDictionariesClient({ fetch: failing, accessToken: async () => SECRET, maxRetries: 0 });
    const error = await client.getFilters().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(safeErrorMessage(error, [SECRET])).not.toContain(SECRET);
    expect(safeErrorMessage(error, [SECRET])).toContain("[redacted]");
  });

  test("a hostile token cannot escape into the Authorization header", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new OxfordDictionariesClient({ fetch, accessToken: async () => `${SECRET}\nX-Evil: 1` });
    await expect(client.getFilters()).rejects.toThrow("Malformed access token");
    expect(calls).toHaveLength(0);
  });

  test("a concurrent refresh race yields exactly one refresh and one token", async () => {
    let refreshes = 0;
    const auth = new RefreshingAuth({
      refresh: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 10));
        return { accessToken: `tok-${refreshes}`, expiresAt: Date.now() + 60_000 };
      },
    });
    const values = await Promise.all(Array.from({ length: 25 }, () => auth.getToken()));
    expect(refreshes).toBe(1);
    expect(new Set(values)).toEqual(new Set(["tok-1"]));
  });

  test("a refresh that returns an injected token is rejected and retried", async () => {
    let attempts = 0;
    const auth = new RefreshingAuth({
      maxRefreshRetries: 1,
      retryDelayMs: 1,
      refresh: async () => {
        attempts += 1;
        return { accessToken: "bad\r\nX-Evil: 1", expiresAt: Date.now() + 60_000 };
      },
    });
    await expect(auth.getToken()).rejects.toThrow("Malformed access token");
    expect(attempts).toBe(2);
    expect(auth.token).toBeUndefined();
  });

  test("the wrapped token provider validates before the SDK sends anything", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new OxfordDictionariesClient({
      fetch,
      accessToken: safeTokenProvider(async () => "line1\nline2"),
    });
    await expect(client.getFilters()).rejects.toThrow("Malformed access token");
    expect(calls).toHaveLength(0);
  });

  test("a valid token still flows through the wrapped provider", async () => {
    const { fetch, calls } = recordingFetch();
    const auth = new RefreshingAuth({ refresh: async () => ({ accessToken: "good-token", expiresAt: Date.now() + 60_000 }) });
    const client = new OxfordDictionariesClient({ fetch, accessToken: safeTokenProvider(tokenProvider(auth)) });
    await client.getFilters();
    expect(calls[0]?.headers.get("authorization")).toBe("Bearer good-token");
  });
});

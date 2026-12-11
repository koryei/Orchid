import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  assertSafeJson,
  createClient,
  redactSecrets,
  type FetchLike,
} from "../src/client";
import { assertSafeMcpInput, createHardenedMcpServer, safeRecord } from "../src/guard";
import { z } from "zod";

interface Recorded {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | null;
}

function record(respond: () => Response): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return respond();
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

function nested(depth: number): unknown {
  let value: unknown = "leaf";
  for (let index = 0; index < depth; index += 1) {
    value = { child: value };
  }
  return value;
}

const FIELD_ID = "3f1a0b0e-7a1e-4a4d-9c55-1f0d2f1b7c11";

describe("redteam: SSRF and origin override", () => {
  test("absolute, scheme-relative and host-override inputs stay on the configured origin", () => {
    const client = new OrchidClient({ baseUrl: "https://platform.climate.com" });
    expect(() => client.buildUrl("//169.254.169.254/latest/meta-data")).toThrow("Unsafe request path");
    expect(() => client.buildUrl("/v4/fields?next=http://169.254.169.254")).toThrow("Unsafe request path");
    expect(() => client.buildUrl("/v4/fields#@169.254.169.254")).toThrow("Unsafe request path");
    for (const hostile of [
      "https://169.254.169.254/latest/meta-data",
      "@169.254.169.254/v4/fields",
      "http://evil.test/v4/fields",
    ]) {
      const url = client.buildUrl(hostile);
      expect(url.origin).toBe("https://platform.climate.com");
      expect(url.pathname.startsWith("/v4")).toBe(false);
    }
    expect(client.buildUrl("/v4/fields").origin).toBe("https://platform.climate.com");
  });

  test("base URLs with credentials, non-http protocols or reserved parts are refused", () => {
    expect(() => createClient({ baseUrl: "file:///etc/passwd" })).toThrow("Unsupported protocol");
    expect(() => createClient({ baseUrl: "gopher://127.0.0.1:6379" })).toThrow("Unsupported protocol");
    expect(() => createClient({ baseUrl: "https://user:pass@platform.climate.com" })).toThrow(
      "must not embed credentials"
    );
    expect(() => createClient({ baseUrl: "https://platform.climate.com/?redirect=http://evil.test" })).toThrow(
      "query string or fragment"
    );
    expect(() => createClient({ baseUrl: "not a url" })).toThrow("Invalid base URL");
  });
});

describe("redteam: path traversal in path parameters", () => {
  const client = new OrchidClient({ baseUrl: "https://platform.climate.com" });

  test("dot segments, encoded dots and encoded slashes are refused", async () => {
    for (const attack of ["../admin", "..%2fadmin", "%2e%2e/admin", "%252e%252e/admin", "a/b", "a%5Cb", "..", "."]) {
      await expect(client.fetchFieldById(attack)).rejects.toThrow("Unsafe path parameter");
    }
  });

  test("absolute URL and authority injection inside a path parameter is refused", async () => {
    await expect(client.fetchBoundaryById("https://evil.test/steal")).rejects.toThrow("Unsafe path parameter");
    await expect(client.fetchBoundaryById("..\\..\\windows")).rejects.toThrow("Unsafe path parameter");
    await expect(client.fetchUploadStatusById("upload\u0000id")).rejects.toThrow("Invalid CRLF sequence");
  });

  test("a hostile path parameter is never placed on the wire", async () => {
    const { fetch, calls } = record(() => json({}));
    const guarded = new OrchidClient({ fetch });
    await expect(guarded.fetchFieldById("..%2f..%2fadmin")).rejects.toThrow("Unsafe path parameter");
    expect(calls).toHaveLength(0);
  });

  test("benign identifiers are still percent-encoded into a single segment", async () => {
    const { fetch, calls } = record(() => json({ id: FIELD_ID }));
    const guarded = new OrchidClient({ fetch });
    await guarded.fetchFieldById("field 1;drop");
    const pathname = new URL(calls[0]?.url ?? "").pathname;
    expect(pathname).toBe("/v4/fields/field%201%3Bdrop");
  });
});

describe("redteam: prototype pollution", () => {
  test("JSON.parse payloads carrying __proto__/constructor/prototype are refused", () => {
    const proto = JSON.parse('{"__proto__":{"polluted":true}}') as unknown;
    expect(() => assertSafeJson(proto)).toThrow("Refusing unsafe key");
    const ctor = JSON.parse('{"constructor":{"prototype":{"polluted":true}}}') as unknown;
    expect(() => assertSafeJson(ctor)).toThrow("Refusing unsafe key");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("the SDK refuses to send a polluting body and never mutates Object.prototype", async () => {
    const { fetch, calls } = record(() => json({ id: "x" }));
    const client = new OrchidClient({ fetch });
    const body = JSON.parse('{"geometry":{"__proto__":{"polluted":true}}}') as never;
    await expect(client.uploadBoundary(body)).rejects.toThrow("Refusing unsafe key");
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("query keys named __proto__ are refused", () => {
    const client = new OrchidClient({ baseUrl: "https://platform.climate.com" });
    const query = JSON.parse('{"__proto__":"x"}') as Record<string, string>;
    expect(() => client.buildUrl("/v4/fields", query)).toThrow("Refusing unsafe query key");
  });

  test("the bounded record schema rejects unsafe keys", () => {
    const schema = safeRecord(z.string());
    expect(schema.safeParse({ ok: "value" }).success).toBe(true);
    const polluted = JSON.parse('{"__proto__":"x"}') as Record<string, unknown>;
    expect(schema.safeParse(polluted).success).toBe(false);
    expect(schema.safeParse({ ["k".repeat(2048)]: "x" }).success).toBe(false);
  });
});

describe("redteam: CRLF, header injection and token leakage", () => {
  test("CRLF in auth, paging and custom headers is refused before fetch", async () => {
    const { fetch, calls } = record(() => json({ results: [] }));
    const client = new OrchidClient({ fetch, accessToken: "good\r\nX-Injected: 1" });
    await expect(client.fetchFields()).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
    const clean = new OrchidClient({ fetch });
    await expect(clean.fetchFields({ xNextToken: "a\r\nSet-Cookie: x=1" })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
    expect(calls).toHaveLength(0);
  });

  test("invalid header names are refused", async () => {
    const { fetch, calls } = record(() => json({ results: [] }));
    const client = new OrchidClient({ fetch, headers: { "X-Bad Header": "v" } });
    await expect(client.fetchFields()).rejects.toThrow("Invalid header name");
    expect(calls).toHaveLength(0);
  });

  test("error bodies and messages never echo the bearer token", async () => {
    const secret = "sk-live-9f8e7d6c5b4a";
    const { fetch } = record(() => json({ message: `token ${secret} rejected` }, 403));
    const client = new OrchidClient({ fetch, accessToken: secret, maxRetries: 0 });
    const error = await client.fetchFields().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).not.toContain(secret);
      expect(JSON.stringify(error.body)).not.toContain(secret);
    }
  });

  test("a network error that embeds the token is redacted", async () => {
    const secret = "sk-live-aaaabbbbcccc";
    const failing: FetchLike = async () => {
      throw new TypeError(`connect ECONNREFUSED with ${secret}`);
    };
    const client = new OrchidClient({ fetch: failing, accessToken: secret, maxRetries: 0 });
    const error = await client.fetchFields().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect((error as Error).message).not.toContain(secret);
    expect((error as Error).message).toContain("[redacted]");
    expect(redactSecrets("Bearer abcdef", ["abcdef"])).toBe("Bearer [redacted]");
  });

  test("a token provider returning a CRLF token is rejected and not cached", async () => {
    const client = new OrchidClient({
      baseUrl: "https://platform.climate.com",
      fetch: async () => json({ results: [] }),
      tokenProvider: async () => "ok\r\nX-Injected: 1",
    });
    await expect(client.fetchFields()).rejects.toThrow("Invalid CRLF sequence");
    expect(client.currentToken).toBeUndefined();
  });
});

describe("redteam: ReDoS, oversized payload and deep nesting", () => {
  test("deeply nested MCP input is refused without overflowing the stack", () => {
    expect(() => assertSafeMcpInput(nested(5_000))).toThrow("Refusing deeply nested input");
  });

  test("oversized strings and node counts are refused", () => {
    expect(() => assertSafeMcpInput("a".repeat(70_000))).toThrow("string too long");
    const wide = Array.from({ length: 20_000 }, (_, index) => ({ index }));
    expect(() => assertSafeMcpInput(wide)).toThrow("too many nodes");
  });

  test("a hostile key is caught by the input screen", () => {
    const polluted = JSON.parse('{"__proto__":{"x":1}}') as unknown;
    expect(() => assertSafeMcpInput(polluted)).toThrow("Refusing unsafe key");
  });

  test("long adversarial strings are screened in bounded time (no catastrophic backtracking)", async () => {
    const { fetch, calls } = record(() => json({ id: FIELD_ID }));
    const client = new OrchidClient({ fetch });
    const started = performance.now();
    for (let index = 0; index < 200; index += 1) {
      await client.fetchFieldById(`${"a".repeat(2_000)}${index}`);
    }
    expect(calls).toHaveLength(200);
    expect(performance.now() - started).toBeLessThan(2_000);
  });

  test("the hardened MCP server reports deep nesting as a tool error", async () => {
    const { fetch } = record(() => json({ results: [] }));
    const server = createHardenedMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("fetch_fields", nested(5_000) as Record<string, unknown>);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Refusing deeply nested input");
  });

  test("the hardened MCP server still serves well-formed input", async () => {
    const { fetch, calls } = record(() => json({ results: [] }));
    const server = createHardenedMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("fetch_fields", { xLimit: 5 });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.headers.get("X-Limit")).toBe("5");
  });
});

describe("redteam: OAuth refresh race and token exposure", () => {
  test("a burst of concurrent refreshes performs exactly one token exchange", async () => {
    let exchanges = 0;
    const client = new OrchidClient({
      baseUrl: "https://platform.climate.com",
      fetch: async () => json({ results: [] }),
      tokenProvider: async () => {
        exchanges += 1;
        await new Promise((resolve) => setTimeout(resolve, 10));
        return `token-${exchanges}`;
      },
    });
    const tokens = await Promise.all([client.refreshToken(), client.refreshToken(), client.refreshToken()]);
    expect(exchanges).toBe(1);
    expect(new Set(tokens).size).toBe(1);
  });

  test("a failed refresh clears the lock so the next attempt can succeed", async () => {
    let attempts = 0;
    const client = new OrchidClient({
      baseUrl: "https://platform.climate.com",
      fetch: async () => json({ results: [] }),
      tokenProvider: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("refresh failed");
        }
        return "recovered";
      },
    });
    await expect(client.refreshToken()).rejects.toThrow("refresh failed");
    await expect(client.refreshToken()).resolves.toBe("recovered");
    expect(attempts).toBe(2);
  });

  test("an empty token from the provider is refused", async () => {
    const client = new OrchidClient({
      baseUrl: "https://platform.climate.com",
      tokenProvider: async () => "",
    });
    await expect(client.refreshToken()).rejects.toThrow("empty token");
  });
});

import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  fillPath,
  redactSecrets,
  sanitizeHeaderValue,
  sanitizeValue,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, assertBoundedInput, createMcpServer } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(handler: (url: URL, call: number) => Response): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers) });
    return handler(url, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("red-team: SSRF and origin override", () => {
  test("protocol-relative and host-override path parameters cannot change the request origin", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: [] }));
    const client = new OrchidClient({ fetch, baseUrl: "https://api.thetvdb.com" });
    await client.getLanguage("en");
    const attacks = ["//evil.example/steal", "@evil.example", "https:%2F%2Fevil.example", "en?x=1#y"];
    for (const attack of attacks) {
      let url: URL | null = null;
      try {
        url = client.buildUrl("/languages/{id}", undefined, { id: attack });
      } catch {
        url = null;
      }
      if (url !== null) {
        expect(url.origin).toBe("https://api.thetvdb.com");
        expect(url.host).toBe("api.thetvdb.com");
      }
    }
    expect(calls[0]?.url).toBe("https://api.thetvdb.com/languages/en");
    const parsed = client.buildUrl("/series/{id}", undefined, { id: "42" });
    expect(parsed.origin).toBe("https://api.thetvdb.com");
  });

  test("non-http schemes and traversal path parameters are refused", () => {
    const client = new OrchidClient({ baseUrl: "https://api.thetvdb.com" });
    expect(() => client.buildUrl("/series/{id}", undefined, { id: "../../admin" })).toThrow(
      "Invalid path parameter"
    );
    expect(() => new OrchidClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/languages")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("red-team: path traversal", () => {
  test("dot segments and encoded separators are refused", () => {
    const payloads = ["../admin", "..%2fadmin", "%2e%2e%2fadmin", "%2E%2E/admin", "a/../../b", "%5c..%5cwin", "a\u0000b"];
    for (const payload of payloads) {
      expect(() => fillPath("/series/{id}", { id: payload })).toThrow();
    }
    expect(fillPath("/series/{id}", { id: 7 })).toBe("/series/7");
  });
});

describe("red-team: prototype pollution", () => {
  test("dangerous keys are rejected instead of merged", async () => {
    const polluted = JSON.parse('{"__proto__":{"polluted":true},"apikey":"k"}') as Record<string, unknown>;
    expect(() => sanitizeValue(polluted)).toThrow("Unsafe key rejected");
    const nested = JSON.parse('{"a":{"constructor":{"prototype":{"polluted":true}}}}') as Record<string, unknown>;
    expect(() => sanitizeValue(nested)).toThrow("Unsafe key rejected");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();

    const { fetch, calls } = mockFetch(() => json({ token: "t" }));
    const client = new OrchidClient({ fetch });
    const credentials = JSON.parse('{"username":"u","__proto__":{"admin":true}}') as Record<string, string>;
    await expect(client.login(credentials)).rejects.toThrow("Unsafe key rejected");
    expect(calls).toHaveLength(0);
    const queryAttack = JSON.parse('{"__proto__":"1"}') as Record<string, string>;
    expect(() => client.buildUrl("/languages", queryAttack)).toThrow("Unsafe query key rejected");
  });
});

describe("red-team: CRLF and header injection", () => {
  test("header values and names with control characters are refused", async () => {
    expect(() => sanitizeHeaderValue("a\r\nX-Injected: 1")).toThrow("Invalid CRLF sequence");
    expect(() => sanitizeHeaderValue("a\u0000b")).toThrow("Invalid CRLF sequence");
    expect(() => sanitizeHeaderValue("a\u0007b")).toThrow("Invalid control character");
    const { fetch, calls } = mockFetch(() => json({ data: [] }));
    const badName = new OrchidClient({ fetch, headers: { "X-Trace\r\nSet-Cookie": "x=1" } });
    await expect(badName.getLanguages()).rejects.toThrow("Invalid header name");
    const badValue = new OrchidClient({ fetch, headers: { "X-Trace": "ok\r\nSet-Cookie: x=1" } });
    await expect(badValue.getLanguages()).rejects.toThrow("Invalid CRLF sequence");
    const client = new OrchidClient({ fetch });
    await expect(client.getLanguages({ language: "en\r\nX-Injected: 1" })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
    expect(calls).toHaveLength(0);
  });
});

describe("red-team: ReDoS and oversized payloads", () => {
  test("MCP schemas refuse oversized strings, deep nesting and hostile objects", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const huge = "a".repeat(20_000);
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({ id: huge, name: huge, fromTime: huge, keys: huge }).success).toBe(false);
    }
    const deep = JSON.parse(`${'{"a":'.repeat(60)}1${"}".repeat(60)}`) as Record<string, unknown>;
    expect(() => assertBoundedInput(deep)).toThrow("Input nesting too deep");
    const wide: Record<string, unknown> = {};
    for (let i = 0; i < 100; i += 1) {
      wide[`k${i}`] = i;
    }
    expect(() => assertBoundedInput(wide)).toThrow("too many keys");
    const started = Date.now();
    const result = await server.callTool("get_languages", { language: `en-${"a".repeat(50_000)}` });
    expect(Date.now() - started).toBeLessThan(1_000);
    expect(result.isError).toBe(true);
  });
});

describe("red-team: token leakage and refresh races", () => {
  test("tokens never appear in error messages", async () => {
    const secret = "super-secret-jwt-value";
    const failing = mockFetch(() => json({ Error: `invalid token ${secret}` }, 401));
    const client = new OrchidClient({ fetch: failing.fetch, token: secret, maxRetries: 0 });
    const error = await client.getUser().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message.includes(secret)).toBe(false);
      expect(error.message).toContain("401");
    }
    const throwing: FetchLike = () => Promise.reject(new Error(`network failed for Bearer ${secret}`));
    const netError = await new OrchidClient({ fetch: throwing, token: secret, maxRetries: 0 })
      .getUser()
      .catch((err: unknown) => err);
    expect(netError instanceof Error).toBe(true);
    if (netError instanceof Error) {
      expect(netError.message.includes(secret)).toBe(false);
    }
    expect(redactSecrets(`Bearer ${secret}`, [secret]).includes(secret)).toBe(false);
    const server = createMcpServer(new OrchidClient({ fetch: failing.fetch, maxRetries: 0 }));
    const toolResult = await server.callTool("get_user", { token: secret });
    expect(toolResult.isError).toBe(true);
    expect(toolResult.content[0]?.text.includes(secret)).toBe(false);
  });

  test("concurrent refresh calls share a single in-flight request", async () => {
    const { fetch, calls } = mockFetch(() => json({ token: "fresh" }));
    const client = new OrchidClient({ fetch });
    const [a, b, c] = await Promise.all([client.refreshToken(), client.refreshToken(), client.refreshToken()]);
    expect(a).toEqual({ token: "fresh" });
    expect(b).toEqual({ token: "fresh" });
    expect(c).toEqual({ token: "fresh" });
    expect(calls).toHaveLength(1);
    await client.refreshToken();
    expect(calls).toHaveLength(2);
  });
});

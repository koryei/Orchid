import { describe, expect, test } from "bun:test";
import { ApiError, TBAClient, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";
import {
  MAX_JSON_DEPTH,
  RefreshMutex,
  SecurityError,
  assertSafeJson,
  maskToken,
  parseGuardedJson,
  redact,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizePathParam,
  stripPollutedKeys,
} from "../src/security";

const TEAM_URL = "https://www.thebluealliance.com/api/v3/team/frc254";

interface Recorded {
  url: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url: url.toString(), headers: new Headers(init?.headers) });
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

const teamPayload = { key: "frc254", name: "The Cheesy Poofs", team_number: 254 };

describe("redteam: SSRF and origin override", () => {
  test("absolute URL in a path parameter is refused before any request", async () => {
    const { fetch, calls } = mockFetch(() => json(teamPayload));
    const client = new TBAClient({ fetch });
    await expect(client.getTeam("https://evil.test/steal")).rejects.toThrow("origin override");
    await expect(client.getTeam("//evil.test/steal")).rejects.toThrow(SecurityError);
    expect(calls).toHaveLength(0);
  });

  test("base URLs carrying credentials or a foreign scheme are refused", () => {
    const credentialed = new TBAClient({ baseUrl: "https://user:pass@example.test/api" });
    expect(() => credentialed.buildUrl("/status")).toThrow("SSRF blocked");
    const fileUrl = new TBAClient({ baseUrl: "file:///etc/passwd" });
    expect(() => fileUrl.buildUrl("/status")).toThrow("Unsupported protocol");
    const good = new TBAClient({ baseUrl: "https://example.test/api" });
    expect(good.buildUrl("/status").origin).toBe("https://example.test");
  });
});

describe("redteam: path traversal", () => {
  test("literal and encoded traversal sequences are refused", () => {
    expect(() => sanitizePathParam("../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("..%2fadmin")).toThrow("Encoded traversal");
    expect(() => sanitizePathParam("%2e%2e%2fadmin")).toThrow("Encoded traversal");
    expect(() => sanitizePathParam("%2E%2E/secret")).toThrow("Encoded traversal");
    expect(() => sanitizePathParam("a\\b")).toThrow("Unsafe path parameter");
  });

  test("encoded slashes, control characters and oversized values are refused", async () => {
    const { fetch, calls } = mockFetch(() => json(teamPayload));
    const client = createClient({ fetch });
    expect(() => sanitizePathParam("%2f%2fevil.test")).toThrow("Encoded traversal");
    expect(() => sanitizePathParam("frc254\r\nHost: evil.test")).toThrow("Control character");
    expect(() => sanitizePathParam("a".repeat(5000))).toThrow("too long");
    expect(() => sanitizePathParam(Number.POSITIVE_INFINITY)).toThrow("finite number");
    await expect(client.getTeam("%00")).rejects.toThrow(SecurityError);
    expect(calls).toHaveLength(0);
  });

  test("legitimate keys still resolve to a same-origin URL", async () => {
    const { fetch, calls } = mockFetch(() => json(teamPayload));
    const client = new TBAClient({ fetch });
    await client.getTeam("frc254");
    expect(calls[0]?.url).toBe(TEAM_URL);
  });
});

describe("redteam: prototype pollution and payload depth", () => {
  test("__proto__ and constructor.prototype payloads are refused", () => {
    const protoPayload = JSON.parse('{"__proto__":{"polluted":true}}');
    expect(() => assertSafeJson(protoPayload)).toThrow("Prototype pollution key blocked");
    const ctorPayload = JSON.parse('{"constructor":{"prototype":{"polluted":true}}}');
    expect(() => assertSafeJson(ctorPayload)).toThrow("Prototype pollution key blocked");
    const nested = JSON.parse('{"a":[{"b":{"__proto__":{"x":1}}}]}');
    expect(() => assertSafeJson(nested)).toThrow("Prototype pollution key blocked");
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
  });

  test("polluted keys are stripped when sanitising instead of throwing", () => {
    const dirty = JSON.parse('{"team_key":"frc254","__proto__":{"x":1}}') as Record<string, unknown>;
    const clean = stripPollutedKeys(dirty);
    expect(clean["team_key"]).toBe("frc254");
    expect(Object.keys(clean)).toEqual(["team_key"]);
    expect(({} as Record<string, unknown>)["x"]).toBeUndefined();
  });

  test("deeply nested or oversized JSON is refused without stack overflow", () => {
    let deep: unknown = { leaf: true };
    for (let index = 0; index < MAX_JSON_DEPTH + 20; index += 1) {
      deep = { child: deep };
    }
    expect(() => assertSafeJson(deep)).toThrow("nesting too deep");
    expect(() => parseGuardedJson(JSON.stringify(deep))).toThrow("nesting too deep");
    expect(() => parseGuardedJson("x".repeat(2_000_000))).toThrow("too large");
    expect(parseGuardedJson('{"ok":1}')).toEqual({ ok: 1 } as unknown as Record<string, unknown>);
  });

  test("MCP schemas refuse prototype keys and deep input before dispatch", async () => {
    const { fetch, calls } = mockFetch(() => json(teamPayload));
    const server = createMcpServer(new TBAClient({ fetch }));
    const polluted = JSON.parse('{"team_key":"frc254","__proto__":{"x":1}}');
    const bad = await server.callTool("get_team", polluted);
    expect(bad.isError).toBe(true);
    const deep = JSON.parse('{"team_key":{"a":' + "[".repeat(200) + "]".repeat(200) + "}}");
    const tooDeep = await server.callTool("get_team", deep);
    expect(tooDeep.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("header names and values with injected lines are refused", () => {
    expect(() => sanitizeHeaderName("X-Bad: injected")).toThrow("Invalid header name");
    expect(() => sanitizeHeaderName("X Bad")).toThrow("Invalid header name");
    expect(() => sanitizeHeaderName("Host")).toThrow("Reserved header");
    expect(() => sanitizeHeaderValue("a\r\nInjected: 1")).toThrow("CRLF");
    expect(() => sanitizeHeaderValue("a\u0000b")).toThrow("CRLF");
    expect(() => sanitizeHeaderValue("x".repeat(4000))).toThrow("too long");
  });

  test("CRLF in the auth key, custom headers or ETag never reaches fetch", async () => {
    const { fetch, calls } = mockFetch(() => json(teamPayload));
    const badKey = new TBAClient({ fetch, apiKey: "secret\r\nX-Evil: 1" });
    await expect(badKey.getTeam("frc254")).rejects.toThrow("CRLF");
    const badHeader = new TBAClient({ fetch, headers: { "X-Trace": "ok\nX-Evil: 1" } });
    await expect(badHeader.getTeam("frc254")).rejects.toThrow("CRLF");
    const badName = new TBAClient({ fetch, headers: { "X-Trace\r\nX-Evil": "1" } });
    await expect(badName.getTeam("frc254")).rejects.toThrow("Invalid header name");
    const badEtag = new TBAClient({ fetch });
    await expect(badEtag.getStatus({ ifNoneMatch: "W/\"a\"\r\nX-Evil: 1" })).rejects.toThrow("CRLF");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: ReDoS and denial of service", () => {
  test("hostile key input is rejected in linear time", () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "getTeam");
    if (!tool) {
      throw new Error("getTeam tool missing");
    }
    const hostile = "a".repeat(100_000) + "!" + "-".repeat(100_000);
    const started = performance.now();
    expect(tool.inputSchema.safeParse({ team_key: hostile }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ team_key: "a" + "-!".repeat(50_000) }).success).toBe(false);
    expect(performance.now() - started).toBeLessThan(250);
    expect(tool.inputSchema.safeParse({ team_key: "frc254" }).success).toBe(true);
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("auth tokens never appear in error messages or bodies", async () => {
    const secret = "tba-super-secret-token";
    const { fetch } = mockFetch(
      () => new Response(`{"error":"bad key ${secret}"`, { status: 401 })
    );
    const client = new TBAClient({ fetch, apiKey: secret, maxRetries: 0 });
    const error = await client.getTeam("frc254").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message.includes(secret)).toBe(false);
      expect(JSON.stringify(error.body).includes(secret)).toBe(false);
      expect(error.status).toBe(401);
    }
    expect(redact(`token=${secret}`, secret)).toBe("token=[REDACTED]");
    expect(maskToken(secret)).toBe(`<redacted:${secret.length}>`);
    expect(maskToken(undefined)).toBe("<none>");
  });

  test("concurrent refreshes collapse into a single run", async () => {
    const mutex = new RefreshMutex();
    let calls = 0;
    const refresh = async (): Promise<string> => {
      calls += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return "fresh-token";
    };
    const results = await Promise.all([
      mutex.run(refresh),
      mutex.run(refresh),
      mutex.run(refresh),
      mutex.run(refresh),
    ]);
    expect(results).toEqual(["fresh-token", "fresh-token", "fresh-token", "fresh-token"]);
    expect(calls).toBe(1);
    expect(mutex.runs).toBe(1);
    const client = new TBAClient({ fetch: mockFetch(() => json({})).fetch });
    const raced = await Promise.all([client.refreshApiKey(refresh), client.refreshApiKey(refresh)]);
    expect(raced).toEqual(["fresh-token", "fresh-token"]);
    expect(client.refreshCount).toBe(1);
  });
});

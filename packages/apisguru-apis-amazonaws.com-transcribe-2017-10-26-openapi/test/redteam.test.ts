/**
 * Hostile red-team exploit regression suite.
 *
 * Every test drives a real attack against the public surface and asserts that
 * the attack is refused or neutralised: SSRF origin override, path traversal,
 * prototype pollution, CRLF/header injection, ReDoS/oversized/deeply nested
 * payloads in the Zod MCP schemas, and credential leakage plus concurrent OAuth
 * refresh races.
 */
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { SingleFlightTokenSource, withAuth } from "../src/auth";
import {
  MAX_JSON_DEPTH,
  TranscribeClient,
  assertSafeJson,
  assertSafePath,
  appendQuery,
  resolveSameOrigin,
  sanitizeHeader,
  unsafeJsonReason,
  type JsonObject,
} from "../src/client";
import { MCP_TOOLS, callTool, findTool } from "../src/mcp";
import { MockTranscribeServer } from "./mock-server";

const BASE = "https://transcribe.us-east-1.amazonaws.com";

/** A fetch double that records URLs and never touches the network. */
function recordingFetch(): { fetch: typeof globalThis.fetch; urls: URL[] } {
  const urls: URL[] = [];
  const impl = async (input: string | URL | Request): Promise<Response> => {
    const raw =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    urls.push(new URL(raw));
    return Response.json({ ok: true });
  };
  return { fetch: impl as unknown as typeof globalThis.fetch, urls };
}

/** Builds hostile input through JSON.parse so no type suppression is needed. */
function hostile(json: string): JsonObject {
  return JSON.parse(json) as JsonObject;
}

describe("redteam: SSRF and origin override", () => {
  test("an origin-overriding base URL is refused before any request", () => {
    for (const baseUrl of [
      "file:///etc/passwd",
      "gopher://169.254.169.254/latest/meta-data",
      "https://user:secret@transcribe.us-east-1.amazonaws.com",
      "not-a-url",
    ]) {
      expect(() => new TranscribeClient({ baseUrl })).toThrow();
    }
  });

  test("protocol-relative and backslash paths cannot leave the pinned origin", () => {
    const client = new TranscribeClient({ baseUrl: BASE });
    expect(() => client.buildUrl("//evil.example.com/steal")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/steal")).toThrow(/foreign origin/);
    expect(client.buildUrl("/")).toBe(`${BASE}/`);
    expect(resolveSameOrigin(BASE, "/")).toBe(`${BASE}/`);
  });

  test("a redirect-style absolute path is re-rooted onto the pinned origin", () => {
    const client = new TranscribeClient({ baseUrl: BASE });
    const url = new URL(client.buildUrl("/https://evil.example.com/x"));
    expect(url.origin).toBe(BASE);
    expect(url.href.startsWith(BASE)).toBe(true);
  });
});

describe("redteam: path traversal", () => {
  test("dot segments, encoded dots and encoded slashes are all refused", () => {
    for (const path of [
      "/../../etc/passwd",
      "/a/../b",
      "/%2e%2e/%2e%2e/etc/passwd",
      "/a%2fb",
      "/a%5cb",
      "/a%00b",
      "/a%0d%0aX-Injected:1",
    ]) {
      expect(() => assertSafePath(path)).toThrow();
    }
    expect(() => assertSafePath("/#X-Amz-Target=Transcribe.GetVocabulary")).not.toThrow();
  });

  test("query parameters carrying CRLF or a polluted name are refused", () => {
    expect(() => appendQuery("/", { NextToken: "a\r\nX-Evil: 1" })).toThrow(/control characters/);
    const polluted = hostile('{"__proto__":"x"}');
    expect(() => appendQuery("/", polluted as Record<string, string>)).toThrow(/query parameter/);
    expect(appendQuery("/", { MaxResults: 5 })).toBe("/?MaxResults=5");
  });
});

describe("redteam: prototype pollution", () => {
  test("a __proto__ payload is refused instead of merged", () => {
    const polluted = hostile('{"__proto__":{"polluted":true}}');
    expect(unsafeJsonReason(polluted)).toContain("__proto__");
    expect(() => assertSafeJson(polluted)).toThrow(/Refusing unsafe/);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("constructor.prototype chains are refused in nested payloads", () => {
    const nested = hostile('{"Settings":{"constructor":{"prototype":{"isAdmin":true}}}}');
    expect(() => assertSafeJson(nested)).toThrow(/forbidden key/);
    expect(({} as Record<string, unknown>).isAdmin).toBeUndefined();
  });

  test("the MCP schema drops polluted keys and never mutates Object.prototype", () => {
    const tool = findTool("GetVocabulary");
    const parsed = tool?.inputSchema.safeParse(
      hostile('{"VocabularyName":"v","__proto__":{"x":1}}')
    );
    expect(parsed?.success).toBe(false);
    expect(({} as Record<string, unknown>).x).toBeUndefined();
  });

  test("the SDK client refuses a polluted request body", async () => {
    const { fetch, urls } = recordingFetch();
    const client = new TranscribeClient({ fetch });
    await expect(
      client.invoke("StartTranscriptionJob", hostile('{"Media":{"__proto__":{"leak":1}}}'))
    ).rejects.toThrow(/Refusing unsafe/);
    expect(urls).toHaveLength(0);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("header values with CRLF are refused", () => {
    expect(() => sanitizeHeader("Authorization", "Bearer t\r\nX-Evil: 1")).toThrow(
      /control characters/
    );
    expect(() => sanitizeHeader("Authorization", "Bearer t\nX-Evil: 1")).toThrow(
      /control characters/
    );
    expect(sanitizeHeader("Authorization", " Bearer t ")).toBe("Bearer t");
  });

  test("header names with separators or prototype keys are refused", () => {
    expect(() => sanitizeHeader("Bad Header", "v")).toThrow(/invalid header name/);
    expect(() => sanitizeHeader("X-Evil:1", "v")).toThrow(/invalid header name/);
    expect(() => sanitizeHeader("__proto__", "v")).toThrow(/invalid header name/);
  });

  test("a client refuses injected default and per-request headers", async () => {
    expect(() => new TranscribeClient({ headers: { Authorization: "a\r\nX-Evil: 1" } })).toThrow(
      /control characters/
    );
    const { fetch, urls } = recordingFetch();
    const client = new TranscribeClient({ fetch });
    await expect(
      client.getVocabulary({ VocabularyName: "v" }, { headers: { "X-Trace": "a\r\nb" } })
    ).rejects.toThrow(/control characters/);
    expect(urls).toHaveLength(0);
  });

  test("withAuth refuses a CRLF-bearing header name", () => {
    const source = { getToken: (): Promise<string> => Promise.resolve("token") };
    expect(() => withAuth(fetch, source, { headerName: "Authorization\r\nX-Evil" })).toThrow();
  });
});

describe("redteam: ReDoS and payload exhaustion in MCP schemas", () => {
  test("a deeply nested payload is rejected before Zod walks it", () => {
    let payload: unknown = "leaf";
    for (let i = 0; i < MAX_JSON_DEPTH + 5; i += 1) {
      payload = { nested: payload };
    }
    expect(unsafeJsonReason(payload)).toContain("nests deeper");
    const result = findTool("StartCallAnalyticsJob")?.inputSchema.safeParse({
      CallAnalyticsJobName: "job",
      Media: { MediaFileUri: "s3://b/a.mp3" },
      Settings: payload,
    });
    expect(result?.success).toBe(false);
  });

  test("oversized strings and node explosions are rejected", () => {
    expect(unsafeJsonReason({ big: "x".repeat(70000) })).toContain("string longer");
    const wide: unknown[] = [];
    for (let i = 0; i < 6000; i += 1) {
      wide.push({ i: i });
    }
    expect(unsafeJsonReason({ wide })).toContain("more than");
  });

  test("catastrophic backtracking input fails fast on the name regex", () => {
    const evil = `${"a".repeat(200)}!`;
    const started = Date.now();
    expect(findTool("GetVocabulary")?.inputSchema.safeParse({ VocabularyName: evil }).success).toBe(
      false
    );
    expect(Date.now() - started).toBeLessThan(250);
  });

  test("every MCP tool rejects a polluted payload without hanging", () => {
    const bomb = hostile('{"__proto__":{"x":1}}');
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse(bomb).success).toBe(false);
    }
  });
});

describe("redteam: credential leakage and OAuth refresh races", () => {
  let server: MockTranscribeServer;

  beforeEach(() => {
    server = new MockTranscribeServer().start();
  });

  afterEach(() => {
    server.stop();
  });

  const SECRET = "super-secret-token-value";

  test("a token is never echoed by an error raised during refresh", async () => {
    const source = new SingleFlightTokenSource(() =>
      Promise.reject(new Error(`refresh rejected for ${SECRET}`))
    );
    const authFetch = withAuth(fetch, source);
    let message = "";
    try {
      await authFetch(`${server.url}/x`, { method: "POST" });
    } catch (error) {
      message = error instanceof Error ? error.message : String(error);
    }
    expect(message).toBe("Token refresh failed");
    expect(message).not.toContain(SECRET);
  });

  test("a transport error containing the bearer token is redacted", async () => {
    const failing = (async (): Promise<Response> => {
      throw new Error(`connection reset while sending ${SECRET}`);
    }) as unknown as typeof fetch;
    const source = new SingleFlightTokenSource(() => Promise.resolve(SECRET));
    const authFetch = withAuth(failing, source);
    let message = "";
    try {
      await authFetch(`${server.url}/x`, { method: "POST" });
    } catch (error) {
      message = error instanceof Error ? error.message : String(error);
    }
    expect(message).not.toContain(SECRET);
    expect(message).toContain("[redacted]");
  });

  test("a concurrent 401 storm performs exactly one refresh", async () => {
    server.tokenDelayMs = 10;
    const source = new SingleFlightTokenSource(async () => {
      const res = await fetch(`${server.url}/oauth/token`, { method: "POST" });
      const body = (await res.json()) as { access_token: string };
      return body.access_token;
    });
    await source.getToken();
    server.validToken = "rotated";
    const authFetch = withAuth(fetch, source);
    const responses = await Promise.all([
      authFetch(`${server.url}/a`, { method: "POST" }),
      authFetch(`${server.url}/b`, { method: "POST" }),
      authFetch(`${server.url}/c`, { method: "POST" }),
      authFetch(`${server.url}/d`, { method: "POST" }),
    ]);
    expect(responses.every((r) => r.status === 200)).toBe(true);
    expect(server.maxConcurrentTokenRequests).toBe(1);
    expect(server.tokenRequests).toBe(2);
  });

  test("invalidating a stale token cannot discard a newer one", async () => {
    let issued = 0;
    const source = new SingleFlightTokenSource(() => {
      issued += 1;
      return Promise.resolve(`token-${issued}`);
    });
    const first = await source.getToken();
    source.invalidate(first);
    const second = await source.getToken();
    expect(second).not.toBe(first);
    source.invalidate(first);
    expect(await source.getToken()).toBe(second);
  });

  test("callTool rejects an invalid payload without echoing it", async () => {
    const { fetch } = recordingFetch();
    const client = new TranscribeClient({ fetch });
    let message = "";
    try {
      await callTool("GetVocabulary", { VocabularyName: SECRET.repeat(20) }, client);
    } catch (error) {
      message = error instanceof Error ? error.message : String(error);
    }
    expect(message).toContain("Invalid input for GetVocabulary");
    expect(message).not.toContain(SECRET);
  });
});

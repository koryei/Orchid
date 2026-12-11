import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";
import {
  HardenedOrchidClient,
  TokenRefreshGuard,
  createHardenedMcpServer,
  safeJsonBody,
} from "../src/hardened";
import {
  MAX_JSON_DEPTH,
  assertSafeBaseUrl,
  assertSafeJson,
  redactSecrets,
  safePathSegment,
  sanitizeHeaderName,
  sanitizeHeaderValue,
} from "../src/security";

const STORY_ID = "11111111-1111-4111-8111-111111111111";
const SECRET = "sk_live_super_secret_token_value";

function recordingFetch(): { fetch: FetchLike; urls: string[] } {
  const urls: string[] = [];
  const fetchImpl: FetchLike = async (input) => {
    urls.push(input instanceof Request ? input.url : String(input));
    return new Response(JSON.stringify([]), { status: 200, headers: { "Content-Type": "application/json" } });
  };
  return { fetch: fetchImpl, urls };
}

/** Build a hostile value without `any` or a type-check suppression. */
function hostile<T>(json: string): T {
  return JSON.parse(json) as unknown as T;
}

describe("redteam: SSRF and origin override", () => {
  test("base URL with embedded credentials cannot redirect the origin", () => {
    expect(() => assertSafeBaseUrl("https://api.presalytics.io@evil.test/story")).toThrow("credentials are not allowed");
    expect(() => new HardenedOrchidClient({ baseUrl: "https://api.presalytics.io@evil.test/story" })).toThrow(
      "credentials are not allowed"
    );
    expect(() => assertSafeBaseUrl("https://evil.test/story?next=https://api.presalytics.io")).toThrow("Invalid base URL");
    expect(() => assertSafeBaseUrl("https://evil.test/story#fragment")).toThrow("Invalid base URL");
  });

  test("endpoint paths cannot climb out of the configured origin", () => {
    const client = new HardenedOrchidClient({ baseUrl: "https://example.test/story" });
    expect(() => client.buildUrl("/../../admin")).toThrow("Invalid endpoint path");
    expect(() => client.buildUrl("/%2e%2e/%2e%2e/admin")).toThrow("Invalid endpoint path");
    expect(() => client.buildUrl("/{id}", { id: "//evil.test/steal" })).toThrow("Invalid path parameter");
  });
});

describe("redteam: path traversal in path parameters", () => {
  test("dot-dot, encoded slashes and encoded dots are all refused", () => {
    for (const payload of ["../admin", "..%2fadmin", "%2e%2e/admin", "a/b", "a\\b", "a%00b", "?"]) {
      expect(() => safePathSegment(payload)).toThrow("Invalid path parameter");
    }
    const client = new OrchidClient({ fetch: recordingFetch().fetch });
    expect(() => client.buildUrl("/{id}", { id: "../../etc/passwd" })).toThrow("Invalid path parameter");
    expect(() => client.buildUrl("/{id}/file/{ooxml_automation_id}", { id: STORY_ID, ooxml_automation_id: "..%2f.." })).toThrow(
      "Invalid path parameter"
    );
  });

  test("the rejected value is never echoed, so a secret cannot leak", () => {
    const error = (() => {
      try {
        safePathSegment(`${SECRET}/../admin`);
        return null;
      } catch (caught: unknown) {
        return caught instanceof Error ? caught.message : String(caught);
      }
    })();
    expect(error).toBe("Invalid path parameter");
    expect(error?.includes(SECRET)).toBe(false);
  });
});

describe("redteam: prototype pollution", () => {
  test("JSON bodies with __proto__ or constructor.prototype are rejected", () => {
    const polluted = hostile<Record<string, unknown>>('{"__proto__":{"isAdmin":true}}');
    expect(() => safeJsonBody(polluted)).toThrow("Unsafe object key rejected: __proto__");
    const nested = hostile<Record<string, unknown>>('{"a":{"constructor":{"prototype":{"isAdmin":true}}}}');
    expect(() => safeJsonBody(nested)).toThrow("Unsafe object key rejected: constructor");
    expect(({} as Record<string, unknown>).isAdmin).toBeUndefined();
  });

  test("query parameters cannot smuggle a prototype key", async () => {
    const client = new OrchidClient({ fetch: recordingFetch().fetch });
    const query = hostile<Record<string, string>>('{"__proto__":"polluted"}');
    expect(() => client.buildUrl("/", {}, query)).toThrow("Unsafe object key rejected: __proto__");
    await expect(client.getStories(query as unknown as { include_outline: boolean })).rejects.toThrow(
      "Unsafe object key rejected: __proto__"
    );
  });
});

describe("redteam: CRLF and header injection", () => {
  test("header names and values cannot smuggle a second header", () => {
    expect(() => sanitizeHeaderName("X-Test\r\nHost")).toThrow("Invalid header name");
    expect(() => sanitizeHeaderName("X Test")).toThrow("Invalid header name");
    expect(() => sanitizeHeaderValue("value\r\nHost: evil.test")).toThrow("Invalid CRLF sequence");
    expect(() => sanitizeHeaderValue("value\nSet-Cookie: a=b")).toThrow("Invalid CRLF sequence");
    expect(() => sanitizeHeaderValue("value\u0000hidden")).toThrow("Invalid CRLF sequence");
  });

  test("a CRLF-bearing token is refused instead of being sent", async () => {
    const { fetch, urls } = recordingFetch();
    const client = new OrchidClient({ fetch, token: `${SECRET}\r\nHost: evil.test` });
    await expect(client.getStories()).rejects.toThrow("Invalid CRLF sequence");
    expect(urls).toHaveLength(0);
  });
});

describe("redteam: ReDoS, oversized and deeply nested payloads", () => {
  test("deeply nested JSON is rejected before it can exhaust the stack", () => {
    const depth = MAX_JSON_DEPTH * 4;
    const deep = hostile<Record<string, unknown>>(`${'{"a":'.repeat(depth)}1${"}".repeat(depth)}`);
    expect(() => assertSafeJson(deep)).toThrow("JSON payload nesting too deep");
    const wide = hostile<Record<string, unknown>>(`{"a":[${'{"b":'.repeat(8)}1${"}".repeat(8)}]}`);
    expect(() => assertSafeJson(wide)).not.toThrow();
  });

  test("MCP tool input is bounded before the Zod schema runs", async () => {
    const server = createHardenedMcpServer(new OrchidClient({ fetch: recordingFetch().fetch }));
    const depth = MAX_JSON_DEPTH * 4;
    const deepInput = hostile<Record<string, unknown>>(`${'{"id":'.repeat(depth)}"x"${"}".repeat(depth)}`);
    const result = await server.callTool("story_id_get", deepInput);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("JSON payload nesting too deep");

    const huge = { outline: "x".repeat(9_000_000) };
    const oversized = await server.callTool("story_id_outline_post", { id: STORY_ID, ...huge });
    expect(oversized.isError).toBe(true);
    expect(oversized.content[0]?.text).toBe("Request payload too large");
  });

  test("the validator rejects without catastrophic backtracking on long input", () => {
    const pathological = `${"a".repeat(50_000)}@${"b".repeat(50_000)}.test`;
    const started = Date.now();
    expect(() => assertSafeBaseUrl(pathological)).toThrow("Invalid base URL");
    expect(Date.now() - started).toBeLessThan(1_000);
  });
});

describe("redteam: token leakage and OAuth refresh races", () => {
  test("error messages and redaction never expose the bearer token", () => {
    expect(redactSecrets(`request failed for ${SECRET}`, [SECRET])).toBe("request failed for [redacted]");
    expect(redactSecrets("Authorization: Bearer abc.def.ghi", [])).toBe("Authorization: Bearer [redacted]");
    const client = new OrchidClient({ baseUrl: "ftp://example.test", token: SECRET });
    const message = (() => {
      try {
        client.buildUrl("/");
        return "";
      } catch (caught: unknown) {
        return caught instanceof Error ? caught.message : String(caught);
      }
    })();
    expect(message.includes(SECRET)).toBe(false);
  });

  test("concurrent refreshes are coalesced into exactly one in-flight call", async () => {
    let calls = 0;
    const guard = new TokenRefreshGuard(async () => {
      calls += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return "fresh-token";
    });
    const tokens = await Promise.all([guard.getToken(), guard.getToken(), guard.getToken(), guard.getToken()]);
    expect(tokens).toEqual(["fresh-token", "fresh-token", "fresh-token", "fresh-token"]);
    expect(calls).toBe(1);
    expect(guard.pending).toBe(false);
  });

  test("a failed refresh is redacted, releases the slot and can be retried", async () => {
    let calls = 0;
    const guard = new TokenRefreshGuard(async () => {
      calls += 1;
      if (calls === 1) {
        throw new Error(`refresh rejected for ${SECRET}`);
      }
      return "retry-token";
    }, SECRET);
    await expect(guard.getToken()).rejects.toThrow("refresh rejected for [redacted]");
    expect(guard.pending).toBe(false);
    await expect(guard.getToken()).resolves.toBe("retry-token");
  });

  test("a refresh returning a CRLF-bearing token is refused", async () => {
    const guard = new TokenRefreshGuard(async () => `token\r\nHost: evil.test`);
    await expect(guard.getToken()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("the hardened MCP server still serves safe input", async () => {
    const server = createHardenedMcpServer(new OrchidClient({ fetch: recordingFetch().fetch }));
    const result = await server.callTool("story_id_get", { id: STORY_ID });
    expect(result.isError).toBeUndefined();
    expect(server.listTools()).toHaveLength(42);
    expect(createMcpServer(new OrchidClient({ fetch: recordingFetch().fetch })).name).toBe(server.name);
  });
});

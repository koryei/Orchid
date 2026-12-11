/**
 * Hostile red-team regression suite.
 *
 * Each test drives an attack against the SDK/MCP surface and asserts that it is
 * refused or neutralised, never silently accepted.
 */
import { describe, expect, test } from "bun:test";
import {
  ComputeOptimizerApiError,
  ComputeOptimizerClient,
  MAX_ENTRIES,
  MAX_STRING_LENGTH,
  appendQuery,
  assertToolInputBounds,
  checkBounds,
  createGuardedFetch,
  createTokenRefresher,
  hasTraversal,
  redactSecrets,
  resolveSameOrigin,
  sanitizeHeader,
  sanitizeHeaders,
  sanitizePathValue,
  sanitizePayload,
} from "../src/index";
import { findTool } from "../src/mcp";
import type { JsonObject, PutRecommendationPreferencesRequest } from "../src/client";

const BASE = "https://compute-optimizer.us-east-1.amazonaws.com";
const SECRET = "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY";

interface RecordedCall {
  url: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(response: () => Response): {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
} {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    calls.push({
      url,
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return response();
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function json(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

async function capture(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
    return undefined;
  } catch (error) {
    return error;
  }
}

function hasOwn(target: object, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(target, key);
}

describe("redteam: SSRF and origin override", () => {
  test("protocol-relative, absolute and backslash paths never escape the origin", () => {
    expect(() => resolveSameOrigin(BASE, "//evil.example.com/steal")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "/\\evil.example.com/steal")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/")).toBe(`${BASE}/`);
  });

  test("base URLs with embedded credentials or non-HTTP schemes are refused", () => {
    expect(
      () =>
        new ComputeOptimizerClient({
          baseUrl: "https://user:pass@compute-optimizer.us-east-1.amazonaws.com",
        })
    ).toThrow(/credentials/);
    expect(() => new ComputeOptimizerClient({ baseUrl: "file:///etc/passwd" })).toThrow(/non-HTTP/);
  });

  test("a region override cannot inject a host, port or path", () => {
    expect(() => new ComputeOptimizerClient({ region: "us-east-1.evil.example.com/" })).toThrow(
      /invalid region/
    );
    expect(() => new ComputeOptimizerClient({ region: "us-east-1:8080" })).toThrow(/invalid region/);
  });

  test("the guarded fetch refuses any request to a foreign origin", async () => {
    const { fetch: inner } = mockFetch(() => json({}));
    const guarded = createGuardedFetch(inner, { allowedOrigin: BASE });
    await expect(guarded("https://evil.example.com/exfiltrate")).rejects.toThrow(/foreign origin/);
    await expect(guarded(`${BASE}/`)).resolves.toBeInstanceOf(Response);
  });
});

describe("redteam: path traversal", () => {
  test("literal and encoded traversal sequences are rejected in query values", () => {
    expect(() => appendQuery("/", { nextToken: "../../etc/passwd" })).toThrow(/traversal/);
    expect(() => appendQuery("/", { nextToken: "..%2f..%2fetc%2fpasswd" })).toThrow(/traversal/);
    expect(() => appendQuery("/", { nextToken: "%2e%2e%2fsecrets" })).toThrow(/traversal/);
    expect(hasTraversal("a/../b")).toBe(true);
    expect(hasTraversal("plain-token")).toBe(false);
  });

  test("traversal in a real request is refused before the network is hit", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const error = await capture(
      new ComputeOptimizerClient({ fetch }).getRecommendationSummaries({ nextToken: "../../x" })
    );
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toMatch(/traversal/);
    expect(calls).toHaveLength(0);
  });

  test("path templates cannot walk out of the origin and control characters are refused", () => {
    expect(() => resolveSameOrigin(BASE, "/a/../b")).toThrow(/traversal/);
    expect(() => sanitizePathValue("nextToken", "a\r\nHost: evil")).toThrow(/control characters/);
    expect(sanitizePathValue("nextToken", "abc123")).toBe("abc123");
  });
});

describe("redteam: prototype pollution", () => {
  test("__proto__ and constructor.prototype are stripped from payloads", () => {
    const hostile = JSON.parse(
      '{"__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}},"safe":1}'
    ) as JsonObject;
    const clean = sanitizePayload(hostile);
    expect(hasOwn(clean, "__proto__")).toBe(false);
    expect(hasOwn(clean, "constructor")).toBe(false);
    expect(clean.safe).toBe(1);
    expect(({} as JsonObject).polluted).toBeUndefined();
  });

  test("a polluting request body is neutralised before it is serialised", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const hostile = JSON.parse(
      '{"resourceType":"Ec2Instance","__proto__":{"polluted":true},"scope":{"name":"AccountId","value":"123456789012","__proto__":{"polluted":true}}}'
    ) as unknown as PutRecommendationPreferencesRequest;
    await new ComputeOptimizerClient({ fetch }).putRecommendationPreferences(hostile);
    const sent = JSON.parse(calls[0]?.body ?? "{}") as JsonObject;
    expect(hasOwn(sent, "__proto__")).toBe(false);
    expect(hasOwn(sent.scope as JsonObject, "__proto__")).toBe(false);
    expect(({} as JsonObject).polluted).toBeUndefined();
  });

  test("polluting MCP tool input is stripped by the guard before schema validation", () => {
    const tool = findTool("GetRecommendationPreferences");
    const hostile = JSON.parse(
      '{"resourceType":"Ec2Instance","__proto__":{"polluted":true}}'
    ) as JsonObject;
    const parsed = tool?.inputSchema.safeParse(sanitizePayload(hostile));
    expect(parsed?.success).toBe(true);
    expect(({} as JsonObject).polluted).toBeUndefined();
    expect(() => assertToolInputBounds(hostile)).not.toThrow();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("header values with CR, LF or NUL are refused", () => {
    expect(() => sanitizeHeader("Authorization", "Bearer abc\r\nX-Injected: 1")).toThrow(
      /control characters/
    );
    expect(() => sanitizeHeader("X-Test", "abc\u0000def")).toThrow(/control characters/);
    expect(() => sanitizeHeader("Bad Name", "value")).toThrow(/invalid header name/);
    expect(sanitizeHeaders({ "X-Ok": "value" })).toEqual({ "X-Ok": "value" });
  });

  test("a client cannot be built with injected default headers", () => {
    expect(
      () => new ComputeOptimizerClient({ headers: { Authorization: "Bearer a\r\nX-Injected: 1" } })
    ).toThrow(/control characters/);
  });

  test("per-call headers are sanitised before the request is sent", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const error = await capture(
      new ComputeOptimizerClient({ fetch }).getEnrollmentStatus(
        {},
        { headers: { "X-Trace": "abc\r\nX-Injected: 1" } }
      )
    );
    expect((error as Error).message).toMatch(/control characters/);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: ReDoS, oversized and deep payloads", () => {
  test("deeply nested input is bounded in linear time without a stack overflow", () => {
    const deep = JSON.parse("[".repeat(4000) + "]".repeat(4000)) as unknown;
    const started = performance.now();
    const reason = checkBounds(deep);
    const elapsed = performance.now() - started;
    expect(reason).toContain("deeper than");
    expect(elapsed).toBeLessThan(250);
  });

  test("oversized strings, arrays and tool inputs are refused", () => {
    expect(() => sanitizePayload("a".repeat(MAX_STRING_LENGTH + 1))).toThrow(/oversized/);
    const wide = Array.from({ length: MAX_ENTRIES + 1 }, () => 1);
    expect(() => sanitizePayload({ values: wide })).toThrow(/oversized array/);
    expect(() => assertToolInputBounds({ blob: "x".repeat(70_000) })).toThrow(/oversized/);
  });

  test("Zod schemas reject over-long values without backtracking", () => {
    const schema = findTool("GetRecommendationSummaries")?.inputSchema;
    expect(schema?.safeParse({ nextToken: "a".repeat(100_000) }).success).toBe(false);
    expect(schema?.safeParse({ nextToken: "short", maxResults: 5 }).success).toBe(true);
  });
});

describe("redteam: token leakage and refresh race", () => {
  test("credential material is redacted from diagnostics and API errors", async () => {
    expect(redactSecrets(`Bearer ${SECRET}`)).not.toContain(SECRET);
    const apiError = new ComputeOptimizerApiError(`denied for ${SECRET}`, 403, {});
    expect(apiError.message).not.toContain(SECRET);
    const { fetch } = mockFetch(() => {
      throw new Error(`refresh failed for ${SECRET}`);
    });
    const error = await capture(
      new ComputeOptimizerClient({ fetch, maxRetries: 0 }).getEnrollmentStatus()
    );
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).not.toContain(SECRET);
  });

  test("concurrent refreshes collapse into exactly one OAuth token request", async () => {
    let loads = 0;
    const refresher = createTokenRefresher(async () => {
      loads += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return "token-1";
    });
    const results = await Promise.all([
      refresher.refresh(),
      refresher.refresh(),
      refresher.refresh(),
      refresher.refresh(),
    ]);
    expect(loads).toBe(1);
    expect(new Set(results).size).toBe(1);
    expect(refresher.current()).toBe("token-1");
    expect(await refresher.refresh()).toBe("token-1");
    expect(loads).toBe(1);
  });

  test("a failed refresh is redacted, does not cache, and can be retried", async () => {
    let attempts = 0;
    const refresher = createTokenRefresher(async () => {
      attempts += 1;
      throw new Error(`oauth exchange failed with ${SECRET}`);
    });
    const error = await capture(refresher.refresh());
    expect((error as Error).message).not.toContain(SECRET);
    expect(refresher.current()).toBeUndefined();
    await expect(refresher.refresh()).rejects.toThrow(/oauth exchange failed/);
    expect(attempts).toBe(2);
  });
});

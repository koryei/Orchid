/**
 * Hostile red-team regression suite.
 *
 * Each test drives one attack against the real SDK or MCP surface and asserts
 * that it is refused or neutralised: foreign origins, traversal payloads,
 * prototype pollution, CRLF smuggling, deep or oversized payloads, and
 * credential leakage through error messages.
 */
import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  Route53ResolverApiError,
  Route53ResolverClient,
  type JsonObject,
} from "../src/client";
import { callTool, findTool } from "../src/mcp";
import {
  MAX_PAYLOAD_DEPTH,
  assertBoundedPayload,
  assertSafeBaseUrl,
  assertSafeHeader,
  assertSafeRegion,
  encodePathSegment,
  redactSecrets,
  sanitizePayload,
} from "../src/hardening";

const BASE = "https://route53resolver.us-east-1.amazonaws.com";
const RULE_ID = "rslvr-rr-0123456789abcdef0";
const CAPTURED_TOKEN = "captured-session-token-value";

interface RecordedCall {
  url: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    calls.push({
      url,
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return new Response(JSON.stringify({ ResolverRules: [] }), {
      status: 200,
      headers: { "Content-Type": "application/x-amz-json-1.1" },
    });
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

async function captureError(run: () => Promise<unknown>): Promise<unknown> {
  try {
    await run();
  } catch (error) {
    return error;
  }
  return undefined;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

describe("redteam: SSRF and origin override", () => {
  test("protocol-relative, absolute and backslash paths never escape the service origin", () => {
    const client = new Route53ResolverClient({});
    const smuggling = ["//evil.example.com/x", "/\\evil.example.com"];
    for (const path of smuggling) {
      expect(() => client.buildUrl(path)).toThrow();
    }
    for (const hostile of ["https://evil.example.com/x", "http://evil.example.com"]) {
      expect(new URL(client.buildUrl(hostile)).origin).toBe(BASE);
    }
    expect(new URL(client.buildUrl("/#X-Amz-Target=Route53Resolver.GetResolverRule")).origin).toBe(
      BASE
    );
  });

  test("hostile base URLs and regions are refused before any request is sent", () => {
    const hostileBases = [
      "http://route53resolver.us-east-1.amazonaws.com",
      "https://user:pass@evil.example.com",
      "file:///etc/passwd",
    ];
    for (const baseUrl of hostileBases) {
      expect(() => new Route53ResolverClient({ baseUrl })).toThrow();
    }
    const hostileRegions = ["us-east-1.evil.example.com", "../../etc", "us east 1"];
    for (const region of hostileRegions) {
      expect(() => new Route53ResolverClient({ region })).toThrow();
    }
    expect(() => assertSafeBaseUrl("https://a\r\nHost: evil.example.com")).toThrow();
    expect(assertSafeRegion("eu-west-1")).toBe("eu-west-1");
    expect(new Route53ResolverClient({}).buildUrl("/")).toBe(`${DEFAULT_BASE_URL}/`);
  });
});

describe("redteam: path traversal in path parameters", () => {
  test("raw, encoded, double-encoded and backslash traversal payloads are rejected", () => {
    const hostile = [
      "../secrets",
      "..%2fsecrets",
      "%2e%2e%2fsecrets",
      "%252e%252e%252fsecrets",
      "a/../../b",
      "..\\windows",
      "id\u0000suffix",
    ];
    for (const payload of hostile) {
      expect(() => encodePathSegment(payload)).toThrow();
    }
    expect(encodePathSegment("rslvr-rr-0123456789abcdef0")).toBe("rslvr-rr-0123456789abcdef0");
    expect(encodePathSegment("arn:aws:route53resolver:us-east-1:1:rule/x")).toContain("%2F");
  });
});

describe("redteam: prototype pollution", () => {
  test("__proto__ and constructor.prototype payloads are stripped before send", async () => {
    const { fetch, calls } = mockFetch();
    const client = new Route53ResolverClient({ fetch });
    const hostile = JSON.parse(
      '{"__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}},"NextToken":"tok"}'
    ) as JsonObject;

    await client.listResolverRules(hostile);

    expect((Object.prototype as Record<string, unknown>)["polluted"]).toBeUndefined();
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
    const sent = JSON.parse(calls[0]?.body ?? "{}") as JsonObject;
    expect(Object.keys(sent)).toEqual(["NextToken"]);

    const cleaned = sanitizePayload(hostile);
    expect(JSON.stringify(cleaned)).toBe('{"NextToken":"tok"}');
  });

  test("nested pollution inside arrays and tool input is neutralised", async () => {
    const { fetch, calls } = mockFetch();
    const client = new Route53ResolverClient({ fetch });
    const nested = JSON.parse(
      '{"Filters":[{"Name":"Name","Values":["a"],"__proto__":{"polluted":true}}]}'
    ) as JsonObject;

    await client.listResolverEndpoints(nested);

    expect((Object.prototype as Record<string, unknown>)["polluted"]).toBeUndefined();
    const sent = JSON.parse(calls[0]?.body ?? "{}") as { Filters?: Array<Record<string, unknown>> };
    expect(Object.keys(sent.Filters?.[0] ?? {})).toEqual(["Name", "Values"]);

    const tool = findTool("ListResolverEndpoints");
    const polluted = JSON.parse('{"__proto__":{"polluted":true}}') as JsonObject;
    const raw = tool?.inputSchema.safeParse(polluted);
    expect(raw?.success === true ? Object.keys(raw.data ?? {}) : []).toEqual([]);
    const cleanedToolInput = tool?.inputSchema.safeParse(sanitizePayload(polluted));
    expect(cleanedToolInput?.success).toBe(true);
    expect((Object.prototype as Record<string, unknown>)["polluted"]).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("caller headers carrying CRLF are refused and never reach the wire", async () => {
    const { fetch, calls } = mockFetch();
    const client = new Route53ResolverClient({ fetch, maxRetries: 0 });

    const error = await captureError(() =>
      client.listResolverRules({}, { headers: { "X-Trace": "line1\r\nX-Injected: 1" } })
    );

    expect(error).toBeInstanceOf(Error);
    expect(calls).toHaveLength(0);
    expect(() => assertSafeHeader("X-Trace", "a\r\nb")).toThrow();
    expect(() => assertSafeHeader("Bad Name", "a")).toThrow();
    expect(() => assertSafeHeader("X-Trace", "a\u0000b")).toThrow();
    expect(() => assertSafeHeader("X-Trace", "safe-value")).not.toThrow();
  });

  test("CRLF in configuration headers is refused at construction", () => {
    expect(
      () =>
        new Route53ResolverClient({
          headers: { Authorization: "Bearer abc\r\nX-Injected: 1" },
        })
    ).toThrow();
  });
});

describe("redteam: ReDoS, oversized and deeply nested payloads", () => {
  test("deeply nested payloads are rejected in constant work", () => {
    let deep: unknown = "leaf";
    for (let i = 0; i < MAX_PAYLOAD_DEPTH + 10; i += 1) {
      deep = { nested: deep };
    }
    expect(() => assertBoundedPayload(deep)).toThrow(/too deep/);
    expect(() => sanitizePayload(deep)).toThrow(/too deep/);
    expect(findTool("ListResolverRules")?.inputSchema.safeParse(deep).success).toBe(false);
  });

  test("cyclic and oversized payloads are bounded rather than hanging", () => {
    const cyclic: Record<string, unknown> = {};
    cyclic["self"] = cyclic;
    expect(() => assertBoundedPayload(cyclic)).toThrow(/too deep/);

    const huge = { NextToken: "x".repeat(300 * 1024) };
    expect(() => assertBoundedPayload(huge)).toThrow(/too large/);

    const tool = findTool("ListResolverRules");
    expect(tool?.inputSchema.safeParse(huge).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ NextToken: "x".repeat(5000) }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ NextToken: "x".repeat(1024) }).success).toBe(true);
  });

  test("pathological strings are refused by the bounded string schemas", () => {
    const tool = findTool("GetResolverRule");
    expect(tool?.inputSchema.safeParse({ ResolverRuleId: "a".repeat(65) }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ ResolverRuleId: RULE_ID }).success).toBe(true);
    expect(tool?.inputSchema.safeParse({ ResolverRuleId: "id\r\nX-Injected: 1" }).success).toBe(
      false
    );
  });
});

describe("redteam: auth token leakage and refresh races", () => {
  test("error messages from the SDK never contain the bearer token", async () => {
    const fetchImpl = (async (_input: string | URL | Request, init?: RequestInit) => {
      const sent = new Headers(init?.headers);
      const token = sent.get("Authorization") ?? "";
      return new Response(JSON.stringify({ __type: "AccessDenied", message: `bad ${token}` }), {
        status: 403,
      });
    }) as typeof globalThis.fetch;
    const client = new Route53ResolverClient({
      fetch: fetchImpl,
      headers: { Authorization: `Bearer ${CAPTURED_TOKEN}` },
      maxRetries: 0,
    });

    const error = await captureError(() => client.getResolverRule({ ResolverRuleId: RULE_ID }));

    expect(error).toBeInstanceOf(Route53ResolverApiError);
    expect(errorMessage(error)).not.toContain(CAPTURED_TOKEN);
    expect((error as Route53ResolverApiError).status).toBe(403);
  });

  test("redaction scrubs tokens, AWS keys and JWT-shaped secrets from diagnostics", () => {
    const jwt = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.c2lnbmF0dXJl";
    const message = redactSecrets(
      `request failed token=${CAPTURED_TOKEN} key=AKIAIOSFODNN7EXAMPLE jwt=${jwt} Authorization: Bearer ${CAPTURED_TOKEN}`
    );
    expect(message).not.toContain(CAPTURED_TOKEN);
    expect(message).not.toContain("AKIAIOSFODNN7EXAMPLE");
    expect(message).not.toContain(jwt);
    expect(message).toContain("[REDACTED]");
  });

  test("concurrent refreshes share one in-flight token and never leak across calls", async () => {
    let refreshes = 0;
    let inflight: Promise<string> | null = null;
    const refresh = (): Promise<string> => {
      if (inflight === null) {
        inflight = (async () => {
          refreshes += 1;
          await new Promise((resolve) => setTimeout(resolve, 5));
          return `token-${refreshes}`;
        })().finally(() => {
          inflight = null;
        });
      }
      return inflight;
    };
    const { fetch, calls } = mockFetch();
    const client = new Route53ResolverClient({ fetch });

    await Promise.all(
      Array.from({ length: 6 }, async () => {
        const token = await refresh();
        return client.listResolverRules({}, { headers: { "X-Amz-Security-Token": token } });
      })
    );

    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(6);
    for (const call of calls) {
      expect(call.headers.get("X-Amz-Security-Token")).toBe("token-1");
    }
  });

  test("tool input errors never echo the token", async () => {
    const error = await captureError(() =>
      callTool("GetResolverRule", { ResolverRuleId: `token=${CAPTURED_TOKEN}` })
    );
    expect(error).toBeInstanceOf(Error);
    expect(errorMessage(error)).not.toContain(CAPTURED_TOKEN);
  });
});

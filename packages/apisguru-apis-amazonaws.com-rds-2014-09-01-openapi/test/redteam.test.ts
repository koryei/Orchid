import { describe, expect, test } from "bun:test";
import {
  MAX_RESPONSE_CHARS,
  RdsApiError,
  RdsClient,
  appendQuery,
  assertSafeHeader,
  assertSafeKey,
  containsUnsafeKey,
  parseData,
  parseRetryAfter,
  redact,
  resolveSameOrigin,
  type TokenSource,
} from "../src/client";
import { MAX_PARAM_LIST, MCP_TOOLS, assertBoundedInput } from "../src/mcp";

const BASE = "https://rds.us-east-1.amazonaws.com";

interface RecordedCall {
  url: string;
  headers: Headers;
}

function recordingFetch(
  respond: (call: number, headers: Headers) => { status: number; body: string }
): { fetchImpl: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const headers = new Headers(init?.headers);
    calls.push({ url, headers });
    const next = respond(calls.length - 1, headers);
    return new Response(next.body, {
      status: next.status,
      headers: { "Content-Type": "text/xml" },
    });
  };
  return { fetchImpl: impl as typeof globalThis.fetch, calls };
}

const OK_XML =
  "<DescribeDBInstancesResponse><DescribeDBInstancesResult/></DescribeDBInstancesResponse>";

const hostileInput = (json: string): Record<string, unknown> =>
  JSON.parse(json) as Record<string, unknown>;

const hasPollutedPrototype = (): boolean => ({} as Record<string, unknown>).polluted !== undefined;

describe("SSRF and origin override", () => {
  test("refuses protocol-relative, backslash and credential-bearing request targets", () => {
    expect(() => resolveSameOrigin(BASE, "//evil.example.com/steal")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "/\\evil.example.com/steal")).toThrow(/suspicious path/);
    expect(() => resolveSameOrigin(BASE, "/https://evil.example.com/steal")).not.toThrow();
    expect(resolveSameOrigin(BASE, "/https://evil.example.com/steal")).toBe(
      `${BASE}/https://evil.example.com/steal`
    );
    expect(() => resolveSameOrigin("file:///etc/passwd", "/")).toThrow(/non-HTTP base URL/);
    expect(() => resolveSameOrigin("https://user:pw@rds.us-east-1.amazonaws.com", "/")).toThrow(
      /embedded credentials/
    );
  });

  test("rejects region and base URL injection in the client configuration", () => {
    expect(() => new RdsClient({ region: "us-east-1/../../evil" })).toThrow(/invalid AWS region/);
    expect(() => new RdsClient({ region: "@evil.example.com" })).toThrow(/invalid AWS region/);
    expect(
      () => new RdsClient({ baseUrl: "https://user:pw@rds.us-east-1.amazonaws.com" })
    ).toThrow(/embedded credentials/);
    expect(() => new RdsClient({ baseUrl: "javascript:alert(1)" })).toThrow(/non-HTTP base URL/);
    expect(new RdsClient({ region: "eu-west-1" }).buildUrl("/#Action=DescribeDBInstances")).toBe(
      "https://rds.eu-west-1.amazonaws.com/#Action=DescribeDBInstances"
    );
  });
});

describe("path traversal in path parameters", () => {
  const client = new RdsClient({ region: "us-east-1" });

  test("rejects raw, encoded and null-byte traversal segments", () => {
    for (const hostile of [
      "/../secret",
      "/%2e%2e/%2e%2e/etc/passwd",
      "/%2E%2E/%2f",
      "/a/../../b",
      "/%00/etc/passwd",
      "/%5c..%5cwindows",
      "/a/..%2f/b",
    ]) {
      expect(() => client.buildUrl(hostile)).toThrow(/suspicious path/);
    }
  });

  test("keeps user data that merely contains slashes or dots in the query string", () => {
    const marker = "next/a+b==/..";
    const url = client.buildUrl(appendQuery("/#Action=DescribeDBInstances", { Marker: marker }));
    expect(url.startsWith(`${BASE}/?Marker=`)).toBe(true);
    expect(url.endsWith("#Action=DescribeDBInstances")).toBe(true);
    expect(new URL(url).searchParams.get("Marker")).toBe(marker);
    expect(new URL(url).origin).toBe(BASE);
  });
});

describe("prototype pollution", () => {
  test("refuses prototype-mutating keys in parameters, payloads and tool input", () => {
    expect(() => assertSafeKey("__proto__")).toThrow(/unsafe object key/);
    expect(() => assertSafeKey("constructor")).toThrow(/unsafe object key/);
    expect(() => assertSafeKey("prototype")).toThrow(/unsafe object key/);
    expect(() =>
      appendQuery("/", hostileInput('{"__proto__": {"polluted": true}}') as never)
    ).toThrow(/unsafe object key/);
    expect(() =>
      RdsClient.validateParams("DescribeDBInstances", hostileInput('{"__proto__": "x"}') as never)
    ).toThrow(/unsafe object key/);
    expect(() => parseData('{"nested": {"__proto__": {"polluted": true}}}')).toThrow(
      /prototype-polluting keys/
    );
    expect(() =>
      assertBoundedInput(hostileInput('{"constructor": {"prototype": {"polluted": true}}}'))
    ).toThrow(/unsafe object key/);
    expect(containsUnsafeKey({ a: [{ b: { constructor: {} } }] }, 0)).toBe(true);
    expect(containsUnsafeKey({ a: [{ b: { safe: 1 } }] }, 0)).toBe(false);
    expect(hasPollutedPrototype()).toBe(false);
  });

  test("MCP schemas reject prototype-mutating and unknown keys", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "GET_DescribeDBInstances");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse(hostileInput('{"__proto__": {"x": 1}}')).success).toBe(false);
    expect(tool?.inputSchema.safeParse(hostileInput('{"constructor": {"x": 1}}')).success).toBe(
      false
    );
    expect(tool?.inputSchema.safeParse({ MaxRecords: 20 }).success).toBe(true);
    expect(hasPollutedPrototype()).toBe(false);
  });
});

describe("CRLF and header injection", () => {
  test("rejects header names and values that could split the request", () => {
    expect(() => assertSafeHeader("X-Test", "value\r\nX-Injected: 1")).toThrow(/control characters/);
    expect(() => assertSafeHeader("X-Test", "value\nX-Injected: 1")).toThrow(/control characters/);
    expect(() => assertSafeHeader("X-Test", "value\0")).toThrow(/control characters/);
    expect(() => assertSafeHeader("Bad Name", "value")).toThrow(/invalid header name/);
    expect(() => assertSafeHeader("X-Long", "a".repeat(5_000))).toThrow(/oversized value/);
    expect(() => assertSafeHeader("X-Fine", "a-b_c.d")).not.toThrow();
  });

  test("rejects injected default headers, per-call headers and bearer tokens", async () => {
    expect(() => new RdsClient({ headers: { "X-Evil": "a\r\nb" } })).toThrow(/control characters/);
    const mock = recordingFetch(() => ({ status: 200, body: OK_XML }));
    const client = new RdsClient({ fetch: mock.fetchImpl, maxRetries: 0 });
    await expect(
      client.describeDBInstances({}, { headers: { "X-Evil": "a\r\nX-Injected: 1" } })
    ).rejects.toThrow(/control characters/);
    expect(mock.calls.length).toBe(0);
    const hostileTokens: TokenSource = {
      generation: () => 0,
      getToken: async () => "token\r\nX-Injected: 1",
      refreshIfStale: async () => "token\r\nX-Injected: 1",
    };
    const tokenClient = new RdsClient({ fetch: mock.fetchImpl, tokens: hostileTokens });
    await expect(tokenClient.describeDBInstances()).rejects.toThrow(/control characters/);
    expect(mock.calls.length).toBe(0);
  });
});

describe("ReDoS and oversized payload denial of service", () => {
  test("parses hostile Retry-After values in linear time", () => {
    const started = Date.now();
    expect(parseRetryAfter("1".repeat(200_000))).toBeUndefined();
    expect(parseRetryAfter("0.".repeat(100_000))).toBeUndefined();
    expect(parseRetryAfter(`${"9".repeat(120)}x`)).toBeUndefined();
    expect(parseRetryAfter("2")).toBe(2_000);
    expect(parseRetryAfter("0.5")).toBe(500);
    expect(Date.now() - started).toBeLessThan(100);
  });

  test("bounds response payloads and nested tool input", () => {
    const huge = "x".repeat(MAX_RESPONSE_CHARS + 32);
    const data = parseData(huge);
    expect(typeof data).toBe("string");
    expect((data as string).length).toBe(MAX_RESPONSE_CHARS);
    let deep: Record<string, unknown> = { leaf: 1 };
    for (let i = 0; i < 32; i += 1) {
      deep = { nested: deep };
    }
    expect(() => assertBoundedInput(deep)).toThrow(/nested too deeply/);
    expect(() =>
      assertBoundedInput(Array.from({ length: MAX_PARAM_LIST + 1 }, () => "x"))
    ).toThrow(/too long/);
  });

  test("MCP schemas reject oversized strings, oversized lists and non-finite numbers", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "GET_DescribeDBInstances");
    expect(tool?.inputSchema.safeParse({ Marker: "a".repeat(70_000) }).success).toBe(false);
    expect(
      tool?.inputSchema.safeParse({ Filters: Array.from({ length: MAX_PARAM_LIST + 1 }, () => "x") })
        .success
    ).toBe(false);
    expect(tool?.inputSchema.safeParse({ MaxRecords: Number.POSITIVE_INFINITY }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ MaxRecords: 1e300 }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ MaxRecords: 20 }).success).toBe(true);
  });
});

describe("auth token leakage and refresh races", () => {
  test("redacts bearer and secret material from messages and bodies", () => {
    expect(redact("Authorization: Bearer leaked.token.value")).not.toContain("leaked.token.value");
    expect(redact("access_token=supersecret&x=1")).not.toContain("supersecret");
    const apiError = new RdsApiError(
      "failed Bearer leak-me",
      500,
      "InternalFailure",
      "body Bearer leak-me"
    );
    expect(apiError.message).not.toContain("leak-me");
    expect(String(apiError.body)).not.toContain("leak-me");
  });

  test("upstream error payloads cannot echo a bearer token back to the caller", async () => {
    const mock = recordingFetch(() => ({
      status: 400,
      body: "<ErrorResponse><Error><Code>ExpiredToken</Code><Message>Bearer super-secret-token</Message></Error></ErrorResponse>",
    }));
    const client = new RdsClient({ fetch: mock.fetchImpl, maxRetries: 0 });
    let caught: unknown;
    try {
      await client.describeDBInstances();
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(RdsApiError);
    const apiError = caught as RdsApiError;
    expect(apiError.message).not.toContain("super-secret-token");
    expect(String(apiError.body)).not.toContain("super-secret-token");
  });

  test("concurrent 401s still refresh exactly once and reuse the new token", async () => {
    let generation = 0;
    let token = "token-0";
    let refreshes = 0;
    let inflight: Promise<string> | null = null;
    const source: TokenSource = {
      generation: () => generation,
      getToken: async () => token,
      refreshIfStale: async (seen: number) => {
        if (seen !== generation) {
          return token;
        }
        if (inflight !== null) {
          return inflight;
        }
        refreshes += 1;
        inflight = (async (): Promise<string> => {
          await new Promise((resolve) => setTimeout(resolve, 5));
          generation += 1;
          token = `token-${generation}`;
          inflight = null;
          return token;
        })();
        return inflight;
      },
    };
    const mock = recordingFetch((_call, headers) =>
      headers.get("Authorization") === `Bearer ${token}` && token !== "token-0"
        ? { status: 200, body: OK_XML }
        : {
            status: 401,
            body: "<ErrorResponse><Error><Code>ExpiredToken</Code></Error></ErrorResponse>",
          }
    );
    const client = new RdsClient({ fetch: mock.fetchImpl, maxRetries: 2, tokens: source });
    const results = await Promise.all(Array.from({ length: 5 }, () => client.describeDBInstances()));
    expect(results.every((result) => result.status === 200)).toBe(true);
    expect(refreshes).toBe(1);
    expect(generation).toBe(1);
    expect(mock.calls.every((call) => !String(call.headers.get("Authorization")).includes("\r"))).toBe(
      true
    );
  });
});

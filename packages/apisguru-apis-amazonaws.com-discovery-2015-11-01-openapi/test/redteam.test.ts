import { describe, expect, test } from "bun:test";
import { DiscoveryApiError, DiscoveryClient, createClient } from "../src/client";
import { appendQuery } from "../src/query";
import { resolveSameOrigin } from "../src/url";
import { findTool } from "../src/mcp";
import {
  assertSafeJson,
  assertSafeOutboundUrl,
  collectSecrets,
  findUnsafeValue,
  isSafeOutboundUrl,
  redactDeep,
  redactSecrets,
  sanitizePathParam,
  setSafeHeader,
} from "../src/security";

const BASE = "https://discovery.us-east-1.amazonaws.com";
const TARGET = "AWSPoseidonService_V2015_11_01";

function caught(fn: () => unknown): Error {
  try {
    fn();
  } catch (err) {
    return err instanceof Error ? err : new Error(String(err));
  }
  throw new Error("expected the guard to throw");
}

describe("redteam: SSRF and origin override", () => {
  test("refuses absolute, protocol-relative and backslash hosts", () => {
    const client = createClient();
    expect(() => client.buildUrl("https://evil.example.com/steal")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("//evil.example.com/steal")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\\\evil.example.com/steal")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/%2f%2fevil.example.com/steal")).toThrow(/foreign origin/);
    expect(caught(() => resolveSameOrigin(BASE, "/\r\nHost: evil")).message).not.toContain("evil");
  });

  test("keeps the documented operation selector on the service origin", () => {
    const client = createClient();
    const url = new URL(client.buildUrl(`/#X-Amz-Target=${TARGET}.DescribeTags`));
    expect(url.origin).toBe(BASE);
    expect(url.hash).toBe(`#X-Amz-Target=${TARGET}.DescribeTags`);
  });

  test("rejects metadata, loopback and credential-bearing outbound URLs", () => {
    expect(() => assertSafeOutboundUrl("http://169.254.169.254/latest/meta-data")).toThrow();
    expect(() => assertSafeOutboundUrl("https://127.0.0.1/admin")).toThrow(/private address/);
    expect(() => assertSafeOutboundUrl("https://metadata.google.internal/x")).toThrow(/metadata/);
    expect(() => assertSafeOutboundUrl("https://user:pass@bucket.s3.amazonaws.com/k")).toThrow(
      /credentials/
    );
    expect(() => assertSafeOutboundUrl("file:///etc/passwd")).toThrow(/scheme/);
    expect(isSafeOutboundUrl("https://bucket.s3.amazonaws.com/import.csv")).toBe(true);
    expect(isSafeOutboundUrl("https://localhost/import.csv")).toBe(false);
  });
});

describe("redteam: path traversal", () => {
  test("refuses dot segments and encoded separators in path parameters", () => {
    expect(() => sanitizePathParam("configurationId", "../../etc/passwd")).toThrow(/path parameter/);
    expect(() => sanitizePathParam("configurationId", "%2e%2e%2fsecret")).toThrow(/path parameter/);
    expect(() => sanitizePathParam("configurationId", "a/b")).toThrow(/path parameter/);
    expect(() => sanitizePathParam("configurationId", "a%5cb")).toThrow(/path parameter/);
    expect(sanitizePathParam("configurationId", "d-server-0123456789abcdef0")).toBe(
      "d-server-0123456789abcdef0"
    );
  });

  test("never resolves traversal outside the base origin", () => {
    const url = new URL(resolveSameOrigin(BASE, "/../../etc/passwd"));
    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe("/etc/passwd");
  });
});

describe("redteam: prototype pollution", () => {
  test("refuses __proto__ and constructor keys in query parameters", () => {
    const hostile = JSON.parse('{"__proto__":{"polluted":true}}') as Record<string, string>;
    expect(() => appendQuery("/#T", hostile)).toThrow(/forbidden key/);
    const ctor = JSON.parse('{"constructor":{"prototype":{"polluted":true}}}') as Record<
      string,
      string
    >;
    expect(() => appendQuery("/#T", ctor)).toThrow(/forbidden key/);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("detects polluting keys, cycles and deep nesting in JSON bodies", () => {
    const hostile = JSON.parse('{"a":{"__proto__":{"polluted":true}}}') as unknown;
    expect(() => assertSafeJson(hostile)).toThrow(/prototype key/);
    expect(findUnsafeValue({ ok: ["fine", 1, true] })).toBeNull();

    const cyclic: Record<string, unknown> = {};
    cyclic.self = cyclic;
    expect(() => assertSafeJson(cyclic)).toThrow(/cycle/);

    let nested: unknown = "leaf";
    for (let i = 0; i < 40; i += 1) {
      nested = { next: nested };
    }
    expect(() => assertSafeJson(nested)).toThrow(/nesting depth/);
  });

  test("MCP schemas strip hostile keys and never pollute Object.prototype", () => {
    const tool = findTool("ListConfigurations");
    expect(tool).toBeDefined();
    const hostile = JSON.parse(
      '{"configurationType":"SERVER","__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}}}'
    ) as unknown;
    const parsed = tool?.inputSchema.safeParse(hostile);
    expect(parsed?.success).toBe(true);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("refuses header values containing CRLF and forbidden header names", () => {
    const headers = new Headers();
    expect(() => setSafeHeader(headers, "X-Amz-Target", "a\r\nHost: evil")).toThrow(
      /control characters/
    );
    expect(() => setSafeHeader(headers, "Host", "evil")).toThrow(/override/);
    expect(() => setSafeHeader(headers, "Bad Name", "v")).toThrow(/invalid name/);
    setSafeHeader(headers, "X-Amz-Target", `${TARGET}.DescribeTags`);
    expect(headers.get("X-Amz-Target")).toBe(`${TARGET}.DescribeTags`);
    expect(headers.get("Host")).toBeNull();
  });

  test("refuses CRLF in query values and request paths", () => {
    expect(() => appendQuery("/#T", { nextToken: "tok\r\nX-Injected: 1" })).toThrow(
      /control characters/
    );
    expect(() => createClient().buildUrl("/\r\nX-Injected: 1")).toThrow();
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("bounds string length and node count before serialising", () => {
    const huge = "a".repeat(50_000);
    expect(() => assertSafeJson({ name: huge })).toThrow(/oversized string/);
    const many = Array.from({ length: 6_000 }, (_value, index) => index);
    expect(() => assertSafeJson(many)).toThrow(/node count/);
  });

  test("MCP schemas reject oversized strings without catastrophic backtracking", () => {
    const tool = findTool("StartImportTask");
    expect(tool).toBeDefined();
    const started = Date.now();
    const result = tool?.inputSchema.safeParse({
      name: "n",
      importUrl: "a".repeat(5_000),
    });
    expect(result?.success).toBe(false);
    expect(Date.now() - started).toBeLessThan(1_000);
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("redacts credential headers and nested error bodies", () => {
    const secrets = collectSecrets({
      Authorization: "Bearer supersecret-token-value",
      "X-Amz-Security-Token": "session-token-value",
    });
    const message = "failed with Bearer supersecret-token-value and session-token-value";
    const redactedMessage = redactSecrets(message, secrets);
    expect(redactedMessage).not.toContain("supersecret-token-value");
    expect(redactedMessage).not.toContain("session-token-value");

    const body = JSON.parse(
      '{"message":"bad session-token-value","__proto__":{"polluted":true},"nested":["supersecret-token-value"]}'
    ) as unknown;
    const redacted = redactDeep(body, secrets) as Record<string, unknown>;
    expect(JSON.stringify(redacted)).not.toContain("supersecret-token-value");
    expect(JSON.stringify(redacted)).not.toContain("session-token-value");
    expect(Object.keys(redacted)).not.toContain("__proto__");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("API error messages never echo caller credentials", async () => {
    const secret = "credential-value-123456";
    const fetchImpl = (async () =>
      new Response(JSON.stringify({ __type: "AccessDeniedException", message: "denied" }), {
        status: 403,
      })) as unknown as typeof globalThis.fetch;
    const client = new DiscoveryClient({
      fetch: fetchImpl,
      maxRetries: 0,
      headers: { Authorization: `Bearer ${secret}` },
    });
    let error: unknown;
    try {
      await client.describeTags();
    } catch (err) {
      error = err;
    }
    expect(error).toBeInstanceOf(DiscoveryApiError);
    expect((error as DiscoveryApiError).message).not.toContain(secret);
  });

  test("concurrent refreshes cannot smuggle a foreign origin or inject headers", async () => {
    const attempts = [
      "//evil.example.com/oauth",
      "/\\\\evil.example.com/oauth",
      "/%2e%2e/%2e%2e/oauth",
      "/\r\nHost: evil.example.com",
    ];
    const client = createClient();
    let refused = 0;
    for (const attempt of attempts) {
      const outcome = await Promise.resolve()
        .then(() => client.buildUrl(attempt))
        .catch((err: unknown) => err);
      if (outcome instanceof Error) {
        refused += 1;
        expect(outcome.message).not.toContain("evil.example.com");
      } else {
        expect(new URL(String(outcome)).origin).toBe(BASE);
      }
    }
    expect(refused).toBeGreaterThanOrEqual(3);
  });
});

describe("redteam: hardened client defence in depth", () => {
  test("refuses CRLF header injection before any network call", async () => {
    const calls: string[] = [];
    const fetchImpl = (async (input: RequestInfo | URL) => {
      calls.push(String(input));
      return new Response("{}", { status: 200 });
    }) as typeof globalThis.fetch;
    const client = createHardenedClient({
      fetch: fetchImpl,
      maxRetries: 0,
      headers: { "X-Amz-Target": "AWSPoseidonService_V2015_11_01.DescribeTags\r\nHost: evil" },
    });
    let error: unknown;
    try {
      await client.describeTags();
    } catch (err) {
      error = err;
    }
    expect(error).toBeInstanceOf(Error);
    expect(calls).toHaveLength(0);
  });

  test("refuses prototype-polluting JSON bodies before any network call", async () => {
    const calls: string[] = [];
    const fetchImpl = (async (input: RequestInfo | URL) => {
      calls.push(String(input));
      return new Response("{}", { status: 200 });
    }) as typeof globalThis.fetch;
    const client = createHardenedClient({ fetch: fetchImpl, maxRetries: 0 });
    const hostile = JSON.parse('{"filters":[],"__proto__":{"polluted":true}}') as Record<
      string,
      never
    >;
    let error: unknown;
    try {
      await client.describeTags(hostile);
    } catch (err) {
      error = err;
    }
    expect(error).toBeInstanceOf(Error);
    expect(String(error)).toMatch(/prototype key/);
    expect(calls).toHaveLength(0);
  });
});
import { createHardenedClient } from "../src/hardened";

/**
 * Hostile red-team regression suite.
 *
 * Every test feeds an exploit through the public surface and asserts that the
 * attack is either refused outright or neutralised before it reaches the wire.
 * Hostile inputs are built with JSON.parse or `as unknown as T` so no type
 * suppression is needed.
 */
import { describe, expect, test } from "bun:test";
import { BudgetsApiError, BudgetsClient, createClient } from "../src/client";
import { appendQuery, resolveSameOrigin } from "../src/url";
import {
  MAX_PAYLOAD_BYTES,
  SingleFlight,
  assertPayloadSize,
  assertSafeHeader,
  assertSafePayload,
  redactSecrets,
} from "../src/security";
import { findTool } from "../src/mcp";

const BASE = "https://budgets.amazonaws.com";
const ACCOUNT = "123456789012";
const SECRET = "unit-test-signature-value-9f8e7d6c";

interface RecordedCall {
  url: string;
  headers: Headers;
}

function mockFetch(): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    calls.push({ url, headers: new Headers(init?.headers) });
    return new Response(JSON.stringify({}), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: impl as unknown as typeof globalThis.fetch, calls };
}

function failingFetch(status: number): typeof globalThis.fetch {
  const impl = async (): Promise<Response> =>
    new Response(JSON.stringify({ message: "denied" }), { status });
  return impl as unknown as typeof globalThis.fetch;
}

function globalPolluted(): boolean {
  return ({} as Record<string, unknown>).polluted !== undefined;
}

describe("redteam: SSRF and origin override", () => {
  test("absolute, protocol-relative and encoded host overrides are refused", () => {
    const client = createClient();
    const attempts = [
      "//evil.example.com/steal",
      "/\\evil.example.com/steal",
      "/%2f%2fevil.example.com/steal",
      "/%252f%252fevil.example.com/steal",
      "https://evil.example.com/steal",
      "/%5cevil.example.com/steal",
    ];
    for (const attempt of attempts) {
      expect(() => client.buildUrl(attempt)).toThrow(/foreign origin/);
    }
    expect(new URL(client.buildUrl("/DescribeBudgets")).origin).toBe(BASE);
  });

  test("userinfo smuggling cannot move the request off the configured origin", () => {
    const resolved = new URL(resolveSameOrigin(BASE, "/@evil.example.com/"));
    expect(resolved.origin).toBe(BASE);
    expect(resolved.username).toBe("");
    expect(resolved.host).toBe("budgets.amazonaws.com");
  });
});

describe("redteam: path traversal", () => {
  test("dot segments, encoded dots and encoded slashes are refused", () => {
    const client = createClient();
    const attempts = [
      "/../../etc/passwd",
      "/%2e%2e/%2e%2e/etc/passwd",
      "/%252e%252e/%252e%252e/admin",
      "/a/..%2f..%2fb",
      "/%2e%2e%5cadmin",
      "/./DescribeBudgets",
    ];
    for (const attempt of attempts) {
      expect(() => client.buildUrl(attempt)).toThrow();
    }
    expect(client.buildUrl("/DescribeBudgets")).toBe(`${BASE}/DescribeBudgets`);
  });

  test("control characters in a path are refused", () => {
    expect(() => resolveSameOrigin(BASE, "/Describe%00Budgets")).toThrow(/control characters/);
    expect(() => resolveSameOrigin(BASE, "/Describe\r\nBudgets")).toThrow(/control characters/);
  });
});

describe("redteam: prototype pollution", () => {
  test("polluting keys in query parameters are refused", () => {
    expect(() => appendQuery("/p", JSON.parse('{"__proto__":"1"}'))).toThrow(/forbidden/);
    expect(() => appendQuery("/p", JSON.parse('{"constructor":"1"}'))).toThrow(/forbidden/);
    expect(() => appendQuery("/p", JSON.parse('{"prototype":"1"}'))).toThrow(/forbidden/);
    expect(appendQuery("/p", { NextToken: "t1" })).toBe("/p?NextToken=t1");
  });

  test("polluting keys in JSON payloads are refused and never reach Object.prototype", () => {
    expect(() => assertSafePayload(JSON.parse('{"__proto__":{"polluted":true}}'))).toThrow(
      /forbidden key/
    );
    expect(() =>
      assertSafePayload(JSON.parse('{"a":{"constructor":{"prototype":{"x":1}}}}'))
    ).toThrow(/forbidden key/);
    expect(globalPolluted()).toBe(false);
  });

  test("MCP schemas never forward polluting keys to Object.prototype", () => {
    const tool = findTool("DescribeBudgets");
    const hostile = JSON.parse('{"AccountId":"123456789012","__proto__":{"polluted":true}}');
    let accepted: Record<string, unknown> | null = null;
    try {
      const parsed = tool?.inputSchema.safeParse(hostile);
      if (parsed?.success === true) {
        accepted = parsed.data as Record<string, unknown>;
      }
    } catch {
      accepted = null;
    }
    expect(globalPolluted()).toBe(false);
    expect(Object.getPrototypeOf(accepted ?? {})).toBe(Object.prototype);
    expect(accepted?.AccountId).toBe(ACCOUNT);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("header names and values with CR, LF or NUL are refused", () => {
    expect(() => assertSafeHeader("X-Trace", "abc\r\nX-Evil: 1")).toThrow(/control characters/);
    expect(() => assertSafeHeader("X-Trace", "abc\nX-Evil: 1")).toThrow(/control characters/);
    expect(() => assertSafeHeader("X-Trace", "abc\u0000")).toThrow(/control characters/);
    expect(() => assertSafeHeader("X Trace", "ok")).toThrow(/invalid header name/);
    expect(() => assertSafeHeader("X-Trace", "ok")).not.toThrow();
  });

  test("an injected header never reaches the transport as a split header", async () => {
    const { fetch, calls } = mockFetch();
    const client = new BudgetsClient({ fetch, maxRetries: 0 });
    let rejected = false;
    try {
      await client.describeBudgets(
        { AccountId: ACCOUNT },
        { headers: { "X-Trace": "abc\r\nX-Evil: 1" } }
      );
    } catch {
      rejected = true;
    }
    const sent = calls[0];
    expect(rejected || (sent?.headers.get("X-Evil") ?? null) === null).toBe(true);
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("oversized and deeply nested payloads are refused before serialisation", () => {
    expect(() => assertPayloadSize("x".repeat(MAX_PAYLOAD_BYTES))).not.toThrow();
    expect(() => assertPayloadSize("x".repeat(MAX_PAYLOAD_BYTES + 1))).toThrow(
      /maximum request size/
    );
    const root: Record<string, unknown> = {};
    let cursor = root;
    for (let i = 0; i < 200; i += 1) {
      const next: Record<string, unknown> = {};
      cursor.child = next;
      cursor = next;
    }
    expect(() => assertSafePayload(root)).toThrow(/nested too deeply/);
    const cyclic: Record<string, unknown> = {};
    cyclic.self = cyclic;
    expect(() => assertSafePayload(cyclic)).toThrow(/cycle/);
  });

  test("pathological strings are rejected by the schemas in linear time", () => {
    const tool = findTool("DescribeBudget");
    const started = Date.now();
    const oversizedName = tool?.inputSchema.safeParse({
      AccountId: ACCOUNT,
      BudgetName: "a".repeat(200_000),
    });
    const oversizedAccount = tool?.inputSchema.safeParse({
      AccountId: "1".repeat(200_000),
      BudgetName: "monthly",
    });
    const quasiReDoS = tool?.inputSchema.safeParse({
      AccountId: ACCOUNT,
      BudgetName: "a:".repeat(40),
    });
    const elapsed = Date.now() - started;
    expect(oversizedName?.success).toBe(false);
    expect(oversizedAccount?.success).toBe(false);
    expect(quasiReDoS?.success).toBe(false);
    expect(elapsed).toBeLessThan(1000);
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("API errors never echo the Authorization header", async () => {
    const client = new BudgetsClient({
      fetch: failingFetch(403),
      headers: { Authorization: SECRET },
      maxRetries: 0,
    });
    let caught: unknown;
    try {
      await client.deleteBudget({ AccountId: ACCOUNT, BudgetName: "monthly" });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(BudgetsApiError);
    const message = caught instanceof Error ? caught.message : String(caught);
    expect(message).not.toContain(SECRET);
    expect(message).toContain("403");
  });

  test("credential shapes are redacted from log-bound text", () => {
    const redacted = redactSecrets(`auth=${SECRET} bearer=Bearer abc.def.ghi`, [SECRET]);
    expect(redacted).not.toContain(SECRET);
    expect(redacted).not.toContain("abc.def.ghi");
    expect(redacted).toContain("[redacted]");
  });

  test("concurrent refreshes collapse into one execution", async () => {
    const flight = new SingleFlight<string>();
    let starts = 0;
    const task = async (): Promise<string> => {
      starts += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return "token-1";
    };
    const results = await Promise.all([
      flight.run(task),
      flight.run(task),
      flight.run(task),
      flight.run(task),
    ]);
    expect(starts).toBe(1);
    expect(flight.executions).toBe(1);
    expect(new Set(results)).toEqual(new Set(["token-1"]));
  });

  test("a failed refresh is shared but does not poison later attempts", async () => {
    const flight = new SingleFlight<string>();
    const failing = async (): Promise<string> => {
      throw new Error("refresh failed");
    };
    await expect(flight.run(failing)).rejects.toThrow(/refresh failed/);
    expect(await flight.run(async () => "token-2")).toBe("token-2");
    expect(flight.executions).toBe(2);
  });
});

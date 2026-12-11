import { describe, expect, test } from "bun:test";
import { WellArchitectedApiError, WellArchitectedClient, createClient, type JsonObject } from "../src/client";
import {
  UnsafeInputError,
  assertBoundedValue,
  assertSafeHeader,
  createTokenRefresher,
  redactBody,
  redactSecrets,
} from "../src/security";
import { encodePathParam, fillPath, isUnsafePathSegment, resolveSameOrigin } from "../src/url";
import { callTool, findTool } from "../src/mcp";

const BASE = "https://wellarchitected.us-east-1.amazonaws.com";
const WORKLOAD_ID = "0123456789abcdef0123456789abcdef";
const LEAKED_TOKEN = "Bearer eyJhbGciOiJIUzI1NiJ9.secret-payload.signature";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(responder: (call: RecordedCall) => Response): {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
} {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const call: RecordedCall = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(call);
    return responder(call);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

function deepPayload(depth: number): unknown {
  let value: unknown = "leaf";
  for (let index = 0; index < depth; index += 1) {
    value = { nested: value };
  }
  return value;
}

describe("redteam: SSRF and origin override", () => {
  test("rejects protocol-relative, absolute and backslash origin overrides", () => {
    expect(() => resolveSameOrigin(BASE, "//attacker.example.com/x")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "/\\attacker.example.com/x")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "https://attacker.example.com/x")).not.toThrow();
    const escaped = new URL(resolveSameOrigin(BASE, "https://attacker.example.com/x"));
    expect(escaped.origin).toBe(BASE);
  });

  test("a hostile baseUrl path parameter cannot leave the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//169.254.169.254/latest/meta-data")).toThrow(/foreign origin/);
    expect(client.buildUrl("/lenses")).toBe(`${BASE}/lenses`);
  });
});

describe("redteam: path traversal", () => {
  test("raw, encoded and double-encoded traversal are refused in path parameters", () => {
    const payloads = ["../../etc/passwd", "..%2f..%2fetc", "%2e%2e%2f%2e%2e", "%252e%252e%252f", "a/../b", "..\\win"];
    for (const payload of payloads) {
      expect(isUnsafePathSegment(payload)).toBe(true);
      expect(() => encodePathParam(payload)).toThrow(/Unsafe path parameter/);
    }
  });

  test("client methods refuse a traversal-bearing WorkloadId before any request is sent", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new WellArchitectedClient({ fetch });
    await expect(client.getWorkload({ WorkloadId: "../../admin" })).rejects.toThrow(/Unsafe path parameter/);
    expect(calls).toHaveLength(0);
  });

  test("encoded slashes stay inside a single path segment", () => {
    expect(fillPath("/workloads/{WorkloadId}", { WorkloadId: "a/b" })).toBe("/workloads/a%2Fb");
  });
});

describe("redteam: prototype pollution", () => {
  test("__proto__ and constructor.prototype keys are rejected in request bodies", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new WellArchitectedClient({ fetch });
    const polluted = JSON.parse('{"__proto__":{"polluted":true}}') as JsonObject;
    await expect(client.createWorkload(polluted as never)).rejects.toThrow(/Forbidden object key/);
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("nested constructor.prototype payloads are rejected", () => {
    const payload = JSON.parse('{"a":{"constructor":{"prototype":{"x":1}}}}') as unknown;
    expect(() => assertBoundedValue(payload)).toThrow(UnsafeInputError);
    expect(() => assertBoundedValue({ safe: [1, "two"] })).not.toThrow();
  });

  test("MCP tool input with __proto__ never reaches the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new WellArchitectedClient({ fetch });
    const hostile = JSON.parse('{"WorkloadId":"0123456789abcdef0123456789abcdef","__proto__":{"x":1}}') as JsonObject;
    await expect(callTool("GetWorkload", hostile, client)).rejects.toThrow(/Forbidden object key/);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("header values carrying CRLF or NUL are refused", () => {
    expect(() => assertSafeHeader("X-Custom", "value\r\nX-Injected: 1")).toThrow(UnsafeInputError);
    expect(() => assertSafeHeader("X-Custom", "value\nX-Injected: 1")).toThrow(UnsafeInputError);
    expect(() => assertSafeHeader("X-Custom", "value\0")).toThrow(UnsafeInputError);
    expect(() => assertSafeHeader("Bad Name", "ok")).toThrow(/Unsafe header name/);
    expect(() => assertSafeHeader("X-Custom", "ok")).not.toThrow();
  });

  test("the transport refuses CRLF in per-call headers before fetching", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new WellArchitectedClient({ fetch });
    await expect(
      client.getLens({ LensAlias: "serverless" }, { headers: { "X-Evil": "a\r\nX-Injected: 1" } })
    ).rejects.toThrow(UnsafeInputError);
    expect(calls).toHaveLength(0);
  });

  test("query values are percent-encoded so CRLF cannot split the request line", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new WellArchitectedClient({ fetch });
    await client.listLenses({ LensName: "a\r\nX-Injected: 1" });
    const call = calls[0];
    if (call === undefined) throw new Error("no call recorded");
    expect(call.url).not.toContain("\r");
    expect(call.url).not.toContain("\n");
    expect(call.url).toContain("a%0D%0AX-Injected%3A+1");
  });
});

describe("redteam: ReDoS and denial of service", () => {
  test("deeply nested payloads are rejected without exhausting the stack", () => {
    expect(() => assertBoundedValue(deepPayload(5000))).toThrow(/maximum nesting depth/);
    expect(() => assertBoundedValue(deepPayload(4))).not.toThrow();
  });

  test("oversized strings and node counts are rejected", () => {
    expect(() => assertBoundedValue("x".repeat(2_000_000))).toThrow(/maximum length/);
    const wide = Array.from({ length: 30_000 }, (_item, index) => index);
    expect(() => assertBoundedValue(wide)).toThrow(/maximum node count/);
  });

  test("MCP schemas stay linear on adversarial long inputs", () => {
    const tool = findTool("ListLenses");
    if (tool === undefined) throw new Error("ListLenses tool missing");
    const started = Date.now();
    const evil = `${"a".repeat(50_000)}!`;
    expect(tool.inputSchema.safeParse({ LensName: evil }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ LensName: "serverless" }).success).toBe(true);
    expect(Date.now() - started).toBeLessThan(1000);
  });

  test("MCP handler refuses an over-deep payload before schema parsing", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new WellArchitectedClient({ fetch });
    const hostile = JSON.parse(JSON.stringify({ WorkloadId: WORKLOAD_ID, extra: deepPayload(2000) })) as JsonObject;
    await expect(callTool("GetWorkload", hostile, client)).rejects.toThrow(/maximum nesting depth/);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("API errors never expose the token from the response body", async () => {
    const { fetch } = mockFetch(() =>
      json({ __type: "AccessDeniedException", message: `denied for ${LEAKED_TOKEN}`, Authorization: LEAKED_TOKEN }, 403)
    );
    const client = new WellArchitectedClient({ fetch });
    let caught: unknown;
    try {
      await client.getLens({ LensAlias: "serverless" });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(WellArchitectedApiError);
    const apiError = caught as WellArchitectedApiError;
    const serialised = `${apiError.message} ${JSON.stringify(apiError.body)}`;
    expect(serialised).not.toContain("secret-payload");
    expect((apiError.body as JsonObject).Authorization).toBe("[REDACTED]");
  });

  test("redaction removes bearer tokens and AWS access key ids from text", () => {
    const text = `auth ${LEAKED_TOKEN} key AKIAIOSFODNN7EXAMPLE`;
    const clean = redactSecrets(text);
    expect(clean).not.toContain("secret-payload");
    expect(clean).not.toContain("AKIAIOSFODNN7EXAMPLE");
    expect(redactBody({ nested: { sessionToken: "abc", keep: "yes" } })).toEqual({
      nested: { sessionToken: "[REDACTED]", keep: "yes" },
    });
  });

  test("concurrent refreshes coalesce into a single in-flight attempt", async () => {
    let attempts = 0;
    let release: (value: string) => void = () => undefined;
    const refresher = createTokenRefresher(
      () =>
        new Promise<string>((resolve) => {
          attempts += 1;
          release = resolve;
        })
    );
    const waiting = Promise.all([refresher.get(), refresher.get(), refresher.get()]);
    expect(attempts).toBe(1);
    release("fresh-token");
    expect(await waiting).toEqual(["fresh-token", "fresh-token", "fresh-token"]);
    expect(refresher.refreshCount()).toBe(1);
    expect(await refresher.get()).toBe("fresh-token");
    refresher.invalidate();
    const again = refresher.get();
    release("second-token");
    expect(await again).toBe("second-token");
    expect(attempts).toBe(2);
  });

  test("a failed refresh never leaks the provider error and is retried later", async () => {
    let fail = true;
    const refresher = createTokenRefresher(() =>
      fail ? Promise.reject(new Error(`refresh denied ${LEAKED_TOKEN}`)) : Promise.resolve("good-token")
    );
    await expect(refresher.get()).rejects.toThrow(/^Token refresh failed$/);
    fail = false;
    expect(await refresher.get()).toBe("good-token");
  });
});

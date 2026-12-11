import { describe, expect, test } from "bun:test";
import {
  FinSpaceApiError,
  FinSpaceClient,
  createClient,
  type JsonObject,
} from "../src/client";
import {
  assertJsonDepth,
  parseJsonBounded,
  redactSecrets,
  safeJsonStringify,
  sanitizeInput,
} from "../src/security";
import {
  appendQuery,
  assertSafeHeader,
  encodePathParam,
  fillPath,
  isUnsafeKey,
  resolveSameOrigin,
  safeAssign,
} from "../src/url";

const BASE = "https://finspace.us-east-1.amazonaws.com";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (call: RecordedCall) => Response | Promise<Response>;

function mockFetch(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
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
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function callAt(calls: RecordedCall[], index: number): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}

describe("redteam: SSRF and origin override", () => {
  test("refuses protocol-relative, backslash and credential-smuggled paths", () => {
    expect(() => resolveSameOrigin(BASE, "//attacker.example.com/steal")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "/\\attacker.example.com/steal")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "/\r\nHost: attacker.example.com")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin("https://user:pw@finspace.us-east-1.amazonaws.com", "/x")).toThrow(
      /embedded credentials/
    );
    expect(() => resolveSameOrigin("file:///etc/passwd", "/x")).toThrow(/unsupported protocol/);
    expect(resolveSameOrigin(BASE, "/environment/env1")).toBe(`${BASE}/environment/env1`);
  });

  test("a host-override path parameter cannot redirect the request", async () => {
    const { fetch, calls } = mockFetch(() => json({ environment: {} }));
    const client = new FinSpaceClient({ fetch });

    await client.getEnvironment({ environmentId: "env1" });
    expect(new URL(callAt(calls, 0).url).origin).toBe(BASE);

    await expect(
      client.getEnvironment({ environmentId: "..%2F..%2F%2Fattacker.example.com" })
    ).rejects.toThrow(/Unsafe path parameter/);
    expect(calls).toHaveLength(1);
  });
});

describe("redteam: path traversal", () => {
  test("rejects plain, encoded and mixed dot-segment payloads", () => {
    for (const payload of [
      "../../etc/passwd",
      "..%2f..%2fetc",
      "%2e%2e/%2e%2e/etc",
      "a/../../b",
      "..\\..\\windows",
      "env1/../admin",
      "db%2F..%2Fadmin",
      ".",
      "..",
    ]) {
      expect(() => encodePathParam(payload)).toThrow(/Unsafe path parameter|backslashes/);
    }
    expect(encodePathParam("env1")).toBe("env1");
    expect(encodePathParam("arn:aws:finspace:us-east-1:1:kxEnvironment/e")).toBe(
      "arn%3Aaws%3Afinspace%3Aus-east-1%3A1%3AkxEnvironment%2Fe"
    );
  });

  test("encoded slashes stay inside a single path segment", async () => {
    const { fetch, calls } = mockFetch(() => json({ databaseName: "db" }));
    const client = new FinSpaceClient({ fetch });

    await client.getKxDatabase({ environmentId: "env1", databaseName: "db%2Fsub" });

    const url = new URL(callAt(calls, 0).url);
    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe("/kx/environments/env1/databases/db%252Fsub");
    const segments = url.pathname.split("/").filter(Boolean);
    expect(segments).toHaveLength(5);
    expect(segments[4]).toBe("db%252Fsub");
  });
});

describe("redteam: prototype pollution", () => {
  test("unsafe keys are recognised and never assigned", () => {
    expect(isUnsafeKey("__proto__")).toBe(true);
    expect(isUnsafeKey("constructor")).toBe(true);
    expect(isUnsafeKey("prototype")).toBe(true);
    expect(isUnsafeKey("environmentId")).toBe(false);

    const target: Record<string, unknown> = {};
    safeAssign(target, "__proto__", { polluted: true });
    safeAssign(target, "constructor", { polluted: true });
    safeAssign(target, "safe", 1);

    expect(target.safe).toBe(1);
    expect(({} as JsonObject).polluted).toBeUndefined();
    expect(Object.getPrototypeOf(target)).toBe(Object.prototype);
  });

  test("polluting query keys and body fields are dropped on the wire", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new FinSpaceClient({ fetch });

    const query = JSON.parse('{"__proto__":{"x":1},"maxResults":5}') as Record<string, unknown>;
    await client.listEnvironments(query as { maxResults?: number });

    const call = callAt(calls, 0);
    const url = new URL(call.url);
    expect(url.searchParams.get("maxResults")).toBe("5");
    expect(url.search).not.toContain("__proto__");
    expect(({} as JsonObject).x).toBeUndefined();
  });

  test("sanitizeInput strips nested prototype keys while preserving data", () => {
    const hostile = JSON.parse(
      '{"environmentId":"env1","__proto__":{"polluted":true},"nested":{"constructor":{"prototype":{"polluted":true}},"keep":"yes"}}'
    ) as JsonObject;

    const clean = sanitizeInput(hostile) as JsonObject;
    expect(clean.environmentId).toBe("env1");
    expect(Object.prototype.hasOwnProperty.call(clean, "__proto__")).toBe(false);
    expect((clean.nested as JsonObject).keep).toBe("yes");
    expect(({} as JsonObject).polluted).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("header names and values are validated before use", () => {
    expect(() => assertSafeHeader("X-Trace", "ok")).not.toThrow();
    expect(() => assertSafeHeader("X-Evil\r\nX-Injected", "v")).toThrow(/Unsafe header name/);
    expect(() => assertSafeHeader("X-Trace", "v\r\nX-Injected: 1")).toThrow(/Unsafe header value/);
    expect(() => assertSafeHeader("__proto__", "v")).toThrow(/prototype keys/);
    expect(() => assertSafeHeader("", "v")).toThrow(/Unsafe header name/);
  });

  test("a CRLF credential cannot be injected through client or per-call headers", async () => {
    const { fetch, calls } = mockFetch(() => json({}));

    expect(
      () =>
        new FinSpaceClient({
          fetch,
          headers: { Authorization: "Bearer abc\r\nX-Admin: true" },
        })
    ).toThrow(/Unsafe header value/);

    const client = new FinSpaceClient({ fetch });
    await expect(
      client.listEnvironments({}, { headers: { "X-Trace": "a\nb" } })
    ).rejects.toThrow(/Unsafe header value/);
    expect(calls).toHaveLength(0);
  });

  test("query values with CRLF stay percent-encoded data", () => {
    const url = appendQuery("/environment", { nextToken: "a\r\nX-Injected: 1" });
    expect(url).toBe("/environment?nextToken=a%0D%0AX-Injected%3A+1");
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
  });
});

describe("redteam: ReDoS, oversized payloads and deep nesting", () => {
  test("deeply nested JSON is rejected without exhausting the stack", () => {
    let deep: unknown = "leaf";
    for (let i = 0; i < 5_000; i += 1) {
      deep = { nested: deep };
    }
    expect(() => assertJsonDepth(deep, 64)).toThrow(/maximum depth/);
    expect(() => parseJsonBounded(JSON.stringify(deep), { maxBytes: 1_000_000, maxDepth: 64 })).toThrow(
      /maximum depth/
    );
    expect(() => safeJsonStringify(deep, 32)).toThrow(/maximum depth/);
  });

  test("oversized bodies are refused, malformed JSON is returned verbatim", () => {
    const limits = { maxBytes: 64, maxDepth: 4 };
    expect(() => parseJsonBounded("x".repeat(65), limits)).toThrow(/exceeds the maximum/);
    expect(parseJsonBounded("{not json", limits)).toBe("{not json");
    expect(parseJsonBounded("", limits)).toBeUndefined();
    expect(parseJsonBounded('{"a":{"b":{"c":1}}}', limits)).toEqual({ a: { b: { c: 1 } } });
  });

  test("a prototype-polluting response body is rejected", () => {
    expect(() => parseJsonBounded('{"__proto__":{"polluted":true}}', { maxBytes: 1024, maxDepth: 8 })).toThrow(
      /prototype-polluting key/
    );
  });

  test("oversized responses fail closed instead of being parsed", async () => {
    const { fetch } = mockFetch(
      () => new Response(JSON.stringify({ pad: "y".repeat(200) }), { status: 200 })
    );
    const client = new FinSpaceClient({ fetch, jsonLimits: { maxBytes: 32 }, maxRetries: 0 });

    await expect(client.listEnvironments()).rejects.toThrow(/exceeds the maximum/);
  });

  test("the schema regexes stay linear on adversarial input", () => {
    const hostile = `${"a-".repeat(20_000)}!`;
    const start = Date.now();
    expect(/^[a-zA-Z0-9][a-zA-Z0-9-_]*[a-zA-Z0-9]$/.test(hostile)).toBe(false);
    expect(/^[a-zA-Z0-9. ]{1,1000}$/.test(hostile)).toBe(false);
    expect(Date.now() - start).toBeLessThan(500);
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("credentials are redacted from diagnostics", () => {
    expect(redactSecrets("Authorization: Bearer sk_live_abcdef123456789")).not.toContain(
      "sk_live_abcdef123456789"
    );
    expect(redactSecrets("token=super-secret-value")).toContain("<redacted>");
    expect(redactSecrets("password: hunter2hunter2")).not.toContain("hunter2hunter2");

    const err = new FinSpaceApiError("failed with access_token=abcdef123456", 401, undefined);
    expect(err.message).not.toContain("abcdef123456");
    expect(err.status).toBe(401);
  });

  test("concurrent 401s share exactly one credential refresh", async () => {
    let refreshes = 0;
    let generation = 0;
    const { fetch, calls } = mockFetch(() => {
      if (generation === 0) {
        return json({ message: "expired" }, 401);
      }
      return json({ environments: [] });
    });
    const client = new FinSpaceClient({
      fetch,
      maxRetries: 2,
      headers: { Authorization: "Bearer stale-token-value" },
      refreshCredentials: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        generation = 1;
        return { Authorization: "Bearer fresh-token-value" };
      },
    });

    const results = await Promise.all([
      client.listEnvironments(),
      client.listEnvironments(),
      client.listEnvironments(),
      client.listEnvironments(),
    ]);

    expect(results).toHaveLength(4);
    expect(refreshes).toBe(1);
    const last = callAt(calls, calls.length - 1);
    expect(last.headers.get("Authorization")).toBe("Bearer fresh-token-value");
  });

  test("a rejected refresh surfaces an error without leaking the token", async () => {
    const { fetch } = mockFetch(() => json({ message: "denied" }, 403));
    const client = new FinSpaceClient({
      fetch,
      maxRetries: 0,
      headers: { Authorization: "Bearer leaked-token-value" },
      refreshCredentials: async () => {
        throw new Error("refresh failed for Bearer leaked-token-value");
      },
    });

    let caught: unknown;
    try {
      await client.listEnvironments();
    } catch (err) {
      caught = err;
    }
    expect(caught).toBeInstanceOf(Error);
    expect((caught as Error).message).not.toContain("leaked-token-value");
  });

  test("every endpoint template still resolves onto the service origin", () => {
    const client = createClient();
    expect(client.buildUrl("/kx/environments")).toBe(`${BASE}/kx/environments`);
    expect(fillPath("/tags/{resourceArn}", { resourceArn: "arn:aws:finspace:us-east-1:1:environment/e" })).toBe(
      "/tags/arn%3Aaws%3Afinspace%3Aus-east-1%3A1%3Aenvironment%2Fe"
    );
  });
});

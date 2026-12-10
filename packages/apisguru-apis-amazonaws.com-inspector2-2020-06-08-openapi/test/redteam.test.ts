/**
 * Hostile red-team regression suite.
 *
 * Each block pins one exploit class: SSRF/origin override, path traversal,
 * prototype pollution, CRLF/header injection, ReDoS & payload exhaustion, and
 * credential leakage across concurrent requests.
 */
import { describe, expect, test } from "bun:test";
import {
  Inspector2ApiError,
  Inspector2Client,
  createClient,
  type JsonObject,
} from "../src/client";
import {
  MAX_INPUT_DEPTH,
  assertSafeBaseUrl,
  assertSafeHeader,
  assertSafeInput,
  measureDepth,
  redactSecrets,
  sanitizeJson,
} from "../src/security";
import { appendQuery, encodePathParam, fillPath, resolveSameOrigin } from "../src/url";
import { callTool, findTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(responder: (call: RecordedCall) => Response | Promise<Response>): {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
} {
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

function nested(depth: number): Record<string, unknown> {
  const root: Record<string, unknown> = {};
  let cursor = root;
  for (let i = 0; i < depth; i += 1) {
    const child: Record<string, unknown> = {};
    cursor.child = child;
    cursor = child;
  }
  return root;
}

const BASE = "https://inspector2.us-east-1.amazonaws.com";

/** True when the hostile path either resolves onto BASE or is refused outright. */
function neutralized(client: Inspector2Client, hostile: string): boolean {
  try {
    return new URL(client.buildUrl(hostile)).origin === BASE;
  } catch (error) {
    return error instanceof Error && /foreign origin|control characters/.test(error.message);
  }
}

describe("redteam: SSRF and origin override", () => {
  test("base URL rejects non-HTTP protocols and embedded credentials", () => {
    expect(() => assertSafeBaseUrl("file:///etc/passwd")).toThrow(/Unsupported base URL protocol/);
    expect(() => assertSafeBaseUrl("javascript:alert(1)")).toThrow(/Unsupported base URL protocol/);
    expect(() => assertSafeBaseUrl("https://user:pass@inspector2.us-east-1.amazonaws.com")).toThrow(
      /must not embed credentials/
    );
    expect(() => new Inspector2Client({ baseUrl: "gopher://evil.example.com" })).toThrow();
  });

  test("absolute and protocol-relative paths cannot escape the service origin", () => {
    const client = createClient();
    for (const hostile of [
      "//evil.example.com/steal",
      "/\\evil.example.com/steal",
      "/tags/http://evil.example.com",
      "/findings/list?nextToken=https://evil.example.com",
      "/%2f%2fevil.example.com",
    ]) {
      expect(neutralized(client, hostile)).toBe(true);
    }
  });

  test("resolveSameOrigin refuses backslash and control-character smuggling", () => {
    expect(() => resolveSameOrigin(BASE, "//evil.example.com")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "/x\\@evil.example.com")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "/x\r\nHost: evil.example.com")).toThrow(
      /control characters/
    );
  });
});

describe("redteam: path traversal in path parameters", () => {
  test("plain and encoded traversal payloads are rejected", () => {
    for (const hostile of [
      "../admin",
      "..%2fadmin",
      "%2e%2e%2fadmin",
      "%2E%2E%5Cadmin",
      "arn/../../admin",
      "a%00b",
    ]) {
      expect(() => encodePathParam(hostile)).toThrow(/Unsafe/);
    }
  });

  test("double-encoded traversal is caught after repeated decoding", () => {
    expect(() => encodePathParam("%252e%252e%252fadmin")).toThrow(/Unsafe/);
    expect(() => encodePathParam("%25252e%25252e%25252fadmin")).toThrow(/Unsafe/);
  });

  test("a traversal ARN is refused before any request is sent", async () => {
    const { fetch, calls } = mockFetch(() => json({ tags: {} }));
    const client = new Inspector2Client({ fetch });
    await expect(
      client.listTagsForResource({ resourceArn: "arn:aws:x/../../admin" })
    ).rejects.toThrow(/Unsafe path parameter/);
    expect(calls).toHaveLength(0);
    expect(fillPath("/tags/{resourceArn}", { resourceArn: "safe-arn" })).toBe("/tags/safe-arn");
  });
});

describe("redteam: prototype pollution", () => {
  test("polluting keys are stripped from JSON before it reaches the wire", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new Inspector2Client({ fetch });
    const hostile = JSON.parse('{"accountId":"123456789012","__proto__":{"isAdmin":true}}') as {
      accountId: string;
    };

    await client.getMember(hostile);

    const sent = callAt(calls, 0).body ?? "{}";
    expect(sent).not.toContain("__proto__");
    expect(sent).toBe('{"accountId":"123456789012"}');
    expect(({} as Record<string, unknown>).isAdmin).toBeUndefined();
  });

  test("sanitizeJson drops nested pollution keys and preserves data", () => {
    const hostile = JSON.parse(
      '{"a":1,"__proto__":{"polluted":true},"list":[{"constructor":{"prototype":{"x":1}},"keep":"v"}]}'
    ) as Record<string, unknown>;
    const clean = sanitizeJson(hostile) as Record<string, unknown>;
    expect(Object.keys(clean)).toEqual(["a", "list"]);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect((clean.list as Array<Record<string, unknown>>)[0]?.keep).toBe("v");
  });

  test("pollution keys in query parameters are ignored", () => {
    const params = JSON.parse('{"__proto__":"x","constructor":"y","maxResults":5}') as Record<
      string,
      string | number
    >;
    expect(appendQuery("/findings/list", params)).toBe("/findings/list?maxResults=5");
  });

  test("tag maps carrying pollution keys fail Zod validation", () => {
    const schema = findTool("TagResource")?.inputSchema;
    const hostile = JSON.parse('{"resourceArn":"arn:x","tags":{"__proto__":"x"}}');
    const nestedHostile = JSON.parse('{"resourceArn":"arn:x","tags":{"ok":"v","constructor":"y"}}');
    expect(schema?.safeParse(hostile).success).toBe(false);
    expect(schema?.safeParse(nestedHostile).success).toBe(false);
    expect(schema?.safeParse({ resourceArn: "arn:x", tags: { env: "prod" } }).success).toBe(true);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("header names and values are validated", () => {
    expect(() => assertSafeHeader("X-Ok", "fine")).not.toThrow();
    expect(() => assertSafeHeader("X-Bad\r\nInjected", "v")).toThrow(/Invalid header name/);
    expect(() => assertSafeHeader("X-Bad", "v\r\nInjected: 1")).toThrow(/control characters/);
    expect(() => assertSafeHeader("Host", "evil.example.com")).toThrow(/restricted header/);
    expect(() => assertSafeHeader("Content-Length", "0")).toThrow(/restricted header/);
  });

  test("constructor and per-call headers cannot inject request lines", async () => {
    expect(
      () => new Inspector2Client({ headers: { Authorization: "Bearer x\r\nX-Evil: 1" } })
    ).toThrow(/control characters/);
    expect(() => new Inspector2Client({ headers: { Host: "evil.example.com" } })).toThrow(
      /restricted header/
    );

    const { fetch, calls } = mockFetch(() => json({}));
    const client = new Inspector2Client({ fetch, maxRetries: 0 });
    await expect(client.getConfiguration({ headers: { "X-Trace": "a\nb" } })).rejects.toThrow(
      /control characters/
    );
    expect(calls).toHaveLength(0);
  });

  test("query values are encoded so CRLF never reaches the request line", () => {
    const client = createClient();
    const url = client.buildUrl("/tags/x", { tagKeys: ["a\r\nHost: evil.example.com"] });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
    expect(new URL(url).origin).toBe(BASE);
  });
});

describe("redteam: ReDoS and payload exhaustion", () => {
  test("deeply nested input is rejected without a stack overflow", () => {
    let deep: unknown = 1;
    for (let i = 0; i < 10_000; i += 1) {
      deep = [deep];
    }
    expect(measureDepth(deep)).toBeGreaterThan(MAX_INPUT_DEPTH);
    expect(() => assertSafeInput(deep)).toThrow(/maximum depth/);
    expect(() => sanitizeJson(deep)).toThrow(/maximum depth/);
    expect(measureDepth({ a: { b: { c: 1 } } })).toBe(3);
  });

  test("oversized payloads are rejected before serialization", () => {
    expect(() => assertSafeInput({ blob: "x".repeat(2_000_000) })).toThrow(/maximum size/);
    expect(() => assertSafeInput({ blob: "x".repeat(10) })).not.toThrow();
  });

  test("MCP schemas bound string length, array size and structure", () => {
    const listMembers = findTool("ListMembers")?.inputSchema;
    expect(listMembers?.safeParse({ nextToken: "x".repeat(5000) }).success).toBe(false);
    expect(listMembers?.safeParse({ nextToken: "short" }).success).toBe(true);

    const batch = findTool("BatchGetCodeSnippet")?.inputSchema;
    const tooMany = { findingArns: Array.from({ length: 500 }, (_v, i) => `arn:aws:f/${i}`) };
    expect(batch?.safeParse(tooMany).success).toBe(false);

    const createFilter = findTool("CreateFilter")?.inputSchema;
    const wideCriteria = {
      action: "NONE",
      name: "n",
      filterCriteria: {
        awsAccountId: Array.from({ length: 500 }, () => ({ comparison: "EQUALS", value: "v" })),
      },
    };
    expect(createFilter?.safeParse(wideCriteria).success).toBe(false);
  });

  test("long adversarial strings are matched in linear time", () => {
    const started = Date.now();
    expect(
      findTool("GetMember")?.inputSchema.safeParse({ accountId: "1".repeat(1_000_000) }).success
    ).toBe(false);
    expect(
      findTool("GetSbomExport")?.inputSchema.safeParse({ reportId: "a".repeat(1_000_000) }).success
    ).toBe(false);
    expect(Date.now() - started).toBeLessThan(1000);
  });

  test("callTool refuses hostile payloads before invoking the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new Inspector2Client({ fetch });
    await expect(
      callTool("ListMembers", nested(MAX_INPUT_DEPTH + 5) as JsonObject, client)
    ).rejects.toThrow(/maximum depth/);
    await expect(callTool("ListMembers", { nextToken: "x".repeat(5000) }, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: credential leakage and concurrent auth", () => {
  test("secrets are redacted from diagnostics", () => {
    expect(redactSecrets("Authorization: Bearer abc.def.ghi")).toContain("[REDACTED]");
    expect(redactSecrets("Authorization: Bearer abc.def.ghi")).not.toContain("abc.def.ghi");
    expect(redactSecrets("key AKIAABCDEFGHIJKLMNOP")).toBe("key [REDACTED]");
    expect(redactSecrets("x-amz-security-token: TOPSECRET")).not.toContain("TOPSECRET");
    expect(redactSecrets("a\r\nb")).toBe("a b");
  });

  test("transport errors never echo the credential they were given", async () => {
    const { fetch } = mockFetch(() => {
      throw new Error("Authorization: Bearer super.secret.value");
    });
    const client = new Inspector2Client({ fetch, maxRetries: 0 });

    const error = await client.getConfiguration().catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(Error);
    const message = (error as Error).message;
    expect(message).toContain("[REDACTED]");
    expect(message).not.toContain("super.secret.value");
  });

  test("API error messages stay free of the response body", async () => {
    const { fetch } = mockFetch(() =>
      json({ __type: "AccessDeniedException", message: "Bearer leaked.token" }, 403)
    );
    const client = new Inspector2Client({ fetch, maxRetries: 0 });

    const error = await client.getConfiguration().catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(Inspector2ApiError);
    expect((error as Inspector2ApiError).message).toBe("HTTP 403 for GetConfiguration");
    expect((error as Inspector2ApiError).message).not.toContain("leaked.token");
  });

  test("concurrent requests keep per-request auth headers isolated", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new Inspector2Client({ fetch });

    await Promise.all([
      client.getConfiguration({ headers: { Authorization: "Bearer first" } }),
      client.getConfiguration({ headers: { Authorization: "Bearer second" } }),
      client.getConfiguration(),
    ]);

    expect(callAt(calls, 0).headers.get("Authorization")).toBe("Bearer first");
    expect(callAt(calls, 1).headers.get("Authorization")).toBe("Bearer second");
    expect(callAt(calls, 2).headers.get("Authorization")).toBeNull();
  });

  test("mutating the config object after construction cannot rotate a client's credentials", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const headers: Record<string, string> = { Authorization: "Bearer original" };
    const client = new Inspector2Client({ fetch, headers });

    headers.Authorization = "Bearer attacker";
    await client.getConfiguration();

    expect(callAt(calls, 0).headers.get("Authorization")).toBe("Bearer original");
  });

  test("a failing concurrent call does not corrupt the shared client", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      return attempt === 1 ? json({ message: "boom" }, 500) : json({ ok: true });
    });
    const client = new Inspector2Client({ fetch, maxRetries: 0 });

    const results = await Promise.allSettled([
      client.getConfiguration({ headers: { Authorization: "Bearer a" } }),
      client.getConfiguration({ headers: { Authorization: "Bearer b" } }),
    ]);

    expect(results[0]?.status).toBe("rejected");
    expect(results[1]?.status).toBe("fulfilled");
    expect(callAt(calls, 1).headers.get("Authorization")).toBe("Bearer b");
  });
});

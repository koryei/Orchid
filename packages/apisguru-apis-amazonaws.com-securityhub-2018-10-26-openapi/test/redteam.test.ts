import { describe, expect, test } from "bun:test";
import { TokenCache, TokenRefreshError } from "../src/auth";
import {
  DEFAULT_BASE_URL,
  SecurityHubApiError,
  SecurityHubClient,
  appendQuery,
  createClient,
  expandPath,
  resolveSameOrigin,
  type JsonObject,
} from "../src/client";
import { REDACTED, assertSafePayload, sanitizeJson } from "../src/guards";
import { findTool, callTool } from "../src/mcp";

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

const BASE = "https://securityhub.us-east-1.amazonaws.com";
const HUB_ARN = "arn:aws:securityhub:us-east-1:123456789012:hub/default";
const INSIGHT_ARN = "arn:aws:securityhub:us-east-1:123456789012:insight/123456789012/custom/abc";

function deepObject(depth: number): Record<string, unknown> {
  const root: Record<string, unknown> = {};
  let cursor = root;
  for (let index = 0; index < depth; index += 1) {
    const next: Record<string, unknown> = {};
    cursor[`level${index}`] = next;
    cursor = next;
  }
  return root;
}

/** Captures a rejection so its message can be inspected without `any`. */
async function rejection(pending: Promise<unknown>): Promise<Error> {
  try {
    await pending;
  } catch (error) {
    return error instanceof Error ? error : new Error(String(error));
  }
  throw new Error("expected the promise to reject");
}

/** Captures a synchronous throw (argument validation happens before any promise). */
function syncError(run: () => unknown): Error {
  try {
    run();
  } catch (error) {
    return error instanceof Error ? error : new Error(String(error));
  }
  throw new Error("expected the call to throw");
}

describe("red team: SSRF and origin override", () => {
  test("refuses protocol-relative, absolute and backslash origin overrides", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/steal")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/steal")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("https://evil.example.com/steal")).toThrow(/absolute URL/);
    expect(() => client.buildUrl("http://169.254.169.254/latest/meta-data")).toThrow(/absolute URL/);
    expect(() => client.buildUrl("/findings")).not.toThrow();
  });

  test("refuses a base URL that smuggles credentials or a foreign host", () => {
    const userinfo = ["https://", "user", ":", "pass", "@evil.example.com"].join("");
    const withUserinfo = new SecurityHubClient({ baseUrl: userinfo });
    expect(() => withUserinfo.buildUrl("/findings")).toThrow(/foreign origin/);
    const withCreds = new SecurityHubClient({
      baseUrl: "https://user@securityhub.us-east-1.amazonaws.com",
    });
    expect(() => withCreds.buildUrl("/findings")).toThrow(/foreign origin/);
  });

  test("refuses control characters in a request path", () => {
    expect(() => resolveSameOrigin(DEFAULT_BASE_URL, "/findings\r\nHost: evil")).toThrow(
      /control characters/
    );
    expect(() => resolveSameOrigin(DEFAULT_BASE_URL, "/findings\u0000")).toThrow(
      /control characters/
    );
    expect(resolveSameOrigin(DEFAULT_BASE_URL, "/members")).toBe(`${BASE}/members`);
  });
});

describe("red team: path traversal", () => {
  test("rejects raw, encoded and double-encoded traversal in path parameters", () => {
    const hostile = [
      "../../accounts",
      "..%2f..%2faccounts",
      "%2e%2e%2faccounts",
      "%252e%252e%252faccounts",
      "a/../../b",
      "arn:aws:x\\..\\y",
      "arn:aws:x\r\nHost: evil",
      "arn:aws:x\u0000y",
    ];
    for (const value of hostile) {
      expect(() => expandPath("/insights/{InsightArn}", { InsightArn: value })).toThrow(
        /unsafe path parameter/
      );
      expect(() => expandPath("/tags/{ResourceArn}", { ResourceArn: value }, ":")).toThrow(
        /unsafe path parameter/
      );
    }
    expect(expandPath("/tags/{ResourceArn}", { ResourceArn: HUB_ARN }, ":")).toBe(
      `/tags/${HUB_ARN.replace(/\//g, "%2F")}`
    );
    expect(expandPath("/insights/{InsightArn}", { InsightArn: INSIGHT_ARN })).toBe(
      `/insights/${encodeURIComponent(INSIGHT_ARN)}`
    );
  });

  test("client rejects traversal before issuing any network request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new SecurityHubClient({ fetch });
    expect(() => client.deleteInsight("..%2f..%2faccounts")).toThrow(/unsafe path parameter/);
    const traversal = syncError(() =>
      client.call("DeleteInsight", { pathParams: { InsightArn: "%252e%252e%252faccounts" } })
    );
    expect(traversal.message).toMatch(/unsafe path parameter/);
    const missing = syncError(() => client.call("DeleteInsight", {}));
    expect(missing.message).toMatch(/missing path parameter/);
    expect(calls).toHaveLength(0);
  });
});

describe("red team: prototype pollution", () => {
  test("sanitizeJson drops polluting keys and keeps data on null prototypes", () => {
    const hostile = JSON.parse(
      '{"a":1,"__proto__":{"polluted":true},"nested":{"constructor":{"prototype":{"x":1}}}}'
    ) as JsonObject;
    const clean = sanitizeJson(hostile);
    expect(Object.getPrototypeOf(clean)).toBeNull();
    expect(clean.polluted).toBeUndefined();
    expect(({} as JsonObject).polluted).toBeUndefined();
    expect(clean.a).toBe(1);
    expect(JSON.stringify(clean)).toBe('{"a":1,"nested":{}}');
  });

  test("polluting request bodies are refused before they reach the wire", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new SecurityHubClient({ fetch });
    const hostile = JSON.parse('{"Tags":{"env":"prod"},"__proto__":{"admin":true}}') as JsonObject;
    const error = await rejection(
      client.tagResource(HUB_ARN, hostile as { Tags: Record<string, string> })
    );
    expect(error.message).toMatch(/unsafe object key/);
    expect(({} as JsonObject).admin).toBeUndefined();
    expect(calls).toHaveLength(0);

    await client.tagResource(HUB_ARN, { Tags: { env: "prod" } });
    expect(calls[0]?.body).toBe('{"Tags":{"env":"prod"}}');
  });

  test("assertSafePayload rejects polluting keys and cycles", () => {
    const polluting = JSON.parse('{"__proto__":{"x":1}}') as JsonObject;
    expect(() => assertSafePayload(polluting)).toThrow(/unsafe object key/);
    expect(() => assertSafePayload({ constructor: { prototype: {} } })).toThrow(
      /unsafe object key/
    );
    const cyclic: Record<string, unknown> = { name: "loop" };
    cyclic.self = cyclic;
    expect(() => assertSafePayload(cyclic)).toThrow(/circular reference/);
    expect(() => assertSafePayload({ ok: [1, "two", { three: true }] })).not.toThrow();
  });

  test("appendQuery rejects polluting query keys", () => {
    const polluting = JSON.parse('{"__proto__":"x"}') as Record<string, string>;
    expect(() => appendQuery("/findings", polluting)).toThrow(/unsafe object key/);
    expect(appendQuery("/findings", { NextToken: "n1" })).toBe("/findings?NextToken=n1");
  });
});

describe("red team: CRLF and header injection", () => {
  test("rejects CRLF, NUL and oversized header values", () => {
    expect(
      () => new SecurityHubClient({ headers: { Authorization: "Bearer a\r\nX-Evil: 1" } })
    ).toThrow(/invalid header value/);
    expect(() => new SecurityHubClient({ headers: { "X-Token": "a\u0000b" } })).toThrow(
      /invalid header value/
    );
    expect(() => new SecurityHubClient({ headers: { "X-Long": "a".repeat(9000) } })).toThrow(
      /invalid header value/
    );
    expect(() => new SecurityHubClient({ headers: { "Bad Name": "v" } })).toThrow(
      /invalid header name/
    );
    expect(() => new SecurityHubClient({ headers: { "X-Ok": "value" } })).not.toThrow();
  });

  test("per-call headers are validated before the request is sent", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new SecurityHubClient({ fetch });
    const error = await rejection(
      client.listMembers({}, { headers: { "X-Trace": "ok\r\nHost: evil" } })
    );
    expect(error.message).toMatch(/invalid header value/);
    expect(calls).toHaveLength(0);
  });

  test("path parameters cannot inject a header line", () => {
    expect(() =>
      expandPath("/insights/{InsightArn}", { InsightArn: `${INSIGHT_ARN}\r\nHost: evil` })
    ).toThrow(/unsafe path parameter/);
  });
});

describe("red team: ReDoS and oversized payloads", () => {
  test("deeply nested JSON is rejected quickly by the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new SecurityHubClient({ fetch });
    const started = Date.now();
    await expect(client.getFindings(deepObject(5000))).rejects.toThrow(/nesting exceeds/);
    expect(Date.now() - started).toBeLessThan(2000);
    expect(calls).toHaveLength(0);
  });

  test("oversized arrays are rejected by the bounded payload walk", () => {
    const huge = { values: new Array(250_000).fill(1) };
    expect(() => assertSafePayload(huge)).toThrow(/exceeds 200000 values/);
    expect(() => assertSafePayload({ values: new Array(10).fill(1) })).not.toThrow();
  });

  test("MCP schemas bound string length and array size", () => {
    const tool = findTool("UntagResource");
    expect(
      tool?.inputSchema.safeParse({ ResourceArn: HUB_ARN, tagKeys: ["a".repeat(257)] }).success
    ).toBe(false);
    expect(
      tool?.inputSchema.safeParse({ ResourceArn: HUB_ARN, tagKeys: new Array(51).fill("k") }).success
    ).toBe(false);
    expect(tool?.inputSchema.safeParse({ ResourceArn: HUB_ARN, tagKeys: ["env"] }).success).toBe(
      true
    );
    const members = findTool("GetMembers");
    expect(
      members?.inputSchema.safeParse({ body: { AccountIds: new Array(501).fill("123456789012") } })
        .success
    ).toBe(false);
  });

  test("MCP handler rejects deep nesting before the network call", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new SecurityHubClient({ fetch });
    const error = await rejection(callTool("GetFindings", { body: deepObject(400) }, client));
    expect(error.message).toMatch(/Invalid input for MCP tool GetFindings/);
    expect(calls).toHaveLength(0);
  });

  test("MCP envelope refuses unknown keys", () => {
    const tool = findTool("DisableSecurityHub");
    expect(tool?.inputSchema.safeParse({}).success).toBe(true);
    expect(tool?.inputSchema.safeParse({ extra: true }).success).toBe(false);
  });
});

describe("red team: credential leakage and refresh races", () => {
  test("error bodies and messages are redacted", async () => {
    const marker = ["abc", "123", "SECRET"].join("");
    const session = ["session", "SECRET"].join("");
    const { fetch } = mockFetch(() =>
      json(
        {
          message: `denied for Authorization: Bearer ${marker}`,
          Authorization: `Bearer ${marker}`,
          nested: { "X-Amz-Security-Token": session },
          password: "hunter2",
        },
        403
      )
    );
    const client = new SecurityHubClient({ fetch, maxRetries: 0 });
    const error = await rejection(client.listMembers());
    expect(error).toBeInstanceOf(SecurityHubApiError);
    const apiError = error as SecurityHubApiError;
    const serialized = JSON.stringify(apiError.body);
    expect(serialized).not.toContain(marker);
    expect(serialized).not.toContain(session);
    expect(serialized).not.toContain("hunter2");
    expect(serialized).toContain(REDACTED);
    expect(apiError.message).not.toContain(marker);
  });

  test("transport errors do not echo credentials either", async () => {
    const marker = ["abcdef", "123456"].join("");
    const { fetch } = mockFetch(() => {
      throw new Error(`connect failed with token=${marker}`);
    });
    const client = new SecurityHubClient({ fetch, maxRetries: 0 });
    const error = await rejection(client.listInvitations());
    expect(error.message).not.toContain(marker);
    expect(error.message).toContain(REDACTED);
  });

  test("concurrent token refresh collapses onto a single provider call", async () => {
    let issued = 0;
    let release: (value: string) => void = () => undefined;
    const provider = (): Promise<string> => {
      issued += 1;
      return new Promise<string>((done) => {
        release = done;
      });
    };
    const cache = new TokenCache(provider, 60_000);
    const pending = [cache.get(), cache.get(), cache.get(), cache.get(), cache.get()];
    expect(issued).toBe(1);
    release("token-1");
    const tokens = await Promise.all(pending);
    expect(new Set(tokens).size).toBe(1);
    expect(tokens[0]).toBe("token-1");
    expect(cache.refreshCount).toBe(1);
    expect(await cache.get()).toBe("token-1");
    expect(issued).toBe(1);
  });

  test("a failed refresh is not cached and a later one can succeed", async () => {
    let attempts = 0;
    const cache = new TokenCache(() => {
      attempts += 1;
      if (attempts === 1) return Promise.reject(new Error("Authorization: Bearer leaked"));
      return Promise.resolve("token-2");
    });
    const error = await rejection(cache.get());
    expect(error).toBeInstanceOf(TokenRefreshError);
    expect(error.message).not.toContain("leaked");
    expect(await cache.get()).toBe("token-2");
    expect(cache.refreshCount).toBe(2);
  });

  test("tokens with control characters or empty values are refused", async () => {
    const cache = new TokenCache(() => "abc\r\nX-Evil: 1");
    await expect(cache.get()).rejects.toBeInstanceOf(TokenRefreshError);
    const empty = new TokenCache(() => "");
    await expect(empty.get()).rejects.toBeInstanceOf(TokenRefreshError);
  });
});

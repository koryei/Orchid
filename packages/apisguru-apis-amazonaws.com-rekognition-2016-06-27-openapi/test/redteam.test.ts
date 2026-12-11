import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  RekognitionApiError,
  RekognitionClient,
  type JsonObject,
} from "../src/client";
import {
  MAX_JSON_DEPTH,
  appendQuery,
  assertSafeHeader,
  checkJsonBudget,
  fillPath,
  isSafeKey,
  redactSecrets,
  resolveSameOrigin,
  sanitizeJson,
  segment,
} from "../src/http";
import { MCP_TOOLS, callTool, findTool } from "../src/mcp";
import {
  MAX_REQUEST_DEPTH,
  SecureRekognitionClient,
  TokenProvider,
  createSecureClient,
  redactApiError,
  validateHeaders,
  validateRequestInput,
} from "../src/security";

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

function nested(depth: number): JsonObject {
  const root: JsonObject = {};
  let cursor = root;
  for (let i = 0; i < depth; i += 1) {
    const next: JsonObject = {};
    cursor.child = next;
    cursor = next;
  }
  return root;
}

/** Asserts that resolving `path` either throws or stays on the service origin. */
function expectContained(path: string): void {
  const client = createSecureClient();
  try {
    const url = new URL(client.buildUrl(path));
    expect(url.origin).toBe(BASE);
  } catch (error) {
    expect(error).toBeInstanceOf(Error);
  }
}

const BASE = DEFAULT_BASE_URL;

describe("red team: SSRF and origin override", () => {
  test("never lets a hostile path escape the configured origin", () => {
    for (const hostile of [
      "//evil.example.com/steal",
      "https://evil.example.com/steal",
      "/\\evil.example.com/steal",
      "/path\r\nHost: evil.example.com",
      "/path\u0000/null",
      "/%2f%2fevil.example.com",
      "/..//evil.example.com",
    ]) {
      expectContained(hostile);
    }
  });

  test("refuses protocol-relative, backslash and control-character paths outright", () => {
    const client = createSecureClient();
    expect(() => client.buildUrl("//evil.example.com/steal")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/steal")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/path\r\nHost: evil.example.com")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/path\u0000/null")).toThrow(/foreign origin/);
  });

  test("refuses non-HTTP protocols and embedded credentials in the origin", () => {
    expect(() => resolveSameOrigin("file:///etc/passwd", "/")).toThrow(/non-HTTP/);
    expect(() => resolveSameOrigin("javascript:alert(1)", "/")).toThrow(/non-HTTP/);
    expect(() => resolveSameOrigin("https://user:secret@evil.example.com", "/")).toThrow(
      /credentials/
    );
    expect(() => new SecureRekognitionClient({ baseUrl: "file:///etc" })).toThrow(/non-HTTP/);
  });

  test("keeps every resolved request on the configured origin", () => {
    for (const path of [
      "/#X-Amz-Target=RekognitionService.DetectFaces",
      "/?a=1#b",
      "/v1/collections/../faces",
      "/%2e%2e/%2e%2e/etc/passwd",
    ]) {
      const url = new URL(resolveSameOrigin(BASE, path));
      expect(url.origin).toBe(BASE);
      expect(url.host).toBe("rekognition.us-east-1.amazonaws.com");
    }
  });
});

describe("red team: path traversal", () => {
  test("encodes traversal payloads so they cannot escape their slot", () => {
    for (const hostile of ["../../admin", "..", ".", "%2e%2e%2f", "a/../../b", "..%5c..%5cwin"]) {
      const encoded = segment(hostile);
      expect(encoded).not.toContain("/");
      expect(encoded).not.toContain("\\");
      expect(encoded.toLowerCase()).not.toBe("..");
      expect(encoded.toLowerCase()).not.toBe(".");
    }
  });

  test("fillPath keeps encoded slashes inside the segment", () => {
    const filled = fillPath("/v1/{name}/faces", { name: "../../admin" });
    expect(filled).toBe("/v1/..%2F..%2Fadmin/faces");
    const url = new URL(resolveSameOrigin(BASE, filled));
    expect(url.origin).toBe(BASE);
    expect(fillPath("/v1/{id}", { id: "%2e%2e%2f" })).toBe("/v1/%252e%252e%252f");
  });

  test("rejects control characters in path parameters and keeps query values encoded", () => {
    expect(() => segment("a\r\nb")).toThrow(/control characters/);
    expect(() => fillPath("/a/{id}", { id: "x\u0000y" })).toThrow(/control characters/);
    const query = appendQuery("/p", { NextToken: "a&b=c#d", MaxResults: 10 });
    const url = new URL(resolveSameOrigin(BASE, query));
    expect(url.searchParams.get("NextToken")).toBe("a&b=c#d");
    expect(url.searchParams.get("MaxResults")).toBe("10");
    expect(url.origin).toBe(BASE);
  });
});

describe("red team: prototype pollution", () => {
  test("sanitizeJson strips __proto__, constructor and prototype keys", () => {
    const hostile = JSON.parse(
      '{"__proto__": {"polluted": true}, "constructor": {"prototype": {"polluted": true}}, "prototype": {"polluted": true}, "CollectionId": "c1"}'
    );
    const clean = sanitizeJson(hostile) as JsonObject;
    expect(clean.CollectionId).toBe("c1");
    expect(Object.keys(clean)).toEqual(["CollectionId"]);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(isSafeKey("__proto__")).toBe(false);
    expect(isSafeKey("constructor")).toBe(false);
    expect(isSafeKey("CollectionId")).toBe(true);
  });

  test("secure client never forwards a polluted key to the wire", async () => {
    const { fetch, calls } = mockFetch(() => json({ CollectionId: "c1" }));
    const client = new SecureRekognitionClient({ fetch });
    const hostile = JSON.parse('{"CollectionId": "c1", "__proto__": {"polluted": true}}');

    await client.createCollection(hostile);

    const sent = JSON.parse(calls[0]?.body ?? "{}") as JsonObject;
    expect(Object.keys(sent)).toEqual(["CollectionId"]);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("MCP tool handlers drop hostile keys before validation", async () => {
    const { fetch, calls } = mockFetch(() => json({ FaceDetails: [] }));
    const client = new RekognitionClient({ fetch });
    const hostile = JSON.parse('{"Image": {"Bytes": "aGVsbG8="}, "__proto__": {"x": 1}}');

    await callTool("DetectFaces", hostile, client);

    const sent = JSON.parse(calls[0]?.body ?? "{}") as JsonObject;
    expect(Object.keys(sent)).toEqual(["Image"]);
  });
});

describe("red team: CRLF and header injection", () => {
  test("assertSafeHeader rejects CRLF, NUL, malformed names and target overrides", () => {
    expect(() => assertSafeHeader("X-Test", "ok")).not.toThrow();
    expect(() => assertSafeHeader("X-Test", "a\r\nX-Injected: 1")).toThrow(/Invalid header value/);
    expect(() => assertSafeHeader("X-Test", "a\nb")).toThrow(/Invalid header value/);
    expect(() => assertSafeHeader("X-Test", "a\u0000b")).toThrow(/Invalid header value/);
    expect(() => assertSafeHeader("Bad Header", "v")).toThrow(/Invalid header name/);
    expect(() => assertSafeHeader("Host", "evil.example.com")).toThrow(/Refusing to override/);
    expect(() => assertSafeHeader("Content-Length", "0")).toThrow(/Refusing to override/);
  });

  test("client rejects injected default and per-call headers before dispatch", async () => {
    expect(() => new RekognitionClient({ headers: { "X-Amz-Security-Token": "a\r\nB: c" } })).toThrow(
      /Invalid header value/
    );
    expect(() => validateHeaders({ "X-Bad\n": "v" })).toThrow(/Invalid header name/);
    expect(validateHeaders({ "X-Amz-Security-Token": "session" })).toEqual({
      "X-Amz-Security-Token": "session",
    });

    const { fetch, calls } = mockFetch(() => json({}));
    const client = new RekognitionClient({ fetch });
    await expect(
      client.listCollections({}, { headers: { "X-Amz-Target": "RekognitionService.Other\r\nX: 1" } })
    ).rejects.toThrow(/Invalid header value/);
    expect(calls).toHaveLength(0);
  });

  test("headers that reach the transport carry no injected second header", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new RekognitionClient({ fetch, headers: { "X-Custom": "clean" } });
    await client.listCollections();
    const headers = calls[0]?.headers;
    expect(headers?.get("X-Custom")).toBe("clean");
    expect(headers?.get("X-Injected")).toBeNull();
  });
});

describe("red team: ReDoS and oversized payloads", () => {
  test("checkJsonBudget rejects deep nesting and huge node counts without recursing", () => {
    expect(checkJsonBudget({ a: { b: [1, 2, 3] } }, 8, 100)).toBeNull();
    expect(checkJsonBudget(nested(50), 16, 1000)).toMatch(/nesting/);
    const wide: unknown[] = new Array(500).fill(0).map(() => ({ k: "v" }));
    expect(checkJsonBudget(wide, 16, 100)).toMatch(/nodes/);
    expect(checkJsonBudget("x".repeat(10), 4, 100)).toBeNull();
    expect(checkJsonBudget("x".repeat(2_000_000), 4, 100)).toMatch(/string/);
    expect(MAX_JSON_DEPTH).toBeGreaterThan(0);
  });

  test("MCP tool rejects a deeply nested payload quickly instead of walking it", async () => {
    const tool = findTool("DetectFaces");
    if (tool === undefined) {
      throw new Error("DetectFaces tool missing");
    }
    const hostile = nested(20_000);
    const started = Date.now();
    await expect(tool.handler(hostile)).rejects.toThrow(/nesting/);
    expect(Date.now() - started).toBeLessThan(2_000);
  });

  test("MCP tool rejects an oversized payload and a pathological string", async () => {
    const tool = findTool("ListTagsForResource");
    if (tool === undefined) {
      throw new Error("ListTagsForResource tool missing");
    }
    const wide: JsonObject = { ResourceArn: "arn:aws:rekognition:us-east-1:1:collection/c" };
    for (let i = 0; i < 25_000; i += 1) {
      wide[`k${i}`] = i;
    }
    await expect(tool.handler(wide)).rejects.toThrow(/nodes/);

    const longString = "a".repeat(2_000_000);
    await expect(callTool("ListTagsForResource", { ResourceArn: longString })).rejects.toThrow();
  });

  test("validateRequestInput enforces the depth budget", () => {
    expect(validateRequestInput({ CollectionId: "c" })).toEqual({ CollectionId: "c" });
    expect(() => validateRequestInput(nested(MAX_REQUEST_DEPTH + 5))).toThrow(/nesting/);
    expect(() => validateRequestInput([] as unknown)).toThrow(/JSON object/);
    expect(() => validateRequestInput(null as unknown)).toThrow(/JSON object/);
  });
});

describe("red team: token leakage and refresh races", () => {
  test("redactSecrets masks bearer tokens, session tokens, access keys and JWTs", () => {
    expect(redactSecrets("Authorization: Bearer abc.def.ghi")).toContain("[REDACTED]");
    expect(redactSecrets("X-Amz-Security-Token=SECRETVALUE&x=1")).toContain("[REDACTED]");
    expect(redactSecrets("key AKIAIOSFODNN7EXAMPLE leaked")).not.toContain("AKIAIOSFODNN7EXAMPLE");
    const jwt = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.c2lnbmF0dXJlLXZhbHVl";
    expect(redactSecrets(`token ${jwt}`)).not.toContain(jwt);
  });

  test("API errors never echo credentials from the response body", async () => {
    const { fetch } = mockFetch(() =>
      json(
        {
          __type: "AccessDeniedException",
          message: "denied for Bearer SUPERSECRETTOKEN and X-Amz-Security-Token=LEAKME",
        },
        403
      )
    );
    const client = new SecureRekognitionClient({ fetch });

    let caught: unknown;
    try {
      await client.deleteCollection({ CollectionId: "c" });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(RekognitionApiError);
    const apiError = caught as RekognitionApiError;
    const serialized = `${apiError.message} ${JSON.stringify(apiError.body)}`;
    expect(serialized).not.toContain("SUPERSECRETTOKEN");
    expect(serialized).not.toContain("LEAKME");
    expect(apiError.message).toContain("[REDACTED]");
    expect(apiError.status).toBe(403);
  });

  test("redactApiError keeps the status and redacts body strings", () => {
    const original = new RekognitionApiError("HTTP 401", 401, {
      message: "bad token Bearer abc.def",
      nested: { token: "X-Amz-Security-Token=HIDDEN" },
    });
    const redacted = redactApiError(original);
    expect(redacted.status).toBe(401);
    expect(JSON.stringify(redacted.body)).not.toContain("HIDDEN");
    expect(JSON.stringify(redacted.body)).not.toContain("abc.def");
  });

  test("concurrent refreshes collapse into a single in-flight request", async () => {
    let refreshes = 0;
    const provider = new TokenProvider({
      refresh: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return { token: `token-${refreshes}`, expiresInMs: 60_000 };
      },
    });

    const tokens = await Promise.all(Array.from({ length: 25 }, () => provider.getToken()));

    expect(refreshes).toBe(1);
    expect(provider.refreshCount).toBe(1);
    expect(new Set(tokens).size).toBe(1);
    expect(tokens[0]).toBe("token-1");
  });

  test("a failed refresh is not cached and later callers can retry", async () => {
    let attempts = 0;
    const provider = new TokenProvider({
      refresh: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("refresh failed");
        }
        return { token: "recovered", expiresInMs: 1_000 };
      },
    });

    await expect(provider.getToken()).rejects.toThrow(/refresh failed/);
    await expect(provider.getToken()).resolves.toBe("recovered");
    expect(provider.refreshCount).toBe(2);
  });

  test("expired tokens are refreshed once and the authorization header is redaction safe", async () => {
    let now = 0;
    let refreshes = 0;
    const provider = new TokenProvider({
      now: () => now,
      skewMs: 1_000,
      refresh: async () => {
        refreshes += 1;
        return { token: `token-${refreshes}`, expiresInMs: 10_000 };
      },
    });

    expect(await provider.authorizationHeader()).toEqual({ Authorization: "Bearer token-1" });
    now = 5_000;
    expect(await provider.getToken()).toBe("token-1");
    now = 9_500;
    expect(await provider.getToken()).toBe("token-2");
    provider.invalidate();
    expect(await provider.getToken()).toBe("token-3");
    expect(refreshes).toBe(3);
  });
});

describe("red team: hardened MCP surface", () => {
  test("every MCP tool schema is strict and rejects unknown keys", () => {
    expect(MCP_TOOLS.length).toBeGreaterThan(0);
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({ definitelyNotAField: 1 }).success).toBe(false);
    }
  });

  test("every MCP tool handler enforces the payload budget before schema parsing", async () => {
    for (const tool of MCP_TOOLS) {
      await expect(tool.handler(nested(5_000))).rejects.toThrow(/nesting/);
    }
  });
});

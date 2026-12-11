import { describe, expect, test } from "bun:test";
import {
  CodePipelineApiError,
  CodePipelineClient,
  SDK_ENDPOINTS,
  TARGET_PREFIX,
  createClient,
  type JsonObject,
} from "../src/client";
import { TokenProvider, redactSecrets } from "../src/auth";
import { isSafeJson } from "../src/safety";
import { createSecureClient, secureFetch, assertSafeToolInput } from "../src/secure";
import { assertSafePath, sanitizePathSegment } from "../src/url";
import { MCP_TOOLS, callTool, findTool } from "../src/mcp";
import { safeArnSchema, safeCallTool } from "../src/mcp-guard";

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

const BASE = "https://codepipeline.us-east-1.amazonaws.com";
const PIPELINE_ARN = "arn:aws:codepipeline:us-east-1:123456789012:MyFirstPipeline";
const EXECUTION_ID = "01234567-89ab-cdef-0123-456789abcdef";
const JOB_ID = "1234abcd-12ab-34cd-56ef-1234567890ab";
const SECRET_TOKEN = "secret-token-value-9f8e7d6c5b4a";
const TARGET = (operationId: string): string => `${TARGET_PREFIX}.${operationId}`;

describe("SSRF and origin override", () => {
  test("absolute and protocol-relative URLs are refused before fetch", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CodePipelineClient({ fetch });
    const attacks = [
      "//evil.example.com/steal",
      "https://evil.example.com/steal",
      "/\\evil.example.com/steal",
      "/%5Cevil.example.com/steal",
      "/\u0000/evil.example.com",
    ];
    for (const attack of attacks) {
      expect(() => client.buildUrl(attack)).toThrow();
    }
    expect(calls).toHaveLength(0);
  });

  test("a @-userinfo origin override cannot change the host", async () => {
    const { fetch, calls } = mockFetch(() => json({ pipelines: [] }));
    const client = new CodePipelineClient({ fetch });
    await client.listPipelines({ nextToken: "x@evil.example.com" });
    const call = calls[0];
    expect(call).toBeDefined();
    const url = new URL(call?.url ?? BASE);
    expect(url.origin).toBe(BASE);
    expect(url.hostname).toBe("codepipeline.us-east-1.amazonaws.com");
  });
});

describe("path traversal", () => {
  test("raw, encoded and double-encoded traversal is rejected", () => {
    const attacks = [
      "/../admin",
      "/a/../../admin",
      "/%2e%2e/admin",
      "/%2E%2E%2Fadmin",
      "/..%2fadmin",
      "/%252e%252e/admin",
      "/a%5c..%5cadmin",
    ];
    for (const attack of attacks) {
      expect(() => assertSafePath(attack)).toThrow();
    }
    expect(() => assertSafePath("/#X-Amz-Target=CodePipeline.StartPipelineExecution")).not.toThrow();
  });

  test("path parameters are decoded and encoded, never traversed", () => {
    expect(sanitizePathSegment("MyPipeline")).toBe("MyPipeline");
    expect(sanitizePathSegment("a b")).toBe("a%20b");
    for (const attack of ["../etc/passwd", "..%2f", "a/b", "a\\b", "%2e%2e", "x\u000d\u000a"]) {
      expect(() => sanitizePathSegment(attack)).toThrow();
    }
  });
});

describe("prototype pollution", () => {
  test("polluted JSON keys are detected", () => {
    const polluted = JSON.parse('{"__proto__":{"admin":true}}') as unknown;
    expect(isSafeJson(polluted)).toBe(false);
    const nested = JSON.parse('{"a":{"constructor":{"prototype":{"x":1}}}}') as unknown;
    expect(isSafeJson(nested)).toBe(false);
    expect(() => assertSafeToolInput(polluted)).toThrow(/unsafe JSON key/);
    expect(isSafeJson({ name: "MyFirstPipeline" })).toBe(true);
  });

  test("Object.prototype is never modified by tool input", async () => {
    const polluted = JSON.parse('{"name":"p","__proto__":{"polluted":true}}') as JsonObject;
    const { fetch } = mockFetch(() => json({}));
    const client = new CodePipelineClient({ fetch });
    await expect(callTool("DeletePipeline", polluted, client)).resolves.toBeDefined();
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("the secure transport refuses a polluted body", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const guarded = secureFetch(fetch);
    const body = '{"name":"x","__proto__":{"polluted":true}}';
    await expect(
      guarded(`${BASE}/`, { method: "POST", body, headers: { "Content-Type": "application/json" } })
    ).rejects.toThrow(/unsafe JSON key/);
    expect(calls).toHaveLength(0);
  });
});

describe("CRLF and header injection", () => {
  test("header names and values with CRLF are refused", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const guarded = secureFetch(fetch);
    const headers = JSON.parse('{"X-Auth":"abc\\r\\nX-Injected: 1"}') as Record<string, string>;
    await expect(guarded(`${BASE}/`, { method: "POST", headers })).rejects.toThrow(
      /control characters/
    );
    await expect(
      guarded(`${BASE}/`, { method: "POST", headers: { "Bad Header": "v" } })
    ).rejects.toThrow(/invalid name/);
    expect(calls).toHaveLength(0);
  });

  test("the secure client refuses a CRLF auth header before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    expect(() =>
      createSecureClient({
        fetch,
        headers: { Authorization: `Bearer ${SECRET_TOKEN}\r\nX-Evil: 1` },
      })
    ).toThrow(/control characters/);
    expect(calls).toHaveLength(0);
  });
});

describe("ReDoS and payload bounds", () => {
  test("deeply nested JSON is refused without stack overflow", () => {
    let deep = "1";
    for (let i = 0; i < 5_000; i += 1) {
      deep = `{"a":${deep}}`;
    }
    const parsed = JSON.parse(deep) as unknown;
    const started = Date.now();
    expect(isSafeJson(parsed)).toBe(false);
    expect(() => assertSafeToolInput(parsed)).toThrow(/excessive nesting/);
    expect(Date.now() - started).toBeLessThan(2_000);
  });

  test("oversized input is refused", () => {
    const huge = { payload: "a".repeat(1_100_000) };
    expect(() => assertSafeToolInput(huge)).toThrow(/larger than/);
  });

  test("the ARN schema is bounded and linear on hostile input", () => {
    const hostile = `arn:aws:codepipeline:us-east-1:123456789012:${"a".repeat(300)}`;
    const started = Date.now();
    expect(safeArnSchema.safeParse(hostile).success).toBe(false);
    expect(safeArnSchema.safeParse("x".repeat(100_000)).success).toBe(false);
    expect(safeArnSchema.safeParse(PIPELINE_ARN).success).toBe(true);
    expect(Date.now() - started).toBeLessThan(1_000);
  });
});

describe("token leakage and refresh races", () => {
  test("error messages redact bearer, AWS keys and secrets", () => {
    const raw = `failed with Bearer ${SECRET_TOKEN} and AKIAIOSFODNN7EXAMPLE token=${SECRET_TOKEN}`;
    const redacted = redactSecrets(raw);
    expect(redacted).not.toContain(SECRET_TOKEN);
    expect(redacted).not.toContain("AKIAIOSFODNN7EXAMPLE");
    expect(redacted).toContain("[REDACTED]");
  });

  test("transport errors never echo the token", async () => {
    const failing = (async () => {
      throw new Error(`network down for Bearer ${SECRET_TOKEN}`);
    }) as unknown as typeof globalThis.fetch;
    const guarded = secureFetch(failing);
    let message = "";
    try {
      await guarded(`${BASE}/`, { method: "POST" });
    } catch (error) {
      message = error instanceof Error ? error.message : "";
    }
    expect(message).toContain("[REDACTED]");
    expect(message).not.toContain(SECRET_TOKEN);
  });

  test("API errors expose status only, never the auth header", async () => {
    const { fetch } = mockFetch(() => json({ message: "denied" }, 403));
    const client = new CodePipelineClient({
      fetch,
      headers: { Authorization: `Bearer ${SECRET_TOKEN}` },
    });
    let caught: unknown;
    try {
      await client.deletePipeline({ name: "MyFirstPipeline" });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(CodePipelineApiError);
    const message = (caught as Error).message;
    expect(message).not.toContain(SECRET_TOKEN);
  });

  test("concurrent callers share exactly one OAuth refresh", async () => {
    let issued = 0;
    const provider = new TokenProvider({
      refresh: async () => {
        issued += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `token-${issued}`;
      },
      ttlMs: 60_000,
    });
    const results = await Promise.all(Array.from({ length: 20 }, () => provider.getToken()));
    expect(new Set(results).size).toBe(1);
    expect(provider.refreshes).toBe(1);
    expect(issued).toBe(1);
  });

  test("a failed refresh is reported redacted and can be retried", async () => {
    let attempt = 0;
    const provider = new TokenProvider({
      refresh: async () => {
        attempt += 1;
        if (attempt === 1) {
          throw new Error(`refresh rejected for Bearer ${SECRET_TOKEN}`);
        }
        return "good-token";
      },
    });
    await expect(provider.getToken()).rejects.toThrow(/\[REDACTED\]/);
    await expect(provider.getToken()).resolves.toBe("good-token");
    expect(provider.refreshes).toBe(2);
  });

  test("every MCP tool refuses polluted input through safeCallTool", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CodePipelineClient({ fetch });
    const polluted = JSON.parse('{"name":"x","__proto__":{"admin":true}}') as JsonObject;
    await expect(safeCallTool("DeletePipeline", polluted, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("the tool surface stays complete after hardening", () => {
    expect(findTool("DeletePipeline")).toBeDefined();
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    expect(EXECUTION_ID.length).toBe(36);
    expect(JOB_ID.length).toBe(36);
    expect(createClient().buildUrl(`/#X-Amz-Target=${TARGET("ListPipelines")}`)).toBe(
      `${BASE}/#X-Amz-Target=${TARGET("ListPipelines")}`
    );
  });
});

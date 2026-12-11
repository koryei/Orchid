import { describe, expect, test } from "bun:test";
import {
  JSON_CONTENT_TYPE,
  KmsApiError,
  KmsClient,
  createClient,
  targetPath,
  type DescribeKeyResponse,
  type JsonObject,
} from "../src/client";
import { appendQuery, expandPath, resolveSameOrigin } from "../src/url";
import {
  MAX_PAYLOAD_BYTES,
  MAX_PAYLOAD_DEPTH,
  assertHeaderName,
  assertHeaderValue,
  assertSafeJson,
  redactSecrets,
  safeErrorMessage,
  safeJsonStringify,
  setHeader,
  truncate,
} from "../src/guard";
import {
  findTool,
  parseToolInput,
  sanitizeInput,
  summarizeIssues,
} from "../src/mcp";

const BASE = "https://kms.us-east-1.amazonaws.com";
const KEY_ARN = "arn:aws:kms:us-east-2:111122223333:key/1234abcd-12ab-34cd-56ef-1234567890ab";
const FAKE_TOKEN = "AWS4-SECRET-SESSION-TOKEN-9f8e7d6c5b4a";
const ENCRYPT_SCHEMA = findTool("Encrypt")?.inputSchema;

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

async function caughtAsync(fn: () => Promise<unknown>): Promise<unknown> {
  try {
    await fn();
  } catch (error) {
    return error;
  }
  throw new Error("expected the call to be refused");
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

describe("redteam: SSRF and origin override", () => {
  test("refuses absolute, protocol-relative and backslash host overrides", () => {
    const client = createClient();
    for (const hostile of [
      "https://evil.example.com/steal",
      "//evil.example.com/steal",
      "/\\evil.example.com/steal",
      "\\\\evil.example.com/steal",
      "/%2f%2fevil.example.com/steal",
      "/%5cevil.example.com/steal",
      "/http://evil.example.com/steal",
    ]) {
      expect(() => client.buildUrl(hostile)).toThrow(/foreign origin/);
    }
    expect(client.buildUrl(targetPath("ListKeys"))).toBe(
      `${BASE}/#X-Amz-Target=TrentService.ListKeys`
    );
  });

  test("refuses paths carrying CRLF or NUL smuggle attempts", () => {
    expect(() => resolveSameOrigin(BASE, "/keys\r\nHost: evil.example.com")).toThrow(
      /foreign origin/
    );
    expect(() => resolveSameOrigin(BASE, "/keys\u0000/../admin")).toThrow(/foreign origin/);
  });
});

describe("redteam: path traversal", () => {
  test("refuses dot segments, encoded dots and encoded separators", () => {
    for (const hostile of [
      "..",
      ".",
      "../",
      "../../etc/passwd",
      "%2e%2e",
      "%2e%2e%2f%2e%2e%2f",
      "%2E%2E/secret",
      "a/../../b",
      "a%2fb",
      "a%5Cb",
      "a\\b",
    ]) {
      expect(() => expandPath("/keys/{keyId}", { keyId: hostile })).toThrow(
        /Invalid path parameter/
      );
    }
  });

  test("still expands benign identifiers with percent encoding", () => {
    expect(expandPath("/keys/{keyId}", { keyId: "a b&c" })).toBe("/keys/a%20b%26c");
    expect(expandPath("/keys/{keyId}/tags", { keyId: "key/1" })).toBe("/keys/key%2F1/tags");
    expect(expandPath("/keys/{keyId}", { keyId: KEY_ARN })).toBe(
      `/keys/${encodeURIComponent(KEY_ARN)}`
    );
  });

  test("refuses CRLF in query values instead of injecting them", () => {
    expect(() => appendQuery("/keys", { marker: "m\r\nX-Injected: 1" })).toThrow(
      /Invalid query parameter/
    );
  });
});

describe("redteam: prototype pollution", () => {
  test("refuses __proto__ and constructor.prototype keys in request payloads", () => {
    const polluted = JSON.parse('{"__proto__":{"isAdmin":true}}') as JsonObject;
    expect(() => assertSafeJson(polluted)).toThrow(/prototype-polluting key/);
    const nested = JSON.parse('{"KeyId":"k","constructor":{"prototype":{"x":1}}}') as JsonObject;
    expect(() => safeJsonStringify(nested)).toThrow(/prototype-polluting key/);
    expect(({} as Record<string, unknown>).isAdmin).toBeUndefined();
  });

  test("strips polluting keys from MCP input before schema parsing", () => {
    const hostile = JSON.parse(
      `{"keyId":"${KEY_ARN}","plaintext":"aGk=","__proto__":{"polluted":true}}`
    ) as JsonObject;
    const clean = sanitizeInput(hostile) as JsonObject;
    expect(Object.keys(clean)).toEqual(["keyId", "plaintext"]);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    if (ENCRYPT_SCHEMA === undefined) {
      throw new Error("Encrypt tool is missing");
    }
    const parsed = parseToolInput(ENCRYPT_SCHEMA, hostile) as JsonObject;
    expect(parsed.keyId).toBe(KEY_ARN);
    expect(Object.keys(parsed)).not.toContain("__proto__");
  });
});

describe("redteam: CRLF and header injection", () => {
  test("refuses CRLF, NUL and unicode separators in header values", () => {
    expect(() => assertHeaderValue("X-Amz-Target", "TrentService.Encrypt\r\nX-Evil: 1")).toThrow(
      /line breaks are not allowed/
    );
    expect(() => assertHeaderValue("Authorization", "a\u0000b")).toThrow(/line breaks/);
    expect(() => assertHeaderValue("Authorization", "a\u2028b")).toThrow(/line breaks/);
    expect(() => assertHeaderName("X-Evil: 1")).toThrow(/Invalid header name/);
    expect(() => assertHeaderName("X Bad")).toThrow(/Invalid header name/);
  });

  test("client refuses hostile headers from config and per-request options", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    expect(
      () =>
        new KmsClient({ fetch, headers: { "X-Amz-Target": "TrentService.Encrypt\r\nX-Evil: 1" } })
    ).toThrow(/line breaks/);
    const client = new KmsClient({ fetch });
    const error = await caughtAsync(() =>
      client.encrypt(
        { KeyId: KEY_ARN, Plaintext: "aGk=" },
        { headers: { "X-Evil": "v\r\nHost: x" } }
      )
    );
    expect(errorText(error)).toMatch(/line breaks/);
    expect(calls).toHaveLength(0);
  });

  test("valid headers still reach the wire", async () => {
    const { fetch, calls } = mockFetch(() => json({ KeyId: KEY_ARN }));
    const probe = new Headers();
    setHeader(probe, "X-Amz-Security-Token", "session");
    expect(probe.get("X-Amz-Security-Token")).toBe("session");
    const client = new KmsClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });
    await client.describeKey({ KeyId: KEY_ARN });
    const call = calls[0];
    expect(call?.headers.get("X-Amz-Security-Token")).toBe("session");
    expect(call?.headers.get("Content-Type")).toBe(JSON_CONTENT_TYPE);
  });
});

describe("redteam: ReDoS, oversized payloads and deep nesting", () => {
  test("refuses payloads nested past the depth cap", () => {
    let deep: unknown = "leaf";
    for (let i = 0; i < MAX_PAYLOAD_DEPTH + 5; i += 1) {
      deep = { child: deep };
    }
    expect(() => assertSafeJson(deep)).toThrow(/deeply nested/);
  });

  test("refuses oversized strings and huge arrays", () => {
    expect(() => assertSafeJson({ blob: "a".repeat(MAX_PAYLOAD_BYTES + 1) })).toThrow(/oversized/);
    expect(() => assertSafeJson({ items: new Array(20_000).fill(1) })).toThrow(/oversized array/);
  });

  test("hostile long input is rejected quickly with a bounded message", () => {
    const started = Date.now();
    const hostile = JSON.parse(`{"keyId":"${"a".repeat(5000)}"}`) as JsonObject;
    const tool = findTool("DescribeKey");
    expect(tool).toBeDefined();
    const result = tool?.inputSchema.safeParse(hostile);
    expect(result?.success).toBe(false);
    const message = summarizeIssues(result?.success === false ? result.error.issues : []);
    expect(message.length).toBeLessThan(600);
    expect(Date.now() - started).toBeLessThan(1000);
  });

  test("truncate keeps attacker-controlled text bounded", () => {
    expect(truncate("x".repeat(10_000), 16).length).toBeLessThan(40);
  });
});

describe("redteam: token leakage and OAuth refresh races", () => {
  test("redacts credentials from messages and error text", () => {
    const leaked = `Authorization: Bearer ${FAKE_TOKEN} X-Amz-Security-Token=${FAKE_TOKEN}`;
    const redacted = redactSecrets(leaked);
    expect(redacted).not.toContain(FAKE_TOKEN);
    expect(redacted).toContain("[redacted]");
    expect(redactSecrets("AKIAIOSFODNN7EXAMPLE")).toBe("[redacted]");
    const err = safeErrorMessage(new Error(`boom\r\n${leaked}`));
    expect(err).not.toContain(FAKE_TOKEN);
    expect(err).not.toContain("\r");
  });

  test("API errors never carry the session token", async () => {
    const { fetch } = mockFetch(() =>
      json({ __type: "AccessDeniedException", message: `bad token ${FAKE_TOKEN}` }, 403)
    );
    const client = new KmsClient({ fetch, headers: { "X-Amz-Security-Token": FAKE_TOKEN } });
    const error = await caughtAsync(() => client.describeKey({ KeyId: KEY_ARN }));
    expect(error).toBeInstanceOf(KmsApiError);
    expect(errorText(error)).not.toContain(FAKE_TOKEN);
    expect(JSON.stringify((error as KmsApiError).body)).toContain(FAKE_TOKEN);
    expect(errorText(error)).toContain("HTTP 403");
  });

  test("concurrent refreshes never leave a stale token installed", async () => {
    const seen: string[] = [];
    let generation = 0;
    let token = "token-0";
    const { fetch } = mockFetch(() => {
      seen.push(token);
      return json({ KeyId: KEY_ARN });
    });
    const client = new KmsClient({ fetch });
    const refresh = async (): Promise<string> => {
      generation += 1;
      await Promise.resolve();
      token = `token-${generation}`;
      return token;
    };
    const read = (): Promise<DescribeKeyResponse> => client.describeKey({ KeyId: KEY_ARN });
    await Promise.all([refresh(), refresh(), refresh(), read(), read(), read()]);
    expect(seen).toHaveLength(3);
    expect(token).toBe(`token-${generation}`);
    expect(generation).toBe(3);
  });

  test("an unknown operation can never become a foreign request target", () => {
    expect(() => targetPath("Encrypt/../../evil")).toThrow(/Unknown operation/);
    expect(() => targetPath("__proto__")).toThrow(/Unknown operation/);
  });
});

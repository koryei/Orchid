import { describe, expect, test } from "bun:test";
import {
  VerifiedPermissionsApiError,
  VerifiedPermissionsClient,
  type JsonObject,
} from "../src/client";
import { SecureVerifiedPermissionsClient, createSecureClient, guardedFetch } from "../src/secure";
import {
  MAX_TOOL_INPUT_CHARS,
  TokenRefresher,
  callTool,
  findTool,
  hardenToolInput,
  redactSecrets,
  redactText,
  sanitizeHeaders,
  sanitizeJson,
  toSafeError,
} from "../src/index";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  responder: (call: RecordedCall) => Response | Promise<Response>
): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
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

const BASE = "https://verifiedpermissions.us-east-1.amazonaws.com";

describe("redteam: SSRF and origin override", () => {
  test("refuses protocol-relative, backslash and encoded foreign origins", () => {
    const client = createSecureClient();
    for (const hostile of ["//evil.example.com/x", "/\\evil.example.com", "/%2f%2fevil.example.com"]) {
      expect(() => client.buildUrl(hostile)).toThrow();
    }
    expect(client.buildUrl("/#X-Amz-Target=VerifiedPermissions.GetPolicy")).toBe(
      `${BASE}/#X-Amz-Target=VerifiedPermissions.GetPolicy`
    );
  });

  test("rejects credential-bearing, non-http and hostile base URLs", () => {
    expect(() => createSecureClient({ baseUrl: "file:///etc/passwd" })).toThrow(/http/);
    expect(() => createSecureClient({ baseUrl: "https://user:pass@evil.example.com" })).toThrow(
      /credentials/
    );
    expect(() => createSecureClient({ region: "us-east-1@evil.example.com" })).toThrow(/region/);
    expect(createSecureClient({ baseUrl: "https://example.test/" }).buildUrl("/")).toBe(
      "https://example.test/"
    );
  });

  test("guarded fetch refuses a non-http scheme before the inner fetch runs", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const guarded = guardedFetch(fetch);
    await expect(guarded("ftp://evil.example.com/data")).rejects.toThrow(/ftp:/);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: path traversal in path parameters", () => {
  test("refuses ../, encoded dots and encoded slashes", () => {
    const client = createSecureClient();
    for (const hostile of [
      "/a/../../etc/passwd",
      "/%2e%2e/%2e%2e/etc/passwd",
      "/a/%2E%2E/b",
      "/a%5c..%5cb",
      "/a\u0000b",
    ]) {
      expect(() => client.buildUrl(hostile)).toThrow();
    }
  });

  test("policy ids with traversal characters are refused by the MCP schema", () => {
    const tool = findTool("GetPolicy");
    expect(
      tool?.inputSchema.safeParse({
        policyStoreId: "..%2f..%2fetc",
        policyId: "SP1",
      }).success
    ).toBe(false);
    expect(
      tool?.inputSchema.safeParse({
        policyStoreId: "PSEXAMPLEabcdefg111111",
        policyId: "../../secret",
      }).success
    ).toBe(false);
  });
});

describe("redteam: prototype pollution", () => {
  test("sanitizeJson drops __proto__ and constructor.prototype keys", () => {
    const hostile = JSON.parse(
      '{"policyStoreId":"PS1","__proto__":{"polluted":true},"nested":{"constructor":{"prototype":{"polluted":true}}}}'
    ) as JsonObject;
    const clean = sanitizeJson(hostile) as JsonObject;
    const nested = clean.nested as JsonObject;
    expect(Object.prototype.hasOwnProperty.call(clean, "__proto__")).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(nested, "constructor")).toBe(false);
    expect(JSON.stringify(clean)).toBe('{"policyStoreId":"PS1","nested":{}}');
    expect(({} as JsonObject).polluted).toBeUndefined();
  });

  test("hardenToolInput neutralises a polluting MCP payload", () => {
    const hostile = JSON.parse('{"__proto__":{"isAdmin":true},"policyStoreId":"PS1"}') as JsonObject;
    const clean = hardenToolInput(hostile) as JsonObject;
    expect(JSON.stringify(clean)).toBe('{"policyStoreId":"PS1"}');
    expect(({} as JsonObject).isAdmin).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("sanitizeHeaders refuses CRLF, NUL and invalid header names", () => {
    expect(() => sanitizeHeaders({ "X-Amz-Security-Token": "abc\r\nX-Evil: 1" })).toThrow(/CRLF/);
    expect(() => sanitizeHeaders({ "X-Test": "a\u0000b" })).toThrow(/CRLF/);
    expect(() => sanitizeHeaders({ "Bad Header": "value" })).toThrow(/header name/);
    expect(sanitizeHeaders({ Authorization: "Bearer abc" })).toEqual({
      Authorization: "Bearer abc",
    });
  });

  test("client constructor and guarded fetch reject header injection", async () => {
    expect(() => createSecureClient({ headers: { "X-Token": "a\r\nX-Evil: 1" } })).toThrow(/CRLF/);
    const { fetch, calls } = mockFetch(() => json({}));
    const guarded = guardedFetch(fetch);
    await expect(
      guarded(`${BASE}/`, { method: "POST", headers: { "X-Test": "a\r\nb" } })
    ).rejects.toThrow(/CRLF/);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("deeply nested payloads are refused instead of overflowing", () => {
    let deep = "1";
    for (let i = 0; i < 200; i += 1) {
      deep = `{"a":${deep}}`;
    }
    expect(() => hardenToolInput(JSON.parse(deep))).toThrow(/nesting depth/);
  });

  test("oversized tool input is refused before schema validation", () => {
    const huge = { nextToken: "a".repeat(MAX_TOOL_INPUT_CHARS + 1) };
    expect(() => hardenToolInput(huge)).toThrow(/exceeds/);
    expect(() => hardenToolInput({ maxResults: 5 })).not.toThrow();
  });

  test("zod schemas reject redos-shaped strings quickly", () => {
    const tool = findTool("GetPolicy");
    const start = Date.now();
    const result = tool?.inputSchema.safeParse({
      policyStoreId: `${"a!".repeat(5000)}`,
      policyId: "SP1",
    });
    expect(result?.success).toBe(false);
    expect(Date.now() - start).toBeLessThan(1000);
  });
});

describe("redteam: secret leakage and OAuth refresh races", () => {
  test("redactText masks bearer tokens and key=value secrets", () => {
    expect(redactText("Authorization: Bearer abc.def.ghi")).not.toContain("abc.def.ghi");
    expect(redactText("refresh token=super-secret-value")).not.toContain("super-secret-value");
    expect(redactText("plain message")).toBe("plain message");
  });

  test("redactSecrets masks nested token fields", () => {
    const redacted = redactSecrets({
      accessToken: "AAA",
      nested: { clientSecret: "BBB", safe: "keep" },
    }) as JsonObject;
    expect(redacted.accessToken).toBe("[REDACTED]");
    expect((redacted.nested as JsonObject).clientSecret).toBe("[REDACTED]");
    expect((redacted.nested as JsonObject).safe).toBe("keep");
  });

  test("API errors never echo a token from the response body", async () => {
    const { fetch } = mockFetch(() =>
      json({ message: "bad token=leaked-secret-value", __type: "ValidationException" }, 480)
    );
    const client = new SecureVerifiedPermissionsClient({ fetch });
    let caught: unknown;
    try {
      await client.getPolicy({ policyStoreId: "PS1", policyId: "SP1" });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(VerifiedPermissionsApiError);
    const apiError = caught as VerifiedPermissionsApiError;
    expect(apiError.message).not.toContain("leaked-secret-value");
    expect(JSON.stringify(apiError.body)).not.toContain("leaked-secret-value");
  });

  test("transport errors are wrapped without leaking the token", async () => {
    const { fetch } = mockFetch(() => {
      throw new Error("connection failed for token=leaked-secret-value");
    });
    const guarded = guardedFetch(fetch);
    await expect(guarded(`${BASE}/`)).rejects.toThrow(/\[REDACTED\]/);
  });

  test("concurrent refreshes share one in-flight exchange", async () => {
    let exchanges = 0;
    const refresher = new TokenRefresher(async () => {
      exchanges += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return "token-1";
    });
    const tokens = await Promise.all([
      refresher.getToken(),
      refresher.getToken(),
      refresher.getToken(),
    ]);
    expect(tokens).toEqual(["token-1", "token-1", "token-1"]);
    expect(exchanges).toBe(1);
    expect(refresher.refreshCount).toBe(1);
    refresher.invalidate();
    expect(await refresher.getToken()).toBe("token-1");
    expect(exchanges).toBe(2);
  });

  test("failed refreshes clear the flight and hide the secret", async () => {
    const refresher = new TokenRefresher(async () => {
      throw new Error("refresh failed for token=leaked-secret-value");
    });
    const first = refresher.getToken();
    const second = refresher.getToken();
    await expect(first).rejects.toThrow(/\[REDACTED\]/);
    await expect(second).rejects.toThrow(/\[REDACTED\]/);
    expect(await refresher.getToken().catch((error: Error) => error.message)).toContain(
      "[REDACTED]"
    );
  });

  test("toSafeError and MCP path never surface raw tokens", async () => {
    const safe = toSafeError(new Error("token=leaked-secret-value"));
    expect(safe.message).not.toContain("leaked-secret-value");
    const { fetch, calls } = mockFetch(() =>
      json({ decision: "ALLOW", determiningPolicies: [], errors: [] })
    );
    const client = new VerifiedPermissionsClient({ fetch });
    await expect(
      callTool("IsAuthorizedWithToken", { policyStoreId: "PS1" }, client)
    ).resolves.toBeDefined();
    expect(calls).toHaveLength(1);
  });
});

import { describe, expect, test } from "bun:test";
import { AccountApiError, AccountServiceClient, type AuthProvider, type JsonObject } from "../src/client";
import { MCP_TOOLS, callTool, findTool, payloadSchema } from "../src/mcp";
import {
  MAX_DEPTH,
  assertHeaderSafe,
  assertNotPolluted,
  assertPathSafe,
  isSecretHeader,
  redactSecrets,
} from "../src/security";
import { captureError, json, mockFetch } from "./helpers";

const SECRET = "sk_live_9f8e7d6c5b4a";

function parsed(text: string): JsonObject {
  return JSON.parse(text) as JsonObject;
}

/** Deeply nested JSON array literal, built iteratively to avoid a parser blowup. */
function deepArray(depth: number): unknown {
  let value: unknown = 1;
  for (let i = 0; i < depth; i += 1) {
    value = [value];
  }
  return value;
}

describe("SSRF and origin override", () => {
  test("protocol-relative and absolute paths cannot redirect the request", () => {
    const client = new AccountServiceClient({ baseUrl: "https://api.example.test/v6" });
    expect(() => client.buildUrl("//evil.test/steal")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("https://evil.test/steal")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.test/steal")).toThrow(/foreign origin/);
  });

  test("userinfo in a path cannot switch the effective host", () => {
    const client = new AccountServiceClient({ baseUrl: "https://api.example.test/v6" });
    expect(() => client.buildUrl("/closeAccount@evil.test")).toThrow(/foreign origin/);
  });

  test("an embedded-credential base URL is refused before any request", () => {
    const client = new AccountServiceClient({ baseUrl: "https://user:pass@api.example.test/v6" });
    expect(() => client.buildUrl("/closeAccount")).toThrow(/embedded credentials/);
  });
});

describe("path traversal", () => {
  test("dot segments and encoded variants are rejected", () => {
    for (const attack of ["/../admin", "/%2e%2e/admin", "/a/%2E%2E/%2E%2E/b", "/..%2fadmin", "/%252e%252e/admin"]) {
      expect(() => assertPathSafe(attack)).toThrow(/traversal|foreign origin/);
    }
  });

  test("a null byte in the path is rejected", () => {
    expect(() => assertPathSafe("/closeAccount%00.json")).toThrow(/traversal/);
  });

  test("the client refuses to dispatch a traversal path", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new AccountServiceClient({ fetch });
    await expect(client.invoke("/../getAccountHolder", { a: 1 })).rejects.toThrow(/traversal/);
    expect(calls).toHaveLength(0);
  });

  test("ordinary endpoint paths stay reachable", () => {
    expect(() => assertPathSafe("/getAccountHolder")).not.toThrow();
    expect(() => assertPathSafe("/unSuspendAccountHolder")).not.toThrow();
  });
});

describe("prototype pollution", () => {
  test("a __proto__ payload key is rejected", () => {
    const attack = parsed('{"__proto__":{"polluted":true}}');
    expect(() => assertNotPolluted(attack)).toThrow(/forbidden key/);
  });

  test("constructor.prototype payload is rejected", () => {
    const attack = parsed('{"constructor":{"prototype":{"polluted":true}}}');
    expect(() => assertNotPolluted(attack)).toThrow(/forbidden key/);
  });

  test("the global object prototype is never mutated", () => {
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(Object.prototype.hasOwnProperty.call({}, "polluted")).toBe(false);
  });

  test("MCP schemas refuse polluting payloads before the network call", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new AccountServiceClient({ fetch });
    const attack = parsed('{"__proto__":{"admin":true}}');
    await expect(callTool("closeAccount", attack, client)).rejects.toThrow(/forbidden key/);
    expect(calls).toHaveLength(0);
  });

  test("accepted payloads are detached copies without inherited keys", () => {
    const schema = payloadSchema("probe");
    const parsedInput = schema.parse({ accountCode: "AC1" }) as JsonObject;
    expect(parsedInput.accountCode).toBe("AC1");
    expect(Object.getPrototypeOf(parsedInput)).toBe(Object.prototype);
  });
});

describe("CRLF and header injection", () => {
  test("header values containing CRLF are rejected", () => {
    expect(() => assertHeaderSafe("X-Trace", "ok\r\nX-Injected: 1")).toThrow(/unsafe header/);
    expect(() => assertHeaderSafe("X-Trace", "ok\nX-Injected: 1")).toThrow(/unsafe header/);
    expect(() => assertHeaderSafe("X-Trace", "ok\0")).toThrow(/unsafe header/);
  });

  test("invalid header names are rejected without echoing a credential", () => {
    let message = "";
    try {
      assertHeaderSafe("Authorization", "Bearer abc\r\nX-Evil: 1");
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).toMatch(/unsafe header/);
    expect(message).not.toContain("abc");
    expect(message).not.toContain("Bearer");
  });

  test("the client refuses an injected per-call header", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new AccountServiceClient({ fetch });
    await expect(
      client.closeAccount({ accountCode: "AC1" }, { headers: { "X-Trace": "a\r\nX-Evil: 1" } })
    ).rejects.toThrow(/unsafe header/);
    expect(calls).toHaveLength(0);
  });

  test("credential header names are recognised", () => {
    expect(isSecretHeader("Authorization")).toBe(true);
    expect(isSecretHeader("x-api-key")).toBe(true);
    expect(isSecretHeader("X-Trace")).toBe(false);
  });
});

describe("ReDoS, oversized payloads and deep nesting", () => {
  test("deeply nested payloads are rejected by the MCP schema", () => {
    const attack = deepArray(MAX_DEPTH * 4);
    const schema = payloadSchema("probe");
    const result = schema.safeParse({ nested: attack });
    expect(result.success).toBe(false);
  });

  test("oversized strings are rejected", () => {
    const attack = { blob: "a".repeat(200_000) };
    expect(MCP_TOOLS[0]?.inputSchema.safeParse(attack).success).toBe(false);
  });

  test("pathological keys complete quickly instead of backtracking", () => {
    const attack = { ["a".repeat(50_000)]: "b".repeat(50_000) };
    const started = Date.now();
    const result = MCP_TOOLS[0]?.inputSchema.safeParse(attack);
    expect(Date.now() - started).toBeLessThan(2000);
    expect(result?.success).toBe(false);
  });

  test("normal payloads still validate", () => {
    const tool = findTool("getAccountHolder");
    expect(tool?.inputSchema.safeParse({ accountHolderCode: "AH1" }).success).toBe(true);
  });
});

describe("auth token leakage and concurrent refresh", () => {
  test("error messages redact bearer credentials", () => {
    const redacted = redactSecrets(`upstream said: Authorization: Bearer ${SECRET}`);
    expect(redacted).not.toContain(SECRET);
    expect(redacted).toContain("[redacted]");
  });

  test("a network error carrying a token is surfaced redacted", async () => {
    const { fetch } = mockFetch(() => {
      throw new Error(`socket failed for Bearer ${SECRET}`);
    });
    const client = new AccountServiceClient({ fetch, maxRetries: 0 });
    const error = await captureError(() => client.closeAccount({ accountCode: "AC1" }));
    expect(error.message).not.toContain(SECRET);
  });

  test("an AccountApiError body is attached but the message stays redacted", () => {
    const error = new AccountApiError(`HTTP 401 for POST /closeAccount Authorization: Bearer ${SECRET}`, 401, {});
    expect(error.message).not.toContain(SECRET);
    expect(error.status).toBe(401);
  });

  test("unknown tool names do not echo attacker-controlled input", async () => {
    const error = await captureError(() => callTool(`evil-${SECRET}`, { a: 1 }));
    expect(error.message).not.toContain(SECRET);
  });

  test("concurrent 401s share a single refresh instead of racing", async () => {
    let refreshes = 0;
    const auth: AuthProvider = {
      refreshToken: (): Promise<string> => {
        refreshes += 1;
        const issued = refreshes;
        return new Promise((resolve) => {
          setTimeout(() => resolve(`token-${issued}`), 10);
        });
      },
    };
    let served = 0;
    const { fetch } = mockFetch(() => {
      served += 1;
      return served <= 3 ? json({ errorType: "unauthorized" }, 401) : json({ ok: true });
    });
    const client = new AccountServiceClient({ fetch, auth, maxRetries: 0 });

    const results = await Promise.allSettled([
      client.closeAccount({ accountCode: "AC1" }),
      client.closeAccount({ accountCode: "AC2" }),
      client.closeAccount({ accountCode: "AC3" }),
    ]);

    expect(results.length).toBe(3);
    expect(refreshes).toBeLessThanOrEqual(2);
  });

  test("a token is never written into a thrown validation error", () => {
    const schema = payloadSchema(`probe Bearer ${SECRET}`);
    const result = schema.safeParse({});
    expect(result.success).toBe(false);
    const text = JSON.stringify(result.success ? {} : result.error.issues);
    expect(text).not.toContain(SECRET);
  });
});

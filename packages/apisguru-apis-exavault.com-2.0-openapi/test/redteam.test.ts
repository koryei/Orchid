import { describe, expect, test } from "bun:test";
import { ApiError, buildUrl, createClient, type FetchLike } from "../src/client.js";
import { MCP_TOOLS, callTool, createToolContext } from "../src/mcp.js";
import {
  DANGEROUS_KEYS,
  PAYLOAD_LIMITS,
  assertSafeBaseUrl,
  assertSafeHeader,
  assertSafePayload,
  encodePathSegment,
  redactSecrets,
} from "../src/security.js";
import {
  SENSITIVE_HEADERS,
  SecureExaVaultClient,
  assertSafePathname,
  createSecureClient,
  createSecureFetch,
  createSecureToolContext,
  createSingleFlightToken,
  hardenClientConfig,
  secureTools,
} from "../src/secure.js";

const BASE = "https://example.exavault.test/api/v2";
const API_KEY = "exampleaccount-zwSuWUZ8S38h33qPS8v0s";
const ACCESS_TOKEN = "secret-access-token-value";

interface Captured {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
}

function captureFetch(status = 200, body = "{}"): { fetch: FetchLike; calls: Captured[] } {
  const calls: Captured[] = [];
  const fetch: FetchLike = async (input, init) => {
    calls.push({ url: input, method: init?.method ?? "GET", headers: new Headers(init?.headers) });
    return new Response(body, { status, headers: { "content-type": "application/json" } });
  };
  return { fetch, calls };
}

describe("redteam: SSRF and origin override", () => {
  test("rejects non-http(s) protocols, embedded credentials and absolute overrides", () => {
    expect(() => new SecureExaVaultClient({ baseUrl: "file:///etc/passwd" })).toThrow();
    expect(() => new SecureExaVaultClient({ baseUrl: "https://user:pass@evil.test/api/v2" })).toThrow();
    expect(() => new SecureExaVaultClient({ baseUrl: "https://evil.test/api/v2?next=http://169.254.169.254" })).toThrow();
    expect(() => new SecureExaVaultClient({ baseUrl: "https://evil.test/api/../metadata" })).toThrow();
    expect(() => new SecureExaVaultClient({ baseUrl: "https://evil.test/api\r\nHost: metadata" })).toThrow();
  });

  test("pins every request to the configured origin even when a fetch proxy rewrites it", async () => {
    const { fetch, calls } = captureFetch();
    const secureFetch = createSecureFetch(BASE, fetch);
    await secureFetch(`${BASE}/account`, { method: "GET" });
    expect(calls.length).toBe(1);
    await expect(secureFetch("https://169.254.169.254/latest/meta-data", { method: "GET" })).rejects.toThrow(
      "escaped the configured origin"
    );
    await expect(secureFetch("https://example.exavault.test@evil.test/api/v2/account")).rejects.toThrow();
    expect(calls.length).toBe(1);
  });

  test("secure client refuses to follow a hostile base URL at construction", () => {
    expect(() => createSecureClient({ baseUrl: "ftp://169.254.169.254/" })).toThrow();
    expect(() => assertSafeBaseUrl("gopher://internal")).toThrow();
    const client = createSecureClient({ baseUrl: BASE });
    expect(client.baseUrl.startsWith("https://example.exavault.test/api/v2")).toBe(true);
  });
});

describe("redteam: path traversal", () => {
  test("blocks raw, encoded and double-encoded traversal in path parameters", () => {
    for (const payload of ["../admin", "..%2fadmin", "%2e%2e%2fadmin", "%252e%252e%252fadmin", "a\\b", "a/b", "."]) {
      expect(() => buildUrl(BASE, "/resources/{id}", { id: payload })).toThrow();
      expect(() => encodePathSegment(payload)).toThrow();
    }
    expect(() => buildUrl(BASE, "/resources/{id}", { id: "a%00b" })).toThrow();
    expect(encodePathSegment("key 1")).toBe("key%201");
  });

  test("rejects dot-segments that a server would normalise on the wire", async () => {
    const { fetch, calls } = captureFetch();
    const secureFetch = createSecureFetch(BASE, fetch);
    await expect(secureFetch(`${BASE}/resources/%252e%252e/%252e%252e/admin`, { method: "GET" })).rejects.toThrow();
    await expect(secureFetch(`${BASE}/resources/%2e%2e%2fadmin`, { method: "GET" })).rejects.toThrow();
    expect(calls.length).toBe(0);
    expect(() => assertSafePathname("/resources/%2e%2e/secret")).toThrow();
    expect(() => assertSafePathname("/resources/../secret")).toThrow();
    expect(() => assertSafePathname("/resources/42")).not.toThrow();
  });

  test("the client never sends a traversal payload to the transport", async () => {
    const { fetch, calls } = captureFetch();
    const client = createClient({ baseUrl: BASE, fetch });
    await expect(client.getSSHKey("../users")).rejects.toThrow();
    expect(calls.length).toBe(0);
  });
});

describe("redteam: prototype pollution", () => {
  test("rejects __proto__, constructor and prototype keys at any depth", () => {
    expect(DANGEROUS_KEYS.has("__proto__")).toBe(true);
    expect(() => assertSafePayload({ a: { constructor: { prototype: { admin: true } } } })).toThrow();
    const parsed = JSON.parse('{"nested":{"__proto__":{"isAdmin":true}}}') as unknown;
    expect(() => assertSafePayload(parsed)).toThrow();
    expect(({} as { isAdmin?: boolean }).isAdmin).toBeUndefined();
  });

  test("screens JSON bodies before they are written to the wire", async () => {
    const { fetch, calls } = captureFetch();
    const secureFetch = createSecureFetch(BASE, fetch);
    const headerless = { method: "POST", headers: { "content-type": "application/json" } };
    await expect(
      secureFetch(`${BASE}/account`, { ...headerless, body: '{"quota":{"__proto__":{"admin":true}}}' })
    ).rejects.toThrow();
    await expect(secureFetch(`${BASE}/account`, { ...headerless, body: '{"a":' })).rejects.toThrow();
    expect(calls.length).toBe(0);
  });

  test("MCP tool handlers reject polluting input before Zod parsing", async () => {
    const context = createSecureToolContext({ baseUrl: BASE, fetch: captureFetch().fetch });
    await expect(
      callTool("exavault_updateAccount", JSON.parse('{"__proto__":{"admin":true}}') as unknown, context)
    ).rejects.toThrow();
    const secured = secureTools(MCP_TOOLS);
    const tool = secured.find((candidate) => candidate.name === "exavault_addUser");
    expect(tool).toBeDefined();
    await expect(tool?.handler(JSON.parse('{"constructor":{"prototype":{}}}'), context)).rejects.toThrow();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CRLF and NUL in auth and custom headers", async () => {
    expect(() => createClient({ accessToken: "abc\r\nX-Evil: 1" })).toThrow();
    expect(() => createClient({ apiKey: "abc\nX-Evil: 1" })).toThrow();
    expect(() => createClient({ headers: { "X-Test": "a\nb" } })).toThrow();
    expect(() => createClient({ headers: { "X-Test": "a\0b" } })).toThrow();
    expect(() => assertSafeHeader("X Bad Name", "value")).toThrow();
    expect(() => assertSafeHeader("X-Test", "value\r\nInjected: 1")).toThrow();
    const { fetch, calls } = captureFetch();
    const secureFetch = createSecureFetch(BASE, fetch);
    await expect(
      secureFetch(`${BASE}/account`, { method: "GET", headers: { "X-Test": "ok\r\nX-Evil: 1" } })
    ).rejects.toThrow();
    expect(calls.length).toBe(0);
  });

  test("rejects CRLF in query values used for URL construction", () => {
    expect(() => buildUrl(BASE, "/account", undefined, { include: "a\r\nHost: evil" })).toThrow();
    expect(() => buildUrl(BASE, "/account", undefined, { include: "a\0b" })).toThrow();
  });
});

describe("redteam: ReDoS and payload budgets in MCP schemas", () => {
  const tool = (name: string) => {
    const found = MCP_TOOLS.find((candidate) => candidate.name === name);
    if (!found) throw new Error(`missing tool ${name}`);
    return found;
  };

  test("deeply nested input is rejected quickly instead of blowing the stack", () => {
    let nested: unknown = "leaf";
    for (let i = 0; i < PAYLOAD_LIMITS.maxDepth + 8; i += 1) nested = { child: nested };
    expect(() => assertSafePayload(nested)).toThrow("nesting depth");
    const hugeArray = new Array<number>(PAYLOAD_LIMITS.maxArrayLength + 1).fill(1);
    expect(() => assertSafePayload({ resources: hugeArray })).toThrow("oversized array");
    expect(() => assertSafePayload("x".repeat(PAYLOAD_LIMITS.maxStringLength + 1))).toThrow("oversized string");
  });

  test("oversized values fail the strict Zod schema without catastrophic backtracking", () => {
    const started = Date.now();
    const result = tool("exavault_sendWelcomeEmail").inputSchema.safeParse({ username: "a".repeat(100_000) });
    expect(result.success).toBe(false);
    expect(Date.now() - started).toBeLessThan(1_000);
    const email = tool("exavault_addEmailList").inputSchema.safeParse({
      name: "list",
      emails: new Array<string>(PAYLOAD_LIMITS.maxArrayLength + 1).fill("a@b.test"),
    });
    expect(email.success).toBe(false);
    expect(tool("exavault_getAccount").inputSchema.safeParse({ include: 1 }).success).toBe(false);
    expect(tool("exavault_getAccount").inputSchema.safeParse({ include: "x", extra: true }).success).toBe(false);
  });
});

describe("redteam: credential leakage and refresh races", () => {
  test("error bodies are redacted before they reach the caller", async () => {
    const leaky: FetchLike = async () =>
      new Response(`upstream said: token=${ACCESS_TOKEN} key=${API_KEY}`, {
        status: 401,
        headers: { "content-type": "application/json" },
      });
    const client = createSecureClient({ baseUrl: BASE, fetch: leaky, accessToken: ACCESS_TOKEN, apiKey: API_KEY });
    try {
      await client.getAccount();
      throw new Error("expected the request to fail");
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const body = error instanceof ApiError ? JSON.stringify(error.body) : "";
      expect(`${message}${body}`).not.toContain(ACCESS_TOKEN);
      expect(`${message}${body}`).not.toContain(API_KEY);
    }
    expect(redactSecrets(`boom ${ACCESS_TOKEN}`, [ACCESS_TOKEN])).toBe("boom [REDACTED]");
    expect(SENSITIVE_HEADERS.includes("ev-access-token")).toBe(true);
  });

  test("transport failures are redacted and never echo the credential", async () => {
    const failing: FetchLike = async () => {
      throw new Error(`socket closed while sending ${ACCESS_TOKEN}`);
    };
    const client = createSecureClient({ baseUrl: BASE, fetch: failing, accessToken: ACCESS_TOKEN, maxRetries: 0 });
    await expect(client.getAccount()).rejects.toThrow("[REDACTED]");
    await expect(client.getAccount()).rejects.not.toThrow(ACCESS_TOKEN);
  });

  test("concurrent refreshes collapse into a single in-flight request", async () => {
    let issued = 0;
    const refresher = createSingleFlightToken(async () => {
      issued += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `token-${issued}`;
    });
    const tokens = await Promise.all(Array.from({ length: 25 }, () => refresher.getToken()));
    expect(issued).toBe(1);
    expect(new Set(tokens).size).toBe(1);
    expect(tokens[0]).toBe("token-1");
    refresher.invalidate();
    const next = await refresher.getToken();
    expect(next).toBe("token-2");
    expect(issued).toBe(2);
  });

  test("a failed refresh is not cached and its message is redacted", async () => {
    let attempts = 0;
    const refresher = createSingleFlightToken(async () => {
      attempts += 1;
      if (attempts === 1) throw new Error(`refresh rejected for ${ACCESS_TOKEN}`);
      return "fresh-token";
    }, [ACCESS_TOKEN]);
    await expect(refresher.getToken()).rejects.toThrow("[REDACTED]");
    expect(await refresher.getToken()).toBe("fresh-token");
    expect(attempts).toBe(2);
  });

  test("hardenClientConfig keeps the origin and strips unsafe header values", () => {
    const hardened = hardenClientConfig({ baseUrl: BASE, accessToken: ACCESS_TOKEN, fetch: captureFetch().fetch });
    expect(hardened.baseUrl?.startsWith("https://example.exavault.test/api/v2")).toBe(true);
    expect(hardened.accessToken).toBe(ACCESS_TOKEN);
    expect(() => hardenClientConfig({ baseUrl: BASE, headers: { "X-Test": "a\r\nb" } })).toThrow();
    const client = new SecureExaVaultClient({ baseUrl: BASE, fetch: captureFetch().fetch });
    expect(client.baseUrl.startsWith("https://example.exavault.test/api/v2")).toBe(true);
  });

  test("the MCP context is wired to the hardened client", async () => {
    const { fetch, calls } = captureFetch(200, JSON.stringify({ data: { id: 1 } }));
    const context = createToolContext({ baseUrl: BASE, fetch });
    await callTool("exavault_getAccount", {}, context);
    expect(calls[0]?.url.startsWith(BASE)).toBe(true);
  });
});

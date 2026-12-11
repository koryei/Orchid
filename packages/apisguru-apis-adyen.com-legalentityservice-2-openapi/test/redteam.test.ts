import { describe, expect, test } from "bun:test";
import { DEFAULT_BASE_URL, LegalEntityClient, LegalEntityError, createClient, type Document } from "../src/client";
import { findTool } from "../src/mcp";
import {
  DEFAULT_ALLOWED_HOSTS,
  SecurityError,
  assertNoPrototypePollution,
  assertSafeBaseUrl,
  assertSafePayload,
  createSingleFlight,
  isHostAllowed,
  isInternalHost,
  redactSecrets,
  safeAssign,
  safeHeader,
  safeLogValue,
  safePathParam,
  scanPayload,
} from "../src/security";

const API_KEY = "AQEohSECRETsecretVALUE1234567890abcdef";

interface Captured {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(responder: () => Response, captured: Captured[] = []): typeof globalThis.fetch {
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    captured.push({ url, method: init?.method ?? "GET", headers: new Headers(init?.headers) });
    return responder();
  };
  return impl as typeof globalThis.fetch;
}

const okResponse = (): Response =>
  new Response(JSON.stringify({ id: "LE1", themes: [] }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

const errorOf = async (run: Promise<unknown>): Promise<Error> => {
  const caught = await run.then(
    () => null,
    (error: unknown) => error
  );
  if (caught === null) throw new Error("attack was not refused");
  return caught as Error;
};

describe("redteam: SSRF and origin override", () => {
  test("cloud metadata address is refused before any request is sent", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      baseUrl: "http://169.254.169.254/latest/meta-data",
      fetch: mockFetch(okResponse, captured),
    });
    const error = await errorOf(client.listHostedOnboardingPageThemes());
    expect(error).toBeInstanceOf(LegalEntityError);
    expect(error.message).toContain("private or internal");
    expect(captured.length).toBe(0);
  });

  test("loopback, private and internal hosts are classified as internal", () => {
    const hosts = ["localhost", "127.0.0.1", "10.1.2.3", "192.168.0.5", "172.20.1.1", "metadata.google.internal", "[::1]"];
    for (const host of hosts) {
      expect(isInternalHost(host)).toBe(true);
    }
    expect(isInternalHost("kyc-test.adyen.com")).toBe(false);
  });

  test("userinfo-based origin override is rejected", () => {
    const attack = "https://kyc-test.adyen.com@evil.example/lem/v2";
    expect(() => assertSafeBaseUrl(attack)).toThrow(SecurityError);
    const parsed = new URL(attack);
    expect(parsed.hostname).toBe("evil.example");
    expect(isHostAllowed(parsed.hostname)).toBe(false);
  });

  test("strict allow-list blocks look-alike domains", async () => {
    expect(isHostAllowed("adyen.com.evil.example")).toBe(false);
    expect(isHostAllowed("eviladyen.com")).toBe(false);
    expect(isHostAllowed("kyc-test.adyen.com")).toBe(true);
    const client = createClient({
      baseUrl: "https://adyen.com.evil.example/lem/v2",
      allowedHosts: DEFAULT_ALLOWED_HOSTS,
      fetch: mockFetch(okResponse),
    });
    const error = await errorOf(client.listHostedOnboardingPageThemes());
    expect(error.message).toContain("not in the allowed list");
  });
});

describe("redteam: path traversal", () => {
  const payloads = ["../admin", "..%2fadmin", "%2e%2e%2fadmin", "a/../../etc/passwd", "..\\windows", "%2e%2e"];

  test("traversal payloads in path parameters are refused", () => {
    for (const payload of payloads) {
      expect(() => safePathParam("id", payload)).toThrow(SecurityError);
    }
  });

  test("encoded slashes and control characters are refused", () => {
    expect(() => safePathParam("id", "a%2Fb")).toThrow(SecurityError);
    expect(() => safePathParam("id", "a%5Cb")).toThrow(SecurityError);
    expect(() => safePathParam("id", "a%00b")).toThrow(SecurityError);
    expect(safePathParam("id", "LE/1")).toBe("LE%2F1");
  });

  test("client refuses traversal ids and never issues a request", async () => {
    const captured: Captured[] = [];
    const client = createClient({ fetch: mockFetch(okResponse, captured) });
    const error = await errorOf(client.getLegalEntity("../../transferInstruments"));
    expect(error).toBeInstanceOf(LegalEntityError);
    expect(error.message).toContain("Path traversal");
    expect(captured.length).toBe(0);
  });
});

describe("redteam: prototype pollution", () => {
  test("__proto__ and constructor.prototype keys are rejected", () => {
    const protoAttack = JSON.parse('{"__proto__":{"polluted":true}}') as Record<string, unknown>;
    const ctorAttack = JSON.parse('{"constructor":{"prototype":{"polluted":true}}}') as Record<string, unknown>;
    expect(() => assertNoPrototypePollution(protoAttack)).toThrow(SecurityError);
    expect(() => assertNoPrototypePollution(ctorAttack)).toThrow(SecurityError);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("safeAssign copies into a null-prototype object", () => {
    const source = JSON.parse('{"id":"LE1","nested":{"a":1}}') as Record<string, unknown>;
    const copy = safeAssign(source);
    expect(Object.getPrototypeOf(copy)).toBeNull();
    expect(copy.id).toBe("LE1");
    expect(() => safeAssign(JSON.parse('{"__proto__":{"x":1}}') as Record<string, unknown>)).toThrow(SecurityError);
  });

  test("client refuses a polluted request body", async () => {
    const captured: Captured[] = [];
    const client = createClient({ fetch: mockFetch(okResponse, captured) });
    const body = JSON.parse('{"description":"doc","type":"vatDocument","__proto__":{"isAdmin":true}}') as Document;
    const error = await errorOf(client.updateDocument("DOC1", body));
    expect(error).toBeInstanceOf(LegalEntityError);
    expect(error.message).toContain("Dangerous object key");
    expect(captured.length).toBe(0);
  });

  test("MCP schema refuses polluted tool input", () => {
    const tool = findTool("updateLegalEntity");
    if (!tool) throw new Error("tool missing");
    const attack = JSON.parse('{"id":"LE1","body":{"__proto__":{"isAdmin":true}}}') as unknown;
    expect(tool.inputSchema.safeParse(attack).success).toBe(false);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("CRLF in header values is refused", () => {
    expect(() => safeHeader("X-Test", "value\r\nX-Injected: 1")).toThrow(SecurityError);
    expect(() => safeHeader("X-Test", "value\nX-Injected: 1")).toThrow(SecurityError);
    expect(() => safeHeader("X-Test", "value\u0000")).toThrow(SecurityError);
  });

  test("invalid header names are refused", () => {
    expect(() => safeHeader("X Bad Name", "value")).toThrow(SecurityError);
    expect(safeHeader("X-Requested-Verification-Code", "0_0001")).toEqual(["X-Requested-Verification-Code", "0_0001"]);
  });

  test("client refuses CRLF in the API key and in custom headers", async () => {
    const captured: Captured[] = [];
    const keyClient = createClient({ apiKey: "key\r\nX-Injected: 1", fetch: mockFetch(okResponse, captured) });
    const keyError = await errorOf(keyClient.listHostedOnboardingPageThemes());
    expect(keyError.message).toContain("CRLF");

    const headerClient = createClient({
      headers: { "X-Custom": "a\r\nX-Injected: 1" },
      fetch: mockFetch(okResponse, captured),
    });
    const headerError = await errorOf(headerClient.listHostedOnboardingPageThemes());
    expect(headerError.message).toContain("CRLF");
    expect(captured.length).toBe(0);
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("deeply nested payloads are refused without overflowing the stack", () => {
    let deep: unknown = { value: 1 };
    for (let index = 0; index < 200; index += 1) deep = { nested: deep };
    expect(scanPayload(deep)[0]).toBe("Payload nesting too deep");
    expect(() => assertSafePayload(deep)).toThrow(SecurityError);
  });

  test("oversized payloads are refused", () => {
    expect(() => assertSafePayload({ blob: "a".repeat(64) }, 16)).toThrow(SecurityError);
  });

  test("wide payloads scan quickly", () => {
    const wide = { items: Array.from({ length: 500 }, (_, index) => ({ index, label: `item-${index}` })) };
    const started = Date.now();
    expect(scanPayload(wide)).toEqual([]);
    expect(Date.now() - started).toBeLessThan(1000);
  });

  test("MCP schema rejects a deeply nested legal entity payload", () => {
    const tool = findTool("createLegalEntity");
    if (!tool) throw new Error("tool missing");
    let nested: Record<string, unknown> = { type: "individual" };
    for (let index = 0; index < 200; index += 1) nested = { body: nested };
    expect(tool.inputSchema.safeParse(nested).success).toBe(false);
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("redactSecrets removes bearer, basic and API-key material", () => {
    const raw = `Authorization: Bearer ${API_KEY} X-API-Key: ${API_KEY} password=hunter2`;
    const redacted = redactSecrets(raw);
    expect(redacted).not.toContain(API_KEY);
    expect(redacted).not.toContain("hunter2");
    expect(redacted).toContain("[redacted]");
  });

  test("error bodies never echo the credential", async () => {
    const client = createClient({
      apiKey: API_KEY,
      maxRetries: 0,
      fetch: mockFetch(
        () =>
          new Response(JSON.stringify({ message: `invalid key ${API_KEY}`, status: 401 }), {
            status: 401,
            headers: { "Content-Type": "application/json" },
          })
      ),
    });
    const error = await errorOf(client.listHostedOnboardingPageThemes());
    expect(error).toBeInstanceOf(LegalEntityError);
    expect(error.message).not.toContain(API_KEY);
    expect(JSON.stringify((error as LegalEntityError).body)).not.toContain(API_KEY);
  });

  test("safeLogValue flattens CRLF and redacts secrets", () => {
    const line = safeLogValue(`token=${API_KEY}\r\ninjected`);
    expect(line).not.toContain(API_KEY);
    expect(line).not.toContain("\n");
  });

  test("concurrent refresh calls share a single in-flight request", async () => {
    let calls = 0;
    let issued = 0;
    const refresh = createSingleFlight(async () => {
      calls += 1;
      issued += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `token-${issued}`;
    });
    const tokens = await Promise.all([refresh(), refresh(), refresh(), refresh()]);
    expect(calls).toBe(1);
    expect(new Set(tokens).size).toBe(1);
  });

  test("the client refreshes the token once for concurrent requests", async () => {
    let calls = 0;
    const captured: Captured[] = [];
    const client = new LegalEntityClient({
      tokenProvider: async () => {
        calls += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `access-${calls}`;
      },
      fetch: mockFetch(okResponse, captured),
    });
    await Promise.all([
      client.listHostedOnboardingPageThemes(),
      client.listHostedOnboardingPageThemes(),
      client.listHostedOnboardingPageThemes(),
    ]);
    expect(calls).toBe(1);
    expect((captured[0]?.headers.get("Authorization") ?? "").startsWith("Bearer access-")).toBe(true);
  });

  test("default base URL stays on the Adyen origin", () => {
    expect(new URL(DEFAULT_BASE_URL).hostname).toBe("kyc-test.adyen.com");
  });
});

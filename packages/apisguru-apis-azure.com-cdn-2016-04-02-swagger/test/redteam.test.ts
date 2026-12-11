import { describe, expect, test } from "bun:test";
import {
  ApiError,
  MAX_BODY_BYTES,
  TokenManager,
  assertSafeJson,
  assertUsableToken,
  buildPath,
  createClient,
  createTools,
  parseBaseUrl,
  redactSecrets,
  redactToken,
  redactValue,
  safeJsonStringify,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizeHostName,
  sanitizePathParam,
} from "../src/index.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Record<string, string>;
}

const SCOPE = { subscriptionId: "sub-1", resourceGroupName: "rg", profileName: "profile-1" };
const ENDPOINT_SCOPE = { ...SCOPE, endpointName: "endpoint-1" };
const LEAKY_TOKEN = "eyJhbGciOiJIUzI1NiJ9.secret-payload.signature";

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headers: Record<string, string> = {};
    new Headers(init?.headers).forEach((value, key) => {
      headers[key] = value;
    });
    calls.push({ url: String(input), method: init?.method ?? "GET", headers });
    return queue.shift() ?? jsonResponse({}, 200);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("redteam: SSRF and origin override", () => {
  test("rejects a base URL carrying embedded credentials", () => {
    expect(() => parseBaseUrl("https://user:pass@management.azure.com")).toThrow("must not contain credentials");
  });

  test("rejects a base URL with a traversal path", () => {
    expect(() => parseBaseUrl("https://management.azure.com/../../etc")).toThrow("traversal");
  });

  test("keeps the request origin pinned to the configured base during a path override attempt", async () => {
    const mock = makeFetch([jsonResponse({ value: [] })]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://management.azure.com" });
    await client.listProfilesByResourceGroup({ subscriptionId: "sub-1", resourceGroupName: "rg" });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.host).toBe("management.azure.com");
  });

  test("rejects a protocol-relative path that would escape the origin", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://management.azure.com" });
    const clientInternal = client as unknown as { buildUrl: (path: string) => string };
    expect(() => clientInternal.buildUrl("//evil.test/steal")).toThrow("Invalid request path");
    expect(mock.calls.length).toBe(0);
  });

  test("refuses host names that point at loopback or link-local metadata", () => {
    expect(sanitizeHostName("cdn.example.com")).toBe("cdn.example.com");
    expect(() => sanitizeHostName("169.254.169.254")).toThrow("private address");
    expect(() => sanitizeHostName("localhost")).toThrow("private address");
    expect(() => sanitizeHostName("10.0.0.5")).toThrow("private address");
    expect(() => sanitizeHostName("cdn.example.com/../admin")).toThrow("Invalid host name");
  });
});

describe("redteam: path traversal", () => {
  test("blocks dot-dot, encoded dots, encoded slashes and backslashes", () => {
    for (const payload of ["../admin", "..%2fadmin", "%2e%2e/admin", "a\\b", "%2E%2E", "..", "./x"]) {
      expect(() => sanitizePathParam(payload)).toThrow("Unsafe path parameter");
    }
  });

  test("blocks control characters and NUL bytes in path parameters", () => {
    expect(() => sanitizePathParam("rg\r\nX-Injected: 1")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("rg\u0000")).toThrow("Unsafe path parameter");
  });

  test("rejects an oversized path parameter instead of building a huge URL", () => {
    expect(() => sanitizePathParam("a".repeat(2000))).toThrow("Unsafe path parameter");
  });

  test("buildPath refuses traversal in any template slot", () => {
    expect(() => buildPath("/subscriptions/{subscriptionId}/profiles", { subscriptionId: "../../secrets" })).toThrow(
      "Unsafe path parameter"
    );
  });

  test("the client refuses a traversal in the resource group before any fetch", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });
    await expect(
      client.listProfilesByResourceGroup({ subscriptionId: "sub-1", resourceGroupName: "../subscriptions" })
    ).rejects.toThrow("Unsafe path parameter");
    expect(mock.calls.length).toBe(0);
  });
});

describe("redteam: prototype pollution", () => {
  test("assertSafeJson rejects __proto__ and constructor keys", () => {
    const protoPayload = JSON.parse('{"__proto__":{"polluted":true}}') as Record<string, unknown>;
    expect(() => assertSafeJson(protoPayload)).toThrow("Unsafe object key");
    const constructorPayload = JSON.parse('{"constructor":{"prototype":{"polluted":true}}}') as Record<string, unknown>;
    expect(() => assertSafeJson(constructorPayload)).toThrow("Unsafe object key");
  });

  test("prototype is not polluted after a rejected payload", () => {
    const payload = JSON.parse('{"__proto__":{"polluted":true}}') as Record<string, unknown>;
    expect(() => safeJsonStringify(payload)).toThrow("Unsafe object key");
    const probe = {} as Record<string, unknown>;
    expect(probe.polluted).toBeUndefined();
  });

  test("the client refuses a polluting body without calling fetch", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });
    const body = JSON.parse('{"location":"westus","sku":{},"__proto__":{"admin":true}}') as {
      location: string;
      sku: Record<string, string>;
    };
    await expect(client.createProfile({ ...SCOPE, body })).rejects.toThrow("Unsafe object key");
    expect(mock.calls.length).toBe(0);
  });

  test("cyclic payloads are rejected rather than overflowing the stack", () => {
    const cyclic: Record<string, unknown> = { name: "loop" };
    cyclic.self = cyclic;
    expect(() => assertSafeJson(cyclic)).toThrow("Cyclic payload");
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CRLF, NUL and oversized header values", () => {
    expect(() => sanitizeHeaderValue("a\r\nX-Evil: 1")).toThrow("Invalid CRLF sequence");
    expect(() => sanitizeHeaderValue("a\nb")).toThrow("Invalid CRLF sequence");
    expect(() => sanitizeHeaderValue("a\u0000b")).toThrow("Invalid CRLF sequence");
    expect(() => sanitizeHeaderValue("a".repeat(9000))).toThrow("Invalid CRLF sequence");
  });

  test("rejects header names that are not RFC 7230 tokens", () => {
    expect(sanitizeHeaderName("x-api-key")).toBe("x-api-key");
    expect(() => sanitizeHeaderName("x evil: 1")).toThrow("Invalid header name");
    expect(() => sanitizeHeaderName("x-evil\r\nHost")).toThrow("Invalid header name");
  });

  test("the client refuses an injected authorization header before fetching", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, headers: { authorization: `Bearer ${LEAKY_TOKEN}\r\nX-Evil: 1` } });
    await expect(client.listOperations()).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("rejects deeply nested JSON", () => {
    let payload: Record<string, unknown> = { leaf: 1 };
    for (let depth = 0; depth < 40; depth++) {
      payload = { nested: payload };
    }
    expect(() => assertSafeJson(payload)).toThrow("nesting too deep");
  });

  test("rejects oversized arrays, objects and strings", () => {
    expect(() => assertSafeJson({ items: new Array(1000).fill(1) })).toThrow("array too long");
    expect(() => assertSafeJson({ big: "x".repeat(9000) })).toThrow("string too long");
    const wide: Record<string, number> = {};
    for (let index = 0; index < 400; index++) {
      wide[`k${index}`] = index;
    }
    expect(() => assertSafeJson(wide)).toThrow("too many keys");
    expect(() => safeJsonStringify({ big: "y".repeat(MAX_BODY_BYTES) })).toThrow("Payload");
  });

  test("handles a pathological dotted string in linear time", () => {
    const hostile = "a.".repeat(400);
    const started = Date.now();
    expect(sanitizePathParam(hostile).length).toBeGreaterThan(0);
    expect(Date.now() - started).toBeLessThan(1000);
  });

  test("MCP schemas reject oversized arrays via safeParse", () => {
    const tools = createTools({ fetch: makeFetch([jsonResponse({})]).fetch });
    const purge = tools.find((tool) => tool.name === "cdn_endpoints_purge_content");
    expect(purge).toBeDefined();
    if (!purge) return;
    const tooMany = purge.inputSchema.safeParse({
      ...ENDPOINT_SCOPE,
      body: { contentPaths: new Array(500).fill("/index.html") },
    });
    expect(tooMany.success).toBe(false);
    const ok = purge.inputSchema.safeParse({ ...ENDPOINT_SCOPE, body: { contentPaths: ["/index.html"] } });
    expect(ok.success).toBe(true);
  });
});

describe("redteam: auth token leakage and refresh races", () => {
  test("ApiError redacts bearer tokens from messages and bodies", () => {
    const error = new ApiError(`HTTP 401 Bearer ${LEAKY_TOKEN}`, 401, {
      message: `token=${LEAKY_TOKEN}`,
      authorization: `Bearer ${LEAKY_TOKEN}`,
    });
    const serialized = JSON.stringify({ message: error.message, body: error.body });
    expect(serialized).not.toContain(LEAKY_TOKEN);
    expect(error.message).toContain("HTTP 401");
  });

  test("redactSecrets and redactValue mask common credential shapes", () => {
    const text = redactSecrets(`sig=abc123&access_token=${LEAKY_TOKEN}`);
    expect(text).not.toContain(LEAKY_TOKEN);
    expect(text).not.toContain("abc123");
    const value = redactValue({ token: LEAKY_TOKEN, nested: { password: "hunter2" } }) as Record<string, unknown>;
    expect(JSON.stringify(value)).not.toContain(LEAKY_TOKEN);
    expect(JSON.stringify(value)).not.toContain("hunter2");
  });

  test("redactToken removes an exact secret and assertUsableToken rejects CRLF tokens", () => {
    expect(redactToken(`failed for ${LEAKY_TOKEN}`, LEAKY_TOKEN)).toBe("failed for [REDACTED]");
    expect(() => assertUsableToken("abc\r\nX-Evil: 1")).toThrow("Invalid access token");
    expect(() => assertUsableToken("")).toThrow("Invalid access token");
  });

  test("concurrent refreshes are de-duplicated into a single acquisition", async () => {
    let acquisitions = 0;
    const manager = new TokenManager({
      acquire: async () => {
        acquisitions += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return LEAKY_TOKEN;
      },
    });
    const tokens = await Promise.all([manager.get(), manager.get(), manager.get(), manager.get()]);
    expect(new Set(tokens)).toEqual(new Set([LEAKY_TOKEN]));
    expect(acquisitions).toBe(1);
    expect(manager.refreshCount).toBe(1);
  });

  test("a failed refresh never echoes the provider error and allows a retry", async () => {
    let attempt = 0;
    const manager = new TokenManager({
      acquire: async () => {
        attempt += 1;
        if (attempt === 1) {
          throw new Error(`refresh failed for ${LEAKY_TOKEN}`);
        }
        return "fresh-token";
      },
    });
    await expect(manager.get()).rejects.toThrow("Authentication failed");
    manager.invalidate();
    await expect(manager.get()).resolves.toBe("fresh-token");
  });

  test("a leaked token in a server error body is redacted on the ApiError", async () => {
    const mock = makeFetch([
      jsonResponse({ code: "Unauthorized", message: `Bearer ${LEAKY_TOKEN} expired` }, 401),
    ]);
    const client = createClient({ fetch: mock.fetch, headers: { authorization: `Bearer ${LEAKY_TOKEN}` } });
    try {
      await client.listOperations();
      throw new Error("expected an ApiError");
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      expect(JSON.stringify({ message: (error as Error).message, body: (error as ApiError).body })).not.toContain(
        LEAKY_TOKEN
      );
    }
  });
});

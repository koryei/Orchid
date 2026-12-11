import { describe, expect, test } from "bun:test";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";
import { ProductLibraryClient, createClient, type FetchLike } from "../src/client";
import {
  HardenedProductLibraryClient,
  TokenRefreshCoordinator,
  callToolSafely,
  createHardenedClient,
  safeHeader,
} from "../src/hardened";
import {
  MAX_INPUT_DEPTH,
  assertNoPrototypePollution,
  assertSafeInput,
  parseBaseUrl,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizePathParam,
} from "../src/security";

const ORG = "11111111-1111-4111-8111-111111111111";
const PRODUCT = "22222222-2222-4222-8222-222222222222";
const SECRET = "super-secret-token-value";

function okFetch(): FetchLike {
  return async () => new Response(JSON.stringify({ ok: true }), { status: 200 });
}

function jsonFetch(body: unknown): FetchLike {
  return async () => new Response(JSON.stringify(body), { status: 200 });
}

describe("1. SSRF / origin override", () => {
  test("credential-bearing base URL is refused before any request", async () => {
    let called = 0;
    const fetchImpl: FetchLike = async () => {
      called += 1;
      return new Response("{}", { status: 200 });
    };
    const client = new HardenedProductLibraryClient({
      baseUrl: "https://products.izettle.com@evil.test",
      fetch: fetchImpl,
    });
    expect(() => client.buildUrl("/v1/taxes")).toThrow("must not embed credentials");
    await expect(client.getTaxRates()).rejects.toThrow("must not embed credentials");
    expect(called).toBe(0);
  });

  test("non-HTTP(S) schemes and control characters are refused", () => {
    expect(() => parseBaseUrl("file:///etc/passwd")).toThrow("Unsupported protocol");
    expect(() => parseBaseUrl("gopher://evil.test")).toThrow("Unsupported protocol");
    expect(() => parseBaseUrl("https://evil.test/\r\nHost: x")).toThrow("Invalid base URL");
    expect(parseBaseUrl("https://products.izettle.com").origin).toBe("https://products.izettle.com");
  });

  test("built URLs stay on the configured origin", () => {
    const client = createHardenedClient({ baseUrl: "https://example.test/base" });
    const url = client.buildUrl("/v1/taxes/{taxRateUuid}", { taxRateUuid: PRODUCT });
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(`/base/v1/taxes/${PRODUCT}`);
  });
});

describe("2. Path traversal", () => {
  test("dot segments, encoded slashes and backslashes are rejected", () => {
    for (const hostile of ["../secret", "..", ".", "a/b", "a\\b", "%2e%2e%2fadmin", "%2F", "a%5Cb"]) {
      expect(() => sanitizePathParam(hostile)).toThrow();
    }
  });

  test("path traversal in a UUID parameter never reaches fetch", async () => {
    let called = 0;
    const fetchImpl: FetchLike = async () => {
      called += 1;
      return new Response("{}", { status: 200 });
    };
    const client = createClient({ fetch: fetchImpl });
    await expect(client.getProduct(ORG, "../../organizations")).rejects.toThrow(
      "Unsafe path parameter"
    );
    await expect(client.getTaxRate("..%2f..%2fsettings")).rejects.toThrow(
      "Unsafe path parameter"
    );
    expect(called).toBe(0);
  });

  test("NUL bytes and over-long path values are rejected", () => {
    expect(() => sanitizePathParam("abc\u0000def")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a".repeat(257))).toThrow("Path parameter too long");
    expect(sanitizePathParam("safe-value")).toBe("safe-value");
  });
});

describe("3. Prototype pollution", () => {
  test("__proto__ / constructor / prototype keys are rejected", () => {
    expect(() => assertNoPrototypePollution(JSON.parse('{"__proto__":{"polluted":true}}'))).toThrow(
      "Prototype pollution key rejected"
    );
    expect(() =>
      assertNoPrototypePollution(JSON.parse('{"a":{"constructor":{"prototype":{"x":1}}}}'))
    ).toThrow("Prototype pollution key rejected");
    expect(assertNoPrototypePollution(JSON.parse('{"name":"Coffee","n":1}'))).toBeUndefined();
  });

  test("polluting payloads never mutate Object.prototype", () => {
    const payload: unknown = JSON.parse('{"__proto__":{"injected":"yes"}}');
    expect(() => assertSafeInput(payload)).toThrow("Prototype pollution key rejected");
    expect(({} as Record<string, unknown>).injected).toBeUndefined();
  });
});

describe("4. CRLF / header injection", () => {
  test("header values with CRLF are refused", () => {
    expect(() => sanitizeHeaderValue("a\r\nInjected: 1")).toThrow("Invalid CRLF sequence");
    expect(() => sanitizeHeaderValue("a\u0000b")).toThrow("Invalid CRLF sequence");
    expect(sanitizeHeaderValue("etag-1")).toBe("etag-1");
  });

  test("header names that smuggle a second header are refused", () => {
    expect(() => sanitizeHeaderName("X-Bad\r\nInjected")).toThrow("Invalid header name");
    expect(() => sanitizeHeaderName("Bad Name")).toThrow("Invalid header name");
    expect(safeHeader("If-Match", "etag-1")).toEqual(["If-Match", "etag-1"]);
  });

  test("CRLF in the access token is refused before the request", async () => {
    let called = 0;
    const fetchImpl: FetchLike = async () => {
      called += 1;
      return new Response("{}", { status: 200 });
    };
    const client = new ProductLibraryClient({
      fetch: fetchImpl,
      accessToken: "abc\r\nX-Evil: 1",
      maxRetries: 0,
    });
    await expect(client.getTaxSettings()).rejects.toThrow("Invalid CRLF sequence");
    expect(called).toBe(0);
  });
});

describe("5. ReDoS / oversized payload / deep nesting", () => {
  test("deeply nested input is refused", () => {
    let payload: unknown = "leaf";
    for (let i = 0; i < MAX_INPUT_DEPTH + 5; i += 1) {
      payload = { nested: payload };
    }
    expect(() => assertSafeInput(payload)).toThrow("Input nesting too deep");
  });

  test("oversized strings and huge arrays are refused", () => {
    expect(() => assertSafeInput("x".repeat(100_001))).toThrow("Input string too long");
    expect(() => assertSafeInput(Array.from({ length: 20_001 }, () => 1))).toThrow(
      "Input too large"
    );
    expect(assertSafeInput({ name: "Coffee", variants: [] })).toBeUndefined();
  });

  test("MCP tool is never reached with a hostile payload", async () => {
    const server = createMcpServer(new ProductLibraryClient({ fetch: okFetch() }));
    let payload: unknown = "leaf";
    for (let i = 0; i < MAX_INPUT_DEPTH + 5; i += 1) {
      payload = { nested: payload };
    }
    const result = await callToolSafely(server, "get_product", payload);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Input nesting too deep");
  });

  test("MCP schemas reject regex-hostile and oversized name input quickly", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "rename_category");
    if (!tool) {
      throw new Error("rename_category tool missing");
    }
    const started = Date.now();
    for (const hostile of [" ".repeat(100_000) + "x", "\t".repeat(100_000)]) {
      expect(tool.inputSchema.safeParse({ organizationUuid: ORG, categoryUuid: PRODUCT, name: hostile }).success).toBe(
        false
      );
    }
    expect(Date.now() - started).toBeLessThan(1_000);
  });
});

describe("6. Credential leakage and refresh races", () => {
  test("error messages never contain the access token", async () => {
    const fetchImpl: FetchLike = async () =>
      new Response(JSON.stringify({ message: `bad token ${SECRET}` }), { status: 401 });
    const client = new ProductLibraryClient({
      fetch: fetchImpl,
      accessToken: SECRET,
      maxRetries: 0,
    });
    const error = await client.getTaxSettings().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message.includes(SECRET)).toBe(false);
      expect(error.message).toContain("HTTP 401");
    }
  });

  test("redactSecrets strips bearer credentials from arbitrary text", () => {
    const text = `failed for Bearer ${SECRET} and ${SECRET}`;
    const redacted = redactSecrets(text, [SECRET]);
    expect(redacted.includes(SECRET)).toBe(false);
    expect(redacted).toContain("[redacted]");
  });

  test("MCP tool errors are redacted before they reach the caller", async () => {
    const fetchImpl: FetchLike = async () =>
      new Response(JSON.stringify({ message: "denied" }), { status: 403 });
    const server = createMcpServer(
      new ProductLibraryClient({ fetch: fetchImpl, accessToken: SECRET, maxRetries: 0 })
    );
    const result = await callToolSafely(server, "get_tax_settings", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.includes(SECRET)).toBe(false);
  });

  test("concurrent refreshes collapse into a single flight", async () => {
    let issued = 0;
    const coordinator = new TokenRefreshCoordinator(async () => {
      issued += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `token-${issued}`;
    });
    const tokens = await Promise.all(
      Array.from({ length: 10 }, () => coordinator.getToken())
    );
    expect(new Set(tokens).size).toBe(1);
    expect(issued).toBe(1);
    expect(coordinator.refreshCount).toBe(1);
  });

  test("a failed refresh is not cached and can be retried", async () => {
    let attempts = 0;
    const coordinator = new TokenRefreshCoordinator(async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("identity provider unavailable");
      }
      return "token-ok";
    });
    await expect(coordinator.getToken()).rejects.toThrow("identity provider unavailable");
    await expect(coordinator.getToken()).resolves.toBe("token-ok");
    coordinator.invalidate();
    await expect(coordinator.getToken()).resolves.toBe("token-ok");
    expect(attempts).toBe(3);
  });

  test("hardened client still decodes successful responses", async () => {
    const client = createHardenedClient({ fetch: jsonFetch({ taxationMode: "INCLUSIVE" }) });
    await expect(client.getTaxSettings()).resolves.toEqual({ taxationMode: "INCLUSIVE" });
  });
});

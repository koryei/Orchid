import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, encodeResourceName } from "../src/client";
import { createMcpServer } from "../src/mcp";
import {
  assertBoundedInput,
  assertSafeHeader,
  createTokenSource,
  encodePathSegment,
  redactSecrets,
  sanitizeJson,
} from "../src/security";

interface Captured {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

function capturingFetch(status = 200): { fetch: FetchLike; calls: Captured[] } {
  const calls: Captured[] = [];
  const fetch = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return new Response(status === 200 ? "{}" : JSON.stringify({ code: status }), {
      status,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch, calls };
}

/** Build hostile input without a type escape hatch. */
function hostile(json: string): unknown {
  return JSON.parse(json);
}

const BASE = "https://registry.example.com";

describe("red-team: SSRF and origin override", () => {
  test("rejects non-HTTP base URLs used for protocol smuggling", () => {
    const client = new OrchidClient({ baseUrl: "file:///etc/passwd" });
    expect(() => client.buildUrl("/v1/{name}", { name: "projects/p" })).toThrow(/Unsupported protocol/);
  });

  test("rejects absolute URLs smuggled through a path parameter", () => {
    const client = new OrchidClient({ baseUrl: BASE });
    expect(() => client.buildUrl("/v1/{name}", { name: "https://evil.example.net/steal?x=1" })).toThrow(
      /Absolute URL rejected/
    );
    expect(() => encodeResourceName("//evil.example.net/admin")).toThrow();
  });

  test("keeps the trusted origin and never emits raw CR or LF", () => {
    const client = new OrchidClient({ baseUrl: BASE });
    const url = client.buildUrl("/v1/{parent}/apis", { parent: "projects/p" }, { filter: "a\r\nX-Injected: 1" });
    expect(url.origin).toBe("https://registry.example.com");
    expect(url.href).not.toContain("\r");
    expect(url.href).not.toContain("\n");
    expect(url.searchParams.get("filter")).toBe("a\r\nX-Injected: 1");
  });
});

describe("red-team: path traversal", () => {
  test("rejects dot-segment traversal in path parameters", () => {
    const client = new OrchidClient({ baseUrl: BASE });
    expect(() => client.buildUrl("/v1/{name}", { name: "projects/../../admin" })).toThrow(/traversal/);
    expect(() => encodeResourceName("../etc")).toThrow(/traversal/);
  });

  test("rejects percent-encoded traversal and encoded separators", () => {
    expect(() => encodePathSegment("%2e%2e")).toThrow(/traversal/);
    expect(() => encodePathSegment("..%2fadmin")).toThrow(/separator/);
    expect(() => encodePathSegment("a%5c..%5cb")).toThrow(/separator/);
    expect(() => encodePathSegment("a\nb")).toThrow(/Illegal character/);
  });
});

describe("red-team: prototype pollution", () => {
  test("drops __proto__ and constructor.prototype from JSON bodies", () => {
    const clean = sanitizeJson(
      hostile('{"__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}},"safe":1}')
    ) as Record<string, unknown>;
    expect(Object.keys(clean)).toEqual(["safe"]);
    expect(Object.getPrototypeOf(clean)).toBe(Object.prototype);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("rejects prototype-polluting keys in MCP tool input", () => {
    expect(() => assertBoundedInput(hostile('{"__proto__":{"polluted":1}}'))).toThrow(/pollut/i);
    expect(() => assertBoundedInput(hostile('{"a":{"constructor":{"prototype":{}}}}'))).toThrow(/pollut/i);
  });

  test("refuses circular bodies instead of hanging", () => {
    const cyclic: Record<string, unknown> = { a: 1 };
    cyclic.self = cyclic;
    expect(() => sanitizeJson(cyclic)).toThrow(/Circular/);
  });
});

describe("red-team: CRLF and header injection", () => {
  test("rejects CRLF in header values and header names", () => {
    expect(() => assertSafeHeader("X-Trace", "ok\r\nSet-Cookie: evil=1")).toThrow(/CRLF/);
    expect(() => assertSafeHeader("X-Trace\r\nInjected", "1")).toThrow(/header name/);
    expect(assertSafeHeader("X-Trace", "ok")).toBe("ok");
  });

  test("the SDK aborts before fetch when a configured header is hostile", async () => {
    const mocked = capturingFetch();
    const client = new OrchidClient({
      baseUrl: BASE,
      fetch: mocked.fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
    });
    await expect(client.getOperation({ name: "projects/p/operations/op1" })).rejects.toThrow(/CRLF/);
    expect(mocked.calls.length).toBe(0);
  });
});

describe("red-team: denial of service on MCP schemas", () => {
  test("bounds deep nesting before a schema parses it", () => {
    const deep = hostile(`${"[".repeat(5000)}${"]".repeat(5000)}`);
    expect(() => assertBoundedInput(deep)).toThrow(/depth/);
  });

  test("bounds oversized strings and arrays", () => {
    expect(() => assertBoundedInput({ name: "a".repeat(200_000) })).toThrow(/length/);
    expect(() => assertBoundedInput({ items: new Array(5000).fill("x") })).toThrow(/array/);
    expect(() => assertBoundedInput({ a: 1 })).not.toThrow();
  });

  test("the MCP server refuses a deep-nesting bomb without calling the network", async () => {
    const mocked = capturingFetch();
    const server = createMcpServer(new OrchidClient({ baseUrl: BASE, fetch: mocked.fetch }));
    const bomb = hostile(`{"name":"projects/p/operations/op1","extra":${'{"a":'.repeat(40)}1${"}".repeat(40)}}`);
    const result = await server.callTool("get_operation", bomb);
    expect(result.isError).toBe(true);
    expect(mocked.calls.length).toBe(0);
  });
});

describe("red-team: token leakage and OAuth refresh race", () => {
  test("redacts secrets from error messages", () => {
    const safe = redactSecrets("HTTP 401 for GET /v1/x?access_token=tok_live_123&key=api_key_456", [
      "tok_live_123",
      "api_key_456",
    ]);
    expect(safe).not.toContain("tok_live_123");
    expect(safe).not.toContain("api_key_456");
    expect(safe).toContain("[redacted]");
  });

  test("ApiError messages never contain the bearer token", async () => {
    const mocked = capturingFetch(401);
    const client = new OrchidClient({
      baseUrl: BASE,
      fetch: mocked.fetch,
      token: "tok_live_secret_999",
      maxRetries: 0,
    });
    try {
      await client.getOperation({ name: "projects/p/operations/op1" });
      throw new Error("expected ApiError");
    } catch (error) {
      expect(error instanceof ApiError).toBe(true);
      expect(String((error as ApiError).message)).not.toContain("tok_live_secret_999");
    }
  });

  test("concurrent callers share a single OAuth refresh", async () => {
    let refreshes = 0;
    const source = createTokenSource(async () => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `token-${refreshes}`;
    });
    const tokens = await Promise.all([1, 2, 3, 4, 5].map(() => source.getToken()));
    expect(refreshes).toBe(1);
    expect(new Set(tokens).size).toBe(1);
    source.invalidate();
    const next = await source.getToken();
    expect(refreshes).toBe(2);
    expect(next).toBe("token-2");
  });

  test("an empty refreshed token is refused, never forwarded", async () => {
    const source = createTokenSource(async () => "");
    await expect(source.getToken()).rejects.toThrow(/empty token/);
  });
});

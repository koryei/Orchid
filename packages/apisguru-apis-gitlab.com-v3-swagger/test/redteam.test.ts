import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, createClient, type FetchLike } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";
import { SafeOrchidClient, assertSafeBaseUrl, createSafeClient } from "../src/safe-client";
import {
  MAX_INPUT_DEPTH,
  SecurityError,
  assertSafeHeaderName,
  assertSafeHeaderValue,
  assertSafeKey,
  assertSafePathParam,
  assertSafeStructure,
  isSafeKey,
  redactDeep,
  redactSecrets,
  safeErrorMessage,
} from "../src/security";

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined) => Response
): { fetch: FetchLike; calls: URL[] } {
  const calls: URL[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push(url);
    return handler(url, init);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("redteam: SSRF / origin override", () => {
  test("buildUrl refuses to leave the configured origin with hostile path params", () => {
    const client = new OrchidClient({ baseUrl: "https://gitlab.com/api" });
    expect(() => client.buildUrl("/v3/projects/{id}", { id: "http://169.254.169.254/latest/meta-data" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/v3/projects/{id}", { id: "//evil.example.com/steal" })).toThrow(
      "Unsafe path parameter"
    );
    const url = client.buildUrl("/v3/projects/{id}", { id: "trusted-project" });
    expect(url.origin).toBe("https://gitlab.com");
  });

  test("rejects non-HTTP(S) and credential-bearing base URLs", () => {
    for (const baseUrl of ["file:///etc/passwd", "gopher://internal:6379", "javascript:alert(1)"]) {
      expect(() => new OrchidClient({ baseUrl }).buildUrl("/v3/version")).toThrow("Unsupported protocol");
    }
    expect(() => assertSafeBaseUrl("ftp://gitlab.com")).toThrow(SecurityError);
    expect(() => assertSafeBaseUrl("https://user:pass@gitlab.com/api")).toThrow(SecurityError);
    expect(() => new SafeOrchidClient({ baseUrl: "file:///etc/passwd" })).toThrow(SecurityError);
    expect(assertSafeBaseUrl("https://gitlab.com/api").origin).toBe("https://gitlab.com");
  });
});

describe("redteam: path traversal", () => {
  test("rejects raw, encoded and double-encoded traversal payloads", () => {
    const payloads = [
      "../../etc/passwd",
      "..%2f..%2fetc",
      "%2e%2e%2fadmin",
      "%252e%252e%252fadmin",
      "a\\b",
      "x/../y",
    ];
    for (const payload of payloads) {
      expect(() => assertSafePathParam("id", payload)).toThrow(SecurityError);
    }
  });

  test("rejects malformed percent-encoding, NUL bytes, schemes and oversized params", () => {
    expect(() => assertSafePathParam("id", "%zz")).toThrow(SecurityError);
    expect(() => assertSafePathParam("id", "abc\u0000def")).toThrow(SecurityError);
    expect(() => assertSafePathParam("id", "a".repeat(2048))).toThrow(SecurityError);
    expect(() => assertSafePathParam("id", "http://evil")).toThrow(SecurityError);
    expect(() => assertSafePathParam("id", "")).toThrow(SecurityError);
  });

  test("encodes benign values so they stay a single path segment", () => {
    expect(assertSafePathParam("id", "group%2Fproject")).toBe("group%252Fproject");
    expect(assertSafePathParam("id", "my project")).toBe("my%20project");
  });

  test("the hardened SDK blocks traversal before any network call happens", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = createSafeClient({ fetch });
    const error = await client
      .call("getV3ProjectsId", { path: { id: "../admin" } })
      .catch((err: unknown) => err);
    expect(error instanceof SecurityError).toBe(true);
    const baseClient = createClient({ fetch });
    const baseError = await baseClient
      .call("getV3ProjectsId", { path: { id: "../admin" } })
      .catch((err: unknown) => err);
    expect(baseError instanceof Error).toBe(true);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: prototype pollution", () => {
  test("rejects __proto__, constructor and prototype keys", () => {
    for (const key of ["__proto__", "constructor", "prototype", "polluted\u0000"]) {
      expect(isSafeKey(key)).toBe(false);
      expect(() => assertSafeKey(key)).toThrow(SecurityError);
    }
    expect(Object.prototype.hasOwnProperty.call({}, "polluted")).toBe(false);
  });

  test("deep JSON payloads with pollution keys are rejected without mutating Object.prototype", () => {
    const hostile = JSON.parse('{"query":{"__proto__":{"polluted":"yes"}}}') as Record<string, unknown>;
    expect(() => assertSafeStructure(hostile)).toThrow(SecurityError);
    const nested = JSON.parse('{"a":{"b":{"constructor":{"prototype":{"polluted":"yes"}}}}}') as Record<
      string,
      unknown
    >;
    expect(() => assertSafeStructure(nested)).toThrow(SecurityError);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("MCP tool handlers refuse polluted query records", async () => {
    const { fetch } = mockFetch(() => json([]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "getV3Projects");
    if (!tool) {
      throw new Error("getV3Projects tool missing");
    }
    const polluted = JSON.parse('{"query":{"__proto__":"x"}}') as Record<string, unknown>;
    const result = await tool.handler(polluted);
    expect(result.isError).toBe(true);
  });
});

describe("redteam: CRLF / header injection", () => {
  test("header names and values reject CRLF and control characters", () => {
    expect(() => assertSafeHeaderName("X-Evil\r\nHost")).toThrow(SecurityError);
    expect(() => assertSafeHeaderName("Bad Header")).toThrow(SecurityError);
    expect(() => assertSafeHeaderValue("X-Test", "value\r\nSet-Cookie: session=evil")).toThrow(SecurityError);
    expect(() => assertSafeHeaderValue("X-Test", "value\u0000")).toThrow(SecurityError);
    expect(assertSafeHeaderValue("X-Test", "safe value")).toBe("safe value");
  });

  test("the hardened SDK rejects injected headers and tokens before contacting the network", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    expect(() => new SafeOrchidClient({ headers: { "X-Custom": "ok\r\nInjected: 1" } })).toThrow(
      "Invalid header value"
    );
    expect(() => new SafeOrchidClient({ privateToken: "abc\r\nPRIVATE-TOKEN: other" })).toThrow(
      "Invalid header value"
    );
    const baseClient = new OrchidClient({
      fetch,
      maxRetries: 0,
      headers: { "X-Custom": "ok\r\nInjected: 1" },
    });
    await expect(baseClient.call("getV3Version")).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: ReDoS / oversized payloads", () => {
  test("rejects deeply nested, oversized and cyclic structures in linear time", () => {
    let deep: unknown = "leaf";
    for (let i = 0; i < MAX_INPUT_DEPTH + 5; i += 1) {
      deep = { child: deep };
    }
    expect(() => assertSafeStructure(deep)).toThrow(SecurityError);
    expect(() => assertSafeStructure({ query: { huge: "a".repeat(10_000) } })).toThrow(SecurityError);
    expect(() => assertSafeStructure(new Array(5000).fill("x"))).toThrow(SecurityError);
    const cyclic: Record<string, unknown> = {};
    cyclic.self = cyclic;
    expect(() => assertSafeStructure(cyclic)).toThrow(SecurityError);
  });

  test("Zod MCP schemas reject oversized strings and excessive list items", () => {
    const { fetch } = mockFetch(() => json([]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "getV3ProjectsId");
    if (!tool) {
      throw new Error("getV3ProjectsId tool missing");
    }
    expect(tool.inputSchema.safeParse({ id: "a".repeat(4096) }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ id: 1, query: { per_page: new Array(500).fill(1) } }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ id: 1, query: { per_page: 20 } }).success).toBe(true);
  });
});

describe("redteam: auth token leakage & refresh races", () => {
  test("redacts credentials from error messages and nested payloads", () => {
    const message = "HTTP 401 for GET /v3/projects private_token=supersecret";
    expect(redactSecrets(message)).toBe("HTTP 401 for GET /v3/projects private_token=[redacted]");
    expect(redactSecrets("PRIVATE-TOKEN: abc123")).not.toContain("abc123");
    expect(redactSecrets("Authorization: Bearer eyJhbGciOi.payload.sig")).not.toContain("eyJhbGciOi");
    expect(redactSecrets("token glpat-abcdef123456")).not.toContain("glpat-abcdef123456");
    const nested = redactDeep({ error: "access_token=leaked", list: ["refresh_token=leaked"] }) as Record<
      string,
      unknown
    >;
    expect(JSON.stringify(nested)).not.toContain("leaked");
    expect(safeErrorMessage(new Error("private_token=leaked"))).not.toContain("leaked");
  });

  test("MCP tool errors never echo the private token", async () => {
    const { fetch } = mockFetch(
      () => new Response(JSON.stringify({ message: "bad private_token=secretvalue" }), { status: 401 })
    );
    const server = createMcpServer(new OrchidClient({ fetch, privateToken: "secretvalue" }));
    const result = await server.callTool("get_v3_projects_id", { id: 1 });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain("secretvalue");
  });

  test("concurrent refreshes with the same token do not leak or interleave headers", async () => {
    const seen: (string | null)[] = [];
    const { fetch } = mockFetch((_url, init) => {
      seen.push(new Headers(init?.headers).get("PRIVATE-TOKEN"));
      return json({ ok: true });
    });
    const client = new SafeOrchidClient({ fetch, privateToken: "shared-token" });
    await Promise.all(Array.from({ length: 8 }, () => client.call("getV3Version")));
    expect(seen).toHaveLength(8);
    expect(new Set(seen)).toEqual(new Set(["shared-token"]));
  });

  test("Retry-After is clamped so hostile headers cannot stall the client", async () => {
    const started = Date.now();
    const { fetch } = mockFetch(() =>
      new Response(JSON.stringify({ message: "slow" }), {
        status: 429,
        headers: { "Retry-After": "999999", "Content-Type": "application/json" },
      })
    );
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    const error = await client.call("getV3Todos").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect(Date.now() - started).toBeLessThan(5_000);
  });
});

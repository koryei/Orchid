import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, createClient, type FetchLike } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";
import {
  MAX_JSON_DEPTH,
  encodePathParam,
  inspectJsonPayload,
  redactToken,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizeJson,
} from "../src/security";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response | Promise<Response>
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function deeplyNested(depth: number): Record<string, unknown> {
  let node: Record<string, unknown> = { leaf: "value" };
  for (let i = 0; i < depth; i += 1) {
    node = { child: node };
  }
  return node;
}

describe("red team: SSRF and origin override", () => {
  test("rejects protocol-relative, absolute and backslash path overrides", () => {
    const client = createClient({ baseUrl: "https://dublin.api.threatjammer.com" });
    expect(() => client.buildUrl("//evil.example/v1/token")).toThrow("Invalid request path");
    expect(() => client.buildUrl("https://evil.example/v1/token")).toThrow("Invalid request path");
    expect(() => client.buildUrl("/v1/token\\@evil.example")).toThrow("Invalid request path");
    expect(() => client.buildUrl("/v1/token\u0000")).toThrow("Invalid request path");
  });

  test("keeps the configured origin when query values look like URLs", () => {
    const client = createClient({ baseUrl: "https://dublin.api.threatjammer.com" });
    const url = client.buildUrl("/v1/origin", { query: "https://evil.example@127.0.0.1/#" });
    expect(url.origin).toBe("https://dublin.api.threatjammer.com");
    expect(url.pathname).toBe("/v1/origin");
    expect(url.searchParams.get("query")).toBe("https://evil.example@127.0.0.1/#");
    expect(() => client.buildUrl("/v1/token", { "na me": "x" })).toThrow("Invalid query parameter name");
    expect(() => client.buildUrl("/v1/token", { query: "a\u0000b" })).toThrow("Invalid control character");
  });
});

describe("red team: path traversal", () => {
  test("rejects dot segments, encoded dots and encoded slashes in path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.getPrivateAllowlist("../../admin")).rejects.toThrow("Unsafe path parameter");
    await expect(client.getPrivateAllowlist("%2e%2e%2fadmin")).rejects.toThrow("Unsafe path parameter");
    await expect(client.getPrivateAllowlist("%2E%2E")).rejects.toThrow("Unsafe path parameter");
    await expect(client.getPrivateAllowlist("a%5cb")).rejects.toThrow("Unsafe path parameter");
    await expect(client.getPrivateAllowlist("a/b\\c")).rejects.toThrow("Unsafe path parameter");
    expect(calls).toHaveLength(0);
    expect(encodePathParam("name", "Mozilla/5.0 (X11)")).toBe("Mozilla%2F5.0%20(X11)");
  });

  test("rejects traversal segments smuggled into the request path itself", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.request({ method: "GET", path: "/v1/../v1/token" })).rejects.toThrow("Invalid path segment");
    await expect(client.request({ method: "GET", path: "/v1/token/./admin" })).rejects.toThrow("Invalid path segment");
  });
});

describe("red team: prototype pollution", () => {
  test("rejects __proto__ / constructor / prototype keys in JSON bodies", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    const polluted = JSON.parse('{"__proto__":{"polluted":true}}') as Record<string, unknown>;
    await expect(client.updateOrigin(polluted)).rejects.toThrow("Unsafe object key");
    await expect(client.updateOrigin({ nested: { constructor: { prototype: { polluted: true } } } })).rejects.toThrow(
      "Unsafe object key"
    );
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(calls).toHaveLength(0);
    expect(sanitizeJson({ safe: [1, "two", null] })).toEqual({ safe: [1, "two", null] });
  });

  test("rejects prototype keys in query parameters and MCP input keys", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    const pollutedQuery = JSON.parse('{"__proto__":"x"}') as Record<string, string>;
    expect(() => client.buildUrl("/v1/token", pollutedQuery)).toThrow("Unsafe object key");
    const server = createMcpServer(client);
    const result = await server.callTool("query_token_info", JSON.parse('{"__proto__":{"x":1}}') as unknown);
    expect(result.isError).toBe(true);
  });
});

describe("red team: CRLF and header injection", () => {
  test("rejects CRLF in bearer tokens and custom header values", async () => {
    const { fetch } = mockFetch(() => json({}));
    expect(() => new OrchidClient({ fetch, apiKey: "secret\r\nX-Evil: 1" })).toThrow("Invalid CRLF sequence");
    expect(() => new OrchidClient({ fetch, headers: { "X-Trace": "ok\r\nX-Evil: 1" } })).toThrow(
      "Invalid CRLF sequence"
    );
    expect(() => new OrchidClient({ fetch, headers: { "X-Trace\u0000": "ok" } })).toThrow("Invalid header name");
    const client = new OrchidClient({ fetch, apiKey: "clean-token" });
    await expect(
      client.request({ method: "GET", path: "/v1/token", headers: { "X-Trace": "a\nb" } })
    ).rejects.toThrow("Invalid CRLF sequence");
    expect(sanitizeHeaderValue("plain")).toBe("plain");
    expect(sanitizeHeaderName("X-Trace-Id")).toBe("X-Trace-Id");
  });
});

describe("red team: ReDoS and oversized payloads", () => {
  test("MCP schemas reject deep nesting, oversized strings and oversized arrays quickly", () => {
    const { fetch } = mockFetch(() => json({}));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const allowlist = tools.find((tool) => tool.name === "create_private_allowlist");
    const agents = tools.find((tool) => tool.name === "parse_user_agents");
    const asn = tools.find((tool) => tool.name === "query_asn");
    if (!allowlist || !agents || !asn) {
      throw new Error("required tools missing");
    }
    const started = performance.now();
    expect(allowlist.inputSchema.safeParse({ payload: deeplyNested(MAX_JSON_DEPTH + 20) }).success).toBe(false);
    expect(allowlist.inputSchema.safeParse({ payload: { blob: "x".repeat(200_000) } }).success).toBe(false);
    expect(agents.inputSchema.safeParse({ user_agents: Array.from({ length: 101 }, () => "ua") }).success).toBe(false);
    expect(agents.inputSchema.safeParse({ user_agents: ["x".repeat(500_000)] }).success).toBe(false);
    expect(asn.inputSchema.safeParse({ number: Number.MAX_SAFE_INTEGER }).success).toBe(true);
    expect(performance.now() - started).toBeLessThan(1_000);
  });

  test("path and header validators stay linear on adversarial input", () => {
    const adversarial = `${"a".repeat(200_000)}%${"\\".repeat(50_000)}`;
    const started = performance.now();
    expect(() => encodePathParam("code", adversarial)).toThrow("Unsafe path parameter");
    expect(() => sanitizeHeaderValue(adversarial)).not.toThrow();
    expect(() => sanitizeHeaderName(adversarial)).toThrow("Invalid header name");
    expect(inspectJsonPayload(deeplyNested(MAX_JSON_DEPTH + 5))).toBe("JSON payload nesting is too deep");
    expect(performance.now() - started).toBeLessThan(1_000);
  });
});

describe("red team: token leakage", () => {
  test("redacts bearer tokens from API error messages", async () => {
    const secret = "tj_live_0123456789abcdef";
    const { fetch } = mockFetch(() => json({ detail: `bad token ${secret}` }, 401));
    const client = new OrchidClient({ fetch, apiKey: secret, maxRetries: 0 });
    const error = await client.queryTokenInfo().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("HTTP 401 for GET /v1/token");
      expect(error.message).not.toContain(secret);
    }
  });

  test("redacts bearer tokens from network error messages", async () => {
    const secret = "tj_live_0123456789abcdef";
    const client = new OrchidClient({
      fetch: async () => {
        throw new Error(`network failure with Bearer ${secret}`);
      },
      apiKey: secret,
      maxRetries: 0,
    });
    const error = await client.queryTokenInfo().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain(secret);
      expect(error.message).toContain("[REDACTED]");
    }
  });

  test("redaction helper removes bearer prefixes and known secrets", () => {
    const secret = "tj_live_0123456789abcdef";
    expect(redactToken(`Bearer ${secret}`, secret)).toBe("Bearer [REDACTED]");
    expect(redactToken(`${secret} and ${secret}`, secret)).toBe("[REDACTED] and [REDACTED]");
    expect(redactToken("no secret here")).toBe("no secret here");
  });
});

describe("red team: concurrent OAuth refresh race", () => {
  test("concurrent requests never share or swap per-call headers", async () => {
    const { fetch, calls } = mockFetch(async (_url, init) => {
      await new Promise((resolve) => setTimeout(resolve, 1));
      const trace = new Headers(init?.headers).get("X-Trace");
      return json({ trace });
    });
    const client = new OrchidClient({ fetch, apiKey: "shared-key", maxRetries: 0 });
    const results = await Promise.all(
      Array.from({ length: 12 }, (_unused, index) =>
        client.request<{ trace: string }>({
          method: "GET",
          path: "/v1/token",
          headers: { "X-Trace": `trace-${index}` },
        })
      )
    );
    expect(results.map((entry) => entry.trace)).toEqual(
      Array.from({ length: 12 }, (_unused, index) => `trace-${index}`)
    );
    for (const call of calls) {
      expect(call.headers.get("Authorization")).toBe("Bearer shared-key");
    }
    expect(new Set(calls.map((call) => call.headers.get("X-Trace"))).size).toBe(12);
  });
});

import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";
import {
  MAX_INPUT_BYTES,
  TokenVault,
  assertSafeKey,
  parseBaseUrl,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizeJson,
} from "../src/security";

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const okFetch: FetchLike = async () => json({ Results: { Message: "Success" } });

describe("red-team: SSRF and origin override", () => {
  test("rejects protocol-relative and absolute path overrides", () => {
    const client = new OrchidClient({ fetch: okFetch });
    expect(() => client.buildUrl("//evil.example.test/steal")).toThrow("Path traversal blocked");
    expect(() => client.buildUrl("/dfr_rest_services.get_dfr?next=//evil.example.test")).toThrow(
      "Path traversal blocked"
    );
    expect(() => client.buildUrl("https://evil.example.test/steal")).toThrow("Path traversal blocked");
    expect(client.buildUrl("/dfr_rest_services.get_dfr").origin).toBe("https://echodata.epa.gov");
  });

  test("rejects credential-bearing, fragment-bearing and non-HTTP base URLs", () => {
    expect(() => parseBaseUrl("https://user:pass@evil.example.test")).toThrow("must not embed credentials");
    expect(() => parseBaseUrl("https://echodata.epa.gov/echo#frag")).toThrow("must not contain a fragment");
    expect(() => parseBaseUrl("file:///etc/passwd")).toThrow("Unsupported protocol");
    expect(() => parseBaseUrl("javascript:alert(1)")).toThrow("Unsupported protocol");
    expect(() => new OrchidClient({ baseUrl: "gopher://evil.test" }).buildUrl("/dfr_rest_services.get_dfr")).toThrow(
      "Unsupported protocol"
    );
    const sub = new OrchidClient({ baseUrl: "https://echodata.epa.gov/echo/../../admin" });
    expect(sub.buildUrl("/dfr_rest_services.get_dfr").origin).toBe("https://echodata.epa.gov");
  });
});

describe("red-team: path traversal", () => {
  test("blocks dot-dot, percent-encoded and backslash traversal segments", () => {
    const client = new OrchidClient({ fetch: okFetch });
    expect(() => client.buildUrl("/dfr_rest_services.get_dfr/../admin")).toThrow("Path traversal blocked");
    expect(() => client.buildUrl("/dfr_rest_services.get_dfr/%2e%2e/admin")).toThrow("Path traversal blocked");
    expect(() => client.buildUrl("/dfr_rest_services.get_dfr/%2Fadmin")).toThrow("Path traversal blocked");
    expect(() => client.buildUrl("/dfr_rest_services.get_dfr\\..\\admin")).toThrow("Path traversal blocked");
    expect(() => client.buildUrl(`/${"a".repeat(600)}`)).toThrow("Invalid path length");
    expect(() => client.buildUrl("dfr_rest_services.get_dfr")).not.toThrow();
  });

  test("rejects control characters and oversized values in parameters", () => {
    const client = new OrchidClient({ fetch: okFetch });
    expect(() => client.buildUrl("/dfr_rest_services.get_dfr", { p_id: "1\r\nHost: evil" })).toThrow(
      "control characters"
    );
    expect(() => client.buildUrl("/dfr_rest_services.get_dfr", { p_id: "x".repeat(4096) })).toThrow(
      "exceeds 2048 characters"
    );
  });
});

describe("red-team: prototype pollution", () => {
  test("sanitizeJson drops __proto__, constructor and prototype keys", () => {
    const hostile = JSON.parse('{"Results":{"__proto__":{"polluted":true},"constructor":{"prototype":{}},"ok":1}}');
    const clean = sanitizeJson(hostile) as { Results: Record<string, unknown> };
    expect(Object.prototype.hasOwnProperty.call(clean, "__proto__")).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(clean, "constructor")).toBe(false);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(Object.keys(clean)).toEqual(["Results"]);
    expect(Object.keys(clean.Results)).toEqual(["ok"]);
  });

  test("rejects dangerous parameter names in query and form encoding", async () => {
    expect(() => assertSafeKey("__proto__")).toThrow("Unsafe parameter name");
    expect(() => assertSafeKey("constructor")).toThrow("Unsafe parameter name");
    const client = new OrchidClient({ fetch: okFetch });
    const poisoned = JSON.parse('{"p_id":"1","__proto__":{"admin":true}}');
    expect(() => client.buildUrl("/dfr_rest_services.get_dfr", poisoned)).toThrow("Unsafe parameter name");
    await expect(client.postDfr(poisoned)).rejects.toThrow("Unsafe parameter name");
  });

  test("sanitizes prototype keys out of successful responses", async () => {
    const fetchImpl: FetchLike = async () =>
      json(JSON.parse('{"Results":{"__proto__":{"polluted":true},"Message":"ok"}}'));
    const client = new OrchidClient({ fetch: fetchImpl });
    const result = await client.getDfr({ p_id: "110020837601" });
    expect(Object.prototype.hasOwnProperty.call(result.Results, "__proto__")).toBe(false);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("red-team: CRLF and header injection", () => {
  test("rejects CRLF, NUL and forbidden header names", async () => {
    expect(() => sanitizeHeaderValue("a\r\nInjected: 1")).toThrow("control character");
    expect(() => sanitizeHeaderValue("a\u0000b")).toThrow("control character");
    expect(() => sanitizeHeaderName("X-Test\r\nInjected")).toThrow("Invalid header name");
    expect(() => sanitizeHeaderName("Host")).toThrow("Forbidden header");
    expect(() => sanitizeHeaderName("Transfer-Encoding")).toThrow("Forbidden header");

    const client = new OrchidClient({
      headers: { "X-Trace": "ok\r\nX-Evil: 1" },
      fetch: okFetch,
      maxRetries: 0,
    });
    await expect(client.getDfr({ p_id: "1" })).rejects.toThrow("control character");
  });

  test("rejects CRLF in a supplied bearer token", async () => {
    const client = new OrchidClient({
      fetch: okFetch,
      maxRetries: 0,
      tokenProvider: async () => "abc\r\nX-Evil: 1",
    });
    await expect(client.getDfr({ p_id: "1" })).rejects.toThrow("control character");
  });
});

describe("red-team: ReDoS and oversized payloads", () => {
  test("linear-time identifier validation on adversarial input", () => {
    const tools = createMcpTools(new OrchidClient({ fetch: okFetch }));
    const tool = tools.find((entry) => entry.name === "getDfr");
    if (!tool) {
      throw new Error("getDfr tool missing");
    }
    const hostile = `${"a-".repeat(1023)}!`;
    const started = performance.now();
    const parsed = tool.inputSchema.safeParse({ p_id: hostile });
    const elapsed = performance.now() - started;
    expect(parsed.success).toBe(false);
    expect(elapsed).toBeLessThan(250);
  });

  test("rejects oversized and deeply nested MCP input", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: okFetch }));
    const oversized = await server.callTool("getDfr", { p_id: "1".repeat(MAX_INPUT_BYTES + 1) });
    expect(oversized.isError).toBe(true);
    expect(oversized.content[0]?.text).toContain("exceeds");

    let deep: Record<string, unknown> = { p_id: "1" };
    for (let i = 0; i < 12; i += 1) {
      deep = { nested: deep };
    }
    const nested = await server.callTool("getDfr", deep);
    expect(nested.isError).toBe(true);
    expect(nested.content[0]?.text).toContain("nesting depth exceeded");
  });
});

describe("red-team: token leakage and refresh races", () => {
  test("redacts credentials from error messages and error bodies", async () => {
    expect(redactSecrets("failed: Bearer sk-live-abc123")).not.toContain("sk-live-abc123");
    expect(redactSecrets("api_key=super-secret")).not.toContain("super-secret");

    const throwingFetch: FetchLike = async () => {
      throw new Error("upstream rejected Authorization: Bearer sk-live-abc123");
    };
    const client = new OrchidClient({ fetch: throwingFetch, maxRetries: 0 });
    const error = await client.getDfr({ p_id: "1" }).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(String((error as Error).message)).not.toContain("sk-live-abc123");

    const unauthorised: FetchLike = async () =>
      json({ error: "invalid token sk-live-abc123", api_key: "super-secret" }, 401);
    const second = new OrchidClient({ fetch: unauthorised, maxRetries: 0 });
    const apiError = await second.getDfr({ p_id: "1" }).catch((err: unknown) => err);
    const serialized = JSON.stringify(apiError);
    expect(serialized).not.toContain("sk-live-abc123");
    expect(serialized).not.toContain("super-secret");
  });

  test("concurrent refreshes collapse into a single provider call", async () => {
    let calls = 0;
    const vault = new TokenVault(async () => {
      calls += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `token-${calls}`;
    });
    const tokens = await Promise.all([vault.get(), vault.get(), vault.get(), vault.get()]);
    expect(calls).toBe(1);
    expect(new Set(tokens).size).toBe(1);
    expect(tokens[0]).toBe("token-1");
    expect(await vault.get()).toBe("token-1");
    expect(calls).toBe(1);
  });

  test("a stale token triggers exactly one refresh under concurrency", async () => {
    let calls = 0;
    const vault = new TokenVault(async () => {
      calls += 1;
      const issued = calls;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `token-${issued}`;
    });
    const stale = await vault.get();
    expect(stale).toBe("token-1");
    const refreshed = await Promise.all([vault.get(stale), vault.get(stale), vault.get(stale)]);
    expect(calls).toBe(2);
    expect(new Set(refreshed)).toEqual(new Set(["token-2"]));
  });
});

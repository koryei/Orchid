import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike, type ServerForCreate } from "../src/client";
import { createMcpTools } from "../src/mcp";
import { assertSafeBaseUrl, assertSafeJson, assertSafeSegment } from "../src/guard";

const TOKEN = "supersecret-bearer-token-value";
const SCOPE = { subscriptionId: "sub", resourceGroupName: "rg", serverName: "srv" };

function okFetch(): FetchLike {
  return async () => new Response(JSON.stringify({ ok: true }), { status: 200 });
}

function leakyFetch(): FetchLike {
  return async () => {
    throw new Error(`upstream refused Authorization: Bearer ${TOKEN}`);
  };
}

describe("redteam: SSRF and origin override", () => {
  test("refuses loopback, metadata and userinfo host overrides", () => {
    expect(() => assertSafeBaseUrl("http://127.0.0.1")).toThrow("SSRF");
    expect(() => assertSafeBaseUrl("http://169.254.169.254/metadata")).toThrow("SSRF");
    expect(() => assertSafeBaseUrl("http://[::1]:8080")).toThrow("SSRF");
    expect(() => assertSafeBaseUrl("https://management.azure.com@169.254.169.254")).toThrow("SSRF");
    expect(() => assertSafeBaseUrl("http://metadata.google.internal")).toThrow("SSRF");
    expect(() => assertSafeBaseUrl("file:///etc/passwd")).toThrow("Unsupported protocol");
    const client = new OrchidClient({ fetch: okFetch(), baseUrl: "http://10.0.0.5" });
    expect(() => client.buildUrl("/providers/Microsoft.DBforPostgreSQL/operations")).toThrow("SSRF");
  });
});

describe("redteam: path traversal", () => {
  test("refuses plain, encoded and double-encoded traversal in path parameters", () => {
    const client = new OrchidClient({ fetch: okFetch() });
    for (const hostile of ["../admin", "..%2fadmin", "%2e%2e%2fadmin", "%252e%252e%252fadmin", "a/../../b", "..\\win"]) {
      expect(() => client.serversGet({ ...SCOPE, serverName: hostile })).toThrow(
        /traversal|encoded|separators/
      );
    }
    expect(() => assertSafeSegment("ok-name_1.2", "serverName")).not.toThrow();
  });
});

describe("redteam: prototype pollution", () => {
  test("refuses __proto__ and constructor.prototype in bodies and query keys", async () => {
    const polluted = JSON.parse('{"__proto__":{"pollutedFlag":true}}') as Record<string, unknown>;
    expect(() => assertSafeJson(polluted)).toThrow("Prototype pollution blocked");
    const nested = JSON.parse('{"a":{"constructor":{"prototype":{"x":1}}}}') as Record<string, unknown>;
    expect(() => assertSafeJson(nested)).toThrow("Prototype pollution blocked");
    expect(({} as Record<string, unknown>).pollutedFlag).toBeUndefined();
    const client = new OrchidClient({ fetch: okFetch() });
    await expect(client.serversCreate(SCOPE, polluted as unknown as ServerForCreate)).rejects.toThrow(
      "Prototype pollution blocked"
    );
    expect(() => client.buildUrl("/x", polluted as unknown as Record<string, string>)).toThrow(
      "Prototype pollution blocked"
    );
  });
});

describe("redteam: CRLF and header injection", () => {
  test("refuses CRLF in auth tokens, custom headers and header names", async () => {
    const injectedAuth = new OrchidClient({ fetch: okFetch(), accessToken: "abc\r\nX-Evil: 1" });
    await expect(injectedAuth.operationsList()).rejects.toThrow("Invalid CRLF sequence");
    expect(() => new OrchidClient({ headers: { "X-Trace": "a\r\nX-Evil: 1" } })).toThrow("Invalid CRLF sequence");
    expect(() => new OrchidClient({ headers: { "Bad Name": "v" } })).toThrow("Invalid header name");
    expect(() => new OrchidClient({ headers: { Authorization: "Bearer x" } })).toThrow("reserved");
    const client = new OrchidClient({ fetch: okFetch(), accessToken: "clean-token" });
    expect(() => client.buildUrl("/x", { q: "a\nb" })).toThrow("Invalid CRLF sequence");
  });
});

describe("redteam: ReDoS, oversized payloads and deep nesting", () => {
  test("refuses oversized parameters, deep nesting and huge strings", () => {
    expect(() => assertSafeSegment("a".repeat(513), "serverName")).toThrow("exceeds 512");
    let deep: unknown = { leaf: true };
    for (let level = 0; level < 20; level += 1) {
      deep = { nested: deep };
    }
    expect(() => assertSafeJson(deep)).toThrow("nesting deeper");
    expect(() => assertSafeJson({ blob: "z".repeat(1_000_001) })).toThrow("too large");
  });

  test("Zod MCP schema bounds path parameters before any request", () => {
    const tools = createMcpTools(new OrchidClient({ fetch: okFetch() }));
    const tool = tools.find((entry) => entry.name === "servers_get");
    if (!tool) {
      throw new Error("servers_get tool missing");
    }
    const oversized = tool.inputSchema.safeParse({ ...SCOPE, serverName: "a".repeat(513) });
    expect(oversized.success).toBe(false);
    const polluted = tool.inputSchema.safeParse(JSON.parse('{"__proto__":{"x":1},"subscriptionId":"s"}'));
    expect(polluted.success).toBe(false);
    expect(tool.inputSchema.safeParse(SCOPE).success).toBe(true);
  });

  test("MCP handler refuses a prototype-polluting body instead of sending it", async () => {
    const tools = createMcpTools(new OrchidClient({ fetch: okFetch() }));
    const tool = tools.find((entry) => entry.name === "firewall_rules_create_or_update");
    if (!tool) {
      throw new Error("firewall_rules_create_or_update tool missing");
    }
    const result = await tool.handler({
      ...SCOPE,
      firewallRuleName: "rule1",
      body: JSON.parse('{"__proto__":{"startIpAddress":"0.0.0.0"}}'),
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Prototype pollution blocked");
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("never leaks the bearer token in error messages", async () => {
    const client = new OrchidClient({ fetch: leakyFetch(), accessToken: TOKEN, maxRetries: 0 });
    const error = await client.serversGet(SCOPE).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    const message = error instanceof Error ? error.message : "";
    expect(message).not.toContain(TOKEN);
    expect(message).toContain("[REDACTED]");
  });

  test("concurrent calls stay isolated and redacted under a refresh race", async () => {
    let refreshCount = 0;
    const racingFetch: FetchLike = async () => {
      refreshCount += 1;
      throw new Error(`token refresh failed for Bearer ${TOKEN}`);
    };
    const client = new OrchidClient({ fetch: racingFetch, accessToken: TOKEN, maxRetries: 0 });
    const results = await Promise.all(
      Array.from({ length: 5 }, () => client.serversGet(SCOPE).catch((err: unknown) => err))
    );
    expect(refreshCount).toBe(5);
    for (const result of results) {
      expect(result instanceof Error).toBe(true);
      const message = result instanceof Error ? result.message : "";
      expect(message).not.toContain(TOKEN);
      expect(message).toContain("[REDACTED]");
    }
  });
});

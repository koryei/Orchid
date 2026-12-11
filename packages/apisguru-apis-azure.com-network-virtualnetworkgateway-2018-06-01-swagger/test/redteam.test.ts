import { describe, expect, test } from "bun:test";
import { OrchidClient, fillPath, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";
import { isUnsafeKey, sanitizeJson } from "../src/security";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  };
  return { fetch: fetchImpl, calls };
}

const PARAMS = { subscriptionId: "sub", resourceGroupName: "rg1", virtualNetworkGatewayName: "vpngw" };

function parsed(keys: string, value: unknown): Record<string, unknown> {
  const raw = JSON.stringify({ [keys]: value });
  return JSON.parse(raw) as Record<string, unknown>;
}

describe("red team: SSRF and origin override", () => {
  test("host override in a path parameter never changes the request origin", async () => {
    const { fetch, calls } = mockFetch();
    const client = new OrchidClient({ fetch });
    await client.call("VirtualNetworkGateways_Get", {
      params: { ...PARAMS, virtualNetworkGatewayName: "evil.com@internal.test" },
    });
    expect(new URL(calls[0]?.url ?? "").origin).toBe("https://management.azure.com");
  });

  test("absolute URL and backslash path injection are refused", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("//evil.test/steal")).toThrow("Unsafe request path rejected");
    expect(() => client.buildUrl("\\\\evil.test\\steal")).toThrow("Unsafe request path rejected");
    expect(() => fillPath("/a/{x}", { x: "a\\b" })).toThrow("Unsafe path parameter rejected");
    expect(() => fillPath("/a/{x}", { x: "//evil.test" })).toThrow("Unsafe path parameter rejected");
  });
});

describe("red team: path traversal", () => {
  test("dot-dot, encoded dot and encoded slash segments are rejected", () => {
    for (const hostile of ["../../etc/passwd", "%2e%2e%2fadmin", "a%2Fb", "..\\..\\win.ini", "x/../y"]) {
      expect(() => fillPath("/subscriptions/{subscriptionId}", { subscriptionId: hostile })).toThrow(
        "Unsafe path parameter rejected"
      );
    }
  });

  test("legitimate names with dots and dashes still encode correctly", () => {
    expect(fillPath("/rg/{name}", { name: "my.rg-01" })).toBe("/rg/my.rg-01");
  });
});

describe("red team: prototype pollution", () => {
  test("hostile JSON keys are refused by the sanitizer", () => {
    expect(() => sanitizeJson(parsed("__proto__", { polluted: true }))).toThrow("unsafe key __proto__");
    expect(() => sanitizeJson(parsed("constructor", { prototype: { x: 1 } }))).toThrow("unsafe key constructor");
    expect(() => sanitizeJson(JSON.parse('{"a":{"prototype":{"x":1}}}'))).toThrow("unsafe key prototype");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("request bodies are sanitised and query keys are validated", async () => {
    const { fetch, calls } = mockFetch();
    const client = new OrchidClient({ fetch });
    await expect(
      client.call("VirtualNetworkGateways_CreateOrUpdate", {
        params: PARAMS,
        body: parsed("__proto__", { polluted: true }),
      })
    ).rejects.toThrow("unsafe key __proto__");
    expect(calls).toHaveLength(0);
    const hostileQuery = JSON.parse('{"constructor":"x"}') as Record<string, string>;
    expect(() => client.buildUrl("/subscriptions", hostileQuery)).toThrow("Unsafe query parameter rejected");
    expect(isUnsafeKey("__PROTO__")).toBe(true);
  });
});

describe("red team: CRLF and header injection", () => {
  test("CRLF in the bearer token and in custom headers is refused", async () => {
    const { fetch } = mockFetch();
    const token = new OrchidClient({ fetch, accessToken: "abc\r\nX-Injected: 1" });
    await expect(token.call("VirtualNetworkGateways_List", { params: PARAMS })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
    const header = new OrchidClient({ fetch, headers: { "X-Test": "a\nSet-Cookie: x" } });
    await expect(header.call("VirtualNetworkGateways_List", { params: PARAMS })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
  });

  test("header names must be RFC 7230 tokens", async () => {
    const { fetch } = mockFetch();
    const client = new OrchidClient({ fetch, headers: { "Bad Name": "v" } });
    await expect(client.call("VirtualNetworkGateways_List", { params: PARAMS })).rejects.toThrow(
      "Invalid header name"
    );
  });
});

describe("red team: ReDoS and resource exhaustion", () => {
  test("deeply nested payloads are refused without blowing the stack", () => {
    let nested = "1";
    for (let i = 0; i < 64; i += 1) {
      nested = `{"a":${nested}}`;
    }
    expect(() => sanitizeJson(JSON.parse(nested))).toThrow("maximum depth");
  });

  test("oversized strings and huge containers are refused quickly", () => {
    const started = Date.now();
    expect(() => sanitizeJson({ blob: "x".repeat(20000) })).toThrow("maximum length");
    expect(() => sanitizeJson(Array.from({ length: 400 }, (_v, i) => i))).toThrow("array exceeds");
    expect(Date.now() - started).toBeLessThan(1000);
  });

  test("MCP schemas reject hostile path and query payloads", () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "VirtualNetworkGateways_Get");
    if (!tool) {
      throw new Error("VirtualNetworkGateways_Get tool missing");
    }
    expect(tool.inputSchema.safeParse({ ...PARAMS, virtualNetworkGatewayName: "../../etc" }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ ...PARAMS, virtualNetworkGatewayName: "a%2Fb" }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ ...PARAMS, query: { k: "x".repeat(20000) } }).success).toBe(false);
    const polluted = JSON.parse('{"__proto__":{"x":1}}') as Record<string, unknown>;
    expect(tool.inputSchema.safeParse({ ...PARAMS, query: polluted }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ ...PARAMS, body: polluted }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ ...PARAMS, body: { name: "gw", tags: { env: "prod" } } }).success).toBe(true);
  });
});

describe("red team: token leakage and refresh race", () => {
  const SECRET = "super-secret-token-value";

  test("error messages never echo the bearer token", async () => {
    const fetchImpl: FetchLike = async () => {
      throw new Error(`connect failed with Authorization: Bearer ${SECRET}`);
    };
    const client = new OrchidClient({ fetch: fetchImpl, accessToken: SECRET, maxRetries: 0 });
    const error = await client.call("VirtualNetworkGateways_List", { params: PARAMS }).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain(SECRET);
      expect(error.message).toContain("Bearer [redacted]");
    }
  });

  test("concurrent refreshes collapse into a single provider call", async () => {
    const client = new OrchidClient();
    let calls = 0;
    const provider = async (): Promise<string> => {
      calls += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `fresh-${calls}`;
    };
    const tokens = await Promise.all([
      client.refreshAccessToken(provider),
      client.refreshAccessToken(provider),
      client.refreshAccessToken(provider),
    ]);
    expect(calls).toBe(1);
    expect(new Set(tokens).size).toBe(1);
  });

  test("MCP error results redact bearer credentials", async () => {
    const fetchImpl: FetchLike = async () => {
      throw new Error(`upstream said Bearer ${SECRET}`);
    };
    const server = createMcpServer(new OrchidClient({ fetch: fetchImpl, maxRetries: 0 }));
    const result = await server.callTool("virtual_network_gateways_list", {
      subscriptionId: "s",
      resourceGroupName: "rg",
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain(SECRET);
  });
});

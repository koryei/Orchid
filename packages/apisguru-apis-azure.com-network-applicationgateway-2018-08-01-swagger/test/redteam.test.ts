import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, createClient, type FetchLike } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";
import {
  SingleFlightToken,
  assertSafeBaseUrl,
  assertSafePathParam,
  assertSafePayload,
  redactSecrets,
  sanitizeHeader,
  sanitizePayload,
  serializeBody,
} from "../src/security";

const SECRET = "sup3rs3cr3t-t0ken-value";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (url: URL, call: number) => Response): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("redteam: SSRF and origin override", () => {
  test("absolute-URL path parameter cannot retarget the request host", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    const attacks = [
      "http://169.254.169.254/latest/meta-data",
      "//evil.example.test/x",
      "https://evil.example.test/steal",
      "http%3A%2F%2Fevil.example.test",
    ];
    for (const attack of attacks) {
      await expect(client.listApplicationGateways("subid", attack)).rejects.toThrow(/path parameter/i);
    }
    expect(calls).toHaveLength(0);
  });

  test("base URL is pinned to http(s) with no credentials or fragment", () => {
    expect(() => assertSafeBaseUrl("file:///etc/passwd")).toThrow("Unsupported protocol");
    expect(() => assertSafeBaseUrl("gopher://management.azure.com")).toThrow("Unsupported protocol");
    expect(() => assertSafeBaseUrl("https://user:pass@management.azure.com")).toThrow("Credentials in base URL");
    expect(() => assertSafeBaseUrl("https://management.azure.com/#@evil")).toThrow("fragment");
    expect(assertSafeBaseUrl("https://management.azure.com").origin).toBe("https://management.azure.com");
  });

  test("a credentialed base URL cannot be used to build a request", () => {
    const client = new OrchidClient({ baseUrl: "https://user:pass@management.azure.com" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Credentials in base URL");
  });

  test("every request stays on the configured origin", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "appgw" }));
    const client = createClient({ fetch });
    await client.getApplicationGateway("subid", "rg1", "appgw");
    expect(calls).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").origin).toBe("https://management.azure.com");
  });
});

describe("redteam: path traversal", () => {
  test("encoded and raw traversal payloads are refused before any fetch", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    const attacks = ["../../subscriptions", "..%2f..%2fsecrets", "%2e%2e%2f%2e%2e", "..\\..\\windows", "a/../../b"];
    for (const attack of attacks) {
      await expect(client.getApplicationGateway("subid", attack, "appgw")).rejects.toThrow(/traversal/i);
    }
    expect(calls).toHaveLength(0);
  });

  test("safe values survive and are still percent-encoded into one segment", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "appgw" }));
    const client = new OrchidClient({ fetch });
    await client.getApplicationGateway("subid", "rg 1", "appgw/a");
    expect(new URL(calls[0]?.url ?? "").pathname).toContain("resourceGroups/rg%201/");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("appgw%2Fa")).toBe(true);
  });

  test("control characters in path parameters are rejected", () => {
    expect(() => assertSafePathParam("resourceGroupName", "rg\u0000name")).toThrow("Control character");
    expect(() => assertSafePathParam("resourceGroupName", "rg%0d%0aX-Injected: 1")).toThrow("Control character");
  });
});

describe("redteam: prototype pollution", () => {
  test("body serialisation drops __proto__ / constructor / prototype keys", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "appgw" }));
    const client = new OrchidClient({ fetch });
    const polluted = JSON.parse('{"location":"westus","__proto__":{"polluted":true}}');
    await client.createOrUpdateApplicationGateway("subid", "rg1", "appgw", polluted as never);
    const sent = JSON.parse(calls[0]?.body ?? "{}");
    expect(Object.prototype.hasOwnProperty.call(sent, "__proto__")).toBe(false);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(sent).toEqual({ location: "westus" });
  });

  test("nested prototype keys are stripped from the sanitised copy", () => {
    const attack = JSON.parse('{"a":{"__proto__":{"x":1},"b":[{"constructor":{"y":2}}]}}');
    expect(sanitizePayload(attack)).toEqual({ a: { b: [{}] } });
    expect(({} as Record<string, unknown>).x).toBeUndefined();
  });

  test("MCP handlers reject polluting keys and query names", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const input = JSON.parse(
      '{"subscriptionId":"subid","resourceGroupName":"rg1","applicationGatewayName":"appgw","body":{"__proto__":{"admin":true}}}'
    );
    const result = await server.callTool("application_gateways_create_or_update", input);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("forbidden key");

    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.buildUrl("/subscriptions", JSON.parse('{"__proto__":"x"}'))).toThrow(
      "Forbidden query parameter"
    );
  });
});

describe("redteam: CRLF and header injection", () => {
  test("CRLF in header values and names is rejected", () => {
    expect(() => sanitizeHeader("X-Test", "a\r\nX-Evil: 1")).toThrow("Invalid CRLF");
    expect(() => sanitizeHeader("X-Test", "a\nb")).toThrow("Invalid CRLF");
    expect(() => sanitizeHeader("X-Test\u0000", "ok")).toThrow("Invalid header name");
    expect(sanitizeHeader("X-Test", "safe-value")).toBe("safe-value");
  });

  test("injected headers are refused before the request is sent", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, headers: { "X-Token": `${SECRET}\r\nX-Injected: 1` } });
    await expect(client.listAllApplicationGateways("subid")).rejects.toThrow("Invalid CRLF");
    expect(calls).toHaveLength(0);
  });

  test("token payloads with CRLF never reach the Authorization header", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, token: `${SECRET}\r\nX-Injected: 1` });
    await client.listAllApplicationGateways("subid");
    expect(calls[0]?.headers.get("X-Injected")).toBeNull();
    expect(calls[0]?.headers.get("Authorization")).toBe(`Bearer ${SECRET}X-Injected: 1`);
  });
});

describe("redteam: ReDoS, oversized and deeply nested payloads", () => {
  test("deeply nested payloads are rejected instead of recursing without bound", () => {
    let deep = "{}";
    for (let i = 0; i < 200; i += 1) {
      deep = `{"a":${deep}}`;
    }
    expect(() => assertSafePayload(JSON.parse(deep))).toThrow(/nesting exceeds/);
  });

  test("oversized and over-wide payloads are rejected", () => {
    expect(() => assertSafePayload({ a: "x".repeat(70_000) })).toThrow(/string exceeds/);
    const wide: Record<string, number> = {};
    for (let i = 0; i < 9_000; i += 1) {
      wide[`k${i}`] = i;
    }
    expect(() => assertSafePayload(wide)).toThrow(/entries/);
    expect(() => serializeBody({ big: "y".repeat(2_000_000) })).toThrow(/exceeds/);
  });

  test("adversarial long path segments are bounded, not backtracked", () => {
    const started = Date.now();
    expect(() => assertSafePathParam("name", "a/".repeat(5_000))).toThrow(/too long/);
    expect(Date.now() - started).toBeLessThan(500);
  });

  test("MCP schemas refuse oversized parameters", () => {
    const tools = createMcpTools(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const tool = tools.find((entry) => entry.name === "application_gateways_get");
    if (!tool) throw new Error("tool missing");
    const parse = tool.inputSchema.safeParse({
      subscriptionId: "s".repeat(300),
      resourceGroupName: "rg1",
      applicationGatewayName: "appgw",
    });
    expect(parse.success).toBe(false);
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("error messages never contain the token", async () => {
    const { fetch } = mockFetch(() => json({ message: "expired" }, 401));
    const client = new OrchidClient({ fetch, token: SECRET, maxRetries: 0 });
    const error = await client.getApplicationGateway("subid", "rg1", "appgw").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect(String((error as Error).message)).not.toContain(SECRET);
  });

  test("redactSecrets removes bearer, JWT and key=value secrets", () => {
    const jwt = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U";
    const redacted = redactSecrets(
      `Bearer ${SECRET} access_token=${SECRET}&api-key=${SECRET} jwt=${jwt} authorization: Bearer ${SECRET}`
    );
    expect(redacted).not.toContain(SECRET);
    expect(redacted).not.toContain(jwt);
    expect(redacted).toContain("[redacted]");
  });

  test("concurrent 401s share a single token refresh", async () => {
    let refreshes = 0;
    let issued = 0;
    const { fetch } = mockFetch(() => {
      issued += 1;
      return issued <= 3 ? json({ message: "expired" }, 401) : json({ value: [] });
    });
    const client = new OrchidClient({
      fetch,
      maxRetries: 4,
      baseDelayMs: 0,
      token: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `token-${refreshes}`;
      },
    });
    const results = await Promise.all([
      client.listAllApplicationGateways("subid"),
      client.listAllApplicationGateways("subid"),
      client.listAllApplicationGateways("subid"),
    ]);
    expect(results).toHaveLength(3);
    expect(refreshes).toBe(2);
  });

  test("SingleFlightToken resolves one refresh for concurrent callers", async () => {
    let calls = 0;
    const token = new SingleFlightToken(async () => {
      calls += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return "abc";
    });
    const values = await Promise.all([token.current(), token.current(), token.current()]);
    expect(values).toEqual(["abc", "abc", "abc"]);
    expect(calls).toBe(1);
    token.invalidate();
    expect(await token.current()).toBe("abc");
    expect(calls).toBe(2);
  });
});

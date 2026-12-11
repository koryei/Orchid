import { describe, expect, test } from "bun:test";
import { NaviPlanClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { assertQueryKey, redactSecrets } from "../src/guards";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers) });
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

function deepObject(depth: number): Record<string, unknown> {
  let node: Record<string, unknown> = { leaf: true };
  for (let i = 0; i < depth; i += 1) {
    node = { child: node };
  }
  return node;
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : "";
}

describe("red team: SSRF and origin override", () => {
  test("a protocol-relative path cannot move the request to another host", () => {
    const client = new NaviPlanClient();
    const url = client.buildUrl("//evil.example.test/api/Goals");
    expect(url.origin).toBe("https://demo.uat.naviplancentral.com");
    expect(url.hostname).toBe("demo.uat.naviplancentral.com");
    expect(url.search).toBe("");
  });

  test("origin override through a path parameter is refused", async () => {
    const client = new NaviPlanClient();
    const error = await client
      .call("GET", "/api/Advisors/{id}", { path: { id: "//evil.example.test" } })
      .catch((err: unknown) => err);
    expect(messageOf(error)).toContain("Path traversal blocked");
  });

  test("credentialed, non-HTTP and query-bearing base URLs are refused", () => {
    expect(() => new NaviPlanClient({ baseUrl: "https://user:pass@demo.uat.naviplancentral.com/plan" })).toThrow(
      "credentials"
    );
    expect(() => new NaviPlanClient({ baseUrl: "ftp://files.example.test" })).toThrow("Unsupported protocol");
    expect(() => new NaviPlanClient({ baseUrl: "https://demo.uat.naviplancentral.com/plan?target=evil" })).toThrow(
      "query string"
    );
  });
});

describe("red team: path traversal", () => {
  test("traversal payloads never reach the request path", () => {
    const payloads = ["../secret", "..%2fsecret", "%2e%2e%2fsecret", "%252e%252e%252f", "..\\secret", "a/b", "%00"];
    for (const payload of payloads) {
      expect(() => NaviPlanClient.fillPath("/api/Goals/{id}", { id: payload })).toThrow("Path traversal blocked");
    }
    expect(NaviPlanClient.fillPath("/api/Goals/{id}", { id: "abc-123" })).toBe("/api/Goals/abc-123");
  });

  test("an MCP tool turns a traversal path parameter into an error result", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new NaviPlanClient({ fetch }));
    const result = await server.callTool("lifestyle_assets_get_by_id_planid", {
      path: { id: "%2e%2e%2fsecret" },
      query: { planId: "p" },
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Path traversal blocked");
    expect(calls).toHaveLength(0);
  });
});

describe("red team: prototype pollution", () => {
  test("polluting keys in a JSON body are rejected before sending", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new NaviPlanClient({ fetch });
    const flat = JSON.parse('{"__proto__":{"polluted":true}}');
    const nested = JSON.parse('{"a":{"constructor":{"prototype":{"polluted":true}}}}');
    await expect(client.call("POST", "/api/Password/Set", { body: flat })).rejects.toThrow(
      "Prototype pollution blocked"
    );
    await expect(client.call("POST", "/api/Password/Set", { body: nested })).rejects.toThrow(
      "Prototype pollution blocked"
    );
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("polluting query keys are rejected", () => {
    const client = new NaviPlanClient();
    expect(() => client.buildUrl("/api/Goals", { "__proto__.polluted": "1" })).toThrow(
      "Prototype pollution blocked in query parameter name"
    );
    expect(() => client.buildUrl("/api/Goals", { "constructor.prototype.polluted": "1" })).toThrow(
      "Prototype pollution blocked in query parameter name"
    );
    expect(client.buildUrl("/api/Goals", { planId: "1001-11-3" }).searchParams.get("planId")).toBe("1001-11-3");
  });
});

describe("red team: denial of service", () => {
  test("deeply nested and oversized payloads are rejected", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new NaviPlanClient({ fetch });
    await expect(client.call("POST", "/api/Password/Set", { body: deepObject(40) })).rejects.toThrow(
      "too deeply nested"
    );
    await expect(client.call("POST", "/api/Password/Set", { body: { note: "a".repeat(70_000) } })).rejects.toThrow(
      "too long"
    );
    await expect(
      client.call("GET", "/api/Goals/{id}", { path: { id: "a".repeat(3000) }, query: { planId: "p" } })
    ).rejects.toThrow("Invalid length for path parameter");
    expect(calls).toHaveLength(0);
  });

  test("MCP schemas reject the same hostile bodies", () => {
    const server = createMcpServer(new NaviPlanClient());
    const tool = server.tools.find((entry) => entry.name === "password_set_by_model");
    if (!tool) {
      throw new Error("password tool missing");
    }
    expect(tool.inputSchema.safeParse({ body: deepObject(40) }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ body: { note: "a".repeat(70_000) } }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ body: { note: "ok" } }).success).toBe(true);
  });

  test("pathological dotted keys and long secrets are handled in bounded time", () => {
    const start = performance.now();
    expect(() => assertQueryKey("a.".repeat(120))).toThrow("too deeply nested");
    const redacted = redactSecrets(`password=${"a".repeat(100_000)} bearer ${"b".repeat(100_000)}`);
    expect(redacted).toContain("[REDACTED]");
    expect(performance.now() - start).toBeLessThan(1000);
  });
});

describe("red team: header injection", () => {
  test("CRLF and control characters are refused in headers and query values", () => {
    expect(() => new NaviPlanClient({ headers: { "X-Evil": "value\r\nX-Injected: 1" } })).toThrow("Invalid CRLF");
    expect(() => new NaviPlanClient({ headers: { Authorization: "Bearer a\r\nHost: evil" } })).toThrow("Invalid CRLF");
    expect(() => new NaviPlanClient({ headers: { "Bad Header": "x" } })).toThrow("Invalid header name");
    expect(() => new NaviPlanClient().buildUrl("/api/Goals", { planId: "p\r\nSet-Cookie: x" })).toThrow(
      "control character"
    );
  });
});

describe("red team: token leakage and refresh races", () => {
  test("secrets are redacted from network error messages", async () => {
    const fetchImpl: FetchLike = async () => {
      throw new TypeError("socket closed while sending token=super-secret-value");
    };
    const client = new NaviPlanClient({ fetch: fetchImpl, maxRetries: 0 });
    const error = await client.call("GET", "/api/Goals", { query: { planId: "p" } }).catch((err: unknown) => err);
    const message = messageOf(error);
    expect(message).toContain("[REDACTED]");
    expect(message).not.toContain("super-secret-value");
  });

  test("MCP error text never echoes a submitted password", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad credentials" }, 401));
    const server = createMcpServer(new NaviPlanClient({ fetch }));
    const result = await server.callTool("password_set_by_model", { body: { password: "hunter2-secret" } });
    expect(result.isError).toBe(true);
    const text = result.content.map((block) => block.text).join(" ");
    expect(text).not.toContain("hunter2-secret");
    expect(text.startsWith("401:")).toBe(true);
  });

  test("concurrent 401 responses trigger exactly one refresh", async () => {
    const { fetch } = mockFetch((_url, init) => {
      const headers = new Headers(init?.headers);
      return headers.get("Authorization") === "Bearer fresh-token" ? json({ ok: true }) : json({}, 401);
    });
    let refreshCount = 0;
    const client = new NaviPlanClient({
      fetch,
      refreshAuth: async () => {
        refreshCount += 1;
        await new Promise((resolve) => setTimeout(resolve, 30));
        return "fresh-token";
      },
    });
    const results = await Promise.all([
      client.call("GET", "/api/Goals", { query: { planId: "p" } }),
      client.call("GET", "/api/NetWorth", { query: { planId: "p" } }),
      client.call("GET", "/api/Assumptions", { query: { planId: "p" } }),
      client.call("GET", "/api/Family", { query: { planId: "p" } }),
      client.call("GET", "/api/Liabilities", { query: { planId: "p" } }),
    ]);
    expect(refreshCount).toBe(1);
    expect(results.every((value) => JSON.stringify(value) === '{"ok":true}')).toBe(true);
  });
});

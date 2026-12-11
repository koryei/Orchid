import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, createClient, type FetchLike } from "../src/client";
import { assertSafeValue, redact } from "../src/security";
import { createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

const TOKEN = "live-secret-token-value";

describe("red team: SSRF and origin override", () => {
  test("rejects an absolute URL smuggled through a path parameter", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "https://evil.test" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "//evil.test" })).toThrow(
      "Unsafe path parameter"
    );
  });

  test("rejects a path template that tries to escape the base path", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/../../etc/passwd")).toThrow("Unsafe path template");
    expect(() => client.buildUrl("https://evil.test/steal")).toThrow("Unsafe path template");
  });

  test("keeps every resolved URL on the configured origin and base prefix", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com/tenant" });
    const url = client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.Batch/batchAccounts", {
      subscriptionId: "sub-1",
    });
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname.startsWith("/tenant/subscriptions/sub-1/")).toBe(true);
  });
});

describe("red team: path traversal", () => {
  test("rejects raw, single-encoded and double-encoded traversal segments", () => {
    const client = new OrchidClient();
    const hostile = ["../admin", "..%2fadmin", "%2e%2e%2fadmin", "%252e%252e%252fadmin", "..\\admin", "a/b", "a%2Fb"];
    for (const value of hostile) {
      expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: value })).toThrow(
        "Unsafe path parameter"
      );
    }
  });

  test("accepts a normal identifier and percent-encodes it", () => {
    const client = new OrchidClient();
    const url = client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "a b" });
    expect(url.pathname).toBe("/subscriptions/a%20b/x");
  });
});

describe("red team: prototype pollution", () => {
  test("rejects __proto__ injected through a parsed body", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const body = JSON.parse('{"__proto__":{"polluted":true}}');
    await expect(
      client.batchAccountUpdate({
        resourceGroupName: "rg",
        accountName: "acct",
        body: body as unknown as { tags?: Record<string, string> },
      })
    ).rejects.toThrow("Unsafe object key");
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
  });

  test("rejects constructor.prototype payloads and hostile query names", async () => {
    expect(() => assertSafeValue(JSON.parse('{"constructor":{"prototype":{"x":1}}}'))).toThrow("Unsafe object key");
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const hostileQuery = JSON.parse('{"__proto__":"1"}') as unknown as Record<string, string>;
    await expect(client.send({ method: "GET", path: "/providers/Microsoft.Batch/operations", query: hostileQuery })).rejects.toThrow(
      "Unsafe query parameter name"
    );
  });
});

describe("red team: CRLF and header injection", () => {
  test("rejects CRLF in a caller header before any request is sent", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nX-Injected: 1" } });
    await expect(client.operationsList()).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });

  test("rejects CRLF in a bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, token: "abc\r\nX-Injected: 1" });
    await expect(client.operationsList()).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });
});

describe("red team: ReDoS and oversized payloads", () => {
  test("rejects a deeply nested body without overflowing the stack", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    let nested: unknown = { leaf: true };
    for (let depth = 0; depth < 5_000; depth += 1) {
      nested = { child: nested };
    }
    await expect(
      client.batchAccountUpdate({
        resourceGroupName: "rg",
        accountName: "acct",
        body: nested as unknown as { tags?: Record<string, string> },
      })
    ).rejects.toThrow("nesting deeper than");
    expect(calls).toHaveLength(0);
  });

  test("rejects an oversized body by node budget", () => {
    const wide: Record<string, number> = {};
    for (let index = 0; index < 20_500; index += 1) {
      wide[`k${index}`] = index;
    }
    expect(() => assertSafeValue(wide)).toThrow("Oversized body");
  });

  test("MCP schema rejects oversized and hostile path parameters quickly", async () => {
    const tools = createMcpTools(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const tool = tools.find((entry) => entry.operationId === "Pool_Get");
    if (!tool) {
      throw new Error("Pool_Get tool missing");
    }
    const oversized = tool.inputSchema.safeParse({ resourceGroupName: "r".repeat(10_000), accountName: "acct", poolName: "p" });
    expect(oversized.success).toBe(false);
    const traversal = tool.inputSchema.safeParse({ resourceGroupName: "..%2f..", accountName: "acct", poolName: "p" });
    expect(traversal.success).toBe(false);
    const nested = tool.inputSchema.safeParse({ resourceGroupName: "rg", accountName: "acct", poolName: "p", unexpected: { a: 1 } });
    expect(nested.success).toBe(false);
  });
});

describe("red team: token leakage and OAuth refresh races", () => {
  test("never echoes the bearer token in an error message or body", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: `bad token ${TOKEN}` } }, 401));
    const client = new OrchidClient({ fetch, token: TOKEN });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).not.toContain(TOKEN);
      expect(JSON.stringify(error.body)).not.toContain(TOKEN);
      expect(JSON.stringify(error.body)).toContain("[REDACTED]");
    }
  });

  test("redacts a token echoed by a malformed successful response", async () => {
    const { fetch } = mockFetch(() => new Response(`{"broken": "${TOKEN}"`, { status: 200 }));
    const client = new OrchidClient({ fetch, token: TOKEN, maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect(String(error)).not.toContain(TOKEN);
  });

  test("MCP tool results never contain the bearer token", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "InvalidAuthenticationToken", message: `expired ${TOKEN}` } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, token: TOKEN }));
    const result = await server.callTool("batch_account_get", { resourceGroupName: "rg", accountName: "acct" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain(TOKEN);
  });

  test("concurrent requests share exactly one token refresh", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    let refreshes = 0;
    const client = createClient({
      fetch,
      token: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return TOKEN;
      },
    });
    await Promise.all(Array.from({ length: 8 }, () => client.operationsList()));
    expect(refreshes).toBe(1);
  });

  test("redact scrubs well-known credential shapes", () => {
    const cleaned = redact("sig=abc123&se=2020 bearer eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N");
    expect(cleaned).not.toContain("abc123");
    expect(cleaned).not.toContain("eyJhbGciOiJIUzI1NiJ9");
    expect(cleaned).toContain("[REDACTED]");
  });
});

import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";
import { assertBounded, assertPathSegment, sanitizeHeaderValue } from "../src/security";

interface Recorded {
  readonly url: string;
  readonly headers: Headers;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url: url.toString(), headers: new Headers(init?.headers) });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

const SECRET_TOKEN = "sup3r-s3cret-bearer-token-value";

describe("SSRF and origin override", () => {
  test("buildUrl refuses an origin override and credentials embedded in the base URL", () => {
    const client = new OrchidClient({ baseUrl: "https://salesorder.visma.net" });
    expect(() => client.buildUrl("https://attacker.example/steal")).toThrow();
    expect(() => client.buildUrl("/api/v3/Customers")).not.toThrow();
    expect(() => new OrchidClient({ baseUrl: "https://user:pass@salesorder.visma.net" })).toThrow(
      "Credentials in base URL are not allowed"
    );
  });
});

describe("path traversal", () => {
  test("path parameters with dot segments are refused before the request is built", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await expect(client.getSalesOrder("../admin", "1")).rejects.toThrow("Path traversal blocked");
    await expect(client.getSalesOrder("SO", "%2e%2e%2fadmin")).rejects.toThrow("Path traversal blocked");
    await expect(client.getSalesOrder("SO", "..%5cadmin")).rejects.toThrow("Path traversal blocked");
    expect(calls).toHaveLength(0);
  });

  test("ordinary identifiers are still encoded into a single segment", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await client.getSalesOrderTax("SO", "000101");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v3/SalesOrders/SO/000101/tax");
    expect(assertPathSegment("orderId", "100 00/1")).toBe("100 00/1");
  });
});

describe("prototype pollution", () => {
  test("a __proto__ payload is refused and no prototype is polluted", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 201 }));
    const client = new OrchidClient({ fetch });
    const body = JSON.parse('{"type":"SO","customer":{},"__proto__":{"polluted":true}}');
    await expect(client.createSalesOrder(body)).rejects.toThrow("Unsafe object key");
    const probe: Record<string, unknown> = {};
    expect(probe.polluted).toBeUndefined();
  });

  test("constructor.prototype keys are refused by the payload guard", () => {
    const payload = JSON.parse('{"constructor":{"prototype":{"polluted":true}}}');
    expect(() => assertBounded(payload)).toThrow("Unsafe object key: constructor");
    expect(() => assertBounded({ nested: JSON.parse('{"__proto__":{"x":1}}') })).toThrow("Unsafe object key");
  });
});

describe("CRLF and header injection", () => {
  test("header values, query values and the bearer token reject control characters", () => {
    expect(() => sanitizeHeaderValue("value\r\nX-Injected: 1")).toThrow("Invalid CRLF sequence");
    expect(() => new OrchidClient({ headers: { "X-Test": "a\nB: c" } })).toThrow("Invalid CRLF sequence");
    expect(() => new OrchidClient({ accessToken: "token\r\nX-Evil: 1" })).toThrow("Invalid CRLF sequence");
    const client = new OrchidClient({});
    expect(() => client.buildUrl("/api/v3/Customers", { filter: "a\r\nX-Injected: 1" })).toThrow(
      "Invalid CRLF sequence"
    );
  });

  test("If-Match values are sanitised before they reach the headers", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    await expect(client.patchSalesOrder("SO", "1", { status: "Open" }, { ifMatch: "v1\r\nX: 1" })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
  });
});

describe("denial of service limits", () => {
  test("deeply nested and oversized payloads are rejected", async () => {
    let nested: unknown = { leaf: true };
    for (let index = 0; index < 60; index += 1) {
      nested = { child: nested };
    }
    expect(() => assertBounded(nested)).toThrow("Payload rejected: nesting deeper than");
    expect(() => assertBounded({ note: "a".repeat(70_000) })).toThrow("Payload rejected: string longer than");
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("get_sales_order", { type: "SO", orderId: "1", expand: nested });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text ?? "").toContain("Payload rejected");
  });

  test("Zod schemas reject pathological strings quickly instead of backtracking", () => {
    const tools = createMcpTools(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const tool = tools.find((entry) => entry.name === "get_sales_order");
    if (!tool) {
      throw new Error("get_sales_order tool missing");
    }
    const started = Date.now();
    const parsed = tool.inputSchema.safeParse({ type: "a".repeat(200_000), orderId: "1" });
    expect(parsed.success).toBe(false);
    expect(Date.now() - started).toBeLessThan(1_000);
  });

  test("oversized responses are refused instead of buffered", async () => {
    const { fetch } = mockFetch(() => json({ value: ["x".repeat(500)] }));
    const client = new OrchidClient({ fetch, maxResponseBytes: 32 });
    await expect(client.getCustomers()).rejects.toThrow("Response body too large");
  });
});

describe("auth handling", () => {
  test("401 errors never echo the bearer token", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, accessToken: SECRET_TOKEN, maxRetries: 0 });
    const error = await client.getCustomers().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).not.toContain(SECRET_TOKEN);
      expect(error.message).toContain("HTTP 401");
    }
  });

  test("concurrent 401 responses share a single token refresh", async () => {
    let refreshCalls = 0;
    let fetchCalls = 0;
    const fetchImpl: FetchLike = async () => {
      fetchCalls += 1;
      return fetchCalls <= 2 ? json({ message: "expired" }, 401) : json([]);
    };
    const client = new OrchidClient({
      fetch: fetchImpl,
      accessToken: "expired-token",
      maxRetries: 2,
      baseDelayMs: 1,
      refreshToken: async () => {
        refreshCalls += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return "fresh-token";
      },
    });
    const [first, second] = await Promise.all([
      client.getSalesOrderTax("SO", "1"),
      client.getSalesOrderTax("SO", "1"),
    ]);
    expect(first).toEqual([]);
    expect(second).toEqual([]);
    expect(refreshCalls).toBe(1);
  });
});

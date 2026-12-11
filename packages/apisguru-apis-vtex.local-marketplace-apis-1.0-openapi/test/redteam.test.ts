import { describe, expect, test } from "bun:test";
import { OrchidClient, createClient, type FetchLike } from "../src/client";
import { MCP_SCHEMAS, createMcpServer } from "../src/mcp";
import {
  MAX_DEPTH,
  assertSafeJson,
  redactSecrets,
  safeStringifyBody,
  sanitizeHeaderName,
} from "../src/security";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(respond: () => Response): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
    });
    return respond();
  };
  return { fetch: fetchImpl, calls };
}

const ok = (): Response => new Response("{}", { status: 200 });

function deepPayload(depth: number): string {
  let text = "1";
  for (let i = 0; i < depth; i += 1) {
    text = `{"a":${text}}`;
  }
  return text;
}

describe("red team: SSRF and origin override", () => {
  test("rejects an account name that injects another host", async () => {
    const client = new OrchidClient({ accountName: "evil.test/x", fetch: mockFetch(ok).fetch });
    await expect(client.listSellers({})).rejects.toThrow("Invalid accountName");
  });

  test("rejects a base URL with embedded credentials or a foreign scheme", () => {
    expect(() => new OrchidClient({ baseUrl: "https://user:pass@evil.test/api" })).toThrow(
      "must not contain credentials"
    );
    const foreign = new OrchidClient({ baseUrl: "file:///etc/passwd" });
    expect(() => foreign.buildUrl("/seller-register/pvt/sellers")).toThrow("Unsupported protocol");
  });

  test("path params cannot move the request to another origin", () => {
    const client = new OrchidClient({ fetch: mockFetch(ok).fetch });
    expect(() =>
      client.buildUrl("/seller-register/pvt/sellers/{sellerId}", {
        sellerId: "https://evil.test/steal",
      })
    ).toThrow("Unsafe path parameter");
    expect(() =>
      client.buildUrl("/seller-register/pvt/sellers/{sellerId}", { sellerId: "//evil.test" })
    ).toThrow("Unsafe path parameter");
    const safe = client.buildUrl("/seller-register/pvt/sellers/{sellerId}", { sellerId: "seller-1" });
    expect(safe.origin).toBe("https://apiexamples.vtexcommercestable.com.br");
  });

  test("MCP tenant fields refuse host-injecting account names", () => {
    const schema = MCP_SCHEMAS.sellerOnlySchema;
    expect(schema.safeParse({ sellerId: "s1", accountName: "evil.test/x" }).success).toBe(false);
    expect(schema.safeParse({ sellerId: "s1", accountName: "acme" }).success).toBe(true);
  });
});

describe("red team: path traversal", () => {
  const vectors = ["../etc/passwd", "..%2f..%2fetc", "%2e%2e%2fadmin", "a%2Fb", "a\\b", "a?x=1", "a#frag"];

  test("every traversal vector is refused by the URL builder", () => {
    const client = createClient({ fetch: mockFetch(ok).fetch });
    for (const vector of vectors) {
      expect(() =>
        client.buildUrl("/seller-register/pvt/sellers/{sellerId}", { sellerId: vector })
      ).toThrow("Unsafe path parameter");
    }
  });

  test("every traversal vector is refused by the Zod path parameter schema", () => {
    for (const vector of vectors) {
      expect(MCP_SCHEMAS.sellerOnlySchema.safeParse({ sellerId: vector }).success).toBe(false);
    }
  });

  test("encoded traversal inside the path template itself is refused", () => {
    const client = createClient({ fetch: mockFetch(ok).fetch });
    expect(() => client.buildUrl("/seller-register/%2e%2e/pvt")).toThrow("Unsafe encoded sequence");
    expect(() => client.buildUrl("//evil.test/sellers")).toThrow("Unsafe path template");
  });
});

describe("red team: prototype pollution", () => {
  test("polluted JSON body is refused before it is serialized", () => {
    const polluted = JSON.parse('{"id":"s1","name":"n","__proto__":{"isAdmin":true}}');
    expect(() => safeStringifyBody(polluted)).toThrow("Unsafe JSON key rejected");
    expect(({} as Record<string, unknown>).isAdmin).toBeUndefined();
  });

  test("constructor.prototype payload is refused by the seller schema", () => {
    const payload = JSON.parse('{"id":"s1","name":"n","constructor":{"prototype":{"x":1}}}');
    expect(MCP_SCHEMAS.sellerInputSchema.safeParse(payload).success).toBe(false);
  });

  test("SDK refuses a polluted body without polluting Object.prototype", async () => {
    const { fetch, calls } = mockFetch(ok);
    const client = new OrchidClient({ fetch });
    const body = JSON.parse('{"id":"s1","name":"n","__proto__":{"polluted":true}}');
    await expect(
      client.upsertSeller(body as unknown as { id: string; name: string })
    ).rejects.toThrow("Unsafe JSON key rejected");
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("assertSafeJson accepts a clean payload and rejects nesting beyond the limit", () => {
    expect(() => assertSafeJson({ a: [1, { b: "c" }] })).not.toThrow();
    expect(() => assertSafeJson(JSON.parse(deepPayload(MAX_DEPTH + 1)))).toThrow("too deeply nested");
  });
});

describe("red team: CRLF and header injection", () => {
  test("CRLF in an auth header is refused", async () => {
    const client = new OrchidClient({ fetch: mockFetch(ok).fetch, appToken: "tok\r\nX-Evil: 1" });
    await expect(client.listSellers({})).rejects.toThrow("Invalid CRLF sequence");
  });

  test("CRLF in a per-call header is refused", async () => {
    const client = new OrchidClient({ fetch: mockFetch(ok).fetch });
    await expect(
      client.listSellers({}, { headers: { "X-Custom": "value\r\nSet-Cookie: sid=1" } })
    ).rejects.toThrow("Invalid CRLF sequence");
  });

  test("NUL bytes and invalid header names are refused", async () => {
    const client = new OrchidClient({ fetch: mockFetch(ok).fetch, appKey: "a\u0000b" });
    await expect(client.listSellers({})).rejects.toThrow("Invalid CRLF sequence");
    expect(() => sanitizeHeaderName("X-Bad Name")).toThrow("Invalid header name");
    expect(() => sanitizeHeaderName("X-Good_Name")).not.toThrow();
  });
});

describe("red team: ReDoS and oversized payloads", () => {
  test("oversized path parameter is refused quickly", () => {
    const huge = "a".repeat(20_000);
    const started = Date.now();
    expect(MCP_SCHEMAS.sellerOnlySchema.safeParse({ sellerId: huge }).success).toBe(false);
    expect(Date.now() - started).toBeLessThan(1000);
  });

  test("deeply nested MCP body is refused without stack overflow", () => {
    const nested = JSON.parse(deepPayload(200));
    const result = MCP_SCHEMAS.bulkCommissionsSchema.safeParse({ sellerId: "s1", body: nested });
    expect(result.success).toBe(false);
  });

  test("oversized array body is refused", () => {
    const body = Array.from({ length: 501 }, (_value, index) => ({
      categoryId: String(index),
      categoryFullPath: null,
      productCommissionPercentage: 1,
      freightCommissionPercentage: 1,
    }));
    expect(MCP_SCHEMAS.bulkCommissionsSchema.safeParse({ sellerId: "s1", body }).success).toBe(false);
  });
});

describe("red team: token leakage and refresh races", () => {
  test("error messages never echo the app token", async () => {
    const token = "super-secret-token-value";
    const { fetch } = mockFetch(() => new Response("{}", { status: 401 }));
    const client = new OrchidClient({ fetch, appToken: token, maxRetries: 0 });
    const error = await client.getSeller({ sellerId: "s1" }).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain(token);
      expect(error.message).toContain("HTTP 401");
    }
  });

  test("MCP tool errors never echo the app token", async () => {
    const token = "mcp-secret-token";
    const { fetch } = mockFetch(() => new Response("{}", { status: 403 }));
    const server = createMcpServer(new OrchidClient({ fetch, appToken: token, maxRetries: 0 }));
    const result = await server.callTool("get_seller", { sellerId: "s1" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain(token);
  });

  test("redactSecrets removes raw and percent-encoded copies", () => {
    const token = "a b/c";
    const message = `leak ${token} and ${encodeURIComponent(token)}`;
    expect(redactSecrets(message, [token])).toBe("leak [REDACTED] and [REDACTED]");
  });

  test("concurrent calls share no mutable token state", async () => {
    let active = 0;
    let peak = 0;
    const fetchImpl: FetchLike = async () => {
      active += 1;
      peak = Math.max(peak, active);
      await new Promise((resolve) => setTimeout(resolve, 5));
      active -= 1;
      return new Response("{}", { status: 200 });
    };
    const client = new OrchidClient({ fetch: fetchImpl, appToken: "rotating-token" });
    await Promise.all([
      client.getSeller({ sellerId: "s1" }),
      client.getSeller({ sellerId: "s2" }),
      client.getSeller({ sellerId: "s3" }),
    ]);
    expect(peak).toBeGreaterThan(1);
    expect(active).toBe(0);
  });
});

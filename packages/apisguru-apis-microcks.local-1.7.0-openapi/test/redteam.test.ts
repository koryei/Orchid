import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  createClient,
  type FetchLike,
  type QueryValue,
  type Secret,
  type TokenProvider,
} from "../src/client";
import { createMcpServer } from "../src/mcp";

const BASE = "http://microcks.local/api";

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

interface UrlRecorder {
  fetch: FetchLike;
  urls: URL[];
}

function urlFetch(handler: (url: URL) => Response = () => json({})): UrlRecorder {
  const urls: URL[] = [];
  const fetch: FetchLike = async (input) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    urls.push(url);
    return handler(url);
  };
  return { fetch, urls };
}

interface CallRecorder {
  fetch: FetchLike;
  seen: () => number;
}

function countingFetch(handler: (call: number) => Response = () => json({})): CallRecorder {
  let calls = 0;
  const fetch: FetchLike = async () => {
    calls += 1;
    return handler(calls);
  };
  return { fetch, seen: () => calls };
}

function headerFetch(): { fetch: FetchLike; headers: Headers[] } {
  const headers: Headers[] = [];
  const fetch: FetchLike = async (_input, init) => {
    headers.push(new Headers(init?.headers));
    return json({ counter: 1 });
  };
  return { fetch, headers };
}

function deepObject(depth: number): Record<string, unknown> {
  const root: Record<string, unknown> = {};
  let cursor = root;
  for (let index = 0; index < depth; index += 1) {
    const child: Record<string, unknown> = {};
    cursor.child = child;
    cursor = child;
  }
  return root;
}

function parsed(raw: string): Record<string, unknown> {
  return JSON.parse(raw) as Record<string, unknown>;
}

function queryMap(raw: string): Record<string, QueryValue> {
  return JSON.parse(raw) as Record<string, QueryValue>;
}

describe("redteam: SSRF and origin override", () => {
  test("an absolute URL in a path parameter cannot change the request origin", async () => {
    const { fetch, urls } = urlFetch(() => json({ name: "svc", version: "1", type: "REST" }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await client.getService("http://attacker.test/admin");
    expect(urls[0]?.origin).toBe(new URL(BASE).origin);
    expect(urls[0]?.pathname.startsWith("/api/services/")).toBe(true);
  });

  test("a protocol-relative path cannot escape the configured origin", () => {
    const client = createClient({ baseUrl: BASE });
    const url = client.buildUrl("//attacker.test/api/secrets");
    expect(url.origin).toBe(new URL(BASE).origin);
    expect(url.host).toBe("microcks.local");
  });

  test("an absolute-URL template is treated as a relative path", () => {
    const client = createClient({ baseUrl: BASE });
    const url = client.buildUrl("https://attacker.test/steal");
    expect(url.origin).toBe(new URL(BASE).origin);
    expect(url.pathname.startsWith("/api/https:")).toBe(true);
  });

  test("base URLs carrying credentials are rejected", () => {
    const client = createClient({ baseUrl: "http://user:pass@microcks.local/api" });
    expect(() => client.buildUrl("/services")).toThrow("URL credentials are not allowed");
  });

  test("prototype-polluting query keys are rejected", () => {
    const client = createClient({ baseUrl: BASE });
    expect(() => client.buildUrl("/services/search", undefined, queryMap('{"__proto__":"x"}'))).toThrow(
      "Unsafe query parameter rejected"
    );
  });
});

describe("redteam: path traversal", () => {
  test("encoded slash traversal stays inside a single path segment", async () => {
    const { fetch, urls } = urlFetch(() => json({ id: "r" }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await client.getResource("..%2f..%2fsecrets");
    expect(urls[0]?.pathname).toBe("/api/resources/..%252f..%252fsecrets");
    expect(urls[0]?.origin).toBe(new URL(BASE).origin);
  });

  test("plain dot-dot traversal is fully percent-encoded and cannot climb out", async () => {
    const { fetch, urls } = urlFetch(() => json({}));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await client.getService("../../../../etc/passwd");
    expect(urls[0]?.origin).toBe(new URL(BASE).origin);
    expect(urls[0]?.pathname).toBe("/api/services/..%2F..%2F..%2F..%2Fetc%2Fpasswd");
    expect(urls[0]?.pathname.startsWith("/api/services/")).toBe(true);
  });

  test("a bare dot-dot parameter cannot leave the API prefix", async () => {
    const { fetch, urls } = urlFetch(() => json({}));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await client.getService("..");
    expect(urls[0]?.origin).toBe(new URL(BASE).origin);
    expect(urls[0]?.pathname.startsWith("/api/")).toBe(true);
  });

  test("backslash traversal stays percent-encoded", async () => {
    const { fetch, urls } = urlFetch(() => json({}));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await client.getTestResult("..\\..\\admin");
    expect(urls[0]?.pathname).toBe("/api/tests/..%5C..%5Cadmin");
  });
});

describe("redteam: prototype pollution", () => {
  test("request bodies with __proto__ keys are rejected before serialization", async () => {
    const { fetch, seen } = countingFetch();
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const hostile = parsed('{"name":"n","description":"d","__proto__":{"polluted":true}}') as unknown as Secret;
    await expect(client.createSecret(hostile)).rejects.toThrow("Unsafe object key rejected");
    expect(seen()).toBe(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("constructor.prototype payloads are rejected too", async () => {
    const { fetch, seen } = countingFetch();
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const hostile = parsed('{"name":"n","description":"d","constructor":{"prototype":{"x":1}}}') as unknown as Secret;
    await expect(client.createSecret(hostile)).rejects.toThrow("Unsafe object key rejected");
    expect(seen()).toBe(0);
  });

  test("MCP query maps reject polluting keys", async () => {
    const { fetch } = urlFetch(() => json([]));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const result = await server.callTool("search_services", {
      queryMap: parsed('{"__proto__":"x"}'),
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Unsafe object key rejected");
  });

  test("MCP nested payloads reject polluting keys", async () => {
    const { fetch } = urlFetch(() => json({ id: "s" }));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const result = await server.callTool("create_secret", {
      secret: parsed('{"name":"n","description":"d","__proto__":{"admin":true}}'),
    });
    expect(result.isError).toBe(true);
    expect(({} as Record<string, unknown>).admin).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("constructor headers with CRLF are rejected before any request", async () => {
    const { fetch, seen } = countingFetch();
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nX-Injected: 1" }, maxRetries: 0 });
    await expect(client.getSecrets()).rejects.toThrow("Invalid CRLF sequence");
    expect(seen()).toBe(0);
  });

  test("header names containing CRLF are rejected", async () => {
    const { fetch, seen } = countingFetch();
    const client = new OrchidClient({ fetch, headers: { "X-Test\r\nX-Injected": "v" }, maxRetries: 0 });
    await expect(client.getSecrets()).rejects.toThrow("Invalid header name");
    expect(seen()).toBe(0);
  });

  test("a CRLF auth header name is rejected", async () => {
    const auth: TokenProvider = { getToken: async () => "tkn", headerName: "X-Key\r\nX-Injected" };
    const { fetch, seen } = countingFetch();
    const client = new OrchidClient({ fetch, auth, maxRetries: 0 });
    await expect(client.getServices()).rejects.toThrow("Invalid header name");
    expect(seen()).toBe(0);
  });

  test("a token containing a newline is rejected", async () => {
    const auth: TokenProvider = { getToken: async () => "abc\nX-Injected: 1" };
    const { fetch, seen } = countingFetch();
    const client = new OrchidClient({ fetch, auth, maxRetries: 0 });
    await expect(client.getServices()).rejects.toThrow("Invalid CRLF sequence");
    expect(seen()).toBe(0);
  });

  test("MCP inputs carrying CRLF are rejected", async () => {
    const { fetch } = urlFetch(() => json({ id: "s" }));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const result = await server.callTool("get_secret", { id: "s-1\r\nX-Injected: 1" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Control characters are not allowed");
  });
});

describe("redteam: ReDoS and resource exhaustion", () => {
  test("oversized identifiers are rejected by the bounded schema", async () => {
    const { fetch } = urlFetch(() => json({ id: "s" }));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const result = await server.callTool("get_secret", { id: "a".repeat(5_000) });
    expect(result.isError).toBe(true);
  });

  test("oversized resource names are rejected", async () => {
    const { fetch } = urlFetch(() => json({ id: "r" }));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const result = await server.callTool("get_resource", { name: "b".repeat(100_000) });
    expect(result.isError).toBe(true);
  });

  test("long day strings fail the anchored pattern quickly", async () => {
    const { fetch } = urlFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const started = Date.now();
    const result = await server.callTool("get_aggregated_invocations_stats", { day: `${"1".repeat(100_000)}x` });
    expect(result.isError).toBe(true);
    expect(Date.now() - started).toBeLessThan(1_000);
  });

  test("oversized arrays are rejected", async () => {
    const { fetch } = urlFetch(() => json("snapshot"));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const ids = Array.from({ length: 1_500 }, (_item, index) => `svc-${index}`);
    const result = await server.callTool("export_snapshot", { serviceIds: ids });
    expect(result.isError).toBe(true);
  });

  test("deeply nested MCP input is rejected without exhausting the stack", async () => {
    const { fetch } = urlFetch(() => json({ id: "s" }));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const result = await server.callTool("get_secret", deepObject(500));
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Input nested too deeply");
  });

  test("deeply nested request bodies are rejected", async () => {
    const { fetch, seen } = countingFetch();
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const payload = deepObject(150) as unknown as Secret;
    await expect(client.createSecret(payload)).rejects.toThrow("Payload nested too deeply");
    expect(seen()).toBe(0);
  });
});

describe("redteam: auth token leakage and refresh races", () => {
  test("API errors never echo the access token", async () => {
    const token = "sk_live_super_secret_value";
    const fetch: FetchLike = async () => json({ message: `invalid token ${token}` }, 401);
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.getSecrets().catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
      expect(error.message).toBe("HTTP 401 for GET /secrets");
      expect(error.message.includes(token)).toBe(false);
    }
  });

  test("MCP tool errors redact bearer credentials", async () => {
    const fetch: FetchLike = async () => {
      throw new Error("upstream rejected Bearer sk_live_abcdef1234567890");
    };
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const result = await server.callTool("get_services_counter", {});
    expect(result.isError).toBe(true);
    const text = result.content[0]?.text ?? "";
    expect(text.includes("sk_live")).toBe(false);
    expect(text).toContain("[REDACTED]");
  });

  test("MCP tool errors redact long opaque secrets", async () => {
    const secret = "a1b2".repeat(12);
    const fetch: FetchLike = async () => {
      throw new Error(`upstream failed for ${secret}`);
    };
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const result = await server.callTool("get_secrets_counter", {});
    expect(result.isError).toBe(true);
    const text = result.content[0]?.text ?? "";
    expect(text.includes(secret)).toBe(false);
    expect(text).toContain("[REDACTED]");
  });

  test("a failed refresh is shared by concurrent callers and never cached", async () => {
    let calls = 0;
    const auth: TokenProvider = {
      async getToken(): Promise<string> {
        calls += 1;
        if (calls === 1) {
          await new Promise((resolve) => setTimeout(resolve, 5));
          throw new Error("refresh denied");
        }
        return "fresh-token";
      },
    };
    const { fetch, headers } = headerFetch();
    const client = new OrchidClient({ fetch, auth, maxRetries: 0 });
    const raced = await Promise.allSettled([client.getServices(), client.getSecrets()]);
    expect(raced[0]?.status).toBe("rejected");
    expect(raced[1]?.status).toBe("rejected");
    expect(calls).toBe(1);
    await client.getServicesCounter();
    expect(calls).toBe(2);
    expect(client.tokenRefreshCount).toBe(2);
    expect(headers[0]?.get("Authorization")).toBe("Bearer fresh-token");
  });
});

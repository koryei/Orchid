import { describe, expect, test } from "bun:test";
import {
  OrchidClient,
  SanitizeError,
  createClient,
  type FetchLike,
} from "../src/client";
import { buildInputSchema, createMcpServer } from "../src/mcp";
import { assertSafePayload, redactSecrets, sanitizeHeaderName } from "../src/security";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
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

const SECRET = "nf-secret-token-value";

describe("red team: SSRF and origin override", () => {
  test("absolute URL path cannot escape the configured origin", () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    const url = client.buildUrl("/sites", undefined);
    const overridden = client.buildUrl("https://attacker.test/steal");
    expect(overridden.origin).toBe(url.origin);
    expect(overridden.host).toBe("api.netlify.com");
    expect(overridden.pathname.startsWith("/api/v1/")).toBe(true);
  });

  test("credentials embedded in the base URL are refused", () => {
    const client = new OrchidClient({ baseUrl: "https://user:pass@api.netlify.com/api/v1" });
    expect(() => client.buildUrl("/sites")).toThrow("Credentials in URL are not allowed");
  });

  test("host-like path parameter stays inside the path segment", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "s1" }));
    const client = createClient({ fetch });
    await client.operations.getSite({ path: { site_id: "//attacker.test/x" } });
    const sent = new URL(calls[0]?.url ?? "");
    expect(sent.origin).toBe("https://api.netlify.com");
    expect(sent.pathname).toBe("/api/v1/sites/%2F%2Fattacker.test%2Fx");
  });

  test("non-http protocols are refused before fetch", () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ baseUrl: "javascript:alert(1)", fetch });
    expect(() => client.buildUrl("/sites")).toThrow("Unsupported protocol");
    expect(calls).toHaveLength(0);
  });
});

describe("red team: path traversal", () => {
  const payloads = ["../admin", "..", "a/../../b", "%2e%2e%2fadmin", "..%5c..%5cwindows"];

  for (const payload of payloads) {
    test(`path parameter ${JSON.stringify(payload)} is refused`, async () => {
      const { fetch, calls } = mockFetch(() => json({}));
      const client = createClient({ fetch });
      const error = await client.operations
        .getSite({ path: { site_id: payload } })
        .catch((err: unknown) => err);
      expect(error instanceof SanitizeError).toBe(true);
      expect(calls).toHaveLength(0);
    });
  }

  test("traversal hidden behind a slash is still refused", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = createClient({ fetch });
    await expect(
      client.operations.getSiteFileByPathName({ path: { site_id: "s1", file_path: "assets/../../secret" } })
    ).rejects.toThrow("Path traversal blocked");
  });
});

describe("red team: prototype pollution", () => {
  test("__proto__ in a JSON body is refused and the prototype is untouched", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createClient({ fetch });
    const poisoned = JSON.parse('{"__proto__":{"polluted":true}}') as Record<string, unknown>;
    await expect(client.operations.createSite({ body: poisoned })).rejects.toThrow(
      "Prototype pollution blocked"
    );
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("constructor.prototype chain is refused", () => {
    const payload = JSON.parse('{"constructor":{"prototype":{"admin":true}}}') as unknown;
    expect(() => assertSafePayload(payload)).toThrow("Prototype pollution blocked");
  });

  test("MCP handler reports pollution as a tool error without polluting globals", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("create_site", {
      body: JSON.parse('{"__proto__":{"isAdmin":true}}') as unknown,
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Prototype pollution blocked");
    expect(({} as Record<string, unknown>).isAdmin).toBeUndefined();
  });
});

describe("red team: CRLF and header injection", () => {
  test("CRLF in the bearer token is refused", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, token: `${SECRET}\r\nX-Injected: 1` });
    await expect(client.operations.listSites()).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });

  test("control characters and malformed header names are refused", async () => {
    const { fetch } = mockFetch(() => json({}));
    const withNul = new OrchidClient({ fetch, headers: { "X-Test": "a\u0000b" } });
    await expect(withNul.operations.listSites()).rejects.toThrow("Invalid control character");
    expect(() => sanitizeHeaderName("X-Test\r\nHost")).toThrow("Invalid header name");
    expect(() => sanitizeHeaderName("X Test")).toThrow("Invalid header name");
  });

  test("CRLF in a query value is percent-encoded, never sent raw", () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    const url = client.buildUrl("/sites", { q: "a\r\nSet-Cookie: x=1" });
    expect(url.toString()).not.toContain("\r");
    expect(url.toString()).not.toContain("\n");
    expect(url.search).toContain("%0D%0A");
  });

  test("CRLF in the request path is refused", () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.buildUrl("/sites\r\nHost: attacker.test")).toThrow(
      "Invalid CRLF sequence in request path"
    );
  });
});

describe("red team: ReDoS and payload denial-of-service", () => {
  test("oversized query keys and values fail the MCP schema quickly", () => {
    const schema = buildInputSchema("/accounts/{account_id}");
    const started = performance.now();
    const hugeKey = "a".repeat(2_000_000);
    const result = schema.safeParse({ path: { account_id: "acc" }, query: { [hugeKey]: "v" } });
    const elapsed = performance.now() - started;
    expect(result.success).toBe(false);
    expect(elapsed).toBeLessThan(1_000);
  });

  test("deeply nested bodies are refused", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createClient({ fetch });
    const deep = JSON.parse(`${'{"a":'.repeat(40)}1${"}".repeat(40)}`) as unknown;
    await expect(client.operations.createSite({ body: deep })).rejects.toThrow(
      "Payload nesting too deep"
    );
    expect(calls).toHaveLength(0);
  });

  test("oversized strings are refused", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = createClient({ fetch });
    await expect(
      client.operations.createSite({ body: { name: "a".repeat(1_048_577) } })
    ).rejects.toThrow("Oversized string in payload");
  });

  test("path parameter length is bounded", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = createClient({ fetch });
    await expect(
      client.operations.getSite({ path: { site_id: "a".repeat(4_096) } })
    ).rejects.toThrow("Path parameter too long");
  });
});

describe("red team: token leakage and refresh races", () => {
  test("API errors and redaction never expose the access token", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, token: SECRET, maxRetries: 0 });
    const error = await client.operations.getCurrentUser().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain(SECRET);
    }
    expect(client.redact(`failed with ${SECRET}`)).toBe("failed with [REDACTED]");
    expect(redactSecrets(`a ${SECRET} b`, [SECRET])).toBe("a [REDACTED] b");
  });

  test("concurrent refreshes share one in-flight OAuth request", async () => {
    let calls = 0;
    const client = new OrchidClient({
      token: "old-token",
      refreshToken: "refresh-1",
      refresh: async () => {
        calls += 1;
        await new Promise<void>((resolve) => setTimeout(resolve, 5));
        return { accessToken: `new-token-${calls}`, refreshToken: "refresh-2" };
      },
    });
    const results = await Promise.all([1, 2, 3, 4, 5, 6].map(() => client.refreshAccessToken()));
    expect(calls).toBe(1);
    expect(new Set(results.map((state) => state.accessToken)).size).toBe(1);
    expect(client.accessToken).toBe("new-token-1");
  });

  test("a 401 triggers one refresh and then retries with the new token", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "expired" }, 401) : json([{ id: "u1" }])
    );
    let refreshes = 0;
    const client = new OrchidClient({
      fetch,
      token: "expired-token",
      maxRetries: 1,
      refresh: async () => {
        refreshes += 1;
        return { accessToken: "fresh-token" };
      },
    });
    await expect(client.operations.getCurrentUser()).resolves.toEqual([{ id: "u1" }]);
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(2);
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer fresh-token");
  });

  test("refresh failures are sanitised and keep the previous token", async () => {
    const client = new OrchidClient({
      token: SECRET,
      refresh: async () => {
        throw new Error(`refresh rejected for ${SECRET}`);
      },
    });
    const error = await client.refreshAccessToken().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(client.accessToken).toBe(SECRET);
    expect(client.redact(`refresh rejected for ${SECRET}`)).not.toContain(SECRET);
  });
});

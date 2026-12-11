import { describe, expect, test } from "bun:test";
import {
  OrchidClient,
  assertSafePath,
  createClient,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizePathSegment,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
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
      body: typeof init?.body === "string" ? init.body : undefined,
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

describe("redteam: SSRF and origin override", () => {
  test("rejects absolute, protocol-relative, backslash and encoded origin overrides", () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.buildUrl("https://evil.example/v4/accounts")).toThrow();
    expect(() => client.buildUrl("//evil.example/v4/accounts")).toThrow();
    expect(() => client.buildUrl("/\\evil.example/v4/accounts")).toThrow();
    expect(() => client.buildUrl("/%2f%2fevil.example/v4/accounts")).toThrow();
    expect(assertSafePath("v4/accounts")).toBe("/v4/accounts");
    expect(() => client.buildUrl("/v4/accounts")).not.toThrow();
  });

  test("rejects credential-bearing, non-http and query-bearing base URLs", () => {
    expect(() => new OrchidClient({ baseUrl: "https://user:secret@evil.example" })).toThrow("credentials");
    expect(() => new OrchidClient({ baseUrl: "file:///etc/passwd" })).toThrow("Unsupported protocol");
    expect(() => new OrchidClient({ baseUrl: "javascript:alert(1)" })).toThrow();
    expect(() => new OrchidClient({ baseUrl: "https://mybusiness.googleapis.com?target=evil.example" })).toThrow(
      "query or fragment"
    );
    expect(() => new OrchidClient({ baseUrl: "https://mybusiness.googleapis.com#evil" })).toThrow(
      "query or fragment"
    );
    expect(() => new OrchidClient({ baseUrl: "not a url" })).toThrow("Invalid base URL");
  });
});

describe("redteam: path traversal", () => {
  const payloads = ["../secret", "accounts/../../etc/passwd", "%2e%2e/secret", "accounts%2f..%2fsecret", "..\\windows"];

  test("rejects traversal payloads in path parameters", () => {
    for (const payload of payloads) {
      expect(() => sanitizePathSegment(payload)).toThrow();
    }
  });

  test("never lets a traversal payload reach fetch", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    for (const payload of payloads) {
      await expect(client.mybusinessChainsGet({ name: payload })).rejects.toThrow();
    }
    expect(calls).toHaveLength(0);
  });

  test("rejects CRLF and NUL inside path parameters", () => {
    expect(() => sanitizePathSegment("accounts/1\r\nX-Injected: 1")).toThrow("control character");
    expect(() => sanitizePathSegment("accounts/1\u0000")).toThrow("control character");
  });
});

describe("redteam: prototype pollution", () => {
  test("rejects __proto__ / constructor / prototype keys in request bodies", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    const polluted = JSON.parse('{"__proto__":{"isAdmin":true}}');
    await expect(client.mybusinessAccountsUpdateNotifications({ name: "accounts/1" }, polluted)).rejects.toThrow(
      "Forbidden key"
    );
    const nested = JSON.parse('{"a":{"b":[{"constructor":{"prototype":{"x":1}}}]}}');
    await expect(client.mybusinessAccountsUpdateNotifications({ name: "accounts/1" }, nested)).rejects.toThrow(
      "Forbidden key"
    );
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).isAdmin).toBeUndefined();
  });

  test("rejects prototype keys smuggled through query parameters", () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    const query = JSON.parse('{"__proto__":"polluted"}') as Record<string, string>;
    expect(() => client.buildUrl("/v4/accounts", query)).toThrow("Forbidden query parameter");
  });

  test("MCP schema rejects polluted bodies before the handler runs", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool(
      "mybusiness_notifications_update",
      JSON.parse('{"name":"accounts/1","body":{"__proto__":{"isAdmin":true}}}')
    );
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CRLF in custom header values and bearer tokens", async () => {
    expect(() => sanitizeHeaderValue("value\r\nX-Evil: 1")).toThrow("control character");
    const { fetch, calls } = mockFetch(() => json({}));
    const injected = new OrchidClient({ fetch, accessToken: "token\r\nX-Evil: 1" });
    await expect(injected.mybusinessAccountsList()).rejects.toThrow("control character");
    const headerInjected = new OrchidClient({ fetch, headers: { "X-Custom": "ok\nSet-Cookie: evil=1" } });
    await expect(headerInjected.mybusinessAccountsList()).rejects.toThrow("control character");
    expect(calls).toHaveLength(0);
  });

  test("rejects malformed header names", () => {
    expect(() => sanitizeHeaderName("X-Ok")).not.toThrow();
    expect(() => sanitizeHeaderName("X-Evil\r\nHost")).toThrow("Invalid header name");
    expect(() => sanitizeHeaderName("Bad Header")).toThrow("Invalid header name");
  });

  test("rejects CRLF in query parameter values", () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.buildUrl("/v4/accounts", { filter: "a\r\nX-Evil: 1" })).toThrow("control character");
  });
});

describe("redteam: ReDoS, oversized payloads and deep nesting", () => {
  test("rejects deeply nested JSON bodies without overflowing the stack", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, maxJsonDepth: 8 });
    let deep: unknown = "leaf";
    for (let i = 0; i < 400; i += 1) {
      deep = { nested: deep };
    }
    await expect(client.mybusinessAccountsUpdateNotifications({ name: "accounts/1" }, deep)).rejects.toThrow(
      "nesting depth"
    );
    expect(calls).toHaveLength(0);
  });

  test("rejects oversized request and response bodies", async () => {
    const { fetch } = mockFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch, maxRequestBytes: 32 });
    await expect(
      client.mybusinessAccountsUpdateNotifications({ name: "accounts/1" }, { note: "x".repeat(500) })
    ).rejects.toThrow("maximum size");

    const bigResponse = new OrchidClient({
      fetch: mockFetch(() => json({ blob: "y".repeat(5000) })).fetch,
      maxResponseBytes: 128,
    });
    await expect(bigResponse.mybusinessAccountsList()).rejects.toThrow("maximum size");
  });

  test("MCP schemas bound string length and reject oversized bodies", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const longName = await server.callTool("mybusiness_chains_get", { name: "a".repeat(100_000) });
    expect(longName.isError).toBe(true);
    const hugeBody = await server.callTool("mybusiness_notifications_update", {
      name: "accounts/1",
      body: { payload: "z".repeat(300 * 1024) },
    });
    expect(hugeBody.isError).toBe(true);
    const deepBody = await server.callTool("mybusiness_notifications_update", {
      name: "accounts/1",
      body: JSON.parse(`${'{"a":'.repeat(200)}1${"}".repeat(200)}`),
    });
    expect(deepBody.isError).toBe(true);
  });

  test("validation is linear-time on adversarial long inputs", () => {
    const started = Date.now();
    const adversarial = `${"a".repeat(50_000)}%2e${"b".repeat(50_000)}`;
    expect(() => sanitizePathSegment(adversarial)).toThrow();
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const tool = MCP_TOOLS.find((entry) => entry.name === "mybusiness_chains_get");
    if (!tool) {
      throw new Error("mybusiness_chains_get tool missing");
    }
    expect(tool.inputSchema.safeParse({ name: `${"9".repeat(100_000)}!` }).success).toBe(false);
    expect(server.listTools()).toHaveLength(50);
    expect(Date.now() - started).toBeLessThan(2_000);
  });
});

describe("redteam: auth token leakage and OAuth refresh race", () => {
  test("redacts bearer tokens and api keys from error text", async () => {
    const { fetch } = mockFetch(
      () => json({ error: "Bearer ya29.SUPERSECRETTOKEN leaked, access_token=abcdef123456" }, 403)
    );
    const client = new OrchidClient({ fetch, accessToken: "ya29.SUPERSECRETTOKEN", maxRetries: 0 });
    const error = await client.mybusinessAccountsList().catch((err: unknown) => err);
    const message = error instanceof Error ? error.message : String(error);
    expect(message).not.toContain("SUPERSECRETTOKEN");
    const redacted = redactSecrets("Authorization: Bearer ya29.ABCDEF api_key=sk-live-123456");
    expect(redacted).not.toContain("ya29.ABCDEF");
    expect(redacted).not.toContain("sk-live-123456");
  });

  test("coalesces concurrent 401s into exactly one refresh (mutex)", async () => {
    let issued = 0;
    let refreshes = 0;
    const { fetch, calls } = mockFetch((_url, init) => {
      const auth = new Headers(init?.headers).get("Authorization");
      if (auth === "Bearer stale") {
        return json({ message: "expired" }, 401);
      }
      return json({ ok: true });
    });
    const client = createClient({
      fetch,
      accessToken: "stale",
      maxRetries: 1,
      refreshToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 20));
        issued += 1;
        return `fresh-${issued}`;
      },
    });
    const results = await Promise.all([
      client.mybusinessAccountsList(),
      client.mybusinessCategoriesList(),
      client.mybusinessAttributesList(),
      client.mybusinessChainsSearch(),
    ]);
    expect(results).toHaveLength(4);
    expect(refreshes).toBe(1);
    const lastAuth = calls[calls.length - 1]?.headers.get("Authorization");
    expect(lastAuth).toBe("Bearer fresh-1");
  });

  test("a failed refresh surfaces a redacted error and releases the mutex", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "expired" }, 401));
    let attempts = 0;
    const client = createClient({
      fetch,
      accessToken: "ya29.STALE",
      maxRetries: 0,
      refreshToken: () => {
        attempts += 1;
        throw new Error("refresh failed for Bearer ya29.STALE");
      },
    });
    const error = await client.mybusinessAccountsList().catch((err: unknown) => err);
    const message = error instanceof Error ? error.message : String(error);
    expect(message).not.toContain("ya29.STALE");
    expect(message).toContain("token refresh failed");
    const second = await client.mybusinessAccountsList().catch((err: unknown) => err);
    expect(second instanceof Error).toBe(true);
    expect(attempts).toBe(2);
    expect(calls.length).toBeGreaterThanOrEqual(2);
  });

  test("MCP tool errors never echo credential material", async () => {
    const { fetch } = mockFetch(() => json({ message: "token ya29.LEAKY is invalid" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, accessToken: "ya29.LEAKY", maxRetries: 0 }));
    const result = await server.callTool("mybusiness_chains_get", { name: "chains/1" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain("ya29.LEAKY");
  });
});

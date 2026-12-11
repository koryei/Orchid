import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SearchServiceClient,
  TokenRefreshCoordinator,
  attachTokenProvider,
  type FetchLike,
} from "../src/client";
import { createMcpServer } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (call: number, url: URL) => Response): FetchLike & { calls: Recorded[] } {
  const calls: Recorded[] = [];
  const impl = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(calls.length, url);
  }) as FetchLike & { calls: Recorded[] };
  impl.calls = calls;
  return impl;
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const INDEX = { name: "hotels", fields: [{ name: "hotelId", type: "Edm.String", key: true }] };

describe("redteam: SSRF / origin override", () => {
  test("absolute and protocol-relative paths cannot redirect the request to another host", async () => {
    const client = new SearchServiceClient({ fetch: mockFetch(() => json({})) });
    expect(() => client.buildUrl("//evil.test/steal")).toThrow(/SSRF blocked/);
    const smuggled = client.buildUrl("https://evil.test/steal");
    expect(smuggled.origin).toBe("https://azure.local");
    expect(smuggled.pathname.startsWith("/https://evil.test/steal")).toBe(true);
    expect(client.buildUrl("/indexes@evil.test").origin).toBe("https://azure.local");
  });

  test("non-http protocols and embedded credentials in baseUrl are refused", () => {
    expect(() => new SearchServiceClient({ baseUrl: "file:///etc/passwd" })).toThrow(
      "Unsupported protocol"
    );
    expect(() => new SearchServiceClient({ baseUrl: "https://user:pass@svc.test" })).toThrow(
      "Credentials in base URL are not allowed"
    );
  });
});

describe("redteam: path traversal", () => {
  test("dot segments, encoded dots and backslashes are rejected in path parameters", async () => {
    const client = new SearchServiceClient({ fetch: mockFetch(() => json({})) });
    for (const hostile of [
      "../secrets",
      "..",
      "a/../../etc/passwd",
      "%2e%2e/secret",
      "%2E%2E/secret",
      "..\\windows",
      "indexes/./../admin",
    ]) {
      await expect(client.getIndex(hostile)).rejects.toThrow(/Path traversal/);
    }
  });

  test("encoded dots and slashes stay encoded and never escape the quoted segment", async () => {
    const fetch = mockFetch(() => json(INDEX));
    const client = new SearchServiceClient({ fetch });
    await expect(client.getIndex("hotels/../admin")).rejects.toThrow(/Path traversal/);
    expect(fetch.calls).toHaveLength(0);

    await client.getIndex("hotels%2Fadmin");
    const path = new URL(fetch.calls[0]?.url ?? "").pathname;
    expect(path).toBe("/indexes('hotels%252Fadmin')");
    expect(path).not.toContain("..");

    await client.getIndex("a%252e%252e/b");
    const doubled = new URL(fetch.calls[1]?.url ?? "").pathname;
    expect(doubled).toBe("/indexes('a%25252e%25252e/b')");
    expect(doubled).not.toContain("..");
  });
});

describe("redteam: prototype pollution", () => {
  test("JSON responses carrying __proto__ or constructor.prototype are rejected", async () => {
    const hostile = new SearchServiceClient({
      fetch: mockFetch(() => new Response('{"a":{"__proto__":{"polluted":true}}}')),
      maxRetries: 0,
    });
    await expect(hostile.listIndexes()).rejects.toThrow("Prototype pollution key rejected");

    const ctor = new SearchServiceClient({
      fetch: mockFetch(() => new Response('{"constructor":{"prototype":{"polluted":true}}}')),
      maxRetries: 0,
    });
    await expect(ctor.listSkillsets()).rejects.toThrow("Prototype pollution key rejected");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("query keys named __proto__ are rejected before the URL is built", () => {
    const client = new SearchServiceClient({ fetch: mockFetch(() => json({})) });
    const query: Record<string, string> = {};
    Object.defineProperty(query, "__proto__", { value: "x", enumerable: true });
    expect(() => client.buildUrl("/indexes", query)).toThrow("Prototype pollution key rejected");
  });

  test("MCP tool inputs with pollution keys fail cleanly without touching Object.prototype", async () => {
    const server = createMcpServer(new SearchServiceClient({ fetch: mockFetch(() => json({})) }));
    const polluted = JSON.parse('{"indexName":"hotels","__proto__":{"isAdmin":true}}');
    const result = await server.callTool("indexes_get", polluted);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Prototype pollution key rejected");
    expect(({} as Record<string, unknown>).isAdmin).toBeUndefined();
  });
});

describe("redteam: CRLF / header injection", () => {
  test("control characters in auth material and custom headers are refused", async () => {
    const client = new SearchServiceClient({
      fetch: mockFetch(() => json({})),
      apiKey: "key\r\nX-Injected: 1",
    });
    await expect(client.listDataSources()).rejects.toThrow("Invalid control character");

    const viaToken = new SearchServiceClient({
      fetch: mockFetch(() => json({})),
      token: "abc\nSet-Cookie: pwned=1",
    });
    await expect(viaToken.listIndexers()).rejects.toThrow("Invalid control character");

    const viaHeaders = new SearchServiceClient({
      fetch: mockFetch(() => json({})),
      headers: { "X-Custom": "value\r\nX-Evil: 1" },
    });
    await expect(viaHeaders.listSynonymMaps()).rejects.toThrow("Invalid control character");

    const viaRequestId = new SearchServiceClient({ fetch: mockFetch(() => json({})) });
    await expect(
      viaRequestId.getIndex("hotels", { clientRequestId: "id\r\nX-Evil: 1" })
    ).rejects.toThrow("Invalid control character");
  });

  test("malformed header names are rejected", async () => {
    const client = new SearchServiceClient({
      fetch: mockFetch(() => json({})),
      headers: { "Bad Header": "value" },
    });
    await expect(client.listDataSources()).rejects.toThrow("Invalid header name");
  });
});

describe("redteam: ReDoS / oversized payload / deep nesting", () => {
  test("oversized responses are refused by the byte budget", async () => {
    const big = "x".repeat(4096);
    const client = new SearchServiceClient({
      fetch: mockFetch(() => json({ value: big })),
      maxResponseBytes: 128,
      maxRetries: 0,
    });
    await expect(client.listIndexes()).rejects.toThrow(/too large/);
  });

  test("deeply nested JSON never overflows the stack", async () => {
    const deep = `${'{"a":'.repeat(400)}1${"}".repeat(400)}`;
    const client = new SearchServiceClient({
      fetch: mockFetch(() => new Response(deep)),
      maxRetries: 0,
    });
    const error = await client.listIndexes().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect((error as Error).message).toMatch(/nesting too deep|too large/);
  });

  test("MCP schemas bound string and array sizes for hostile payloads", async () => {
    const server = createMcpServer(new SearchServiceClient({ fetch: mockFetch(() => json({})) }));
    const hugeText = "a".repeat(200_000);
    const analyze = await server.callTool("indexes_analyze", {
      indexName: "hotels",
      body: { text: hugeText },
    });
    expect(analyze.isError).toBe(true);

    const manyFilters = {
      indexName: "hotels",
      body: { text: "t", tokenFilters: new Array(5000).fill("k") },
    };
    const filtered = await server.callTool("indexes_analyze", manyFilters);
    expect(filtered.isError).toBe(true);

    const valid = await server.callTool("indexes_create", {
      body: { name: "x", fields: [{ name: "f", type: "Edm.ComplexType" }] },
    });
    expect(valid.isError).toBeUndefined();
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("credentials are redacted from error messages", async () => {
    const client = new SearchServiceClient({
      fetch: mockFetch(() => json({ message: "denied" }, 403)),
      apiKey: "super-secret-key",
      token: "bearer-secret-token",
      maxRetries: 0,
    });
    const error = await client.listDataSources().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect(client.redact("failed for super-secret-key")).toBe("failed for [REDACTED]");
    expect(client.redact("Authorization: Bearer bearer-secret-token")).not.toContain(
      "bearer-secret-token"
    );
    expect(client.redact("api-key: super-secret-key")).not.toContain("super-secret-key");
  });

  test("MCP error envelopes never echo the API key or bearer token", async () => {
    const server = createMcpServer(
      new SearchServiceClient({
        fetch: mockFetch(() => json({ message: "nope" }, 500)),
        apiKey: "mcp-secret-key",
        maxRetries: 0,
      })
    );
    const result = await server.callTool("indexes_get", { indexName: "hotels" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain("mcp-secret-key");
  });

  test("concurrent OAuth refresh is single-flight", async () => {
    let issued = 0;
    let active = 0;
    let maxActive = 0;
    const coordinator = new TokenRefreshCoordinator(async () => {
      active += 1;
      maxActive = Math.max(maxActive, active);
      await new Promise((resolve) => setTimeout(resolve, 5));
      active -= 1;
      issued += 1;
      return `token-${issued}`;
    });

    const first = await coordinator.current();
    expect(first).toBe("token-1");
    const results = await Promise.all([
      coordinator.refresh(first),
      coordinator.refresh(first),
      coordinator.refresh(first),
      coordinator.refresh(first),
    ]);
    expect(new Set(results).size).toBe(1);
    expect(maxActive).toBe(1);
    expect(coordinator.refreshCount).toBe(2);
  });

  test("a 401 burst triggers one shared refresh across concurrent requests", async () => {
    let tokenCalls = 0;
    const fetch = mockFetch((call) => (call <= 4 ? json({ message: "expired" }, 401) : json({ value: [] })));
    const client = new SearchServiceClient({ fetch, maxRetries: 3, baseDelayMs: 1 });
    const coordinator = attachTokenProvider(client, async () => {
      tokenCalls += 1;
      return `fresh-${tokenCalls}`;
    });
    const results = await Promise.all([
      client.listIndexes(),
      client.listIndexes(),
      client.listIndexes(),
      client.listIndexes(),
    ]);
    expect(results).toHaveLength(4);
    expect(results.every((entry) => entry.value?.length === 0)).toBe(true);
    expect(tokenCalls).toBe(2);
    expect(coordinator.refreshCount).toBe(2);
    expect(fetch.calls.filter((call) => call.method === "GET")).toHaveLength(8);
  });
});

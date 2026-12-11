import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike, type SearchParams } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { serializeBody } from "../src/security";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(handler: (url: URL, call: number) => Response): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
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

function nested(depth: number): Record<string, unknown> {
  let node: Record<string, unknown> = { leaf: true };
  for (let i = 0; i < depth; i += 1) {
    node = { child: node };
  }
  return node;
}

const SEARCH_PAYLOAD = { summary: { query: "pizza", numResults: 0 }, results: [] };
const SECRET = "sk-live-redteam-token-value";

describe("redteam: SSRF and origin override", () => {
  test("rejects a base URL carrying credentials that override the host", () => {
    const client = new OrchidClient({ baseUrl: "https://api.tomtom.com@evil.test" });
    expect(() => client.buildUrl("/search/2/search/pizza.json")).toThrow("Invalid base URL");
  });

  test("rejects protocol-relative, absolute and backslash origin overrides", () => {
    const client = new OrchidClient({ baseUrl: "https://api.tomtom.com" });
    expect(() => client.buildUrl("//evil.test/search")).toThrow("URL origin mismatch");
    expect(() => client.buildUrl("https://evil.test/search")).toThrow("URL origin mismatch");
    expect(() => client.buildUrl("/\\evil.test/search")).toThrow("URL origin mismatch");
  });

  test("rejects non-http base URL schemes such as file and javascript", () => {
    expect(() => new OrchidClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/search/2/x.json")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new OrchidClient({ baseUrl: "javascript:alert(1)" }).buildUrl("/search/2/x.json")).toThrow(
      "Unsupported protocol"
    );
  });

  test("a caller supplied key parameter cannot override the configured API key", () => {
    const client = new OrchidClient({ baseUrl: "https://api.tomtom.com", apiKey: SECRET });
    const url = client.buildUrl("/search/2/search/pizza.json", { key: "attacker", limit: 1 });
    expect(url.searchParams.getAll("key")).toEqual([SECRET]);
    expect(url.origin).toBe("https://api.tomtom.com");
  });
});

describe("redteam: path traversal in path parameters", () => {
  test("rejects dot-dot traversal in a path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(SEARCH_PAYLOAD));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const forwardSlash = async (): Promise<unknown> => client.geocode("../../admin");
    const backSlash = async (): Promise<unknown> => client.fuzzySearch("..\\..\\windows");
    await expect(forwardSlash()).rejects.toThrow("Invalid path parameter: query");
    await expect(backSlash()).rejects.toThrow("Invalid path parameter: query");
    expect(calls).toHaveLength(0);
  });

  test("rejects percent-encoded traversal and encoded slashes", async () => {
    const { fetch, calls } = mockFetch(() => json(SEARCH_PAYLOAD));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const position = async (): Promise<unknown> => client.reverseGeocode("%2e%2e%2f%2e%2e%2fadmin");
    const encodedSlash = async (): Promise<unknown> => client.poiSearch("a%2Fb");
    const encodedBackslash = async (): Promise<unknown> => client.categorySearch("a%5Cb");
    await expect(position()).rejects.toThrow("Invalid path parameter: position");
    await expect(encodedSlash()).rejects.toThrow("Invalid path parameter: query");
    await expect(encodedBackslash()).rejects.toThrow("Invalid path parameter: query");
    expect(calls).toHaveLength(0);
  });

  test("still encodes legitimate path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(SEARCH_PAYLOAD));
    const client = new OrchidClient({ fetch });
    await client.reverseGeocode("52.37,4.89");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/search/2/reverseGeocode/52.37%2C4.89.json");
  });
});

describe("redteam: prototype pollution", () => {
  test("rejects __proto__ keys in a JSON request body without polluting Object.prototype", async () => {
    const { fetch, calls } = mockFetch(() => json(SEARCH_PAYLOAD));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const body: Record<string, unknown> = JSON.parse('{"__proto__":{"polluted":"yes"}}');
    const attempt = async (): Promise<unknown> => client.geometryFilterPost(body);
    await expect(attempt()).rejects.toThrow("Unsafe JSON key rejected");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(calls).toHaveLength(0);
  });

  test("rejects nested constructor.prototype payloads", () => {
    const payload: Record<string, unknown> = JSON.parse('{"geometryList":[{"constructor":{"prototype":{"x":1}}}]}');
    expect(() => serializeBody(payload)).toThrow("Unsafe JSON key rejected");
    expect(Object.prototype).not.toHaveProperty("x");
  });

  test("rejects __proto__ query parameter names", async () => {
    const { fetch } = mockFetch(() => json(SEARCH_PAYLOAD));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const params: SearchParams = JSON.parse('{"__proto__":"x","limit":5}');
    const attempt = async (): Promise<unknown> => client.fuzzySearch("pizza", params);
    await expect(attempt()).rejects.toThrow("Unsafe query parameter name rejected");
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CRLF in a custom header value", async () => {
    const { fetch } = mockFetch(() => json(SEARCH_PAYLOAD));
    const client = new OrchidClient({ fetch, maxRetries: 0, headers: { "X-Test": "value\r\nX-Evil: 1" } });
    await expect(client.fuzzySearch("pizza")).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("rejects CRLF in a header name", async () => {
    const { fetch } = mockFetch(() => json(SEARCH_PAYLOAD));
    const client = new OrchidClient({ fetch, maxRetries: 0, headers: { "X-Test\r\nX-Evil": "1" } });
    await expect(client.fuzzySearch("pizza")).rejects.toThrow("Invalid header name");
  });

  test("rejects CRLF in query parameters and in the API key", async () => {
    const { fetch } = mockFetch(() => json(SEARCH_PAYLOAD));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    expect(() => client.buildUrl("/search/2/search/pizza.json", { countrySet: "NL\r\nX-Evil: 1" })).toThrow(
      "Invalid CRLF sequence in query parameter"
    );
    const keyed = new OrchidClient({ fetch, maxRetries: 0, apiKey: `${SECRET}\r\nX-Evil: 1` });
    expect(() => keyed.buildUrl("/search/2/search/pizza.json")).toThrow("Invalid CRLF sequence in query parameter");
  });
});

describe("redteam: ReDoS, oversized payloads and deep nesting", () => {
  test("rejects deeply nested request bodies", () => {
    expect(() => serializeBody(nested(64))).toThrow("JSON payload nesting too deep");
    expect(() => serializeBody(nested(4))).not.toThrow();
  });

  test("rejects oversized request bodies", () => {
    expect(() => serializeBody({ query: "a".repeat(1_000_001) })).toThrow("Request payload too large");
  });

  test("rejects oversized responses before parsing", async () => {
    const { fetch } = mockFetch(() => new Response("a".repeat(1_000_001), { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.fuzzySearch("pizza")).rejects.toThrow("Response payload too large");
  });

  test("MCP strict schemas reject deep nesting quickly", async () => {
    const { fetch } = mockFetch(() => json(SEARCH_PAYLOAD));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const started = Date.now();
    const deepUnknown = await server.callTool("fuzzy_search", { query: "pizza", extra: nested(400) });
    const deepQuery = await server.callTool("fuzzy_search", { query: nested(400) });
    expect(deepUnknown.isError).toBe(true);
    expect(deepQuery.isError).toBe(true);
    expect(Date.now() - started).toBeLessThan(2_000);
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("never echoes the API key in an error message and redacts secret body fields", async () => {
    const { fetch } = mockFetch(() =>
      json({ key: SECRET, token: SECRET, authorization: SECRET, message: "unauthorized" }, 401)
    );
    const client = new OrchidClient({ fetch, apiKey: SECRET, maxRetries: 0 });
    const error = await client.fuzzySearch("pizza").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
      expect(error.message).not.toContain(SECRET);
      expect(JSON.stringify(error.body)).not.toContain(SECRET);
      expect(error.body).toEqual({
        key: "[REDACTED]",
        token: "[REDACTED]",
        authorization: "[REDACTED]",
        message: "unauthorized",
      });
    }
  });

  test("MCP tool errors do not leak the token", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, apiKey: SECRET, maxRetries: 0 }));
    const result = await server.callTool("fuzzy_search", { query: "pizza" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text ?? "").not.toContain(SECRET);
  });

  test("concurrent requests under a 429 storm keep one isolated key per request", async () => {
    const { fetch, calls } = mockFetch((_url, call) =>
      call <= 3 ? json({ message: "slow down" }, 429) : json(SEARCH_PAYLOAD)
    );
    const client = new OrchidClient({ fetch, apiKey: SECRET, maxRetries: 3, baseDelayMs: 1 });
    const results = await Promise.all([
      client.fuzzySearch("one"),
      client.fuzzySearch("two"),
      client.fuzzySearch("three"),
    ]);
    expect(results).toHaveLength(3);
    expect(calls.length).toBeGreaterThanOrEqual(3);
    for (const call of calls) {
      const url = new URL(call.url);
      expect(url.searchParams.getAll("key")).toEqual([SECRET]);
      expect(url.searchParams.get("query")).toBeNull();
    }
  });
});

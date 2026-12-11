import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  createClient,
  redactSecrets,
  serializeJsonBody,
  assertSafeJsonValue,
  assertSafePathValue,
  type AuthProvider,
  type FetchLike,
} from "../src/index";
import { createMcpServer, createMcpTools } from "../src/mcp";
import { assertRelativePath, buildEndpointUrl } from "../src/build-url-snippet";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response | Promise<Response>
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
  test("rejects absolute, protocol-relative and scheme-smuggling endpoint paths", () => {
    const client = new OrchidClient({ baseUrl: "https://api.hetras-certification.net" });
    expect(() => client.buildUrl("https://evil.test/steal")).toThrow("URL origin mismatch (SSRF blocked)");
    expect(() => client.buildUrl("//evil.test/steal")).toThrow("URL origin mismatch (SSRF blocked)");
    expect(() => client.buildUrl("http://169.254.169.254/latest/meta-data")).toThrow(
      "URL origin mismatch (SSRF blocked)"
    );
    expect(() => client.buildUrl("/api/hotel/v0/hotels\r\nHost: evil.test")).toThrow(
      "Control character in request path"
    );
    expect(() => assertRelativePath("javascript:alert(1)")).toThrow("URL origin mismatch (SSRF blocked)");
    expect(() => assertRelativePath("data:text/html,<script>")).toThrow("URL origin mismatch (SSRF blocked)");
  });

  test("keeps the configured origin for every resolved endpoint URL", () => {
    const url = buildEndpointUrl("https://api.hetras-certification.net", "/api/hotel/v0/hotels", {
      top: 5,
    });
    expect(url.origin).toBe("https://api.hetras-certification.net");
    expect(url.pathname).toBe("/api/hotel/v0/hotels");
    expect(() => buildEndpointUrl("ftp://api.hetras-certification.net", "/api/hotel/v0/hotels")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("redteam: path traversal in path parameters", () => {
  const hostile: readonly string[] = [
    "../../etc/passwd",
    "..%2f..%2fetc",
    "%2e%2e%2fadmin",
    "%252e%252e%252fadmin",
    "a/b",
    "a\\b",
  ];

  for (const value of hostile) {
    test(`rejects hostile path value ${JSON.stringify(value)} before any request`, async () => {
      const { fetch, calls } = mockFetch(() => json({}));
      const client = new OrchidClient({ fetch, maxRetries: 0 });
      await expect(client.getRoom({ hotelId: 1, roomNumber: value })).rejects.toThrow(
        /path (traversal|separator)|encoded path/i
      );
      expect(calls).toHaveLength(0);
    });
  }

  test("validates raw traversal, encoding and length limits", () => {
    expect(() => assertSafePathValue("id", "..")).toThrow("Path traversal sequence");
    expect(() => assertSafePathValue("id", "%2e%2e")).toThrow("Encoded path traversal sequence");
    expect(() => assertSafePathValue("id", "x".repeat(600))).toThrow("exceeds");
    expect(() => assertSafePathValue("id", "101\u0000")).toThrow("Control character");
  });

  test("encodes benign but special room numbers instead of truncating the path", async () => {
    const { fetch, calls } = mockFetch(() => json({ number: "10?1" }));
    const client = createClient({ fetch });
    await client.getRoom({ hotelId: 1, roomNumber: "10?1" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/hotel/v0/hotels/1/rooms/10%3F1");
    expect(url.search).toBe("");
  });
});

describe("redteam: prototype pollution", () => {
  test("rejects __proto__ / constructor / prototype keys in JSON bodies", () => {
    const polluted = JSON.parse('{"op":"replace","path":"/x","value":{"__proto__":{"isAdmin":true}}}');
    expect(() => serializeJsonBody(polluted)).toThrow("Prototype pollution key rejected");
    expect(() => assertSafeJsonValue({ constructor: { prototype: { isAdmin: true } } })).toThrow(
      "Prototype pollution key rejected"
    );
    expect(() => assertSafeJsonValue({ ok: { nested: { prototype: 1 } } })).toThrow(
      "Prototype pollution key rejected"
    );
    expect(({} as { isAdmin?: boolean }).isAdmin).toBeUndefined();
  });

  test("MCP handlers reject polluted input without mutating Object.prototype", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const payload = JSON.parse(
      '{"hotelId":1,"roomNumber":"101","body":[{"op":"replace","path":"/a","value":{"__proto__":{"pwned":true}}}]}'
    );
    const result = await server.callTool("rooms_patch_room", payload);
    expect(result.isError).toBe(true);
    expect(({} as { pwned?: boolean }).pwned).toBeUndefined();
    expect(Object.prototype).not.toHaveProperty("pwned");
  });

  test("query parameter names cannot smuggle prototype keys", () => {
    const client = new OrchidClient({ baseUrl: "https://api.hetras-certification.net" });
    const polluted = JSON.parse('{"__proto__":"x"}');
    expect(() => client.buildUrl("/api/hotel/v0/hotels", polluted)).toThrow("Prototype pollution key rejected");
    expect(() => client.buildUrl("/api/hotel/v0/hotels", { "bad key": "x" })).toThrow(
      "Invalid query parameter name"
    );
    expect(client.buildUrl("/api/hotel/v0/hotels", { top: 1 }).search).toBe("?top=1");
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CRLF, NUL and oversized header values for auth and custom headers", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const crlf = new OrchidClient({ fetch, appKey: "k\r\nX-Injected: 1", maxRetries: 0 });
    await expect(crlf.getHotels()).rejects.toThrow("Invalid CRLF sequence in header value");

    const nul = new OrchidClient({ fetch, appId: "id\u0000x", maxRetries: 0 });
    await expect(nul.getHotels()).rejects.toThrow("Invalid CRLF sequence in header value");

    const long = new OrchidClient({ fetch, appId: "a".repeat(9_000), maxRetries: 0 });
    await expect(long.getHotels()).rejects.toThrow("Header value exceeds");

    const custom = new OrchidClient({ fetch, headers: { "X-Tenant": "t\r\nX-Injected: 1" }, maxRetries: 0 });
    await expect(custom.getHotels()).rejects.toThrow("Invalid CRLF sequence in header value");

    const badName = new OrchidClient({ fetch, headers: { "X Bad\r\nInjected": "1" }, maxRetries: 0 });
    await expect(badName.getHotels()).rejects.toThrow("Invalid header name");

    const perCall = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(perCall.getHotels({ headers: { "X-Trace": "a\nb" } })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(calls).toHaveLength(0);
  });

  test("never emits an injected header on a legitimate request", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, appId: "app", appKey: "key", headers: { "X-Tenant": "acme" } });
    await client.getHotels();
    const headers = calls[0]?.headers;
    expect(headers?.get("X-Injected")).toBeNull();
    expect(headers?.get("X-Tenant")).toBe("acme");
  });
});

describe("redteam: ReDoS and payload exhaustion", () => {
  test("rejects oversized and deeply nested JSON bodies before serialization", () => {
    const deep: Record<string, unknown> = {};
    let cursor = deep;
    for (let i = 0; i < 40; i += 1) {
      const next: Record<string, unknown> = {};
      cursor.child = next;
      cursor = next;
    }
    expect(() => serializeJsonBody(deep)).toThrow("nesting exceeds");

    const wide = { blob: "x".repeat(1_100_000) };
    expect(() => serializeJsonBody(wide)).toThrow("exceeds");

    expect(() => serializeJsonBody({ fn: () => 1 })).toThrow("Unsupported JSON value type");
    class Exotic {
      value = 1;
    }
    expect(() => serializeJsonBody(new Exotic())).toThrow("Unsupported JSON object prototype");
  });

  test("MCP schemas bound string length, list length and nesting in linear time", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const started = Date.now();
    const huge = await server.callTool("rooms_get_room", { hotelId: 1, roomNumber: "a".repeat(2_000_000) });
    const deepValue: Record<string, unknown> = {};
    let cursor = deepValue;
    for (let i = 0; i < 500; i += 1) {
      const next: Record<string, unknown> = {};
      cursor.next = next;
      cursor = next;
    }
    const nested = await server.callTool("rooms_patch_room", {
      hotelId: 1,
      roomNumber: "101",
      body: [{ op: "replace", path: "/x", value: deepValue }],
    });
    const tooMany = await server.callTool("rooms_get_rooms", {
      hotelId: 1,
      roomTypes: Array.from({ length: 500 }, (_unused, index) => `RT${index}`),
    });
    const elapsed = Date.now() - started;
    expect(huge.isError).toBe(true);
    expect(nested.isError).toBe(true);
    expect(tooMany.isError).toBe(true);
    expect(elapsed).toBeLessThan(2_000);
  });

  test("header and path validation use no backtracking-prone patterns", () => {
    const pathologicalPath = `${"a".repeat(500)}!`;
    const pathologicalText = `${"a".repeat(50_000)} `;
    const started = Date.now();
    expect(() => assertSafePathValue("id", pathologicalPath)).not.toThrow();
    expect(() => serializeJsonBody({ text: pathologicalText })).not.toThrow();
    expect(Date.now() - started).toBeLessThan(500);
  });
});

describe("redteam: credential leakage and OAuth refresh race", () => {
  test("redacts credentials from API error bodies and messages", async () => {
    const { fetch } = mockFetch(() =>
      json(
        { error: "invalid key", Authorization: "Bearer super-secret-token", detail: "App-Key=abc123secret" },
        401
      )
    );
    const client = new OrchidClient({ fetch, appId: "app-id-value", appKey: "abc123secret", maxRetries: 0 });
    const error = await client.getHotels().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      const serialized = JSON.stringify(error.body) + error.message;
      expect(serialized).not.toContain("super-secret-token");
      expect(serialized).not.toContain("abc123secret");
      expect(serialized).toContain("[redacted]");
    }
    expect(redactSecrets("token=abcd1234 Bearer xyz.abc")).toBe("token=[redacted] Bearer [redacted]");
  });

  test("redacts upstream credential echoes from MCP tool results", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad token=leaked-token-value" }, 401));
    const tools = createMcpTools(new OrchidClient({ fetch, maxRetries: 0 }));
    const tool = tools.find((entry) => entry.name === "hotels_get_hotels");
    if (!tool) {
      throw new Error("hotels_get_hotels tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain("leaked-token-value");
  });

  test("concurrent 401 responses trigger exactly one refresh exchange", async () => {
    let token = "stale";
    let refreshes = 0;
    const auth: AuthProvider = {
      getToken: () => token,
      refreshToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        token = "fresh";
        return token;
      },
    };
    const { fetch, calls } = mockFetch((_url, init) => {
      const header = new Headers(init?.headers).get("Authorization");
      return header === "Bearer fresh" ? json([]) : json({ message: "expired" }, 401);
    });
    const client = new OrchidClient({ fetch, auth, maxRetries: 0 });
    const results = await Promise.all([
      client.getHotels(),
      client.getHotels(),
      client.getHotels(),
      client.getHotels(),
    ]);
    expect(results).toEqual([[], [], [], []]);
    expect(refreshes).toBe(1);
    expect(calls.filter((call) => call.headers.get("Authorization") === "Bearer fresh")).toHaveLength(4);
  });

  test("a hostile refresh response cannot inject headers", async () => {
    let token = "stale";
    const auth: AuthProvider = {
      getToken: () => token,
      refreshToken: async () => {
        token = "fresh\r\nX-Injected: 1";
        return token;
      },
    };
    const { fetch, calls } = mockFetch((_url, init) =>
      new Headers(init?.headers).get("Authorization") === "Bearer stale" ? json({}, 401) : json([])
    );
    const client = new OrchidClient({ fetch, auth, maxRetries: 0 });
    await expect(client.getHotels()).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(calls.every((call) => call.headers.get("X-Injected") === null)).toBe(true);
  });
});

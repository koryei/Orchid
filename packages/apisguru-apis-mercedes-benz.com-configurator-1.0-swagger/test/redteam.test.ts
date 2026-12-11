import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, createClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";
import {
  SingleFlightToken,
  assertBoundedInput,
  assertSafeHeader,
  assertSafeKey,
  encodePathParam,
  sanitizeJsonValue,
  scrubSecrets,
} from "../src/security";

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

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function nestedArray(depth: number): unknown {
  let value: unknown = "leaf";
  for (let i = 0; i < depth; i += 1) {
    value = [value];
  }
  return value;
}

describe("redteam: SSRF and origin override", () => {
  test("rejects base URLs that smuggle credentials or a foreign origin", () => {
    const client = new OrchidClient({ baseUrl: "https://api.mercedes-benz.com@evil.test/configurator_tryout/v1" });
    expect(() => client.buildUrl("/markets")).toThrow("Credentials in the base URL are not allowed");

    const fileClient = new OrchidClient({ baseUrl: "file:///etc/passwd" });
    expect(() => fileClient.buildUrl("/markets")).toThrow("Unsupported protocol");

    const ok = new OrchidClient({ baseUrl: "https://api.mercedes-benz.com/configurator_tryout/v1" });
    const url = ok.buildUrl("/markets");
    expect(url.origin).toBe("https://api.mercedes-benz.com");
    expect(url.pathname).toBe("/configurator_tryout/v1/markets");
  });

  test("rejects path traversal and control characters in the request path", () => {
    const client = new OrchidClient({ baseUrl: "https://api.mercedes-benz.com/configurator_tryout/v1" });
    expect(() => client.buildUrl("/markets/../admin")).toThrow("Path traversal");
    expect(() => client.buildUrl("/markets/./admin")).toThrow("Path traversal");
    expect(() => client.buildUrl("/markets/%0d%0aHost:evil.test")).toThrow("Control characters");
  });
});

describe("redteam: path parameter injection", () => {
  test("rejects raw, encoded and slashed traversal payloads in path parameters", () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.bodyGet({ marketId: "de_DE", bodyId: "../../etc/passwd" })).toThrow("Path separators");
    expect(() => client.bodyGet({ marketId: "de_DE", bodyId: ".." })).toThrow("Dot segments");
    expect(() => client.onlineCodeGet({ marketId: "de_DE", onlineCode: "%2e%2e%2fadmin" })).toThrow(
      "Encoded path traversal"
    );
    expect(() => client.onlineCodeGet({ marketId: "de_DE", onlineCode: "back%5cslash" })).toThrow(
      "Encoded path traversal"
    );
    expect(() => client.marketGet({ marketId: "de_DE\r\nX-Injected: 1" })).toThrow("Control characters");
    expect(() => client.marketGet({ marketId: "a".repeat(300) })).toThrow("Path parameter too long");
    expect(() => client.marketGet({ marketId: "" })).toThrow("Missing path parameter");
  });

  test("encodes dots so a dotted identifier can never collapse into a dot segment", async () => {
    const { fetch, calls } = mockFetch(() => json({ configurationId: "E-AB5" }));
    const client = new OrchidClient({ fetch });
    await client.onlineCodeGet({ marketId: "de_DE", onlineCode: "E-AB5.v2" });
    const pathname = new URL(calls[0]?.url ?? "").pathname;
    expect(pathname).toBe("/configurator_tryout/v1/markets/de_DE/onlinecode/E-AB5%2Ev2");
    expect(pathname.split("/")).not.toContain("..");
    expect(encodePathParam("componentList", "+I-950_L-890,-I-953_L-696")).toBe("%2BI-950_L-890%2C-I-953_L-696");
  });
});

describe("redteam: prototype pollution", () => {
  test("rejects __proto__ and constructor keys in query objects and structured input", () => {
    const pollutedQuery = Object.fromEntries([["__proto__", "evil"]]);
    const client = new OrchidClient({ fetch: mockFetch(() => json([])).fetch });
    expect(() => client.marketsGet(pollutedQuery)).toThrow("Unsafe object key rejected");

    expect(() => assertSafeKey("constructor")).toThrow("Unsafe object key rejected");
    expect(() => assertSafeKey("prototype")).toThrow("Unsafe object key rejected");
    expect(() => assertBoundedInput(JSON.parse('{"a":{"__proto__":{"polluted":true}}}'))).toThrow(
      "Unsafe object key rejected"
    );
    expect(() => sanitizeJsonValue(JSON.parse('{"constructor":{"prototype":{"polluted":true}}}'))).toThrow(
      "Unsafe object key rejected"
    );
  });

  test("strips pollution attempts from the serialized request body", async () => {
    const { fetch, calls } = mockFetch(() => json({ onlineCode: "MQKCIHRI" }));
    const client = createClient({ fetch });
    const hostileBody = JSON.parse('{"modelId":"222980_000","configurationId":"E-AB5","nested":{"__proto__":1}}');
    await expect(
      client.onlineCodePost({ marketId: "de_DE", body: hostileBody })
    ).rejects.toThrow("Unsafe object key rejected");
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(Object.getPrototypeOf({})).toBe(Object.prototype);

    const safe = sanitizeJsonValue({ modelId: "222980_000", configurationId: "E-AB5" });
    expect(JSON.stringify(safe)).toBe('{"modelId":"222980_000","configurationId":"E-AB5"}');
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CRLF payloads and malformed names in custom headers", () => {
    expect(() => assertSafeHeader("X-Trace", "value\r\nX-Injected: 1")).toThrow("Invalid control character");
    expect(() => assertSafeHeader("X-Trace\nInjected", "value")).toThrow("Invalid header name");
    expect(() => assertSafeHeader("X-Trace", "nul\u0000byte")).toThrow("Invalid control character");

    const client = new OrchidClient({
      fetch: mockFetch(() => json([])).fetch,
      headers: { "X-Trace": "ok\r\nX-Injected: 1" },
      maxRetries: 0,
    });
    return expect(client.marketsGet()).rejects.toThrow("Invalid control character");
  });

  test("never forwards an injected header to fetch", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "safe-value" }, maxRetries: 0 });
    await client.marketsGet();
    expect(calls[0]?.headers.get("X-Trace")).toBe("safe-value");
    expect(calls[0]?.headers.get("X-Injected")).toBeNull();
  });
});

describe("redteam: ReDoS and oversized MCP payloads", () => {
  test("rejects deeply nested and oversized MCP input before schema parsing", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const deep = await server.callTool("markets_get", { fields: nestedArray(40) });
    expect(deep.isError).toBe(true);
    expect(deep.content[0]?.text).toContain("Input nesting is too deep");

    const wide = await server.callTool("markets_get", { fields: Array.from({ length: 900 }, () => "marketId") });
    expect(wide.isError).toBe(true);
    expect(wide.content[0]?.text).toContain("Input exceeds the maximum node count");

    const long = await server.callTool("markets_get", { fields: ["x".repeat(100_000)] });
    expect(long.isError).toBe(true);
    expect(long.content[0]?.text).toContain("Input string exceeds the maximum length");
  });

  test("bounds adversarial strings against the marketId regex quickly", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const started = performance.now();
    const hostile = `${"a".repeat(50_000)}_${"A".repeat(50_000)}!`;
    const result = await server.callTool("market_get", { marketId: hostile });
    const elapsed = performance.now() - started;
    expect(result.isError).toBe(true);
    expect(elapsed).toBeLessThan(1_000);
  });
});

describe("redteam: auth token leakage and refresh races", () => {
  test("scrubs API keys and bearer tokens from SDK errors", async () => {
    const secret = "super-secret-key";
    const fetchImpl: FetchLike = async () => {
      throw new Error(`connection failed for apiKey=${secret} with Bearer tok-123.abc`);
    };
    const client = new OrchidClient({ fetch: fetchImpl, apiKey: secret, maxRetries: 0 });
    const error = await client.marketsGet().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    const message = error instanceof Error ? error.message : "";
    expect(message).not.toContain(secret);
    expect(message).toContain("[REDACTED]");
  });

  test("redacts credentials echoed by MCP tool errors", async () => {
    const fetchImpl: FetchLike = async () => {
      throw new Error("upstream said Bearer eyJhbGciOi.payload.sig");
    };
    const server = createMcpServer(new OrchidClient({ fetch: fetchImpl, maxRetries: 0 }));
    const result = await server.callTool("markets_get", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain("eyJhbGciOi.payload.sig");
    expect(scrubSecrets("token abc123 leaked", ["abc123"])).toBe("token [REDACTED] leaked");
  });

  test("collapses concurrent refreshes into a single OAuth token request", async () => {
    let refreshes = 0;
    const token = new SingleFlightToken(async () => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return "fresh-token";
    });
    const results = await Promise.all([1, 2, 3, 4, 5].map(() => token.getToken()));
    expect(refreshes).toBe(1);
    expect(results).toEqual(["fresh-token", "fresh-token", "fresh-token", "fresh-token", "fresh-token"]);
    expect(await token.getToken()).toBe("fresh-token");
    expect(refreshes).toBe(1);
    token.invalidate();
    expect(await token.getToken()).toBe("fresh-token");
    expect(refreshes).toBe(2);
  });

  test("a failed refresh clears the flight so the next caller retries instead of reusing the rejection", async () => {
    let attempts = 0;
    const token = new SingleFlightToken(async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("refresh rejected");
      }
      return "recovered-token";
    });
    await expect(token.getToken()).rejects.toThrow("refresh rejected");
    expect(await token.getToken()).toBe("recovered-token");
    expect(attempts).toBe(2);
  });

  test("surfaces retryable status errors without leaking the API key", async () => {
    const secret = "super-secret-key";
    const { fetch } = mockFetch(() => json({ message: `bad key ${secret}` }, 401));
    const client = new OrchidClient({ fetch, apiKey: secret, maxRetries: 0 });
    const error = await client.marketGet({ marketId: "de_DE" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect(error instanceof Error ? error.message : "").not.toContain(secret);
  });
});

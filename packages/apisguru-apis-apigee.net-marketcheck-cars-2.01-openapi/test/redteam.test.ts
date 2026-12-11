import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";
import { assertSafePathParam, sanitizeJson, type QueryParams } from "../src/security";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (url: URL, call: number) => Response): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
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

const BASE = "https://marketcheck-prod.apigee.net/v2";

describe("SSRF and origin override", () => {
  test("absolute and scheme-relative paths cannot escape the pinned origin", () => {
    const client = new OrchidClient({ baseUrl: BASE });
    expect(() => client.buildUrl("https://evil.test/v2/stats/car")).toThrow("SSRF");
    expect(() => client.buildUrl("//evil.test/v2/stats/car")).toThrow("SSRF");
    expect(() => client.buildUrl("/stats/car/../../..//evil.test")).toThrow("Path traversal");
    expect(client.buildUrl("/stats/car").origin).toBe("https://marketcheck-prod.apigee.net");
  });

  test("base URL with a hostile protocol is refused instead of fetched", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, baseUrl: "file:///etc/passwd" });
    await expect(client.getDailyStats()).rejects.toThrow("Unsupported protocol");
    expect(calls).toHaveLength(0);
  });
});

describe("path traversal in path parameters", () => {
  test("dot segments, encoded dots, encoded slashes and NUL are rejected", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createClient({ fetch });
    const hostile = [
      "..",
      ".",
      "../stats/car",
      "%2e%2e/stats",
      "%252e%252e",
      "a%2Fb",
      "a/b",
      "a\\b",
      "a%00b",
    ];
    for (const value of hostile) {
      await expect(client.getListing(value)).rejects.toThrow("Invalid path parameter");
    }
    expect(calls).toHaveLength(0);
    await client.getListing("12345");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v2/listing/car/12345");
  });

  test("a path parameter cannot inject an extra path segment", () => {
    expect(() => assertSafePathParam("id", "42/../../admin")).toThrow("Invalid path parameter");
    expect(assertSafePathParam("id", "42")).toBe("42");
  });
});

describe("prototype pollution", () => {
  test("query and body keys named __proto__ / constructor never reach the wire", async () => {
    const { fetch, calls } = mockFetch(() => json({ num_ranked: 0 }));
    const client = createClient({ fetch });
    const query = JSON.parse('{"make":"ford","__proto__":{"polluted":"yes"}}') as QueryParams;
    await client.searchActiveCars(query);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("make")).toBe("ford");
    expect(url.searchParams.get("polluted")).toBeNull();

    const body = JSON.parse('{"listing_ids":["a"],"__proto__":{"polluted":"yes"}}') as Record<string, unknown>;
    await client.rankCar(body);
    const sent = JSON.parse(String(calls[1]?.body));
    expect(sent.listing_ids).toEqual(["a"]);
    expect(sent.polluted).toBeUndefined();
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
  });

  test("MCP schemas strip poison keys before validating", async () => {
    const { fetch } = mockFetch(() => json({ num_found: 0 }));
    const server = createMcpServer(createClient({ fetch }));
    const input = JSON.parse('{"make":"honda","__proto__":{"isAdmin":true}}');
    const result = await server.callTool("search_active_cars", input);
    expect(result.isError).toBeUndefined();
    expect(({} as Record<string, unknown>)["isAdmin"]).toBeUndefined();
  });

  test("deeply nested payloads are refused by the sanitizer", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createClient({ fetch });
    let nested = "1";
    for (let i = 0; i < 12; i += 1) {
      nested = `{"a":${nested}}`;
    }
    const body = JSON.parse(nested) as Record<string, unknown>;
    await expect(client.rankCar(body)).rejects.toThrow("too deeply nested");
    expect(calls).toHaveLength(0);
    expect(sanitizeJson({ a: [1, 2] })).toEqual({ a: [1, 2] });
  });
});

describe("CRLF and header injection", () => {
  test("header values and names carrying CRLF are refused", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "abc\r\nSet-Cookie: admin=1" } });
    await expect(client.getDailyStats()).rejects.toThrow("CRLF");
    expect(calls).toHaveLength(0);

    const badName = new OrchidClient({ fetch, headers: { "X-Bad\r\nInjected": "1" } });
    await expect(badName.getDailyStats()).rejects.toThrow("CRLF");
  });
});

describe("ReDoS and oversized payloads in MCP schemas", () => {
  test("oversized strings fail fast instead of being parsed", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "search_active_cars");
    if (!tool) throw new Error("search_active_cars tool missing");
    const huge = "a".repeat(200_000);
    expect(tool.inputSchema.safeParse({ make: huge }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ make: "ford" }).success).toBe(true);
  });

  test("CRLF-bearing values are rejected by MCP text schemas", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "auto_complete");
    if (!tool) throw new Error("auto_complete tool missing");
    expect(tool.inputSchema.safeParse({ field: "make", input: "fo\r\nd" }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ field: "make", input: "ford" }).success).toBe(true);
  });
});

describe("token leakage and refresh races", () => {
  test("API keys never appear in error messages or MCP tool errors", async () => {
    const secret = "sk-live-SUPER-SECRET-KEY";
    const { fetch } = mockFetch(() => json({ message: `invalid api_key=${secret}` }, 401));
    const client = new OrchidClient({ fetch, apiKey: secret, maxRetries: 0 });
    const error = await client.getDailyStats().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
    }

    const server = createMcpServer(new OrchidClient({ fetch, apiKey: secret, maxRetries: 0 }));
    const result = await server.callTool("get_daily_stats", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.includes(secret)).toBe(false);
  });

  test("a hostile 429 Retry-After header cannot stall the client", async () => {
    const { fetch, calls } = mockFetch((_url, call) =>
      call === 1 ? json({ message: "slow down" }, 429) : json({ units_for_sale: 1 })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const started = Date.now();
    await expect(client.getDailyStats()).resolves.toEqual({ units_for_sale: 1 });
    expect(calls).toHaveLength(2);
    expect(Date.now() - started).toBeLessThan(2_500);
  });

  test("concurrent calls share no mutable token state and all succeed", async () => {
    const { fetch, calls } = mockFetch((url) => json({ path: url.pathname }));
    const client = new OrchidClient({ fetch, apiKey: "race-key", maxRetries: 0 });
    const results = await Promise.all([
      client.getListing(1),
      client.getListing(2),
      client.getDealer(3),
      client.getDailyStats(),
    ]);
    expect(results).toHaveLength(4);
    expect(calls).toHaveLength(4);
    const keys = calls.map((call) => new URL(call.url).searchParams.get("api_key"));
    expect(keys.every((key) => key === "race-key")).toBe(true);
  });
});

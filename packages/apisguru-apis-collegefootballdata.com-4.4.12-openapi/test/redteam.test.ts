import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, createClient } from "../src/client";
import { HARDENED_MCP_TOOLS, HardenedClient, createHardenedMcpServer } from "../src/harden";
import { isSafeBaseUrl } from "../src/sanitize";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";
import { MockHttp, OAuthMock, json, requireBearer } from "./helpers";

/** 20k-character payload used by the denial-of-service vectors. */
const OVERSIZED = "A".repeat(20_000);

/** Deeply nested object payload built as data so no cast to a scalar is needed. */
const DEEP_NESTED = JSON.parse(
  `{"year":2023,"team":${"[".repeat(40)}${"]".repeat(40)}}`
) as Record<string, unknown>;

function server(http: MockHttp): ReturnType<typeof createMcpServer> {
  return createMcpServer(new OrchidClient({ fetch: http.fetch, baseDelayMs: 1, maxDelayMs: 10 }));
}

function hardenedServer(http: MockHttp): ReturnType<typeof createHardenedMcpServer> {
  return createHardenedMcpServer(
    new HardenedClient({ fetch: http.fetch, baseDelayMs: 1, maxDelayMs: 10, maxRetries: 0 })
  );
}

describe("redteam: SSRF and origin override", () => {
  test("a baseUrl carrying embedded credentials is rejected as an origin override", () => {
    expect(isSafeBaseUrl("https://api.collegefootballdata.com@evil.test")).toBe(false);
    expect(isSafeBaseUrl("https://evil.test/collect")).toBe(false);
    expect(isSafeBaseUrl("https://api.collegefootballdata.com")).toBe(true);
    expect(() => new HardenedClient({ baseUrl: "https://api.collegefootballdata.com@evil.test" })).toThrow(
      "Unsafe baseUrl"
    );
  });

  test("an origin-override path is refused or kept on the configured origin", () => {
    const http = new MockHttp();
    const client = new OrchidClient({ fetch: http.fetch, baseUrl: "https://api.collegefootballdata.com" });
    let rejected = false;
    try {
      client.buildUrl("https://evil.test/steal");
    } catch (error) {
      rejected = error instanceof Error;
    }
    const url = client.buildUrl("//evil.test/steal");
    expect(url.origin).toBe("https://api.collegefootballdata.com");
    expect(rejected || url.origin === "https://api.collegefootballdata.com").toBe(true);
    expect(http.count).toBe(0);
  });

  test("a non-http(s) baseUrl protocol is refused before dispatch", () => {
    const http = new MockHttp();
    const client = new OrchidClient({ fetch: http.fetch, baseUrl: "file:///etc/passwd" });
    expect(() => client.buildUrl("/games")).toThrow("Unsupported protocol");
    expect(http.count).toBe(0);
  });
});

describe("redteam: path traversal and injection in path/query", () => {
  test("traversal sequences stay inside the pathname as query data", () => {
    const client = new OrchidClient({ baseUrl: "https://api.collegefootballdata.com" });
    const url = client.buildUrl("/teams", { team: "../../../etc/passwd" });
    expect(url.pathname).toBe("/teams");
    expect(url.searchParams.get("team")).toBe("../../../etc/passwd");
  });

  test("encoded traversal and encoded slashes never escape the pathname", () => {
    const client = new OrchidClient({ baseUrl: "https://api.collegefootballdata.com" });
    const url = client.buildUrl("/teams", { team: "%2e%2e%2f%2e%2e%2fadmin", q: "a%2Fb%2Fc" });
    expect(url.pathname).toBe("/teams");
    expect(url.searchParams.get("team")).toBe("%2e%2e%2f%2e%2e%2fadmin");
    expect(url.searchParams.get("q")).toBe("a%2Fb%2Fc");
    expect(url.href.startsWith("https://api.collegefootballdata.com/teams?")).toBe(true);
  });

  test("a traversal or absolute path is refused by the hardened client", () => {
    const hardened = new HardenedClient({ baseUrl: "https://api.collegefootballdata.com" });
    expect(() => hardened.buildUrl("/games/../../admin")).toThrow("Unsafe request path");
    expect(() => hardened.buildUrl("//evil.test/steal")).toThrow("Unsafe request path");
    expect(() => hardened.buildUrl("https://evil.test/steal")).toThrow("Unsafe request path");
    expect(hardened.buildUrl("/games", { year: 2023 }).pathname).toBe("/games");
  });
});

describe("redteam: prototype pollution", () => {
  test("a JSON __proto__ payload cannot pollute Object.prototype", () => {
    const payload = JSON.parse('{"__proto__":{"polluted":"yes"},"year":2023}') as Record<string, unknown>;
    const client = new OrchidClient({ baseUrl: "https://api.collegefootballdata.com" });
    const url = client.buildUrl("/games", { year: 2023, team: String(payload["__proto__"]) });
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(Object.prototype.hasOwnProperty.call({}, "polluted")).toBe(false);
    expect(url.searchParams.get("year")).toBe("2023");
  });

  test("constructor.prototype keys are stored as own query params only", async () => {
    const http = new MockHttp().always(() => json([]));
    const client = new OrchidClient({ fetch: http.fetch });
    const query = JSON.parse('{"constructor":"x","prototype":"y"}') as Record<string, string>;
    await client.getTeams(query);
    const url = new URL(http.requests[0]?.url.toString() ?? "");
    expect(url.searchParams.get("constructor")).toBe("x");
    expect(url.searchParams.get("prototype")).toBe("y");
    expect(({} as Record<string, unknown>).prototype).toBeUndefined();
  });

  test("the hardened client refuses __proto__ and constructor query keys", () => {
    const hardened = new HardenedClient({ baseUrl: "https://api.collegefootballdata.com" });
    const proto = JSON.parse('{"__proto__":"x"}') as Record<string, string>;
    const ctor = JSON.parse('{"constructor":"x"}') as Record<string, string>;
    expect(() => hardened.buildUrl("/games", proto)).toThrow("Unsafe object key");
    expect(() => hardened.buildUrl("/games", ctor)).toThrow("Unsafe object key");
  });
});

describe("redteam: CRLF and header injection", () => {
  test("CRLF in a custom header is refused before any dispatch", async () => {
    const http = new MockHttp();
    const client = createClient({ fetch: http.fetch, headers: { "X-Trace": "ok\r\nSet-Cookie: evil=1" } });
    await expect(client.getVenues()).rejects.toThrow("Invalid CRLF sequence");
    expect(http.count).toBe(0);
  });

  test("CRLF in the bearer token is refused before any dispatch", async () => {
    const http = new MockHttp();
    const client = createClient({ fetch: http.fetch, apiKey: "abc\nX-Injected: 1" });
    await expect(client.getVenues()).rejects.toThrow("Invalid CRLF sequence");
    expect(http.count).toBe(0);
  });

  test("CRLF inside a query value is encoded, never reflected raw", () => {
    const client = new OrchidClient({ baseUrl: "https://api.collegefootballdata.com" });
    const url = client.buildUrl("/teams", { team: "Alabama\r\nX-Evil: 1" });
    expect(url.searchParams.get("team")).toBe("Alabama\r\nX-Evil: 1");
    expect(url.href.includes("\r")).toBe(false);
    expect(url.href.includes("\n")).toBe(false);
  });

  test("the hardened client refuses CRLF in query keys and values", () => {
    const hardened = new HardenedClient({ baseUrl: "https://api.collegefootballdata.com" });
    expect(() => hardened.buildUrl("/teams", { team: "a\r\nX-Evil: 1" })).toThrow("Invalid CRLF sequence");
    const key = JSON.parse('{"a\\r\\nX-Evil":"1"}') as Record<string, string>;
    expect(() => hardened.buildUrl("/teams", key)).toThrow("Invalid CRLF sequence");
  });
});

describe("redteam: ReDoS and denial of service in Zod schemas", () => {
  test("an oversized string is rejected by the bounded hardened schemas", async () => {
    const http = new MockHttp();
    const result = await hardenedServer(http).callTool("get_teams", { conference: OVERSIZED });
    expect(result.isError).toBe(true);
    expect(http.count).toBe(0);
  });

  test("deeply nested input is rejected without exhausting the stack", async () => {
    const http = new MockHttp();
    const result = await hardenedServer(http).callTool("get_games", DEEP_NESTED);
    expect(result.isError).toBe(true);
    expect(http.count).toBe(0);
  });

  test("a __proto__ key inside tool input is rejected by strict schemas", async () => {
    const http = new MockHttp();
    const input = JSON.parse('{"__proto__":{"year":2023}}') as Record<string, unknown>;
    const result = await server(http).callTool("get_games", input);
    expect(result.isError).toBe(true);
    expect(http.count).toBe(0);
    expect(({} as Record<string, unknown>).year).toBeUndefined();
  });

  test("every hardened tool schema rejects a 20k-character string in bounded time", () => {
    const started = Date.now();
    for (const tool of HARDENED_MCP_TOOLS) {
      const parsed = tool.inputSchema.safeParse({ team: OVERSIZED, year: OVERSIZED });
      expect(parsed.success).toBe(false);
    }
    expect(HARDENED_MCP_TOOLS.length).toBe(MCP_TOOLS.length);
    expect(Date.now() - started).toBeLessThan(2000);
  });
});

describe("redteam: credential leakage and OAuth races", () => {
  test("an ApiError message never contains the bearer token", async () => {
    const http = new MockHttp().always(() => json({ message: "denied" }, 403));
    const client = new OrchidClient({ fetch: http.fetch, apiKey: "super-secret-token-value" });
    const error = await client.getVenues().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    const text = `${(error as Error).message} ${JSON.stringify((error as ApiError).body)}`;
    expect(text.includes("super-secret-token-value")).toBe(false);
    expect(text).toContain("403");
  });

  test("a refreshed token never appears in a surfaced error message", async () => {
    const oauth = new OAuthMock();
    const http = new MockHttp().always(() => json({ error: "invalid_token" }, 401));
    const client = new OrchidClient({ fetch: http.fetch, tokens: oauth, baseDelayMs: 1, maxDelayMs: 5 });
    const error = await client.getVenues().catch((err: unknown) => err);
    const token = oauth.issued[0];
    expect(token).toBeDefined();
    const text = error instanceof Error ? error.message : "";
    if (token) {
      expect(text.includes(token)).toBe(false);
    }
    expect(text.includes("access-default")).toBe(false);
  });

  test("concurrent 401s still collapse into one refresh under attack load", async () => {
    const oauth = new OAuthMock();
    const http = new MockHttp().always(requireBearer(oauth, "default", [{ ok: true }]));
    const client = new OrchidClient({ fetch: http.fetch, tokens: oauth, baseDelayMs: 1, maxDelayMs: 10 });
    const results = await Promise.all(Array.from({ length: 25 }, () => client.getVenues()));
    expect(results).toHaveLength(25);
    expect(oauth.totalRefreshes()).toBe(1);
    expect(oauth.issued).toHaveLength(1);
  });
});

import { describe, expect, test } from "bun:test";
import {
  OrchidClient,
  assertNotAborted,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizePathParam,
  stripPrototypePollution,
  type FetchLike,
} from "../src/client";
import {
  assertSafeStructure,
  createMcpServer,
  isSafeId,
  MAX_TOOL_INPUT_BYTES,
} from "../src/mcp";

const BASE = "https://azure-api.sportsdata.io/v3/lol/stats";
const SECRET = "unit-test-secret-key-value";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response | Promise<Response>
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers) });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

describe("redteam: SSRF and origin override", () => {
  test("rejects base URLs that smuggle credentials or a non-http scheme", () => {
    expect(() => new OrchidClient({ baseUrl: "https://user:pass@evil.test" })).toThrow("credentials");
    expect(() => new OrchidClient({ baseUrl: "file:///etc/passwd" })).toThrow("Unsupported protocol");
    expect(() => new OrchidClient({ baseUrl: "not a url" })).toThrow("Invalid base URL");
  });

  test("rejects protocol-relative and backslash path overrides", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("//evil.test/steal")).toThrow("Protocol-relative");
    expect(() => client.buildUrl("/\\evil.test/steal")).toThrow("Backslash");
  });

  test("keeps the documented origin when a path parameter tries to swap the host", async () => {
    const { fetch, calls } = mockFetch(() => json({ PlayerId: 1 }));
    const client = new OrchidClient({ fetch });
    await client.player({ playerid: "//evil.test/steal" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe(new URL(BASE).origin);
    expect(url.pathname.startsWith("/v3/lol/stats/json/Player/")).toBe(true);
  });
});

describe("redteam: path traversal", () => {
  test("encodes dot-dot segments so they cannot escape the endpoint path", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await client.playersByTeam({ teamid: "../../admin" });
    const pathname = new URL(calls[0]?.url ?? "").pathname;
    expect(pathname.startsWith("/v3/lol/stats/json/PlayersByTeam/")).toBe(true);
    expect(pathname.split("/").includes("..")).toBe(false);
    expect(pathname).toBe("/v3/lol/stats/json/PlayersByTeam/..%2F..%2Fadmin");
  });

  test("double-encodes already-encoded traversal and rejects malformed escapes", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await client.standings({ roundid: "%2e%2e%2f" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v3/lol/stats/json/Standings/%252e%252e%252f");
    expect(() => sanitizePathParam("roundid", "%zz")).toThrow("Malformed percent-encoding");
    expect(() => sanitizePathParam("roundid", "https://evil.test")).toThrow("Absolute URL rejected");
    expect(() => sanitizePathParam("roundid", "a".repeat(300))).toThrow("too long");
    expect(() => sanitizePathParam("roundid", "bad\r\nvalue")).toThrow("control character");
  });
});

describe("redteam: prototype pollution", () => {
  test("strips __proto__ and constructor keys from JSON responses", async () => {
    const payload = JSON.parse('{"__proto__":{"polluted":true},"constructor":{"prototype":{"x":1}},"Name":"T1"}');
    const { fetch } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const team = await client.teams();
    const record = team as unknown as Record<string, unknown>;
    expect(record.Name).toBe("T1");
    expect(Object.prototype.hasOwnProperty.call(record, "__proto__")).toBe(false);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("rejects polluting query parameter names and header names", () => {
    const client = new OrchidClient();
    const query = JSON.parse('{"__proto__":"x"}') as Record<string, string>;
    expect(() => client.buildUrl("/json/Teams", query)).toThrow("Dangerous query parameter name");
    expect(() => sanitizeHeaderName("__proto__")).toThrow("Invalid header name");
    expect(() => sanitizeHeaderName("X Bad\r\nName")).toThrow("Invalid header name");
  });

  test("MCP tools refuse polluting input payloads", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const attack = JSON.parse('{"__proto__":{"polluted":true}}');
    const result = await server.callTool("players", attack);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Prototype-polluting key rejected");
    expect(() => assertSafeStructure(JSON.parse('{"constructor":{"prototype":{}}}'))).toThrow();
    expect(stripPrototypePollution(JSON.parse('{"a":{"__proto__":{"b":1}}}'))).toEqual({ a: {} });
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CRLF and control characters in auth and custom headers", async () => {
    const { fetch } = mockFetch(() => json([]));
    const injected = new OrchidClient({ fetch, apiKey: `${SECRET}\r\nX-Injected: 1`, maxRetries: 0 });
    await expect(injected.teams()).rejects.toThrow("Invalid CRLF sequence");
    const nul = new OrchidClient({ fetch, headers: { "X-Test": "value\u0000tail" }, maxRetries: 0 });
    await expect(nul.teams()).rejects.toThrow("control character");
    expect(() => sanitizeHeaderValue("a".repeat(5000))).toThrow("too long");
  });
});

describe("redteam: schema denial of service", () => {
  test("MCP schemas reject oversized payloads and deep nesting", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const oversized = await server.callTool("players", { format: "json", pad: "a".repeat(MAX_TOOL_INPUT_BYTES + 16) });
    expect(oversized.isError).toBe(true);
    expect(oversized.content[0]?.text).toContain("too large");
    const nested = JSON.parse(`${"[".repeat(20)}1${"]".repeat(20)}`);
    const deep = await server.callTool("players", { format: "json", value: nested });
    expect(deep.isError).toBe(true);
    expect(deep.content[0]?.text).toContain("nesting too deep");
  });

  test("date and id schemas stay linear on hostile input", () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const boxScores = server.tools.find((entry) => entry.name === "box_scores_by_date");
    if (!boxScores) {
      throw new Error("box_scores_by_date tool missing");
    }
    const hostileDate = `${"9".repeat(4096)}!`;
    const started = Date.now();
    expect(boxScores.inputSchema.safeParse({ date: hostileDate }).success).toBe(false);
    expect(Date.now() - started).toBeLessThan(1000);
    expect(isSafeId("../../etc/passwd")).toBe(false);
    expect(isSafeId("%2e%2e%2f")).toBe(false);
    expect(isSafeId("100001500")).toBe(true);
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("never exposes the API key in errors or client descriptions", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, apiKey: SECRET, queryKey: SECRET, maxRetries: 0 });
    const error = await client.teams().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    const message = error instanceof Error ? error.message : "";
    expect(message).not.toContain(SECRET);
    expect(client.describe()).not.toContain(SECRET);
    expect(client.describe()).toContain("header key set");
    expect(redactSecrets(`failed ?key=${SECRET}`, [SECRET])).toBe("failed ?key=[redacted]");
  });

  test("concurrent aborted requests all reject without leaking the key", async () => {
    const controllers = [new AbortController(), new AbortController()];
    let call = 0;
    const fetchImpl: FetchLike = (_input, init) => {
      const index = call;
      call += 1;
      const controller = controllers[index] ?? controllers[0];
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error(`aborted ${SECRET}`)));
        setTimeout(() => controller?.abort(), 0);
      });
    };
    const client = new OrchidClient({ fetch: fetchImpl, apiKey: SECRET, maxRetries: 0 });
    const results = await Promise.all([
      client.teams({}, { signal: controllers[0]?.signal }).catch((err: unknown) => err),
      client.players({}, { signal: controllers[1]?.signal }).catch((err: unknown) => err),
    ]);
    for (const result of results) {
      expect(result instanceof Error).toBe(true);
      const message = result instanceof Error ? result.message : "";
      expect(message).toContain("aborted");
      expect(message).not.toContain(SECRET);
    }
  });

  test("pre-aborted signals are refused before any network call", () => {
    const controller = new AbortController();
    controller.abort();
    expect(() => assertNotAborted(controller.signal)).toThrow("Request aborted");
    expect(() => assertNotAborted(undefined)).not.toThrow();
  });
});

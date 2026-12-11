import { describe, expect, test } from "bun:test";
import {
  DEFAULT_API_KEY_HEADER,
  NflStatsApiError,
  NflStatsClient,
  type NflStatsClientConfig,
} from "../src/client";
import { callTool } from "../src/mcp";
import {
  NflStatsSecurityError,
  REDACTED,
  assertSafeHeader,
  assertSafePathValue,
  assertSafeToolInput,
  normalizeRelativePath,
  redactText,
  redactValue,
} from "../src/security";
import { ADVERSARIAL_VECTORS } from "./adversarial_vectors";

const BASE = "https://azure-api.sportsdata.io/v3/nfl/stats";
const SECRET = "sub-key-do-not-leak";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(responder: (call: RecordedCall) => Response | Promise<Response>): {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
} {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const call: RecordedCall = { url, method: init?.method ?? "GET", headers: new Headers(init?.headers) };
    calls.push(call);
    return responder(call);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

function clientWith(config: NflStatsClientConfig = {}, responder?: (call: RecordedCall) => Response): NflStatsClient {
  const { fetch } = mockFetch(responder ?? (() => json([])));
  return new NflStatsClient({ fetch, maxRetries: 0, ...config });
}

async function caught(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  return undefined;
}

describe("redteam: SSRF and origin override", () => {
  test("absolute and protocol-relative paths cannot leave the configured origin", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new NflStatsClient({ fetch, baseUrl: BASE, maxRetries: 0 });

    const absolute = await caught(client.newsByTeam("https://attacker.example/steal"));
    const protocolRelative = await caught(client.newsByTeam("//attacker.example/steal"));

    expect(absolute).toBeInstanceOf(NflStatsSecurityError);
    expect(protocolRelative).toBeInstanceOf(NflStatsSecurityError);
    expect(calls).toHaveLength(0);
    expect(new URL(client.buildUrl("/JSON/Teams")).origin).toBe(new URL(BASE).origin);
    expect(new URL(client.buildUrl("/../../JSON/Teams")).pathname).toBe("/v3/nfl/stats/JSON/Teams");
  });

  test("base URLs embedding credentials or exotic schemes are rejected", () => {
    expect(() => new NflStatsClient({ baseUrl: "[REDACTED-1]azure-api.sportsdata.io/v3/nfl/stats" })).toThrow(
      NflStatsSecurityError
    );
    expect(() => new NflStatsClient({ baseUrl: "file:///etc/passwd" })).toThrow(NflStatsSecurityError);
    expect(() => new NflStatsClient({ baseUrl: "not a url" })).toThrow(NflStatsSecurityError);
  });
});

describe("redteam: path traversal", () => {
  test("dot segments, encoded slashes and backslashes are rejected in path parameters", async () => {
    const client = clientWith();
    const payloads = ["../../admin", "%2e%2e%2fadmin", "%252e%252e%252fadmin", "..\\..\\windows", "a/b"];

    for (const payload of payloads) {
      expect(() => assertSafePathValue("team", payload)).toThrow(NflStatsSecurityError);
      const error = await caught(client.playersByTeam(payload));
      expect(error).toBeInstanceOf(NflStatsSecurityError);
    }
  });

  test("normalizeRelativePath collapses encoded traversal to plain segments", () => {
    expect(normalizeRelativePath("/JSON/../../admin")).toBe("/JSON/admin");
    expect(normalizeRelativePath("/JSON/%2e%2e/%2e%2e/admin")).toBe("/JSON/admin");
    expect(normalizeRelativePath("\\JSON\\..\\Teams")).toBe("/JSON/Teams");
    expect(normalizeRelativePath("/JSON/Teams")).toBe("/JSON/Teams");
  });
});

describe("redteam: prototype pollution", () => {
  test("polluting keys in MCP input are rejected before the schema runs", async () => {
    const polluted = JSON.parse('{"__proto__":{"polluted":true}}') as Record<string, unknown>;
    const nested = JSON.parse('{"constructor":{"prototype":{"polluted":true}}}') as Record<string, unknown>;

    expect(await caught(callTool("TeamsActive", polluted, clientWith()))).toBeInstanceOf(NflStatsSecurityError);
    expect(await caught(callTool("TeamsActive", nested, clientWith()))).toBeInstanceOf(NflStatsSecurityError);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("error bodies carrying __proto__ never mutate Object.prototype", async () => {
    const body = '{"__proto__":{"polluted":true},"message":"boom"}';
    const client = clientWith({ apiKey: SECRET }, () => new Response(body, { status: 400 }));

    const error = await caught(client.teams());

    expect(error).toBeInstanceOf(NflStatsApiError);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(Object.prototype.hasOwnProperty("polluted")).toBe(false);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("control characters in auth headers, custom headers and keys are rejected", async () => {
    const client = clientWith();

    expect(await caught(client.teams("JSON", { headers: { "X-Test": "a\r\nX-Injected: 1" } }))).toBeInstanceOf(
      NflStatsSecurityError
    );
    expect(() => new NflStatsClient({ apiKey: "key\nSet-Cookie: sid=1" })).toThrow(NflStatsSecurityError);
    expect(() => new NflStatsClient({ apiKeyHeader: "X-Key\r\nX-Injected" })).toThrow(NflStatsSecurityError);
    expect(() => assertSafeHeader("X-Bad Name", "ok")).toThrow(NflStatsSecurityError);
    expect(client).toBeInstanceOf(NflStatsClient);
  });

  test("a legitimate key still reaches the wire unchanged", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new NflStatsClient({ fetch, apiKey: SECRET });

    await client.teams();

    expect((calls[0] as RecordedCall).headers.get(DEFAULT_API_KEY_HEADER)).toBe(SECRET);
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("oversized strings and deep nesting are rejected in linear time", async () => {
    let nested: Record<string, unknown> = { format: "JSON" };
    for (let i = 0; i < 64; i += 1) {
      nested = { child: nested };
    }
    const started = Date.now();

    expect(await caught(callTool("TeamsActive", { format: "A".repeat(200_000) }, clientWith()))).toBeInstanceOf(
      NflStatsSecurityError
    );
    expect(await caught(callTool("TeamsActive", nested, clientWith()))).toBeInstanceOf(NflStatsSecurityError);
    expect(() => assertSafeToolInput({ format: "JSON".repeat(400) })).toThrow(NflStatsSecurityError);
    expect(Date.now() - started).toBeLessThan(1000);
  });

  test("strict schemas reject unknown keys instead of merging them", async () => {
    const error = await caught(callTool("TeamsActive", { format: "JSON", extra: "1" }, clientWith()));
    expect(error).toBeInstanceOf(Error);
  });
});

describe("redteam: auth token leakage", () => {
  test("the api key is redacted from error messages and bodies", async () => {
    const client = clientWith({ apiKey: SECRET }, () =>
      new Response(JSON.stringify({ message: `invalid key ${SECRET}`, key: SECRET }), { status: 401 })
    );

    const error = (await caught(client.standings("2023"))) as NflStatsApiError;

    expect(error).toBeInstanceOf(NflStatsApiError);
    expect(error.message.includes(SECRET)).toBe(false);
    expect(JSON.stringify(error.body).includes(SECRET)).toBe(false);
    expect(JSON.stringify(error.body).includes(REDACTED)).toBe(true);
    expect(redactText(`leak ${SECRET}`, [SECRET])).toBe(`leak ${REDACTED}`);
    expect(redactValue({ nested: [SECRET] }, [SECRET])).toEqual({ nested: [REDACTED] });
  });

  test("concurrent requests never share or leak another request's key", async () => {
    const seen: string[] = [];
    const { fetch, calls } = mockFetch((call) => {
      const key = call.headers.get(DEFAULT_API_KEY_HEADER) ?? "";
      seen.push(key);
      return json([]);
    });
    const client = new NflStatsClient({ fetch, apiKey: SECRET });

    await Promise.all(Array.from({ length: 24 }, () => client.teams()));

    expect(calls).toHaveLength(24);
    expect(new Set(seen)).toEqual(new Set([SECRET]));
    expect(calls.every((call) => new URL(call.url).searchParams.get("key") === SECRET)).toBe(true);
  });
});

describe("redteam: adversarial vector fixture", () => {
  test("every generated vector targets a real exploit class", () => {
    const classes = new Set(ADVERSARIAL_VECTORS.map((vector) => vector.class));
    expect(ADVERSARIAL_VECTORS.length).toBeGreaterThanOrEqual(12);
    for (const required of [
      "ssrf",
      "path-traversal",
      "prototype-pollution",
      "header-injection",
      "redos",
      "token-leak",
      "oauth-race",
    ]) {
      expect(classes.has(required)).toBe(true);
    }
    expect(new Set(ADVERSARIAL_VECTORS.map((vector) => vector.id)).size).toBe(ADVERSARIAL_VECTORS.length);
  });
});

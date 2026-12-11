import { describe, expect, test } from "bun:test";
import { buildUrl, createClient } from "../src/client.js";
import { MCP_TOOLS, createToolContext } from "../src/mcp.js";
import { OAuthError, SingleFlightTokenProvider, createOAuthFetch } from "../src/oauth.js";
import {
  MAX_HEADER_VALUE,
  MAX_JSON_STRING,
  REDACTED,
  assertBaseUrl,
  assertHeaderName,
  assertHeaderValue,
  inspectJson,
  redact,
} from "../src/security.js";

const BASE = "https://trusthub.sandbox.test";
const SECRET = "sk_live_hardening_secret_value";

describe("redteam hardening: CRLF and header injection", () => {
  test("refuses Unicode line separators, not just CRLF", () => {
    for (const value of ["a\u2028b", "a\u2029b", "a\r\nX-Evil: 1", "a\tb\u0000"]) {
      expect(() => assertHeaderValue("X-Test", value)).toThrow();
    }
    expect(assertHeaderValue("X-Test", "plain value")).toBe("plain value");
  });

  test("bounds header values and names", () => {
    expect(() => assertHeaderValue("X-Test", "a".repeat(MAX_HEADER_VALUE + 1))).toThrow();
    expect(assertHeaderValue("X-Test", "a".repeat(MAX_HEADER_VALUE)).length).toBe(MAX_HEADER_VALUE);
    expect(() => assertHeaderName("X-Test\r\nHost")).toThrow();
    expect(() => assertHeaderName("X Test")).toThrow();
    expect(assertHeaderName("X-Trace-Id")).toBe("X-Trace-Id");
  });

  test("the client refuses an injected auth header before any request", () => {
    expect(() => createClient({ baseUrl: BASE, bearerToken: `abc\u2028X-Evil: 1` })).toThrow();
    expect(() => createClient({ baseUrl: BASE, headers: { "X-Test": "a\r\nb" } })).toThrow();
  });
});

describe("redteam hardening: SSRF and origin override", () => {
  test("refuses credentialed, queried or fragmented base URLs", () => {
    for (const raw of [
      "https://user:pass@trusthub.test",
      "https://trusthub.test/?next=https://evil.test",
      "https://trusthub.test/#frag",
      "javascript:alert(1)",
      "file:///etc/passwd",
    ]) {
      expect(() => assertBaseUrl(raw)).toThrow();
    }
    expect(assertBaseUrl(BASE).origin).toBe(BASE);
  });

  test("a path parameter can never retarget the origin", () => {
    for (const attempt of ["//evil.test", "..%2f..%2fevil.test", "\\\\evil.test", "a/b", ".."]) {
      expect(() => buildUrl(BASE, "/v1/CustomerProfiles/{Sid}", { Sid: attempt })).toThrow();
    }
    for (const attempt of ["@evil.test", "trusthub.test@evil.test", "https:evil.test"]) {
      const url = buildUrl(BASE, "/v1/CustomerProfiles/{Sid}", { Sid: attempt });
      expect(url.origin).toBe(BASE);
      expect(url.pathname.startsWith("/v1/CustomerProfiles/")).toBe(true);
    }
  });
});

describe("redteam hardening: prototype pollution and cycles", () => {
  test("a nested __proto__ key is reported and never copied", () => {
    const attack = JSON.parse('{"friendlyName":"x","Attributes":{"__proto__":{"polluted":true}}}') as unknown;
    expect(inspectJson(attack)).toContain("Unsafe JSON key");
    expect(inspectJson(JSON.parse('{"constructor":{"prototype":{"x":1}}}') as unknown)).toContain("Unsafe JSON key");
    const target: Record<string, unknown> = {};
    expect((target as { polluted?: boolean }).polluted).toBeUndefined();
  });

  test("a cyclic document is reported instead of walked forever", () => {
    const cyclic: Record<string, unknown> = { name: "loop" };
    cyclic.self = cyclic;
    expect(inspectJson(cyclic)).toContain("cycle");
    const list: unknown[] = [];
    list.push(list);
    expect(inspectJson(list)).toContain("cycle");
  });

  test("query keys that would rewrite a prototype are refused", () => {
    expect(() =>
      buildUrl(BASE, "/v1/Policies", undefined, JSON.parse('{"__proto__":"x"}') as Record<string, string>)
    ).toThrow();
    expect(() =>
      buildUrl(BASE, "/v1/Policies", undefined, JSON.parse('{"constructor":"x"}') as Record<string, string>)
    ).toThrow();
  });
});

describe("redteam hardening: ReDoS and payload denial of service", () => {
  test("hostile repetitive input is rejected in linear time", () => {
    const started = Date.now();
    expect(() => assertHeaderValue("X-Test", "\r".repeat(50_000))).toThrow();
    expect(() => assertHeaderName("a".repeat(50_000) + "\r\n")).toThrow();
    expect(inspectJson("(".repeat(MAX_JSON_STRING + 1))).toContain("too long");
    expect(inspectJson("(".repeat(MAX_JSON_STRING))).toBeUndefined();
    expect(Date.now() - started).toBeLessThan(2_000);
  });

  test("MCP schemas bound path parameters and paging input", () => {
    const fetchTool = MCP_TOOLS.find((tool) => tool.operationId === "FetchPolicies");
    expect(fetchTool?.inputSchema.safeParse({ sid: "a".repeat(65) }).success).toBe(false);
    expect(fetchTool?.inputSchema.safeParse({ sid: "%2e%2e" }).success).toBe(false);
    expect(fetchTool?.inputSchema.safeParse({ sid: "RN123" }).success).toBe(true);
    const listTool = MCP_TOOLS.find((tool) => tool.operationId === "ListPolicies");
    expect(listTool?.inputSchema.safeParse({ pageSize: 10_000 }).success).toBe(false);
    expect(listTool?.inputSchema.safeParse({ pageToken: "t".repeat(2048) }).success).toBe(false);
  });
});

describe("redteam hardening: token leakage and refresh races", () => {
  test("redaction also covers URL encoded and JSON escaped forms", () => {
    const tricky = 'sk+live/red team&"value"';
    expect(redact(`t=${encodeURIComponent(tricky)}`, [tricky])).toContain(REDACTED);
    expect(redact(JSON.stringify({ token: tricky }), [tricky])).toContain(REDACTED);
    expect(redact(`raw ${tricky} end`, [tricky])).toBe(`raw ${REDACTED} end`);
    expect(redact("nothing to hide", [SECRET])).toBe("nothing to hide");
  });

  test("a token with line separators is rejected without echoing it", async () => {
    const hostile = "tok\u2028X-Evil: 1";
    const tokenFetch = async (): Promise<Response> =>
      new Response(JSON.stringify({ access_token: hostile, expires_in: 60 }), { status: 200 });
    const provider = new SingleFlightTokenProvider({ tokenUrl: `${BASE}/oauth/token`, fetch: tokenFetch });
    try {
      await provider.getToken();
      throw new Error("expected the token to be rejected");
    } catch (error) {
      expect(error).toBeInstanceOf(OAuthError);
      const serialized = `${(error as OAuthError).message} ${JSON.stringify((error as OAuthError).body)}`;
      expect(serialized).not.toContain("X-Evil");
      expect(provider.refreshCount).toBe(0);
    }
  });

  test("an oversized token is rejected", async () => {
    const tokenFetch = async (): Promise<Response> =>
      new Response(JSON.stringify({ access_token: "t".repeat(9_000), expires_in: 60 }), { status: 200 });
    const provider = new SingleFlightTokenProvider({ tokenUrl: `${BASE}/oauth/token`, fetch: tokenFetch });
    await expect(provider.getToken()).rejects.toBeInstanceOf(OAuthError);
  });

  test("concurrent callers share one refresh and never reuse a stale token", async () => {
    let tokenCalls = 0;
    const tokenFetch = async (): Promise<Response> => {
      tokenCalls += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return new Response(JSON.stringify({ access_token: `tok-${tokenCalls}`, expires_in: 3600 }), { status: 200 });
    };
    const provider = new SingleFlightTokenProvider({ tokenUrl: `${BASE}/oauth/token`, fetch: tokenFetch });
    const first = await provider.getToken();
    const concurrent = await Promise.all(Array.from({ length: 20 }, () => provider.getToken()));
    expect(tokenCalls).toBe(1);
    expect(new Set(concurrent)).toEqual(new Set([first]));
    provider.invalidate("tok-stale");
    expect(await provider.getToken()).toBe(first);
    provider.invalidate(first);
    const refreshed = await provider.getToken();
    expect(refreshed).not.toBe(first);
    expect(tokenCalls).toBe(2);
  });

  test("a 401 retries once with the refreshed token instead of the stale one", async () => {
    let tokenCalls = 0;
    const tokenFetch = async (): Promise<Response> => {
      tokenCalls += 1;
      return new Response(JSON.stringify({ access_token: `tok-${tokenCalls}`, expires_in: 3600 }), { status: 200 });
    };
    const provider = new SingleFlightTokenProvider({ tokenUrl: `${BASE}/oauth/token`, fetch: tokenFetch });
    const seen: string[] = [];
    const baseFetch = async (_input: string, init?: RequestInit): Promise<Response> => {
      const auth = new Headers(init?.headers).get("authorization") ?? "";
      seen.push(auth);
      return new Response("{}", { status: auth === "Bearer tok-1" ? 401 : 200 });
    };
    const oauthFetch = createOAuthFetch(provider, baseFetch);
    const response = await oauthFetch(`${BASE}/v1/Policies`);
    expect(response.status).toBe(200);
    expect(seen).toEqual(["Bearer tok-1", "Bearer tok-2"]);
    expect(tokenCalls).toBe(2);
  });

  test("the tool context never carries a secret into a URL", async () => {
    const urls: string[] = [];
    const context = createToolContext({
      baseUrl: BASE,
      bearerToken: SECRET,
      fetch: async (input) => {
        urls.push(input);
        return new Response("{}", { status: 200 });
      },
    });
    const tool = MCP_TOOLS.find((candidate) => candidate.operationId === "ListPolicies");
    await tool?.handler({}, context);
    expect(urls.length).toBe(1);
    expect(urls[0]).not.toContain(SECRET);
  });
});

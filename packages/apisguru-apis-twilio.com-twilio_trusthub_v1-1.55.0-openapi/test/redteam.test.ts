import { describe, expect, test } from "bun:test";
import {
  ApiError,
  TrusthubClient,
  buildUrl,
  createClient,
  encodeForm,
  pathParamNames,
  validateJsonPayload,
  type FetchLike,
} from "../src/client.js";
import { MCP_TOOLS, callTool, createToolContext } from "../src/mcp.js";
import { OAuthError, SingleFlightTokenProvider, createOAuthFetch } from "../src/oauth.js";
import {
  FORBIDDEN_KEYS,
  HEADER_NAME,
  MAX_JSON_DEPTH,
  REDACTED,
  UNSAFE_CHARS,
  assertHeaderName,
  assertHeaderValue,
  assertSafeKey,
  encodeSegment,
  inspectJson,
  redact,
} from "../src/security.js";

const BASE = "https://trusthub.sandbox.test";
const SECRET = "sk_live_redteam_secret_value";

interface CapturedRequest {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

interface MockResponse {
  readonly status?: number;
  readonly body?: string;
  readonly headers?: Record<string, string>;
}

function mockFetch(responses: MockResponse[]): { fetch: FetchLike; calls: CapturedRequest[] } {
  const calls: CapturedRequest[] = [];
  let index = 0;
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: input,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    const next = responses[Math.min(index, responses.length - 1)] ?? {};
    index += 1;
    return new Response(next.body ?? "", {
      status: next.status ?? 200,
      headers: next.headers ?? { "content-type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

describe("redteam: path traversal", () => {
  test("refuses dot segments, encoded slashes and separators", () => {
    const attempts = ["..", ".", "../admin", "..%2fadmin", "%2e%2e/admin", "a/b", "a\\b", "a%2Fb", "a\u0000b"];
    for (const attempt of attempts) {
      expect(() => encodeSegment(attempt)).toThrow();
    }
    expect(encodeSegment("BU 1")).toBe("BU%201");
  });

  test("a traversal path parameter never reaches the wire", async () => {
    const { fetch, calls } = mockFetch([{ body: "{}" }]);
    const client = createClient({ baseUrl: BASE, fetch });
    await expect(client.fetchCustomerProfile("../Policies")).rejects.toThrow();
    await expect(client.fetchTrustProduct("..%2f..%2fadmin")).rejects.toThrow();
    expect(calls.length).toBe(0);
  });

  test("the MCP path parameter schema rejects traversal input", () => {
    const tool = MCP_TOOLS.find((candidate) => candidate.operationId === "FetchCustomerProfile");
    expect(tool).toBeDefined();
    for (const attempt of ["../admin", "..", "a/b", "a\\b", "a\r\nb", "", "%2e%2e"]) {
      expect(tool?.inputSchema.safeParse({ sid: attempt }).success).toBe(false);
    }
    expect(tool?.inputSchema.safeParse({ sid: "BU123" }).success).toBe(true);
  });
});

describe("redteam: prototype pollution", () => {
  test("refuses __proto__, constructor and prototype keys", () => {
    for (const key of FORBIDDEN_KEYS) expect(() => assertSafeKey(key)).toThrow();
    expect(assertSafeKey("friendlyName")).toBe("friendlyName");
    expect(() =>
      encodeForm(JSON.parse('{"__proto__":{"polluted":true}}') as Record<string, string>)
    ).toThrow();
    expect(() => buildUrl(BASE, "/v1/Policies", undefined, JSON.parse('{"constructor":1}'))).toThrow();
  });

  test("a polluted JSON payload is reported instead of copied", () => {
    const payload = JSON.parse('{"__proto__":{"polluted":true}}') as unknown;
    expect(inspectJson(payload)).toContain("Unsafe JSON key");
    expect(validateJsonPayload({ a: { constructor: { prototype: { x: 1 } } } })).toContain("Unsafe JSON key");
    expect(inspectJson({ fine: [1, "two", true, null] })).toBeUndefined();
    const target: Record<string, unknown> = {};
    expect((target as { polluted?: boolean }).polluted).toBeUndefined();
  });

  test("the MCP body schema rejects a polluted document", async () => {
    const context = createToolContext({ baseUrl: BASE, fetch: mockFetch([{ body: "{}" }]).fetch });
    const attack = JSON.parse('{"friendlyName":"x","__proto__":{"polluted":true}}') as unknown;
    await expect(callTool("trusthub_CreateTrustProduct", attack, context)).rejects.toThrow();
    const nested = JSON.parse('{"friendlyName":"x","Attributes":{"constructor":{"prototype":{"x":1}}}}') as unknown;
    await expect(callTool("trusthub_CreateEndUser", nested, context)).rejects.toThrow();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("refuses control characters in header names and values", () => {
    for (const value of ["a\r\nX-Evil: 1", "a\nb", "a\u0000b", "a\rb"]) {
      expect(() => assertHeaderValue("X-Test", value)).toThrow();
    }
    expect(UNSAFE_CHARS.test("a\r\nb")).toBe(true);
    expect(() => assertHeaderName("X-Evil\r\nHost")).toThrow();
    expect(() => assertHeaderName("Bad Header")).toThrow();
    expect(HEADER_NAME.test("X-Trace-Id")).toBe(true);
    expect(assertHeaderValue("X-Test", "clean")).toBe("clean");
  });

  test("the client and OAuth provider refuse injected auth headers", () => {
    expect(() => createClient({ baseUrl: BASE, bearerToken: "abc\r\nX-Evil: 1" })).toThrow();
    expect(() => createClient({ baseUrl: BASE, headers: { "X-Test": "a\nb" } })).toThrow();
    expect(() => createClient({ baseUrl: BASE, headers: { "Bad Name": "v" } })).toThrow();
    expect(
      () => new SingleFlightTokenProvider({ tokenUrl: `${BASE}/oauth`, headers: { "X-A": "a\r\nb" } })
    ).toThrow();
    expect(() => new SingleFlightTokenProvider({ tokenUrl: "https://u:p@auth.test/token" })).toThrow();
    expect(() => new SingleFlightTokenProvider({ tokenUrl: "javascript:alert(1)" })).toThrow();
    expect(() => new SingleFlightTokenProvider({ tokenUrl: `${BASE}/oauth` })).not.toThrow();
  });

  test("per request header overrides are validated too", async () => {
    const { fetch, calls } = mockFetch([{ body: "{}" }]);
    const client = createClient({ baseUrl: BASE, fetch });
    await expect(
      client.request("GET", "/v1/Policies", undefined, { headers: { "X-Trace": "a\r\nX-Evil: 1" } })
    ).rejects.toThrow();
    await expect(
      client.request("GET", "/v1/Policies", undefined, { headers: { "Bad Name": "v" } })
    ).rejects.toThrow();
    expect(calls.length).toBe(0);
  });
});

describe("redteam: ReDoS and payload denial of service", () => {
  test("rejects deeply nested and oversized JSON without recursing", () => {
    let deep = "1";
    for (let index = 0; index < MAX_JSON_DEPTH + 500; index += 1) deep = `[${deep}]`;
    expect(inspectJson(JSON.parse(deep) as unknown)).toContain("nested too deeply");
    const many: number[] = Array.from({ length: 5000 }, (_value, index) => index);
    expect(inspectJson(many)).toContain("too many nodes");
    expect(inspectJson("x".repeat(200_000))).toContain("too long");
    expect(inspectJson(Number.NaN)).toContain("finite");
  });

  test("the MCP schema bounds tool input instead of hanging", () => {
    let deep = "1";
    for (let index = 0; index < 5_000; index += 1) deep = `[${deep}]`;
    const tool = MCP_TOOLS.find((candidate) => candidate.operationId === "CreateEndUser");
    const started = Date.now();
    const result = tool?.inputSchema.safeParse({
      friendlyName: "x",
      type: "individual",
      attributes: JSON.parse(deep),
    });
    expect(result?.success).toBe(false);
    expect(Date.now() - started).toBeLessThan(2_000);
    const longString = tool?.inputSchema.safeParse({
      friendlyName: "x",
      type: "individual",
      attributes: "y".repeat(200_000),
    });
    expect(longString?.success).toBe(false);
    const hugeArray = tool?.inputSchema.safeParse({
      friendlyName: "x",
      type: "individual",
      attributes: Array.from({ length: 5_000 }, (_value, index) => index),
    });
    expect(hugeArray?.success).toBe(false);
    expect(
      tool?.inputSchema.safeParse({ friendlyName: "x", type: "individual", attributes: { a: [1, "b"] } }).success
    ).toBe(true);
  });

  test("path parameter length is bounded", () => {
    const tool = MCP_TOOLS.find((candidate) => candidate.operationId === "FetchPolicies");
    expect(tool?.inputSchema.safeParse({ sid: "a".repeat(5000) }).success).toBe(false);
    expect(pathParamNames("/v1/Policies/{Sid}")).toEqual(["Sid"]);
  });
});

describe("redteam: auth token leakage and refresh races", () => {
  test("an upstream error body echoing the token is redacted", async () => {
    const { fetch } = mockFetch([{ status: 400, body: JSON.stringify({ message: `bad token ${SECRET}` }) }]);
    const client = createClient({ baseUrl: BASE, fetch, authToken: SECRET, accountSid: "AC1", maxRetries: 0 });
    try {
      await client.fetchPolicies("RN1");
      throw new Error("expected the request to fail");
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      const serialized = `${(error as ApiError).message} ${JSON.stringify((error as ApiError).body)}`;
      expect(serialized).not.toContain(SECRET);
      expect(serialized).toContain(REDACTED);
    }
  });

  test("a token endpoint echoing credentials cannot leak them", async () => {
    const tokenFetch = async (): Promise<Response> =>
      new Response(JSON.stringify({ error: `invalid client ${SECRET}` }), { status: 401 });
    const provider = new SingleFlightTokenProvider({
      tokenUrl: `${BASE}/oauth/token`,
      fetch: tokenFetch,
      headers: { "X-Api-Key": SECRET },
    });
    try {
      await provider.getToken();
      throw new Error("expected the token request to fail");
    } catch (error) {
      expect(error).toBeInstanceOf(OAuthError);
      expect(`${(error as OAuthError).message} ${JSON.stringify((error as OAuthError).body)}`).not.toContain(
        SECRET
      );
    }
  });

  test("a token with control characters is never used in a header", async () => {
    const tokenFetch = async (): Promise<Response> =>
      new Response(JSON.stringify({ access_token: "tok\r\nX-Evil: 1", expires_in: 60 }), { status: 200 });
    const provider = new SingleFlightTokenProvider({ tokenUrl: `${BASE}/oauth/token`, fetch: tokenFetch });
    await expect(provider.getToken()).rejects.toBeInstanceOf(OAuthError);
  });

  test("concurrent 401s share exactly one refresh and never reuse the stale token", async () => {
    let tokenCalls = 0;
    const tokenFetch = async (): Promise<Response> => {
      tokenCalls += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return new Response(JSON.stringify({ access_token: `tok-${tokenCalls}`, expires_in: 3600 }), { status: 200 });
    };
    const provider = new SingleFlightTokenProvider({ tokenUrl: `${BASE}/oauth/token`, fetch: tokenFetch });
    const seen: string[] = [];
    const baseFetch = async (_input: string, init?: RequestInit): Promise<Response> => {
      seen.push(new Headers(init?.headers).get("authorization") ?? "");
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    };
    const oauthFetch = createOAuthFetch(provider, baseFetch);
    await Promise.all(Array.from({ length: 12 }, () => oauthFetch(`${BASE}/v1/Policies`)));
    expect(tokenCalls).toBe(1);
    expect(new Set(seen)).toEqual(new Set(["Bearer tok-1"]));
    expect(provider.refreshCount).toBe(1);
  });

  test("redact only replaces real secret values", () => {
    expect(redact(`token=${SECRET}`, [SECRET])).toBe(`token=${REDACTED}`);
    expect(redact("nothing to hide", [SECRET])).toBe("nothing to hide");
    expect(redact("short", ["abc"])).toBe("short");
  });

  test("a client with a secret never puts it in the request URL", async () => {
    const { fetch, calls } = mockFetch([{ body: "{}" }]);
    const client = new TrusthubClient({ baseUrl: BASE, fetch, bearerToken: SECRET });
    await client.listPolicies();
    expect(calls[0]?.url).not.toContain(SECRET);
    expect(calls[0]?.headers.get("authorization")).toBe(`Bearer ${SECRET}`);
  });
});

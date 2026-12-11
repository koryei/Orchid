/**
 * Hostile red-team regression suite.
 *
 * Each test drives an exploit vector through the public surface and proves the
 * attack is refused or neutralised.
 */
import { describe, expect, test } from "bun:test";
import {
  ALL_OPERATIONS,
  assertBounded,
  assertLinearInput,
  buildUrl,
  createClient,
  isPollutingKey,
  redactSecrets,
  sanitizeRecord,
  type FetchLike,
} from "../src/client.js";
import { callTool, createToolContext } from "../src/mcp.js";

interface CapturedRequest {
  readonly url: string;
  readonly headers: Headers;
}

function mockFetch(responses: Array<{ status?: number; body?: string }> = []): {
  fetch: FetchLike;
  calls: CapturedRequest[];
} {
  const calls: CapturedRequest[] = [];
  let index = 0;
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({ url: input, headers: new Headers(init?.headers) });
    const next = responses[Math.min(index, responses.length - 1)] ?? {};
    index += 1;
    return new Response(next.body ?? "{}", { status: next.status ?? 200 });
  };
  return { fetch: fetchImpl, calls };
}

const BASE = "https://rgd.test/rgdws";

describe("redteam: SSRF and origin override", () => {
  test("refuses non-http schemes and credential-bearing base URLs", () => {
    expect(() => buildUrl("file:///etc/passwd", "/genes/{rgdId}", { rgdId: 1 })).toThrow();
    expect(() => buildUrl("ftp://rgd.test", "/genes/{rgdId}", { rgdId: 1 })).toThrow();
    expect(() => buildUrl("https://user:pass@rgd.test", "/genes/{rgdId}", { rgdId: 1 })).toThrow();
    expect(() => buildUrl("https://rgd.test\r\nX-Evil: 1", "/genes/{rgdId}", { rgdId: 1 })).toThrow();
    expect(buildUrl(BASE, "/genes/{rgdId}", { rgdId: 1 }).origin).toBe("https://rgd.test");
  });

  test("keeps the resolved URL on the configured origin", async () => {
    const { fetch, calls } = mockFetch();
    const client = createClient({ baseUrl: BASE, fetch });
    await client.getGeneByRgdIdUsingGET(6208);
    expect(new URL(calls[0]?.url ?? "").origin).toBe("https://rgd.test");
    const tricky = buildUrl(BASE, "/genes/{rgdId}", { rgdId: "@evil.test" });
    expect(tricky.host).toBe("rgd.test");
    expect(tricky.pathname.startsWith("/rgdws/genes/")).toBe(true);
  });
});

describe("redteam: path traversal", () => {
  test("refuses raw, encoded and double-encoded traversal segments", () => {
    for (const attack of ["../admin", "..%2Fadmin", "%2e%2e%2fadmin", "%252e%252e%252f", "a/b", "a\\b", "a\r\nb"]) {
      expect(() => buildUrl(BASE, "/genes/{symbol}", { symbol: attack })).toThrow();
    }
    expect(buildUrl(BASE, "/genes/{symbol}", { symbol: "Tp53" }).pathname).toBe("/rgdws/genes/Tp53");
  });

  test("bound methods refuse traversal before issuing a request", async () => {
    const { fetch, calls } = mockFetch();
    const client = createClient({ baseUrl: BASE, fetch });
    await expect(client.getGeneBySymbolUsingGET("%2e%2e%2fsecret", 3)).rejects.toThrow();
    expect(calls.length).toBe(0);
  });
});

describe("redteam: prototype pollution", () => {
  test("strips __proto__ and constructor keys from records", () => {
    const hostile = JSON.parse(
      '{"__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}},"ok":1}'
    ) as Record<string, unknown>;
    const cleaned = sanitizeRecord(hostile);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(Object.keys(cleaned)).toEqual(["ok"]);
    expect(isPollutingKey("__proto__")).toBe(true);
    expect(isPollutingKey("prototype")).toBe(true);
    expect(isPollutingKey("speciesTypeKey")).toBe(false);
  });

  test("rejects polluting keys in bodies and query strings", async () => {
    const hostile = JSON.parse('{"__proto__":{"polluted":true}}') as Record<string, unknown>;
    expect(() => assertBounded(hostile)).toThrow();
    const { fetch, calls } = mockFetch();
    const client = createClient({ baseUrl: BASE, fetch });
    await expect(client.getAnnotationsUsingPOST(hostile)).rejects.toThrow();
    expect(calls.length).toBe(0);
    const query = JSON.parse('{"__proto__":"x","page":2}') as Record<string, string | number>;
    await client.callOperation("getAllStrainsUsingGET", { query });
    expect(calls[0]?.url).toBe("https://rgd.test/rgdws/strains/all?page=2");
    expect(({} as Record<string, unknown>).x).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("refuses header injection in config, request and MCP input", async () => {
    expect(() => createClient({ headers: { "X-Test": "a\r\nX-Evil: 1" } })).toThrow();
    expect(() => createClient({ headers: { "Bad Name": "value" } })).toThrow();
    const { fetch } = mockFetch();
    const client = createClient({ baseUrl: BASE, fetch });
    await expect(
      client.request("GET", "/strains/all", { headers: { "X-Test": "a\r\nX-Evil: 1" } })
    ).rejects.toThrow();
    const context = createToolContext({ baseUrl: BASE, fetch });
    await expect(
      callTool("rgd_getAllStrainsUsingGET", { headers: { "X-Test": "a\r\nX-Evil: 1" } }, context)
    ).rejects.toThrow();
  });

  test("error messages never echo the injected header value", () => {
    const hostile = "a\r\nX-Leak: supersecretvalue";
    let message = "";
    try {
      createClient({ headers: { "X-Test": hostile } });
      message = "no rejection";
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).not.toContain("supersecretvalue");
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("bounds depth, node count and repetitive input", () => {
    let deep: unknown = 1;
    for (let i = 0; i < 64; i += 1) deep = { next: deep };
    expect(() => assertBounded(deep)).toThrow();
    expect(() => assertBounded({ big: "x".repeat(1_000_001) })).toThrow();
    expect(() => assertLinearInput("a".repeat(5000))).toThrow();
    expect(() => assertLinearInput("ab".repeat(2048))).not.toThrow();
    expect(assertLinearInput("Tp53")).toBe("Tp53");
    expect(() => assertLinearInput("a".repeat(3000) + "b")).toThrow();
  });

  test("MCP schemas reject deeply nested bodies and oversized parameters", async () => {
    let deep: unknown = 1;
    for (let i = 0; i < 64; i += 1) deep = { next: deep };
    const bodyOp = ALL_OPERATIONS.find((entry) => entry.operationId === "getAnnotationsUsingPOST");
    expect(bodyOp?.body).toBe(true);
    const context = createToolContext({ baseUrl: BASE, fetch: mockFetch().fetch });
    await expect(callTool("rgd_getAnnotationsUsingPOST", { body: deep }, context)).rejects.toThrow();
    await expect(
      callTool("rgd_getGeneBySymbolUsingGET", { symbol: "a".repeat(5000), speciesTypeKey: 3 }, context)
    ).rejects.toThrow();
    await expect(callTool("rgd_getAllStrainsUsingGET", { query: { "a\r\nb": "1" } }, context)).rejects.toThrow();
  });
});

describe("redteam: credential leakage and refresh races", () => {
  test("redacts bearer tokens from messages", () => {
    const secret = "sk-live-abcdef123456";
    const message = redactSecrets(`Authorization: Bearer ${secret} failed`);
    expect(message).not.toContain(secret);
    expect(redactSecrets(`https://rgd.test/x?api_key=${secret}`)).not.toContain(secret);
  });

  test("failed requests never surface the token", async () => {
    const secret = "sk-live-abcdef123456";
    const failing: FetchLike = async () => {
      throw new Error(`upstream rejected Bearer ${secret}`);
    };
    const client = createClient({
      baseUrl: BASE,
      fetch: failing,
      maxRetries: 0,
      tokenProvider: async () => secret,
    });
    let message = "";
    try {
      await client.getGeneTypesUsingGET();
      message = "no failure";
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).not.toContain(secret);
  });

  test("concurrent requests share a single token refresh", async () => {
    let refreshes = 0;
    const { fetch } = mockFetch();
    const client = createClient({
      baseUrl: BASE,
      fetch,
      tokenProvider: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return "single-flight-token";
      },
    });
    await Promise.all([
      client.getGeneTypesUsingGET(),
      client.getAllStrainsUsingGET(),
      client.getSpeciesTypesUsingGET(),
    ]);
    expect(refreshes).toBe(1);
  });
});

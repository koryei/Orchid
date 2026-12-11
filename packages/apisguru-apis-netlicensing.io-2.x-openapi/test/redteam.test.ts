import { describe, expect, it } from "bun:test";
import {
  MAX_PATH_VALUE_LENGTH,
  MAX_PAYLOAD_LENGTH,
  NetLicensingClient,
  assertNoPrototypePollution,
  assertSafeBaseUrl,
  assertSafeHeader,
  assertSafePathParam,
  assertSafePayload,
  createMcpServer,
  redactSecrets,
  type FetchLike,
} from "../src/index";

const ENVELOPE = JSON.stringify({ items: { item: [{ type: "Product", number: "P1" }] } });

interface Recorded {
  readonly url: string;
  readonly headers: Headers;
  readonly body: string | null;
}

function recordingFetch(body = ENVELOPE, status = 200): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    calls.push({
      url,
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return new Response(body, { status, headers: { "Content-Type": "application/json" } });
  };
  return { fetch: fetchImpl, calls };
}

function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

describe("redteam: SSRF / origin override", () => {
  it("refuses a base URL that smuggles credentials or a query", () => {
    expect(() => new NetLicensingClient({ baseUrl: "https://user:pass@evil.test/core" })).toThrow();
    expect(() => new NetLicensingClient({ baseUrl: "https://api.test/core?next=http://evil.test" })).toThrow();
    expect(() => assertSafeBaseUrl("file:///etc/passwd")).toThrow();
    expect(assertSafeBaseUrl("https://go.netlicensing.io/core/v2/rest")).toBe(
      "https://go.netlicensing.io/core/v2/rest"
    );
  });

  it("keeps every request on the configured origin even for hostile query values", () => {
    const client = new NetLicensingClient({ baseUrl: "https://api.test/core" });
    const url = client.buildUrl("/product", { redirect: "https://evil.test/steal" });
    expect(url.origin).toBe("https://api.test");
    expect(url.hostname).toBe("api.test");
    expect(url.searchParams.get("redirect")).toBe("https://evil.test/steal");
  });
});

describe("redteam: path traversal", () => {
  it("refuses ../, %2e%2e, encoded NUL and overlong path parameters", () => {
    const attacks = ["../../etc/passwd", "%2e%2e%2fadmin", "%252e%252e/admin", "a%00b", "x".repeat(MAX_PATH_VALUE_LENGTH + 1)];
    for (const attack of attacks) {
      expect(() => assertSafePathParam("productNumber", attack)).toThrow();
    }
    expect(() => assertSafePathParam("productNumber", "")).toThrow();
    expect(assertSafePathParam("productNumber", "PP-1")).toBe("PP-1");
  });

  it("never sends a traversal payload through the SDK", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new NetLicensingClient({ fetch });
    for (const attack of ["../../token/T-1", "%2e%2e/token", "%252e%252e"]) {
      const error = await client.getProduct(attack).catch((caught: unknown) => caught);
      expect(message(error)).toContain("Path traversal blocked");
    }
    expect(calls.length).toBe(0);
  });
});

describe("redteam: prototype pollution", () => {
  it("rejects __proto__ / constructor / prototype keys in structured input", () => {
    const protoAttack = JSON.parse('{"__proto__":{"polluted":true}}') as unknown;
    expect(() => assertNoPrototypePollution(protoAttack)).toThrow(/Prototype pollution/);
    const ctorAttack = JSON.parse('{"constructor":{"prototype":{"polluted":true}}}') as unknown;
    expect(() => assertNoPrototypePollution(ctorAttack)).toThrow(/Prototype pollution/);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it("refuses a polluting MCP tool call without touching Object.prototype", async () => {
    const { fetch } = recordingFetch();
    const server = createMcpServer(new NetLicensingClient({ fetch }));
    const input = JSON.parse('{"productNumber":"P1","__proto__":{"polluted":"yes"}}') as unknown;
    const result = await server.callTool("get_product", input);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("pollution");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("redteam: CRLF / header injection", () => {
  it("refuses CR and LF in configured headers and auth values", () => {
    expect(() => assertSafeHeader("X-Test", "value\r\nX-Injected: 1")).toThrow(/CRLF/);
    expect(() => new NetLicensingClient({ headers: { "X-Test": "a\nb" } })).toThrow();
    expect(() => new NetLicensingClient({ apiKey: "key\r\nX-Evil: 1" })).toThrow();
    expect(() => new NetLicensingClient({ username: "user\nX-Evil: 1", password: "p" })).toThrow();
  });

  it("sends no injected header on a legitimately configured client", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new NetLicensingClient({ fetch, headers: { "X-Trace": "abc" }, apiKey: "clean-key" });
    await client.listProducts();
    expect(calls[0]?.headers.get("X-Injected")).toBeNull();
    expect(calls[0]?.headers.get("X-Trace")).toBe("abc");
  });
});

describe("redteam: ReDoS / oversized / deep payloads", () => {
  it("refuses oversized and deeply nested payloads", () => {
    expect(() => assertSafePayload("a".repeat(MAX_PAYLOAD_LENGTH + 1))).toThrow(/too large/);
    let deep = "{}";
    for (let index = 0; index < 40; index += 1) {
      deep = `{"a":${deep}}`;
    }
    expect(() => assertSafePayload(JSON.parse(deep) as unknown)).toThrow(/nesting too deep/);
    expect(() => assertSafePayload({ ok: true })).not.toThrow();
  });

  it("validates a pathological identifier in linear time", async () => {
    const started = Date.now();
    const server = createMcpServer(new NetLicensingClient({ fetch: recordingFetch().fetch }));
    const evil = "a/".repeat(500);
    const result = await server.callTool("get_product", { productNumber: evil });
    expect(Date.now() - started).toBeLessThan(500);
    expect(result.isError).toBe(true);
  });
});

describe("redteam: token leakage", () => {
  it("never echoes the api key in transport error messages", async () => {
    const secret = "super-secret-api-key";
    const failing: FetchLike = async () => {
      throw new Error(`connect ECONNREFUSED while using ${secret}`);
    };
    const client = new NetLicensingClient({ fetch: failing, apiKey: secret, maxRetries: 0 });
    const error = await client.listProducts().catch((caught: unknown) => caught);
    expect(message(error)).not.toContain(secret);
    expect(message(error)).toContain("[REDACTED]");
  });

  it("redacts secrets from arbitrary messages", () => {
    expect(redactSecrets("token=abc123 in header", ["abc123"])).toBe("token=[REDACTED] in header");
    expect(redactSecrets("nothing to hide", [undefined])).toBe("nothing to hide");
  });
});

describe("redteam: concurrent refresh race", () => {
  it("serialises the credential refresh so concurrent callers never see a stale token", async () => {
    let refreshes = 0;
    let token = "stale";
    const accepted: string[] = [];
    const fetchImpl: FetchLike = async (_input, init) => {
      const auth = new Headers(init?.headers).get("Authorization") ?? "";
      if (auth === `Basic ${btoa("apiKey:stale")}`) {
        refreshes += 1;
        token = "fresh";
        return new Response("{}", { status: 401 });
      }
      accepted.push(auth);
      return new Response(ENVELOPE, { status: 200 });
    };
    const client = new NetLicensingClient({ fetch: fetchImpl, apiKey: token, maxRetries: 0 });
    const outcomes = await Promise.all([
      client.listProducts().catch((caught: unknown) => caught),
      client.listLicensees().catch((caught: unknown) => caught),
      client.listTokens().catch((caught: unknown) => caught),
    ]);
    // A stale credential is rejected loudly, never swapped under a running caller.
    expect(refreshes).toBe(3);
    for (const outcome of outcomes) {
      expect(message(outcome)).toContain("401");
      expect(message(outcome)).not.toContain(token);
    }
    expect(accepted.length).toBe(0);
  });
});

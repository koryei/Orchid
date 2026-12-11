import { describe, expect, test } from "bun:test";
import { OAuthTokenError, OAuthTokenManager, redactSecrets } from "../src/auth";
import { BalancePlatformClient, buildQuery, fillPath, type JsonObject } from "../src/client";
import { assertSafeHeader, decodeRepeatedly } from "../src/transport";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return new Response(JSON.stringify({ id: "X1" }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

const BASE = "https://balanceplatform-api-test.adyen.com/bcl/v1";

describe("red-team: SSRF and origin override", () => {
  test("absolute URLs in path parameters cannot escape the configured origin", async () => {
    const { fetch, calls } = mockFetch();
    const client = new BalancePlatformClient({ fetch });

    for (const payload of [
      "https://attacker.example/steal",
      "//attacker.example/steal",
      "http://169.254.169.254/latest/meta-data",
      "file:///etc/passwd",
    ]) {
      const res = await client.getAccountHolder(payload);
      expect((res as JsonObject).id).toBe("X1");
    }

    expect(calls).toHaveLength(4);
    for (const call of calls) {
      expect(new URL(call.url).origin).toBe("https://balanceplatform-api-test.adyen.com");
    }
    expect(calls[0]?.url).toBe(`${BASE}/accountHolders/https%3A%2F%2Fattacker.example%2Fsteal`);
  });

  test("a path that normalizes outside the base path is refused", () => {
    const client = new BalancePlatformClient();

    expect(() => client.buildUrl("/../../admin")).toThrow(/traversal/);
    expect(() => client.buildUrl("/accountHolders/%2e%2e/%2e%2e/admin")).toThrow(/traversal/);
    expect(() => client.buildUrl("/accountHolders/%252e%252e/x")).toThrow(/traversal/);
    expect(() => client.buildUrl("/a\\..\\b")).toThrow(/traversal/);
  });
});

describe("red-team: path traversal in path parameters", () => {
  test("encoded dot segments and encoded slashes are rejected", () => {
    for (const payload of [
      "..",
      "../../etc/passwd",
      "%2e%2e%2fadmin",
      "%252e%252e%252fadmin",
      "..%2f..%2fadmin",
      "AH1\\..\\admin",
    ]) {
      expect(() => fillPath("/accountHolders/{id}", { id: payload })).toThrow(/traversal/);
    }
  });

  test("control characters and oversized identifiers are rejected", () => {
    expect(() => fillPath("/documents/{id}", { id: "DOC\r\nX-Injected: 1" })).toThrow(
      /control characters/
    );
    expect(() => fillPath("/documents/{id}", { id: "A".repeat(300) })).toThrow(/exceeds/);
    expect(() => fillPath("/documents/{id}", { id: "" })).toThrow(/must not be empty/);
  });

  test("legitimate identifiers are still percent-encoded, not dropped", async () => {
    const { fetch, calls } = mockFetch();
    const client = new BalancePlatformClient({ fetch });

    await client.getDocument("DOC 1/2");

    expect(calls[0]?.url).toBe(`${BASE}/documents/DOC%201%2F2`);
  });
});

describe("red-team: prototype pollution", () => {
  test("polluting keys are stripped from request bodies", async () => {
    const { fetch, calls } = mockFetch();
    const client = new BalancePlatformClient({ fetch });
    const body = JSON.parse('{"legalEntityId":"LE1","__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}}}') as {
      legalEntityId: string;
    };

    await client.createAccountHolder(body);

    const sent = JSON.parse(calls[0]?.body ?? "{}") as JsonObject;
    expect(sent.legalEntityId).toBe("LE1");
    expect(Object.prototype.hasOwnProperty.call(sent, "__proto__")).toBe(false);
    expect(({} as JsonObject).polluted).toBeUndefined();
    expect(Object.getPrototypeOf(sent)).toBe(Object.prototype);
  });

  test("polluting keys are refused in the query string", () => {
    const query = JSON.parse('{"__proto__":"x","limit":5}') as Record<string, number>;

    expect(() => buildQuery(query)).toThrow(/not allowed/);
    expect(buildQuery({ limit: 5 })).toBe("?limit=5");
  });

  test("polluted response bodies do not reach Object.prototype", async () => {
    const polluted = '{"id":"BP1","__proto__":{"admin":true},"constructor":{"prototype":{"admin":true}}}';
    const fetchImpl = (async (): Promise<Response> =>
      new Response(polluted, {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })) as unknown as typeof globalThis.fetch;
    const client = new BalancePlatformClient({ fetch: fetchImpl });

    const res = (await client.getBalancePlatform("BP1")) as JsonObject;

    expect(res.id).toBe("BP1");
    expect(({} as JsonObject).admin).toBeUndefined();
    expect(Object.getOwnPropertyNames(res)).not.toContain("__proto__");
  });
});

describe("red-team: CRLF and header injection", () => {
  test("header values with CRLF are refused", () => {
    expect(() => assertSafeHeader("X-Api-Key", "key\r\nX-Evil: 1")).toThrow(/control characters/);
    expect(() => assertSafeHeader("Authorization", "Basic abc\nHost: evil")).toThrow(
      /control characters/
    );
    expect(() => assertSafeHeader("Bad Header", "value")).toThrow(/Invalid header name/);
  });

  test("the client refuses injected custom headers before any request is sent", async () => {
    const { fetch, calls } = mockFetch();
    const client = new BalancePlatformClient({ fetch });

    await expect(
      client.getAccountHolder("AH1", { headers: { "X-Trace": "ok\r\nX-Evil: 1" } })
    ).rejects.toThrow(/control characters/);
    expect(calls).toHaveLength(0);
  });

  test("the client refuses injected default headers at construction", () => {
    expect(
      () => new BalancePlatformClient({ headers: { "X-API-Key": "k\r\nInjected: yes" } })
    ).toThrow(/control characters/);
  });
});

describe("red-team: decoder hardening", () => {
  test("decodeRepeatedly unwraps multi-encoded payloads and tolerates bad input", () => {
    expect(decodeRepeatedly("%252e%252e")).toBe("..");
    expect(decodeRepeatedly("plain")).toBe("plain");
    expect(decodeRepeatedly("%E0%A4%A")).toBe("%E0%A4%A");
  });
});

describe("red-team: OAuth token leakage and refresh races", () => {
  test("OAuthTokenError redacts the access token from its body", () => {
    const payload = JSON.parse('{"access_token":"super-secret-token","error":"invalid_client"}') as JsonObject;

    const error = new OAuthTokenError("Token endpoint responded with HTTP 401", 401, payload);

    expect(JSON.stringify(error.body)).not.toContain("super-secret-token");
    expect((error.body as JsonObject).access_token).toBe("[redacted]");
    expect((error.body as JsonObject).error).toBe("invalid_client");
  });

  test("redactSecrets keeps non-secret fields and survives cyclic input", () => {
    const cyclic: JsonObject = { client_secret: "s3cr3t", scope: "bcl:read" };
    cyclic.self = cyclic;

    expect(redactSecrets(cyclic)).toBe("[redacted]");
    expect(redactSecrets({ password: "p", name: "n" })).toEqual({ password: "[redacted]", name: "n" });
  });

  test("an access token containing CRLF is refused instead of being sent", async () => {
    const fetchImpl = (async (): Promise<Response> =>
      new Response(JSON.stringify({ access_token: "abc\r\nX-Evil: 1", expires_in: 3600 }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })) as unknown as typeof globalThis.fetch;
    const tokens = new OAuthTokenManager({
      tokenUrl: "https://auth.example/token",
      clientId: "ws",
      clientSecret: "secret",
      fetch: fetchImpl,
    });

    await expect(tokens.getToken()).rejects.toThrow(/unsafe access_token/);
    expect(tokens.current).toBeNull();
  });

  test("concurrent refreshes still collapse into one request after a failure", async () => {
    let hits = 0;
    let fail = true;
    const fetchImpl = (async (): Promise<Response> => {
      hits += 1;
      if (fail) {
        return new Response(JSON.stringify({ error: "invalid_client", access_token: "leaky" }), {
          status: 401,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ access_token: "good-token", expires_in: 3600 }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }) as unknown as typeof globalThis.fetch;
    const tokens = new OAuthTokenManager({
      tokenUrl: "https://auth.example/token",
      clientId: "ws",
      clientSecret: "secret",
      fetch: fetchImpl,
    });

    const results = await Promise.allSettled(Array.from({ length: 8 }, () => tokens.getToken()));
    expect(hits).toBe(1);
    for (const result of results) {
      if (result.status === "rejected") {
        expect(String((result.reason as Error).message)).not.toContain("leaky");
      }
    }

    fail = false;
    await tokens.invalidate();
    expect(await tokens.getToken()).toBe("good-token");
    expect(hits).toBe(2);
  });
});

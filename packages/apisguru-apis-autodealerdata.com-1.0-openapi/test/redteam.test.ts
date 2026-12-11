import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, TokenManager, safeJsonParse, type QueryParams } from "../src/client";
import { createMcpTools } from "../src/mcp";

const JWT = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.c2lnbmF0dXJlLXZhbHVl";
const SECRET = "s3cr3t-api-key-value";

interface MockCall {
  readonly url: URL;
  readonly headers: Headers;
}

type Behavior = (call: MockCall) => Response;

interface MockServer {
  readonly calls: MockCall[];
  restore(): void;
}

function server(behaviors: Behavior[]): MockServer {
  const calls: MockCall[] = [];
  const original = globalThis.fetch;
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const request = new Request(input, init);
    const call: MockCall = { url: new URL(request.url), headers: request.headers };
    calls.push(call);
    const behavior = behaviors[Math.min(calls.length - 1, behaviors.length - 1)] ?? (() => json({ ok: true }));
    return behavior(call);
  }) as typeof globalThis.fetch;
  return {
    calls,
    restore: () => {
      globalThis.fetch = original;
    },
  };
}

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });
}

async function capture(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
    return null;
  } catch (error) {
    return error;
  }
}

function makeClient(overrides: ConstructorParameters<typeof OrchidClient>[0] = {}): OrchidClient {
  return new OrchidClient({ baseUrl: "https://hardened.test", baseDelayMs: 1, maxRetries: 0, ...overrides });
}

let mock: MockServer | null = null;

afterEach(() => {
  mock?.restore();
  mock = null;
});

describe("redteam: SSRF and origin override", () => {
  test("an origin-override path keeps the configured origin", () => {
    const client = makeClient();
    for (const attack of ["//evil.test/steal", "https://evil.test/steal", "@evil.test/steal", "\\\\evil.test"]) {
      const url = client.buildUrl(attack);
      expect(url.origin).toBe("https://hardened.test");
      expect(url.hostname).toBe("hardened.test");
    }
  });

  test("a non-web base URL is refused instead of being fetched", () => {
    for (const attack of ["file:///etc/passwd", "javascript:alert(1)", "gopher://evil.test:70/_x"]) {
      expect(() => makeClient({ baseUrl: attack }).buildUrl("/getRegions")).toThrow();
    }
  });
});

describe("redteam: path traversal", () => {
  test("encoded traversal segments are refused before any request", async () => {
    mock = server([() => json({ ok: true })]);
    const attacks = ["..", ".", "../etc/passwd", "%2e%2e%2f", "%2E%2E/", "a%2fb", "a%5cb", "..%00"];

    for (const attack of attacks) {
      const error = await capture(makeClient().call("GET", "/listings/{dealerID}", { pathParams: { dealerID: attack } }));
      expect(error instanceof Error).toBe(true);
      expect((error as Error).message).toContain("Invalid path parameter");
    }
    expect(mock.calls.length).toBe(0);
  });
});

describe("redteam: prototype pollution", () => {
  test("a __proto__ tool input is refused by the strict schema", async () => {
    mock = server([() => json({ data: [] })]);
    const tool = createMcpTools(makeClient()).find((entry) => entry.name === "get_regions");
    const input = JSON.parse('{"jwt":"t","__proto__":{"polluted":true}}') as unknown;
    const result = await tool?.handler(input);

    expect(result?.isError).toBe(true);
    expect(result?.content[0]?.text).toContain("Invalid input");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(mock.calls.length).toBe(0);
  });

  test("constructor.prototype input never reaches the request", async () => {
    mock = server([() => json({ data: [] })]);
    const tool = createMcpTools(makeClient()).find((entry) => entry.name === "get_models");
    const input = JSON.parse('{"jwt":"t","brandName":"Ford","constructor":{"prototype":{"polluted":true}}}') as unknown;
    const result = await tool?.handler(input);

    expect(result?.isError).toBe(true);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(mock.calls.length).toBe(0);
  });

  test("a __proto__ JSON response stays inert own data", () => {
    const parsed = safeJsonParse('{"__proto__":{"polluted":true},"data":[]}') as Record<string, unknown>;
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(Object.getPrototypeOf(parsed)).toBe(Object.prototype);
  });

  test("a __proto__ query key never pollutes the URL object", () => {
    const query = JSON.parse('{"jwt":"t","__proto__":{"polluted":true}}') as unknown as QueryParams;
    const url = makeClient().buildUrl("/getRegions", query);
    expect(url.searchParams.get("jwt")).toBe("t");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("a CRLF header name is refused before any request", async () => {
    mock = server([() => json({ data: [] })]);
    const error = await capture(makeClient({ headers: { "X-Trace\r\nX-Injected": "1" } }).getRegions({ jwt: JWT }));

    expect((error as Error).message).toContain("Invalid header name");
    expect(mock.calls.length).toBe(0);
  });

  test("a Host override and a NUL byte in a header value are refused", async () => {
    mock = server([() => json({ data: [] })]);
    const hostError = await capture(makeClient({ headers: { Host: "evil.test" } }).getRegions({ jwt: JWT }));
    const nulError = await capture(makeClient({ headers: { "X-Trace": "ok\0X-Injected: 1" } }).getRegions({ jwt: JWT }));

    expect((hostError as Error).message).toContain("Invalid header name");
    expect((nulError as Error).message).toContain("CRLF");
    expect(mock.calls.length).toBe(0);
  });
});

describe("redteam: ReDoS and payload denial of service", () => {
  test("an oversized schema input is refused quickly", async () => {
    const tool = createMcpTools(makeClient()).find((entry) => entry.name === "get_models");
    const started = Date.now();
    const result = await tool?.handler({ jwt: "a".repeat(200_000), brandName: "b".repeat(200_000) });

    expect(result?.isError).toBe(true);
    expect(Date.now() - started).toBeLessThan(500);
  });

  test("deeply nested and cyclic bodies are refused", async () => {
    const root: Record<string, unknown> = {};
    let cursor = root;
    for (let i = 0; i < 200; i += 1) {
      const next: Record<string, unknown> = {};
      cursor.next = next;
      cursor = next;
    }
    const deepError = await capture(makeClient().call("POST", "/makeSubUserKey", { body: root }));

    const cyclic: Record<string, unknown> = {};
    cyclic.self = cyclic;
    const cyclicError = await capture(makeClient().call("POST", "/makeSubUserKey", { body: cyclic }));

    expect((deepError as Error).message).toContain("maximum depth");
    expect((cyclicError as Error).message).toContain("cyclic");
  });

  test("an oversized body value is refused before serialization", async () => {
    mock = server([() => json({ ok: true })]);
    const error = await capture(
      makeClient().call("POST", "/makeSubUserKey", { body: { endPoints: ["x".repeat(2_000_000)] } })
    );

    expect((error as Error).message).toContain("too long");
    expect(mock.calls.length).toBe(0);
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("an error body echoing the JWT is redacted from the ApiError message", async () => {
    mock = server([
      () =>
        json(
          {
            detail: [{ loc: ["query", "jwt"], msg: `invalid token ${JWT}`, type: "value_error" }],
            token: SECRET,
            apiKey: SECRET,
          },
          401
        ),
    ]);
    const error = await capture(makeClient().getRegions({ jwt: JWT }));

    expect(error instanceof ApiError).toBe(true);
    const message = (error as Error).message;
    expect(message).not.toContain(JWT);
    expect(message).not.toContain(SECRET);
    expect(message).toContain("[REDACTED_JWT]");
  });

  test("an MCP tool error result never carries the token or the api key", async () => {
    mock = server([() => json({ msg: `bad token ${JWT} apiKey=${SECRET}` }, 403)]);
    const tool = createMcpTools(makeClient()).find((entry) => entry.name === "get_regions");
    const result = await tool?.handler({ jwt: JWT });

    expect(result?.isError).toBe(true);
    const text = result?.content[0]?.text ?? "";
    expect(text).toContain("403");
    expect(text).not.toContain(JWT);
    expect(text).not.toContain(SECRET);
    expect(text).toContain("[REDACTED_JWT]");
  });

  test("credential JSON fields are redacted from the ApiError message", async () => {
    mock = server([() => json({ token: SECRET, apiKey: SECRET, msg: "denied" }, 403)]);
    const error = await capture(makeClient().getRegions({ jwt: JWT }));

    const message = (error as Error).message;
    expect(message).not.toContain(SECRET);
  });

  test("a rejected concurrent refresh is single-flight and not cached", async () => {
    let attempts = 0;
    const manager = new TokenManager(async () => {
      attempts += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      throw new Error("token endpoint rejected the credentials");
    });

    const results = await Promise.all([capture(manager.get()), capture(manager.get()), capture(manager.get())]);

    expect(attempts).toBe(1);
    expect(manager.current()).toBeNull();
    for (const result of results) {
      expect((result as Error).message).not.toContain(JWT);
    }
  });
});

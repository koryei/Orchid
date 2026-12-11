import { describe, expect, test } from "bun:test";
import {
  BillingConductorApiError,
  BillingConductorClient,
  appendQuery,
  createClient,
  sanitizeHeader,
  sanitizeJsonValue,
  type JsonObject,
} from "../src/client";
import { MAX_MCP_INPUT_BYTES, callTool, findTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (call: RecordedCall) => Response | Promise<Response>;

function mockFetch(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const call: RecordedCall = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(call);
    return responder(call);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/** Turns a synchronous throw into a rejection so both paths can be asserted. */
function attempt<T>(fn: () => T | Promise<T>): Promise<T> {
  return Promise.resolve().then(fn);
}

function capture(promise: Promise<unknown>): Promise<unknown> {
  return promise.then(
    () => undefined,
    (error: unknown) => error
  );
}

const BASE = "https://billingconductor.us-east-1.amazonaws.com";

describe("redteam: SSRF and origin override", () => {
  test("refuses foreign origins, credentials and non http base URLs", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => createClient({ baseUrl: "https://user:pass@evil.example.com" })).toThrow(
      /credentials/
    );
    expect(() => createClient({ baseUrl: "file:///etc/passwd" })).toThrow(/http or https/);
    expect(() => createClient({ baseUrl: "not a url" })).toThrow(/Invalid base URL/);
  });

  test("keeps encoded dot segments pinned to the service origin", () => {
    const client = createClient();
    for (const probe of ["/%2e%2e/%2e%2e/admin", "/a/../../b", "/%2f%2fevil.example.com"]) {
      const url = new URL(client.buildUrl(probe));
      expect(url.origin).toBe(BASE);
      expect(url.username).toBe("");
    }
  });
});

describe("redteam: path traversal", () => {
  test("rejects dot segments, encoded slashes and backslashes in path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new BillingConductorClient({ fetch });

    for (const attack of [
      "../../etc/passwd",
      "..%2f..%2fadmin",
      "%2e%2e%2fsecret",
      "arn\\..\\admin",
      "..",
    ]) {
      await expect(attempt(() => client.listTagsForResource(attack))).rejects.toThrow(/traversal/);
    }
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: prototype pollution", () => {
  test("refuses __proto__ and constructor keys in MCP input, bodies and query strings", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new BillingConductorClient({ fetch });

    const polluted = JSON.parse('{"__proto__":{"polluted":true}}') as JsonObject;
    await expect(callTool("ListBillingGroups", polluted, client)).rejects.toThrow(
      /forbidden payload key/
    );
    await expect(
      client.createPricingPlan(JSON.parse('{"Name":"p","constructor":{"prototype":{"x":1}}}'))
    ).rejects.toThrow(/forbidden payload key/);
    expect(() =>
      appendQuery("/p", JSON.parse('{"__proto__":"x"}') as Record<string, string>)
    ).toThrow(/forbidden query key/);

    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects header injection from config, per request headers and tokens", async () => {
    expect(() => createClient({ headers: { "X-Test": "a\r\nX-Injected: 1" } })).toThrow(/CRLF/);
    expect(() => sanitizeHeader("X-Bad Name", "v")).toThrow(/Invalid header name/);
    expect(() => sanitizeHeader("X-Ok", "v\r\nX-Injected: 1")).toThrow(/CRLF/);

    const { fetch, calls } = mockFetch(() => json({}));
    const client = new BillingConductorClient({ fetch });
    await expect(
      client.createPricingPlan({ Name: "p" }, { headers: { "X-Test": "v\r\nX-Injected: 1" } })
    ).rejects.toThrow(/CRLF/);
    expect(calls).toHaveLength(0);

    const poisoned = new BillingConductorClient({
      fetch,
      tokenProvider: () => Promise.resolve("token\r\nX-Injected: 1"),
    });
    await expect(poisoned.createPricingPlan({ Name: "p" })).rejects.toThrow(/invalid token/);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: ReDoS and payload denial of service", () => {
  test("caps nesting depth and total input size", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new BillingConductorClient({ fetch });

    let nested: Record<string, unknown> = { value: "leaf" };
    for (let i = 0; i < 200; i += 1) {
      nested = { child: nested };
    }
    expect(() => sanitizeJsonValue(nested)).toThrow(/nesting depth/);
    await expect(callTool("ListBillingGroups", nested, client)).rejects.toThrow(/nesting depth/);

    const huge = { NextToken: "a".repeat(MAX_MCP_INPUT_BYTES + 1) };
    await expect(callTool("ListBillingGroups", huge, client)).rejects.toThrow(/maximum size/);
    expect(calls).toHaveLength(0);
  });

  test("rejects oversized and pathological strings without backtracking", () => {
    const schema = findTool("ListBillingGroups")?.inputSchema;
    if (schema === undefined) {
      throw new Error("ListBillingGroups tool is missing");
    }
    const started = performance.now();
    const attacks: unknown[] = [
      { NextToken: "a".repeat(20_000) },
      { BillingPeriod: `${"9".repeat(20_000)}-` },
      { BillingPeriod: "2024-01".repeat(2_000) },
      { Filters: { Arns: Array.from({ length: 5_000 }, () => "a") } },
    ];
    for (const attack of attacks) {
      expect(schema.safeParse(attack).success).toBe(false);
    }
    expect(performance.now() - started).toBeLessThan(1000);
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("never leaks auth tokens in error messages", async () => {
    const secret = "Bearer super-secret-session-token-value";
    const { fetch } = mockFetch(() => {
      throw new Error(`upstream refused ${secret}`);
    });
    const client = new BillingConductorClient({
      fetch,
      maxRetries: 0,
      tokenProvider: () => Promise.resolve("super-secret-session-token-value"),
    });

    const outcome = await capture(client.listBillingGroups());
    expect(outcome).toBeInstanceOf(Error);
    const message = (outcome as Error).message;
    expect(message).not.toContain("super-secret-session-token-value");
    expect(message).toContain("[redacted]");
  });

  test("shares one token refresh across concurrent requests", async () => {
    let providerCalls = 0;
    let release: (token: string) => void = () => undefined;
    const { fetch, calls } = mockFetch(() => json({ BillingGroups: [] }));
    const client = new BillingConductorClient({
      fetch,
      maxRetries: 0,
      tokenProvider: () => {
        providerCalls += 1;
        return new Promise<string>((resolve) => {
          release = resolve;
        });
      },
    });

    const pending = [
      client.listBillingGroups(),
      client.listBillingGroups(),
      client.listBillingGroups(),
    ];
    await Promise.resolve();
    release("token-abc");
    await Promise.all(pending);

    expect(providerCalls).toBe(1);
    expect(calls).toHaveLength(3);
    for (const call of calls) {
      expect(call.headers.get("Authorization")).toBe("token-abc");
    }
  });

  test("drops the cached token after a 401 and refreshes once", async () => {
    let providerCalls = 0;
    let attemptCount = 0;
    const { fetch, calls } = mockFetch(() => {
      attemptCount += 1;
      return attemptCount === 1 ? json({ message: "expired" }, 401) : json({ BillingGroups: [] });
    });
    const client = new BillingConductorClient({
      fetch,
      maxRetries: 0,
      tokenProvider: () => {
        providerCalls += 1;
        return Promise.resolve(`token-${providerCalls}`);
      },
    });

    await expect(client.listBillingGroups()).rejects.toBeInstanceOf(BillingConductorApiError);
    await client.listBillingGroups();

    expect(providerCalls).toBe(2);
    expect(calls[0]?.headers.get("Authorization")).toBe("token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("token-2");
  });
});

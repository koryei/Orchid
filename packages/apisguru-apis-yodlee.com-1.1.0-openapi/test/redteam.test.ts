/**
 * Hostile red-team regression suite.
 *
 * Each test injects an exploit vector and proves that the SDK or MCP server
 * refuses it or neutralises it before anything reaches the network.
 */
import { describe, expect, test } from "bun:test";
import { YodleeApiError, YodleeClient, buildUrl } from "../src/client";
import type { Query } from "../src/client";
import { MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

function mockTransport(respond: (call: RecordedCall, index: number) => Response | Promise<Response>): {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
} {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
    };
    calls.push(call);
    return respond(call, calls.length - 1);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

function makeClient(fetchImpl: typeof globalThis.fetch, baseUrl = "https://api.yodlee.com/ysl"): YodleeClient {
  return new YodleeClient({ baseUrl, token: "test-token", fetch: fetchImpl, maxRetries: 0, baseDelayMs: 1 });
}

function jsonResponse(status: number, payload: unknown): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("redteam: SSRF and origin override", () => {
  test("a host-like path parameter stays on the configured origin", () => {
    const url = buildUrl("https://api.yodlee.com/ysl", "/accounts/{accountId}", { accountId: "@evil.example" });
    const parsed = new URL(url);
    expect(parsed.host).toBe("api.yodlee.com");
    expect(parsed.pathname).toBe("/ysl/accounts/%40evil.example");
  });

  test("absolute URLs and authority overrides in path parameters are refused", () => {
    for (const attack of ["https://evil.example", "//evil.example", "\\evil.example", "..%2fevil.example"]) {
      expect(() => buildUrl("https://api.yodlee.com/ysl", "/accounts/{accountId}", { accountId: attack })).toThrow();
    }
  });

  test("a host:port path value cannot change the request authority", () => {
    const url = buildUrl("https://api.yodlee.com/ysl", "/accounts/{accountId}", { accountId: "evil.example:80" });
    const parsed = new URL(url);
    expect(parsed.host).toBe("api.yodlee.com");
    expect(parsed.port).toBe("");
  });

  test("base URLs with embedded credentials or non-http schemes are refused", () => {
    expect(() => buildUrl("https://user:pass@api.yodlee.com/ysl", "/user")).toThrow();
    expect(() => buildUrl("file:///etc/passwd", "/user")).toThrow();
    expect(() => buildUrl("gopher://api.yodlee.com", "/user")).toThrow();
  });
});

describe("redteam: path traversal", () => {
  test("raw, encoded and double-encoded traversal segments are refused", () => {
    const attacks = ["../admin", "..%2fadmin", "%2e%2e%2fadmin", "a%252f..%252fadmin", "..\\admin", "....//admin"];
    for (const attack of attacks) {
      expect(() => buildUrl("https://api.yodlee.com/ysl", "/accounts/{accountId}", { accountId: attack })).toThrow();
    }
  });

  test("the traversal error never echoes the hostile value", () => {
    const caught = (() => {
      try {
        buildUrl("https://api.yodlee.com/ysl", "/accounts/{accountId}", { accountId: "../../etc/passwd" });
        return undefined;
      } catch (err: unknown) {
        return err as Error;
      }
    })();
    expect(caught).toBeInstanceOf(Error);
    expect(caught?.message).not.toContain("etc/passwd");
  });

  test("a clean numeric identifier still resolves", () => {
    expect(buildUrl("https://api.yodlee.com/ysl", "/accounts/{accountId}", { accountId: 42 })).toBe(
      "https://api.yodlee.com/ysl/accounts/42"
    );
  });
});

describe("redteam: prototype pollution", () => {
  test("__proto__ and constructor.prototype are stripped from JSON bodies", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { ok: true }));
    const client = makeClient(fetch);
    const hostile = JSON.parse('{"__proto__":{"polluted":true},"constructor":{"prototype":{"x":1}},"safe":1}');
    await client.createManualAccount(hostile);
    const sent = JSON.parse(String(calls[0]?.body)) as Record<string, unknown>;
    expect(sent).toEqual({ safe: 1 });
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(Object.getPrototypeOf(sent)).toBe(Object.prototype);
  });

  test("prototype keys are dropped from query strings", () => {
    const query = JSON.parse('{"__proto__":"polluted","constructor":"polluted","status":"ACTIVE"}') as unknown as Query;
    const url = buildUrl("https://api.yodlee.com/ysl", "/accounts", undefined, query);
    expect(url).toBe("https://api.yodlee.com/ysl/accounts?status=ACTIVE");
  });
});

describe("redteam: CRLF and header injection", () => {
  test("CRLF in a custom header value is refused before the request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = new YodleeClient({
      fetch,
      token: "t",
      maxRetries: 0,
      headers: { "X-Trace": "ok\r\nSet-Cookie: pwned=1" },
    });
    await expect(client.getUser()).rejects.toThrow(/CR or LF/);
    expect(calls).toHaveLength(0);
  });

  test("CRLF in a header name is refused", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = new YodleeClient({ fetch, token: "t", maxRetries: 0, headers: { "X-Bad\r\nInjected": "1" } });
    await expect(client.getUser()).rejects.toThrow(/invalid header name/);
    expect(calls).toHaveLength(0);
  });

  test("CRLF in query values is stripped instead of reaching the request line", () => {
    const url = buildUrl("https://api.yodlee.com/ysl", "/user", undefined, { q: "a\r\nHost: evil.example" });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
    expect(new URL(url).host).toBe("api.yodlee.com");
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("deeply nested JSON bodies are refused", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    let hostile: Record<string, unknown> = { leaf: true };
    for (let level = 0; level < 40; level++) {
      hostile = { nested: hostile };
    }
    await expect(client.createManualAccount(hostile)).rejects.toThrow(/depth/);
    expect(calls).toHaveLength(0);
  });

  test("oversized strings and deep arguments fail MCP schema validation quickly", () => {
    const tool = MCP_TOOLS_BY_NAME.get("get_networth");
    expect(tool).toBeDefined();
    const started = Date.now();
    expect(tool?.inputSchema.safeParse({ keyword: "a".repeat(200_000) }).success).toBe(false);
    expect(Date.now() - started).toBeLessThan(1000);
    let nested: Record<string, unknown> = { value: 1 };
    for (let level = 0; level < 40; level++) {
      nested = { nested };
    }
    expect(tool?.inputSchema.safeParse(nested).success).toBe(false);
  });

  test("path parameters with traversal characters are rejected by the MCP schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("get_account");
    expect(tool?.inputSchema.safeParse({ accountId: "../admin" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ accountId: "a%2fb" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ accountId: 12 }).success).toBe(true);
  });
});

describe("redteam: token leakage and OAuth refresh races", () => {
  test("error messages never contain the bearer token", () => {
    const secret = "super-secret-token-123";
    const error = new YodleeApiError(`request failed with Bearer ${secret}`, 401, {});
    expect(error.message).not.toContain(secret);
    expect(error.message).toContain("[redacted]");
  });

  test("concurrent requests share a single token refresh", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    let refreshes = 0;
    const client = new YodleeClient({
      fetch,
      maxRetries: 0,
      getToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `token-${refreshes}`;
      },
    });
    await Promise.all([client.getUser(), client.getUser(), client.getUser(), client.getUser()]);
    expect(refreshes).toBe(1);
  });

  test("a failed refresh releases the lock for the next attempt", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    let attempts = 0;
    const client = new YodleeClient({
      fetch,
      maxRetries: 0,
      getToken: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("refresh failed");
        }
        return "fresh-token";
      },
    });
    await expect(client.getUser()).rejects.toThrow("refresh failed");
    await expect(client.getUser()).resolves.toEqual({});
    expect(attempts).toBe(2);
  });

  test("MCP tool errors do not echo secret arguments", async () => {
    const { fetch } = mockTransport(() => jsonResponse(401, { errorMessage: "denied" }));
    const client = makeClient(fetch);
    const caught = await callMcpTool(
      "generate_access_token",
      { loginName: "user@example.com", secret: "hunter2-secret" },
      client
    ).catch((err: unknown) => err);
    expect(caught).toBeInstanceOf(YodleeApiError);
    expect((caught as Error).message).not.toContain("hunter2-secret");
  });
});

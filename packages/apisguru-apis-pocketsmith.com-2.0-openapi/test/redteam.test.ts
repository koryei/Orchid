/**
 * Hostile red-team regression suite.
 *
 * Each test injects an attack and asserts that it is refused or neutralised:
 * SSRF origin override, path traversal, prototype pollution, CRLF header
 * injection, ReDoS/oversized payloads and OAuth token leakage or races.
 */
import { describe, expect, test } from "bun:test";
import {
  ApiError,
  MCP_TOOLS,
  PocketSmithClient,
  buildUrl,
  createClient,
  createRefreshFetch,
  createRefreshingClient,
  parseBody,
} from "../src/index.js";
import { callTool, createToolContext } from "../src/mcp.js";
import { withMock } from "./mock-server.js";

const SECRET = "s3cr3t-token-value";
const BASE = "https://api.pocketsmith.com/v2";

function tool(name: string) {
  const found = MCP_TOOLS.find((candidate) => candidate.name === name);
  if (!found) throw new Error(`missing tool ${name}`);
  return found;
}

async function capture(fn: () => Promise<unknown>): Promise<Error> {
  try {
    await fn();
  } catch (error) {
    return error as Error;
  }
  throw new Error("expected the call to fail");
}

describe("redteam: SSRF and origin override", () => {
  test("refuses non-HTTP base URL schemes", () => {
    expect(() => createClient({ baseUrl: "file:///etc/passwd" })).toThrow("Unsupported base URL protocol");
    expect(() => createClient({ baseUrl: "gopher://evil.test:70/_x" })).toThrow("Unsupported base URL protocol");
    expect(() => createClient({ baseUrl: "javascript:alert(1)" })).toThrow("Unsupported base URL protocol");
  });

  test("refuses base URLs carrying credentials, a query or a fragment", () => {
    expect(() => createClient({ baseUrl: "https://user:pass@evil.test/v2" })).toThrow("must not contain credentials");
    expect(() => createClient({ baseUrl: `${BASE}?next=https://evil.test` })).toThrow("must not contain a query");
    expect(() => createClient({ baseUrl: `${BASE}#@evil.test` })).toThrow("must not contain a query");
  });

  test("refuses a scheme smuggled through a path parameter", () => {
    expect(() => buildUrl(BASE, "/currencies/{id}", { id: "https://evil.test/steal" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => buildUrl(BASE, "/currencies/{id}", { id: "//evil.test" })).toThrow("Unsafe path parameter");
    expect(() => buildUrl(BASE, "/currencies/{id}", { id: "javascript:alert(1)" })).toThrow("Unsafe path parameter");
  });

  test("keeps every resolved URL on the configured origin", () => {
    const url = buildUrl(BASE, "/users/{id}/accounts", { id: 7 }, { page: 1 });
    expect(url.origin).toBe("https://api.pocketsmith.com");
    expect(url.pathname).toBe("/v2/users/7/accounts");
  });
});

describe("redteam: path traversal", () => {
  test("refuses dot-dot segments in every encoding", () => {
    for (const id of ["../admin", "..%2fadmin", "%2e%2e%2fadmin", "%252e%252e%252fadmin", "a/../../b", "..\\admin"]) {
      expect(() => buildUrl(BASE, "/accounts/{id}", { id })).toThrow();
    }
  });

  test("refuses encoded slashes and control characters in a path parameter", () => {
    expect(() => buildUrl(BASE, "/accounts/{id}", { id: "1%2F2" })).toThrow("Unsafe path parameter");
    expect(() => buildUrl(BASE, "/accounts/{id}", { id: "1\r\nX-Evil: 1" })).toThrow("Unsafe path parameter");
    expect(() => buildUrl(BASE, "/accounts/{id}", { id: "" })).toThrow("Empty path parameter");
  });

  test("refuses an oversized path parameter", () => {
    expect(() => buildUrl(BASE, "/accounts/{id}", { id: "9".repeat(5_000) })).toThrow("too long");
  });
});

describe("redteam: prototype pollution", () => {
  test("refuses a __proto__ key in a JSON body", async () => {
    const body: unknown = JSON.parse('{"__proto__":{"polluted":true}}');
    const client = new PocketSmithClient({ baseUrl: BASE });
    await expect(client.request("POST", "/users/{id}/categories", { id: 1 }, { body })).rejects.toThrow(
      "Forbidden object key"
    );
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("refuses nested constructor.prototype keys in a JSON body", async () => {
    const body: unknown = JSON.parse('{"outer":{"constructor":{"prototype":{"polluted":true}}}}');
    const client = new PocketSmithClient({ baseUrl: BASE });
    await expect(client.request("PUT", "/users/{id}", { id: 1 }, { body })).rejects.toThrow("Forbidden object key");
  });

  test("refuses a polluting key in the query string", () => {
    const query: unknown = JSON.parse('{"__proto__":"x"}');
    expect(() => buildUrl(BASE, "/currencies", undefined, query as Record<string, string>)).toThrow(
      "Forbidden object key"
    );
    expect(() => buildUrl(BASE, "/currencies", undefined, { constructor: "x" })).toThrow("Forbidden object key");
  });

  test("strips polluting keys out of a response body", () => {
    const parsed = parseBody('{"ok":1,"__proto__":{"polluted":true},"constructor":{"prototype":{}}}');
    expect(parsed).toEqual({ ok: 1 });
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("refuses a polluting key in an MCP tool payload", () => {
    const schema = tool("pocketsmith_createUserCategory").inputSchema;
    const payload: unknown = JSON.parse('{"id":1,"category":{"__proto__":{"polluted":true}}}');
    expect(schema.safeParse(payload).success).toBe(false);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("refuses CRLF in a bearer token without echoing it", () => {
    let message = "";
    try {
      createClient({ token: `${SECRET}\r\nX-Evil: 1` });
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).toContain("Unsafe characters in header Authorization");
    expect(message).not.toContain(SECRET);
  });

  test("refuses CRLF in a custom header value and an invalid header name", async () => {
    expect(() => createClient({ headers: { "X-Test": "a\r\nb" } })).toThrow("Unsafe characters in header X-Test");
    const client = new PocketSmithClient({ baseUrl: BASE });
    await expect(
      client.request("GET", "/me", undefined, { headers: { "X-Test": `${SECRET}\r\nX-Evil: 1` } })
    ).rejects.toThrow("Unsafe characters in header X-Test");
    expect(() => createClient({ headers: { "X-Bad Name": "v" } })).toThrow("Unsafe header name");
  });

  test("refuses CRLF in a refreshed token without echoing it", async () => {
    await withMock([{ status: 401 }], async (mock) => {
      const fetchImpl = createRefreshFetch(
        (input, init) => fetch(input, init),
        async () => `${SECRET}\r\nX-Evil: 1`
      );
      const failure = await capture(() => fetchImpl(`${mock.baseUrl}/me`));
      expect(failure.message).toContain("Unsafe characters in header authorization");
      expect(failure.message).not.toContain(SECRET);
    });
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("rejects an oversized string in a Zod schema without backtracking", () => {
    const schema = tool("pocketsmith_getCurrency").inputSchema;
    const hostile = `${"a".repeat(200_000)}/`;
    const started = performance.now();
    const result = schema.safeParse({ id: hostile });
    const elapsed = performance.now() - started;
    expect(result.success).toBe(false);
    expect(elapsed).toBeLessThan(500);
  });

  test("rejects a deeply nested JSON body before it is serialised", async () => {
    let nested: unknown = "leaf";
    for (let depth = 0; depth < 200; depth += 1) nested = { child: nested };
    const client = new PocketSmithClient({ baseUrl: BASE });
    await expect(client.request("POST", "/users/{id}/categories", { id: 1 }, { body: nested })).rejects.toThrow(
      "nested too deeply"
    );
  });

  test("rejects an oversized JSON body at the MCP boundary", async () => {
    const context = createToolContext({ baseUrl: BASE });
    const wide: unknown = JSON.parse(JSON.stringify(Array.from({ length: 2_000 }, (_value, index) => ({ index }))));
    await expect(
      callTool("pocketsmith_createUserCategory", { id: 1, category: { children: wide } }, context)
    ).rejects.toThrow("too large");
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("keeps the token out of an ApiError raised by the server", async () => {
    await withMock([{ status: 404, body: JSON.stringify({ error: "Not Found" }) }], async (mock) => {
      const client = createClient({ baseUrl: mock.baseUrl, token: SECRET, maxRetries: 0 });
      const failure = await capture(() => client.getAccount(1));
      expect(failure).toBeInstanceOf(ApiError);
      expect(failure.message).not.toContain(SECRET);
      expect(JSON.stringify((failure as ApiError).body ?? {})).not.toContain(SECRET);
    });
  });

  test("refreshes once under a concurrent 401 storm and replays with the fresh token", async () => {
    await withMock([{ status: 401 }, { status: 401 }, { body: "[]" }, { body: "[]" }], async (mock) => {
      let refreshes = 0;
      const client = createRefreshingClient({
        baseUrl: mock.baseUrl,
        refreshToken: async () => {
          refreshes += 1;
          await new Promise((resolve) => setTimeout(resolve, 10));
          return "fresh-token";
        },
      });
      await Promise.all([client.listCurrencies(), client.listCurrencies()]);
      expect(refreshes).toBe(1);
      const replays = mock.calls.slice(2);
      expect(replays.every((call) => call.auth === "Bearer fresh-token")).toBe(true);
    });
  });

  test("rejects every waiter when the refresh yields a hostile token", async () => {
    await withMock([{ status: 401 }, { status: 401 }], async (mock) => {
      const client = createRefreshingClient({
        baseUrl: mock.baseUrl,
        baseDelayMs: 1,
        refreshToken: async () => `${SECRET}\r\nX-Evil: 1`,
      });
      const settled = await Promise.allSettled([client.listCurrencies(), client.listCurrencies()]);
      expect(settled.every((entry) => entry.status === "rejected")).toBe(true);
      for (const entry of settled) {
        if (entry.status === "rejected") {
          expect(String((entry.reason as Error).message)).not.toContain(SECRET);
        }
      }
    });
  });
});

describe("redteam: round 2 hardening", () => {
  test("refuses a prototype-polluting header name on the client", () => {
    const headers: unknown = JSON.parse('{"__proto__":"polluted"}');
    expect(() => createClient({ headers: headers as unknown as Record<string, string> })).toThrow(
      "Forbidden object key"
    );
    expect(Object.prototype.hasOwnProperty.call(Object.prototype, "polluted")).toBe(false);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("refuses a polluting header key on a single request", async () => {
    const headers: unknown = JSON.parse('{"constructor":{"prototype":{"polluted":true}}}');
    const client = new PocketSmithClient({ baseUrl: BASE, baseDelayMs: 1 });
    await expect(
      client.request("GET", "/me", undefined, { headers: headers as unknown as Record<string, string> })
    ).rejects.toThrow("Forbidden object key");
    expect(Object.prototype.hasOwnProperty.call(Object.prototype, "polluted")).toBe(false);
  });

  test("refuses a deep payload nested inside an MCP tool payload without overflowing", () => {
    const schema = tool("pocketsmith_createUserCategory").inputSchema;
    const hostile: unknown = JSON.parse(`${'{"a":'.repeat(2_000)}1${"}".repeat(2_000)}`);
    const started = performance.now();
    const result = schema.safeParse({ id: 1, category: hostile });
    expect(result.success).toBe(false);
    expect(performance.now() - started).toBeLessThan(500);
  });

  test("refuses an oversized MCP payload", () => {
    const schema = tool("pocketsmith_createUserCategory").inputSchema;
    const wide: unknown = JSON.parse(JSON.stringify(Array.from({ length: 5_000 }, (_value, index) => ({ index }))));
    expect(schema.safeParse({ id: 1, category: { children: wide } }).success).toBe(false);
  });

  test("neutralises an encoded slash smuggled through an MCP path parameter", async () => {
    const context = createToolContext({
      baseUrl: BASE,
      fetch: async () => new Response("{}", { status: 200 }),
    });
    for (const id of ["a%2Fb", "a%5Cb", "1%2e%2e%2fadmin"]) {
      const failure = await capture(() => callTool("pocketsmith_getCurrency", { id }, context));
      expect(failure.message).toMatch(/Unsafe path parameter|Path traversal/);
    }
  });

  test("never echoes a token from a path-parameter error", () => {
    let message = "";
    try {
      buildUrl(BASE, "/accounts/{id}", { id: `${SECRET}%2F..` });
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).toContain("Unsafe path parameter");
    expect(message).not.toContain(SECRET);
  });

  test("keeps the tool registry immune to an inherited prototype key", async () => {
    const context = createToolContext({ baseUrl: BASE });
    for (const name of ["__proto__", "constructor", "toString", "hasOwnProperty"]) {
      const failure = await capture(() => callTool(name, {}, context));
      expect(failure.message).toContain("Unknown MCP tool");
    }
  });
});

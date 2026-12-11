import { describe, expect, test } from "bun:test";
import {
  ApiError,
  TwineHealthClient,
  UnsafeInputError,
  assertSafeBody,
  buildUrl,
  createClient,
  toQueryParams,
  type FetchLike,
} from "../src/client.js";
import { MCP_TOOLS, callTool, createToolContext } from "../src/mcp.js";
import {
  RefreshMutex,
  assertBoundedInput,
  assertSafeHeader,
  assertSafePathParam,
  exceededNesting,
  hasPrototypePollution,
  redactSecrets,
} from "../src/security.js";

const BASE = "https://sandbox.twine.test/pub";
const SECRET = "super-secret-token-value";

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
      headers: next.headers ?? { "content-type": "application/vnd.api+json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

function okFetch(): { fetch: FetchLike; calls: CapturedRequest[] } {
  return mockFetch([{ body: JSON.stringify({ data: { id: "x1", type: "patient" } }) }]);
}

describe("redteam: SSRF and origin override", () => {
  test("refuses an absolute URL hidden in a path parameter", () => {
    expect(() => buildUrl(BASE, "/patient/{id}", { id: "https://evil.test/steal" })).toThrow(UnsafeInputError);
    expect(() => buildUrl(BASE, "/patient/{id}", { id: "//evil.test" })).toThrow(UnsafeInputError);
  });

  test("refuses backslash and at-sign origin overrides", () => {
    expect(() => buildUrl(BASE, "/patient/{id}", { id: "a\\@evil.test" })).toThrow();
    expect(() => buildUrl(BASE, "/patient\\@evil.test", {})).toThrow(UnsafeInputError);
    expect(() => buildUrl(BASE, "/patient@evil.test", {})).toThrow(UnsafeInputError);
  });

  test("refuses a base url with embedded credentials or a non-http scheme", () => {
    expect(() => buildUrl("https://user:pw@api.twine.test/pub", "/patient")).toThrow(UnsafeInputError);
    expect(() => buildUrl("file:///etc/passwd", "/patient")).toThrow("Unsupported protocol");
  });

  test("keeps the request on the configured origin", () => {
    const url = buildUrl(BASE, "/patient/{id}", { id: "p1" });
    expect(url.origin).toBe("https://sandbox.twine.test");
    expect(url.pathname).toBe("/pub/patient/p1");
  });
});

describe("redteam: path traversal", () => {
  test("refuses dot-dot, encoded dot-dot and encoded slashes", () => {
    for (const hostile of ["..", "../admin", "..%2fadmin", "%2e%2e/admin", "a/b", "a%2Fb", "a%5Cb", "a\\b", "%00"]) {
      expect(() => buildUrl(BASE, "/patient/{id}", { id: hostile })).toThrow();
    }
  });

  test("refuses malformed percent-encoding and control characters", () => {
    expect(() => assertSafePathParam("%zz")).toThrow(UnsafeInputError);
    expect(() => assertSafePathParam("a\r\nb")).toThrow(UnsafeInputError);
    expect(() => assertSafePathParam("")).toThrow(UnsafeInputError);
  });

  test("the SDK never issues a traversing request", async () => {
    const { fetch, calls } = okFetch();
    const client = createClient({ baseUrl: BASE, fetch });
    await expect(client.fetchPatient("../../oauth/token")).rejects.toBeInstanceOf(UnsafeInputError);
    expect(calls.length).toBe(0);
  });
});

describe("redteam: prototype pollution", () => {
  test("detects and strips __proto__ and constructor.prototype payloads", () => {
    const payload = JSON.parse('{"data":{"type":"patient","__proto__":{"polluted":true}}}') as unknown;
    expect(hasPrototypePollution(payload)).toBe(true);
    expect(() => assertSafeBody(payload)).toThrow(UnsafeInputError);
    const nested = JSON.parse('{"data":{"type":"patient","attributes":{"constructor":{"prototype":{"x":1}}}}}');
    expect(hasPrototypePollution(nested)).toBe(true);
    expect(({} as { polluted?: boolean }).polluted).toBeUndefined();
  });

  test("refuses polluting filter keys and keeps clean bodies intact", () => {
    expect(() => toQueryParams({ filters: JSON.parse('{"__proto__":"x"}') as Record<string, string> })).toThrow(
      UnsafeInputError
    );
    expect(JSON.parse(assertSafeBody({ data: { type: "patient", attributes: { first_name: "Jack" } } }))).toEqual({
      data: { type: "patient", attributes: { first_name: "Jack" } },
    });
  });

  test("MCP schemas reject polluting keys in body and filters", async () => {
    const context = createToolContext({ baseUrl: BASE, fetch: okFetch().fetch });
    const hostileBody = JSON.parse('{"data":{"type":"group","__proto__":{"polluted":true}}}') as unknown;
    await expect(callTool("twine_createGroup", { body: hostileBody }, context)).rejects.toThrow();
    const hostileFilters = JSON.parse('{"__proto__":"x"}') as unknown;
    await expect(callTool("twine_fetchGroups", { filters: hostileFilters }, context)).rejects.toThrow();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("refuses CRLF, NUL and folded header values", () => {
    expect(() => assertSafeHeader("Authorization", "a\r\nX-Evil: 1")).toThrow(UnsafeInputError);
    expect(() => assertSafeHeader("X-Test", "a\nb")).toThrow(UnsafeInputError);
    expect(() => assertSafeHeader("X-Test", "a\0b")).toThrow(UnsafeInputError);
    expect(() => assertSafeHeader("X-Evil\r\nInjected", "value")).toThrow(UnsafeInputError);
    expect(() => createClient({ token: `${SECRET}\r\nX-Evil: 1` })).toThrow(UnsafeInputError);
    expect(() => createClient({ headers: { "X-Test": "a\nb" } })).toThrow(UnsafeInputError);
  });

  test("hostile header values never reach the network", async () => {
    const { fetch, calls } = okFetch();
    expect(() => createClient({ baseUrl: BASE, fetch, headers: { "X-Trace": "ok\r\nX-Evil: 1" } })).toThrow();
    expect(calls.length).toBe(0);
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("bounds deep nesting iteratively without a stack overflow", () => {
    let deep: unknown = { leaf: true };
    for (let i = 0; i < 5_000; i++) deep = { child: deep };
    expect(() => assertBoundedInput(deep)).toThrow(UnsafeInputError);
    expect(exceededNesting(JSON.stringify(deep))).toBe(true);
    expect(assertBoundedInput({ a: [1, 2, { b: "c" }] })).toBeUndefined();
  });

  test("refuses oversized strings and arrays", () => {
    expect(() => assertBoundedInput({ blob: "x".repeat(200_000) })).toThrow(UnsafeInputError);
    expect(() => assertBoundedInput({ list: new Array(20_000).fill(1) })).toThrow(UnsafeInputError);
  });

  test("MCP tool rejects a deeply nested body instead of crashing", async () => {
    const context = createToolContext({ baseUrl: BASE, fetch: okFetch().fetch });
    let deep: unknown = { type: "group" };
    for (let i = 0; i < 2_000; i++) deep = { child: deep };
    await expect(callTool("twine_createGroup", { body: { data: deep } }, context)).rejects.toThrow();
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("error messages never echo the token", async () => {
    const { fetch } = mockFetch([
      { status: 401, body: JSON.stringify({ errors: [{ detail: `bad token ${SECRET}` }] }) },
    ]);
    const client = createClient({ baseUrl: BASE, fetch, token: SECRET, baseDelayMs: 1, maxRetries: 0 });
    try {
      await client.fetchPatient("p1");
      throw new Error("expected failure");
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      expect((error as Error).message).not.toContain(SECRET);
    }
  });

  test("redacts bearer and token fields from free text", () => {
    const text = `Bearer ${SECRET} {"access_token":"${SECRET}"} ?token=${SECRET}`;
    const redacted = redactSecrets(text);
    expect(redacted).not.toContain(SECRET);
    expect(redacted).toContain("[redacted]");
  });

  test("concurrent 401s trigger exactly one refresh", async () => {
    let refreshes = 0;
    let served = 0;
    const fetchImpl: FetchLike = async (_input, init) => {
      const auth = new Headers(init?.headers).get("authorization");
      if (auth === `Bearer ${SECRET}`) {
        served += 1;
        return new Response("{}", { status: 401 });
      }
      return new Response(JSON.stringify({ data: { id: "p1", type: "patient" } }), { status: 200 });
    };
    const client = new TwineHealthClient({
      baseUrl: BASE,
      fetch: fetchImpl,
      token: SECRET,
      maxRetries: 2,
      baseDelayMs: 1,
      refreshToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return "fresh-token";
      },
    });
    const results = await Promise.all([client.fetchPatient("p1"), client.fetchPatient("p2"), client.fetchPatient("p3")]);
    expect(results.length).toBe(3);
    expect(served).toBeGreaterThan(0);
    expect(refreshes).toBe(1);
  });

  test("refresh mutex serialises overlapping tasks", async () => {
    const mutex = new RefreshMutex();
    let active = 0;
    let maxActive = 0;
    const task = async (): Promise<void> => {
      active += 1;
      maxActive = Math.max(maxActive, active);
      await new Promise((resolve) => setTimeout(resolve, 2));
      active -= 1;
    };
    await Promise.all([mutex.run(task), mutex.run(task), mutex.run(task)]);
    expect(maxActive).toBe(1);
  });

  test("MCP tool errors are redacted", async () => {
    const { fetch } = mockFetch([{ status: 401, body: JSON.stringify({ errors: [{ detail: SECRET }] }) }]);
    const context = createToolContext({ baseUrl: BASE, fetch, token: SECRET, baseDelayMs: 1, maxRetries: 0 });
    try {
      await callTool("twine_fetchPatient", { id: "p1" }, context);
      throw new Error("expected failure");
    } catch (error) {
      expect((error as Error).message).not.toContain(SECRET);
    }
  });
});

describe("redteam: MCP schema surface", () => {
  test("every tool rejects an id with traversal and CRLF", () => {
    const idTools = MCP_TOOLS.filter((tool) => tool.path.includes("{id}"));
    expect(idTools.length).toBeGreaterThan(0);
    for (const tool of idTools) {
      const needsBody = tool.method === "PATCH" || tool.method === "POST" || tool.method === "PUT";
      const body = { data: { type: "patient" } };
      const valid = needsBody ? { id: "ok-id_1", body } : { id: "ok-id_1" };
      expect(tool.inputSchema.safeParse({ ...valid, id: "../secret" }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ ...valid, id: "a\r\nb" }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ ...valid, id: "a%2Fb" }).success).toBe(false);
      expect(tool.inputSchema.safeParse(valid).success).toBe(true);
    }
  });

  test("every tool rejects unknown keys and polluting filter keys", () => {
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({ unexpected: 1 }).success).toBe(false);
    }
    const listTool = MCP_TOOLS.find((tool) => tool.name === "twine_fetchPatients");
    expect(listTool).toBeDefined();
    const hostile = JSON.parse('{"filters":{"__proto__":"x"}}') as unknown;
    expect(listTool?.inputSchema.safeParse(hostile).success).toBe(false);
  });
});

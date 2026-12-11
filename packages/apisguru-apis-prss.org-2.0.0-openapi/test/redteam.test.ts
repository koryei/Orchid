import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike, type Piece, type SpotInsertion } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";
import {
  MAX_PAYLOAD_DEPTH,
  MAX_STRING_LENGTH,
  TokenMutex,
  assertSafePayload,
  assertSafeQuery,
  assertSafeUrl,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizePathParam,
  toJsonBody,
} from "../src/security";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    let body: string | null = null;
    if (typeof init?.body === "string") {
      body = init.body;
    } else if (init?.body instanceof URLSearchParams) {
      body = init.body.toString();
    }
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

const TOKEN = "super-secret-bearer-token";

describe("redteam: SSRF and origin override", () => {
  test("absolute and protocol-relative path parameters cannot retarget the host", () => {
    const client = new OrchidClient({ baseUrl: "https://contentdepot.prss.org" });
    for (const hostile of ["//evil.test/x", "https://evil.test/x", "../../evil"]) {
      expect(() => client.buildUrl("/api/v2/programs/{id}", undefined, { id: hostile })).toThrow();
    }
    expect(client.buildUrl("/api/v2/programs/{id}", undefined, { id: 9 }).origin).toBe("https://contentdepot.prss.org");
  });

  test("base URLs carrying credentials or non-http protocols are refused", () => {
    expect(() =>
      new OrchidClient({ baseUrl: "https://user:pass@contentdepot.prss.org" }).buildUrl("/api/v2/spots")
    ).toThrow("URL credentials are not allowed");
    expect(() => new OrchidClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/api/v2/spots")).toThrow(
      "Unsupported protocol"
    );
    expect(() => assertSafeUrl(new URL("https://evil.test/api"), "https://contentdepot.prss.org")).toThrow(
      "SSRF blocked"
    );
  });
});

describe("redteam: path traversal", () => {
  test("dot segments, encoded dots and encoded slashes are rejected per segment", () => {
    const client = new OrchidClient();
    for (const hostile of ["../secrets", "%2e%2e/secrets", "a%2fb", "..\\windows", "a/b"]) {
      expect(() => client.buildUrl("/api/v2/cddrive/files/{file-id}", undefined, { "file-id": hostile })).toThrow();
    }
    expect(() => sanitizePathParam("id", "..%2f..%2fetc")).toThrow("Rejected path traversal sequence");
    expect(sanitizePathParam("id", "20240102")).toBe("20240102");
  });

  test("raw traversal in the endpoint template is rejected before any request", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/api/v2/../admin")).toThrow("Rejected path traversal sequence");
    expect(() => client.buildUrl("/api/v2/%2e%2e/admin")).toThrow("Rejected path traversal sequence");
    expect(() => client.buildUrl("/api/v2\\admin")).toThrow("Rejected path traversal sequence");
  });
});

describe("redteam: prototype pollution", () => {
  test("__proto__ / constructor / prototype keys are refused in payloads", () => {
    const proto = JSON.parse('{"__proto__":{"polluted":true}}');
    expect(() => assertSafePayload(proto)).toThrow("unsafe key __proto__");
    const ctor = JSON.parse('{"constructor":{"prototype":{"polluted":true}}}');
    expect(() => assertSafePayload(ctor)).toThrow("unsafe key constructor");
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
    expect(() => toJsonBody(JSON.parse('{"a":{"prototype":{"x":1}}}'))).toThrow("unsafe key prototype");
  });

  test("the SDK refuses to serialise a polluting body and never sends it", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 1 }));
    const client = new OrchidClient({ fetch });
    const hostile = JSON.parse('{"__proto__":{"isAdmin":true},"title":"x"}') as unknown as Piece;
    let failure: unknown = null;
    try {
      await client.call("POST", "/api/v2/pieces", { body: toJsonBody(hostile) });
    } catch (error) {
      failure = error;
    }
    expect(failure instanceof Error).toBe(true);
    expect(failure instanceof Error ? failure.message : "").toContain("unsafe key __proto__");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("auth and custom header values cannot smuggle extra headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 1, title: "p" }));
    const injected = new OrchidClient({ fetch, token: "abc\r\nX-Evil: 1" });
    await expect(injected.call("GET", "/api/v2/programs/{id}", { path: { id: 1 } })).rejects.toThrow("CRLF");
    const headerInjected = new OrchidClient({ fetch, headers: { "X-Trace": "ok\nSet-Cookie: a=b" } });
    await expect(headerInjected.call("GET", "/api/v2/programs/{id}", { path: { id: 1 } })).rejects.toThrow("CRLF");
    const nameInjected = new OrchidClient({ fetch, headers: { "X-Evil: 1\r\n": "v" } });
    await expect(nameInjected.call("GET", "/api/v2/programs/{id}", { path: { id: 1 } })).rejects.toThrow(
      "Invalid header name"
    );
    expect(calls).toHaveLength(0);
    expect(() => sanitizeHeaderValue("a\u0000b")).toThrow("CRLF");
    expect(() => sanitizeHeaderName("Bad Name")).toThrow("Invalid header name");
  });

  test("per-call headers are sanitised too", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(
      client.call("GET", "/api/v2/spots", { headers: { "X-Range": "bytes=0-1\r\nX-Evil: 1" } })
    ).rejects.toThrow("CRLF");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: ReDoS, oversized payloads and deep nesting", () => {
  test("oversized strings, deep nesting and huge payloads are refused fast", () => {
    expect(() => assertSafePayload("x".repeat(MAX_STRING_LENGTH + 1))).toThrow("string longer than");
    let deep: unknown = { leaf: 1 };
    for (let i = 0; i <= MAX_PAYLOAD_DEPTH; i += 1) {
      deep = { nested: deep };
    }
    expect(() => assertSafePayload(deep)).toThrow("nesting deeper than");
    const started = Date.now();
    expect(() => toJsonBody({ blob: "a".repeat(90_000) })).toThrow();
    expect(Date.now() - started).toBeLessThan(1_000);
  });

  test("MCP schemas reject oversized and pathological input without backtracking", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const huge = await server.callTool("get_program_information", {
      fqdn: "a".repeat(5_000),
      sid: "files",
      date: "20240102",
    });
    expect(huge.isError).toBe(true);
    const started = Date.now();
    const redos = await server.callTool("get_program_information", {
      fqdn: `${"a-".repeat(400)}!`,
      sid: "files",
      date: "20240102",
    });
    expect(redos.isError).toBe(true);
    expect(Date.now() - started).toBeLessThan(1_000);
    const nested = JSON.parse(`{"id":${"[".repeat(200)}1${"]".repeat(200)}}`);
    const deepTool = await server.callTool("get_program", nested);
    expect(deepTool.isError).toBe(true);
  });
});

describe("redteam: token leakage and OAuth refresh races", () => {
  test("network errors never surface the bearer token", async () => {
    const leaking: FetchLike = () => Promise.reject(new Error(`connect ECONNREFUSED with ${TOKEN}`));
    const client = new OrchidClient({ fetch: leaking, token: TOKEN, maxRetries: 0 });
    const error = await client.call("GET", "/api/v2/programs/{id}", { path: { id: 1 } }).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    const message = error instanceof Error ? error.message : String(error);
    expect(message).not.toContain(TOKEN);
    expect(message).toContain("[REDACTED]");
    expect(redactSecrets(`Authorization: Bearer ${TOKEN}`)).toBe("Authorization: Bearer [REDACTED]");
  });

  test("API errors keep their status while the MCP layer redacts secrets", async () => {
    const failing: FetchLike = () => Promise.reject(new Error(`token=${TOKEN}`));
    const client = new OrchidClient({ fetch: failing, token: TOKEN, maxRetries: 0 });
    const error = await client.call("GET", "/api/v2/programs/{id}", { path: { id: 1 } }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(false);
    const tools = createMcpTools(new OrchidClient({ fetch: failing, token: TOKEN, maxRetries: 0 }));
    const tool = tools.find((entry) => entry.name === "get_program");
    if (!tool) {
      throw new Error("get_program tool missing");
    }
    const result = await tool.handler({ id: 1 });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain(TOKEN);
  });

  test("concurrent refreshes collapse into one in-flight token request", async () => {
    const mutex = new TokenMutex();
    let issued = 0;
    const load = async (): Promise<string> => {
      issued += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `token-${issued}`;
    };
    const results = await Promise.all([mutex.refresh(load), mutex.refresh(load), mutex.refresh(load)]);
    expect(issued).toBe(1);
    expect(results).toEqual(["token-1", "token-1", "token-1"]);
    expect(mutex.refreshing).toBe(false);
  });

  test("a failed refresh releases the lock so the next caller can retry", async () => {
    const mutex = new TokenMutex();
    let attempts = 0;
    const flaky = async (): Promise<string> => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("refresh rejected");
      }
      return "fresh-token";
    };
    await expect(mutex.refresh(flaky)).rejects.toThrow("refresh rejected");
    expect(mutex.refreshing).toBe(false);
    await expect(mutex.refresh(flaky)).resolves.toBe("fresh-token");
    expect(attempts).toBe(2);
  });
});

describe("redteam: query and body sanitisation stays wired", () => {
  test("hostile query names and control characters are refused", () => {
    const client = new OrchidClient();
    const hostileQuery = JSON.parse('{"__proto__":"x"}') as Record<string, string>;
    expect(() => client.buildUrl("/api/v2/spots", hostileQuery)).toThrow("Rejected query parameter name");
    expect(() => client.buildUrl("/api/v2/spots", { keywords: "a\r\nb" })).toThrow("Rejected control characters");
    expect(() => assertSafeQuery("ok", "fine")).not.toThrow();
  });

  test("spot insertion bodies with injected control characters are rejected by the MCP schema", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const hostile = {
      programId: 1,
      broadcastServiceId: 2,
      cue: "S:000_SPOT\r\nX-Injected: 1",
      duration: 30,
      spots: [1],
      startDate: "2020-01-01",
      endDate: "2020-02-01",
    } as unknown as SpotInsertion;
    const result = await server.callTool("create_spot_insertion", hostile);
    expect(result.isError).toBe(true);
  });
});

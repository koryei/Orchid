import { describe, expect, it } from "bun:test";
import {
  ApiError,
  LogisticsClient,
  SecurityError,
  assertBoundedPayload,
  assertSafeHeaderName,
  assertSafeHeaderValue,
  assertSafePathSegment,
  callTool,
  createClient,
  redactSecrets,
  safeRecord,
} from "../src/index";
import type { QueryParams } from "../src/index";

interface Recorded {
  method: string;
  url: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (req: Recorded, call: number) => Response | Promise<Response>;

function jsonResponse(body: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
    ...init,
  });
}

function mockFetch(responder: Responder): { fetch: typeof globalThis.fetch; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const req: Recorded = {
      method: init?.method ?? "GET",
      url: String(input),
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(req);
    return responder(req, calls.length);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

const base = "http://logistics.example.test";

async function failure(promise: Promise<unknown>): Promise<Error> {
  return promise.then(
    () => new Error("attack was not refused"),
    (err: unknown) => err as Error,
  );
}

describe("redteam: SSRF and origin override", () => {
  it("refuses a non-HTTP origin and an origin-override path", async () => {
    const fileOrigin = createClient({ baseUrl: "file:///etc/passwd" });
    const originError = await failure(fileOrigin.byId("all_docks"));
    expect(originError).toBeInstanceOf(SecurityError);
    expect(originError.message).toContain("Unsupported protocol");

    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const client = createClient({ baseUrl: base, fetch, maxRetries: 0 });
    const override = await failure(client.byId("dock_by_id", { path: { dockId: "1a8bce3@evil.example.test" } }));

    expect(override.message).not.toContain("evil.example.test");
    expect(override.message).toContain("Unsafe path parameter");
    expect(calls).toHaveLength(0);
  });

  it("refuses credentials embedded in the base URL", async () => {
    const client = createClient({ baseUrl: "https://user:placeholder@logistics.example.test" });
    const error = await failure(client.byId("all_docks"));
    expect(error.message).toBe("Credentials in base URL are not allowed");
  });
});

describe("redteam: path traversal", () => {
  const payloads = ["../secrets", "..\\secrets", "%2e%2e%2fsecrets", "%2E%2E/", "a%2Fb", "%252e%252e%252f"];

  it("refuses literal, encoded and double-encoded traversal in path parameters", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const client = createClient({ baseUrl: base, fetch, maxRetries: 0 });

    for (const payload of payloads) {
      const error = await failure(client.byId("warehouse_by_id", { path: { warehouseId: payload } }));
      expect(error).toBeInstanceOf(SecurityError);
    }
    expect(calls).toHaveLength(0);
  });

  it("refuses malformed percent-encoding instead of throwing a URIError", () => {
    expect(() => assertSafePathSegment("%E0%A4%A")).toThrow(SecurityError);
  });

  it("refuses traversal through the MCP path schema before any network call", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const client = createClient({ baseUrl: base, fetch });

    const error = await failure(callTool(client, "dock_by_id", { dockId: "../../etc/passwd" }));

    expect(error).toBeInstanceOf(Error);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: prototype pollution", () => {
  it("refuses __proto__ and constructor.prototype in JSON payloads", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const client = createClient({ baseUrl: base, fetch, maxRetries: 0 });
    const proto = JSON.parse('{"__proto__":{"polluted":true}}') as Record<string, unknown>;
    const ctor = JSON.parse('{"constructor":{"prototype":{"polluted":true}}}') as Record<string, unknown>;

    expect(
      (await failure(client.byId("create_update_holiday", { path: { holidayId: "1" }, body: proto }))).message,
    ).toContain("Forbidden payload key");
    expect(
      (await failure(client.byId("create_update_holiday", { path: { holidayId: "1" }, body: ctor }))).message,
    ).toContain("Forbidden payload key");
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it("refuses polluting query parameter names", async () => {
    const { fetch } = mockFetch(() => jsonResponse({}));
    const client = createClient({ baseUrl: base, fetch, maxRetries: 0 });
    const hostile = JSON.parse('{"__proto__":"x","page":"1","perPage":"1"}') as Record<string, string>;
    const query = hostile as unknown as QueryParams;

    const error = await failure(client.byId("list_shipping_policies", { query }));
    expect(error).toBeInstanceOf(SecurityError);
  });

  it("copies payloads into a clean object without inherited keys", () => {
    const hostile = JSON.parse('{"__proto__":{"polluted":true},"keep":1}') as Record<string, unknown>;
    const clean = safeRecord(hostile);

    expect(clean.keep).toBe(1);
    expect(Object.getPrototypeOf(clean)).toBe(Object.prototype);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  it("refuses CRLF in custom and auth headers", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const injected = createClient({
      baseUrl: base,
      fetch,
      appToken: "token-1\r\nX-Injected: 1",
      maxRetries: 0,
    });

    const error = await failure(injected.byId("all_docks"));

    expect(error).toBeInstanceOf(SecurityError);
    expect(error.message).not.toContain("token-1");
    expect(calls).toHaveLength(0);
  });

  it("refuses invalid header names and NUL bytes", () => {
    expect(() => assertSafeHeaderName("X-Bad Header")).toThrow(SecurityError);
    expect(() => assertSafeHeaderValue("value\u0000")).toThrow(SecurityError);
  });
});

describe("redteam: ReDoS, oversized payloads and deep nesting", () => {
  it("refuses deeply nested payloads without overflowing the stack", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const client = createClient({ baseUrl: base, fetch, maxRetries: 0 });
    let nested: Record<string, unknown> = {};
    for (let i = 0; i < 60; i += 1) nested = { child: nested };

    expect(() => assertBoundedPayload(nested)).toThrow("Payload nesting too deep");
    const error = await failure(client.byId("create_update_holiday", { path: { holidayId: "1" }, body: nested }));
    expect(error.message).toContain("Payload nesting too deep");
    expect(calls).toHaveLength(0);
  });

  it("refuses oversized strings and unbounded arrays", () => {
    expect(() => assertBoundedPayload("x".repeat(20_000))).toThrow("Payload string too long");
    expect(() => assertBoundedPayload(new Array(1000).fill("a"))).toThrow("Payload array too long");
  });

  it("rejects oversized MCP arguments at the schema boundary", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const client = createClient({ baseUrl: base, fetch });

    const error = await failure(callTool(client, "dock_by_id", { dockId: "a".repeat(600) }));

    expect(error).toBeInstanceOf(Error);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: auth token leakage and concurrent refresh", () => {
  it("never echoes the app token in an API error message", async () => {
    const token = "placeholder-token-value";
    const { fetch } = mockFetch(() =>
      new Response(JSON.stringify({ message: `Invalid credentials: ${token}` }), { status: 401 }),
    );
    const client = createClient({ baseUrl: base, fetch, appKey: "key-1", appToken: token, maxRetries: 0 });

    const error = await failure(client.byId("all_docks"));

    expect(error).toBeInstanceOf(ApiError);
    expect(error.message).not.toContain(token);
    expect(error.message).toContain("[redacted]");
  });

  it("redacts every known secret from arbitrary text", () => {
    const redacted = redactSecrets("leak token-abc and key-xyz here", ["token-abc", "key-xyz"]);
    expect(redacted).toBe("leak [redacted] and [redacted] here");
  });

  it("keeps concurrent refreshes isolated so no stale token is ever sent", async () => {
    let issued = 0;
    const seen: string[] = [];
    const { fetch, calls } = mockFetch((req) => {
      const presented = req.headers.get("X-VTEX-API-AppToken") ?? "";
      seen.push(presented);
      return presented.startsWith("token-") ? jsonResponse({ ok: true }) : new Response("{}", { status: 401 });
    });
    const client = new LogisticsClient({
      baseUrl: base,
      fetch,
      maxRetries: 0,
      appToken: async () => {
        issued += 1;
        const mine = issued;
        await new Promise((resolve) => setTimeout(resolve, 1));
        return `token-${mine}`;
      },
    });

    const results = await Promise.allSettled([client.byId("all_docks"), client.byId("all_docks"), client.byId("all_docks")]);

    expect(results.every((result) => result.status === "fulfilled")).toBe(true);
    expect(calls).toHaveLength(3);
    expect(new Set(seen).size).toBe(3);
    for (const value of seen) {
      expect(value).not.toContain("\r");
      expect(value).not.toContain("\n");
    }
  });
});

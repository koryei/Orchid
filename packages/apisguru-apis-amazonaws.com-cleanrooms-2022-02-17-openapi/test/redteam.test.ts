import { describe, expect, test } from "bun:test";
import {
  CleanRoomsClient,
  buildPath,
  createClient,
  resolveSameOrigin,
  withQuery,
  type JsonObject,
} from "../src/client";
import {
  FORBIDDEN_KEYS,
  assertSafeHeader,
  assertSafePathParam,
  assertSafeStructure,
  sanitizePayload,
} from "../src/security";
import { assertSafeInput, callTool, findTool } from "../src/mcp";

const BASE = "https://cleanrooms.us-east-1.amazonaws.com";
const MEMBERSHIP = "11111111-2222-3333-4444-555555555555";
const TABLE = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";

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
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function errorMessage(run: () => unknown): string {
  try {
    run();
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
  throw new Error("expected the hostile input to be refused");
}

describe("redteam: SSRF and origin override", () => {
  test("protocol-relative, backslash and control-character paths are refused", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/steal")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/steal")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/memberships\r\nHost: evil.example.com")).toThrow(
      /control characters/
    );
    expect(() => resolveSameOrigin(BASE, "https://evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/memberships")).toBe(`${BASE}/memberships`);
  });
});

describe("redteam: path traversal in path parameters", () => {
  test("dot segments and encoded dot segments are refused", () => {
    const hostile = ["../../admin", "..%2f..%2fadmin", "%2e%2e%2f%2e%2e%2fadmin", "%252e%252e/admin"];
    for (const value of hostile) {
      expect(() => buildPath("/collaborations/{collaborationIdentifier}", { collaborationIdentifier: value })).toThrow(
        /path traversal/
      );
      expect(() => assertSafePathParam("collaborationIdentifier", value)).toThrow(/path traversal/);
    }
  });

  test("encoded slashes, control characters and oversized values are refused", () => {
    expect(() => buildPath("/schemas/{name}", { name: "a\u0000b" })).toThrow(/control characters/);
    expect(() => buildPath("/schemas/{name}", { name: "x".repeat(5000) })).toThrow(/maximum length/);
    expect(() => buildPath("/schemas/{name}", { name: "safe name" })).not.toThrow();
    expect(buildPath("/schemas/{name}", { name: "a/b" })).toBe("/schemas/a%2Fb");
  });
});

describe("redteam: prototype pollution", () => {
  test("sanitizePayload strips __proto__, constructor and prototype at every level", () => {
    const hostile = JSON.parse(
      '{"name":"ok","__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}},"nested":{"prototype":{"polluted":true},"keep":1}}'
    ) as unknown;
    const clean = sanitizePayload(hostile) as Record<string, unknown>;
    expect(clean.name).toBe("ok");
    expect(Object.prototype.hasOwnProperty.call(clean, "__proto__")).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(clean, "constructor")).toBe(false);
    const nested = clean.nested as Record<string, unknown>;
    expect(Object.prototype.hasOwnProperty.call(nested, "prototype")).toBe(false);
    expect(nested.keep).toBe(1);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(FORBIDDEN_KEYS.has("__proto__")).toBe(true);
  });

  test("query parameters with prototype keys are dropped before the request", () => {
    const built = withQuery("/memberships", JSON.parse('{"__proto__":"x","maxResults":2}'));
    expect(built).toBe("/memberships?maxResults=2");
    expect(built).not.toContain("__proto__");
  });

  test("MCP input carrying a prototype key is refused before validation", () => {
    const hostile = JSON.parse('{"membershipIdentifier":"x","__proto__":{"admin":true}}') as unknown;
    expect(() => assertSafeInput(hostile)).toThrow(/prototype key/);
    expect(() => assertSafeInput([])).toThrow(/JSON object/);
  });

  test("the request body sent on the wire never contains prototype keys", async () => {
    const { fetch, calls } = mockFetch();
    const client = new CleanRoomsClient({ fetch });
    const body = JSON.parse('{"name":"orders","__proto__":{"admin":true}}') as JsonObject;
    await client.createConfiguredTable(body);
    const sent = JSON.parse(calls[0]?.body ?? "{}") as JsonObject;
    expect(sent.name).toBe("orders");
    expect(Object.prototype.hasOwnProperty.call(sent, "__proto__")).toBe(false);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("header values with CRLF or NUL are refused", async () => {
    const { fetch, calls } = mockFetch();
    const client = new CleanRoomsClient({ fetch });
    await expect(
      client.listMemberships(undefined, { headers: { "X-Trace": "a\r\nX-Evil: 1" } })
    ).rejects.toThrow(/control characters/);
    await expect(
      client.listMemberships(undefined, { headers: { "X-Trace": "a\u0000b" } })
    ).rejects.toThrow(/control characters/);
    expect(calls).toHaveLength(0);
  });

  test("header names are validated", () => {
    expect(() => assertSafeHeader("X-Evil\r\nHost", "v")).toThrow(/header name/);
    expect(() => assertSafeHeader("X-Ok", "v")).not.toThrow();
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("deeply nested payloads are refused before Zod runs", () => {
    let deep: unknown = "leaf";
    for (let index = 0; index < 40; index += 1) {
      deep = { child: deep };
    }
    expect(() => assertSafeStructure(deep)).toThrow(/nesting depth/);
    expect(() => assertSafeInput(deep)).toThrow(/nesting depth/);
  });

  test("wide payloads are refused once the node budget is exceeded", () => {
    const wide = { items: new Array(20_000).fill("x") };
    expect(() => assertSafeStructure(wide)).toThrow(/too many values/);
  });

  test("path placeholders are length-bounded so the UUID regex stays linear", () => {
    const tool = findTool("GetMembership");
    expect(tool).toBeDefined();
    const huge = "a".repeat(200_000);
    const started = Date.now();
    expect(tool?.inputSchema.safeParse({ membershipIdentifier: huge }).success).toBe(false);
    expect(Date.now() - started).toBeLessThan(1_000);
    expect(tool?.inputSchema.safeParse({ membershipIdentifier: MEMBERSHIP }).success).toBe(true);
  });

  test("control characters inside path placeholders are rejected by the schema", () => {
    const tool = findTool("GetSchema");
    expect(
      tool?.inputSchema.safeParse({
        collaborationIdentifier: "99999999-8888-7777-6666-555555555555",
        name: "orders\r\nX-Evil: 1",
      }).success
    ).toBe(false);
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("error messages never echo the session token or the request headers", async () => {
    const token = "SECRET-SESSION-TOKEN-VALUE";
    const fetchStub = (async (): Promise<Response> =>
      new Response(JSON.stringify({ message: "denied" }), {
        status: 403,
        headers: { "Content-Type": "application/json" },
      })) as unknown as typeof globalThis.fetch;
    const client = new CleanRoomsClient({
      fetch: fetchStub,
      headers: { "X-Amz-Security-Token": token },
      maxRetries: 0,
    });
    let caught: unknown;
    try {
      await client.getMembership(MEMBERSHIP);
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(Error);
    const message = caught instanceof Error ? caught.message : "";
    expect(message).not.toContain(token);
    expect(message).toContain("403");
  });

  test("concurrent calls each get their own recorded request and no shared mutable state", async () => {
    const calls: string[] = [];
    const fetchStub = (async (input: string | URL | Request): Promise<Response> => {
      calls.push(String(input));
      await new Promise((resolve) => setTimeout(resolve, 1));
      return new Response("{}", { status: 200 });
    }) as unknown as typeof globalThis.fetch;
    const client = new CleanRoomsClient({ fetch: fetchStub });
    await Promise.all([
      client.getMembership(MEMBERSHIP),
      client.getConfiguredTable(TABLE),
      client.getMembership(MEMBERSHIP),
    ]);
    expect(calls).toHaveLength(3);
    expect(new Set(calls).size).toBe(2);
  });

  test("a hostile tool input cannot reach the network through callTool", async () => {
    const { fetch, calls } = mockFetch();
    const client = new CleanRoomsClient({ fetch });
    await expect(
      callTool("GetMembership", { membershipIdentifier: "../../../etc/passwd" }, client)
    ).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });
});

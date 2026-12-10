/**
 * Hostile red-team exploit regression suite.
 *
 * Each block reproduces one attack class end-to-end against the public SDK
 * surface and asserts the defence holds:
 *
 * 1. SSRF / origin override
 * 2. Path traversal (`../`, `%2e%2e`, encoded slashes)
 * 3. Prototype pollution (`__proto__`, `constructor.prototype`)
 * 4. CRLF / header injection
 * 5. ReDoS, oversized payload and deep-nesting denial of service
 * 6. Auth token leakage and concurrent OAuth refresh races
 */
import { describe, expect, test } from "bun:test";
import { DirectoryApiError, DirectoryClient, buildUrl } from "../src/client";
import { HardenedDirectoryClient, singleFlightToken } from "../src/hardened";
import {
  MAX_PAYLOAD_STRING,
  assertSafeHeader,
  assertSafePathParam,
  encodePathValue,
  inspectPayload,
  redactSecrets,
  sanitizePayload,
} from "../src/security";
import { MCP_TOOLS } from "../src/mcp";
import { HARDENED_MCP_TOOLS, callHardenedMcpTool } from "../src/mcp_guard";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

function mockTransport(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const raw = init?.body;
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof raw === "string" ? raw : null,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

function jsonResponse(status: number, payload: unknown): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/** Reads a recorded header, normalising the absent case to an empty string. */
function headerOf(call: RecordedCall | undefined, name: string): string {
  return call?.headers.get(name) ?? "";
}

/** Reads a recorded request body, normalising the absent case to an empty object. */
function bodyOf(call: RecordedCall | undefined): Record<string, unknown> {
  return JSON.parse(call?.body ?? "{}") as Record<string, unknown>;
}

function nest(depth: number): unknown {
  let value: unknown = "leaf";
  for (let i = 0; i < depth; i++) {
    value = { child: value };
  }
  return value;
}

function elapsedMs(run: () => void): number {
  const start = performance.now();
  run();
  return performance.now() - start;
}

/** Resolves a template, treating a rejection as "no URL was produced". */
function tryBuildUrl(template: string): string | null {
  try {
    return buildUrl(BASE, template);
  } catch {
    return null;
  }
}

const BASE = "https://admin.googleapis.com";
const PATH = "/admin/directory/v1/{name}";

describe("1. SSRF / origin override", () => {
  test("rejects a base URL that smuggles credentials or an authority override", () => {
    const withCredentials = new URL(BASE);
    withCredentials.username = "user";
    withCredentials.password = "pass";

    expect(() => buildUrl("https://admin.googleapis.com@evil.example", "/admin/directory/v1/users")).toThrow();
    expect(() => buildUrl(withCredentials.toString(), "/admin/directory/v1/users")).toThrow();
    expect(() => buildUrl("https://evil.example/?next=admin.googleapis.com", "/admin/directory/v1/users")).toThrow();
    expect(() => buildUrl("https://evil.example/#fragment", "/admin/directory/v1/users")).toThrow();
    expect(() => buildUrl("file:///etc/passwd", "/admin/directory/v1/users")).toThrow();
    expect(() => buildUrl("gopher://internal:70", "/admin/directory/v1/users")).toThrow();
  });

  test("never leaves the configured origin for hostile path parameters", () => {
    for (const hostile of ["https:evil.example", "@evil.example", "evil.example:443"]) {
      expect(new URL(buildUrl(BASE, PATH, { name: hostile })).origin).toBe(BASE);
    }
    expect(() => buildUrl(BASE, PATH, { name: "//evil.example/x" })).toThrow();
    expect(() => buildUrl(BASE, PATH, { name: "a//evil.example" })).toThrow();
    expect(() => buildUrl(BASE, PATH, { name: "https:%2F%2Fevil.example" })).toThrow();
  });

  test("hostile path templates can never replace the origin", () => {
    for (const template of ["//evil.example/admin", "https://evil.example/admin", "/\\evil.example", "admin/../.."]) {
      const resolved = tryBuildUrl(template);
      if (resolved !== null) {
        const url = new URL(resolved);
        expect(url.origin).toBe(BASE);
        expect(url.host).toBe("admin.googleapis.com");
      }
    }
    expect(tryBuildUrl("https://evil.example/admin")).toBeNull();
  });

  test("HardenedDirectoryClient refuses an unsafe base URL at construction", () => {
    expect(() => new HardenedDirectoryClient({ baseUrl: "https://admin.googleapis.com@evil.example" })).toThrow();
    expect(() => new HardenedDirectoryClient({ baseUrl: "https://admin.googleapis.com?x=1" })).toThrow();
    expect(new HardenedDirectoryClient({ baseUrl: BASE }).baseUrl).toBe(BASE);
  });
});

describe("2. Path traversal", () => {
  test("rejects literal, encoded and double-encoded traversal segments", () => {
    const hostile = [
      "../etc/passwd",
      "..%2fetc",
      "%2e%2e/%2e%2e/etc",
      "%2E%2E",
      ".%2e",
      "%2e.",
      "a/..",
      "a/%2e%2e/b",
      "customers/%2e%2e/secrets",
      "..\\windows",
      "a%5c..%5cb",
      "a/%00/b",
      "a/%0d%0aSet-Cookie: x",
    ];
    for (const value of hostile) {
      expect(() => assertSafePathParam(value)).toThrow();
      expect(() => buildUrl(BASE, PATH, { name: value })).toThrow();
    }
  });

  test("keeps legitimate slash-embedded resource names working", () => {
    expect(buildUrl(BASE, PATH, { name: "customers/C01/printServers/ps1" })).toBe(
      `${BASE}/admin/directory/v1/customers/C01/printServers/ps1`
    );
    expect(encodePathValue("team@example.com")).toBe("team%40example.com");
  });

  test("rejects control characters and oversized path parameters", () => {
    expect(() => assertSafePathParam("a\r\nb")).toThrow();
    expect(() => assertSafePathParam("")).toThrow();
    expect(() => assertSafePathParam("a".repeat(4096))).toThrow();
  });
});

describe("3. Prototype pollution", () => {
  test("sanitizePayload strips __proto__, constructor and prototype keys", () => {
    const hostile = JSON.parse('{"__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}},"safe":1}');
    const clean = sanitizePayload(hostile) as Record<string, unknown>;
    expect(Object.keys(clean)).toEqual(["safe"]);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(Object.prototype.hasOwnProperty.call(Object.prototype, "polluted")).toBe(false);
  });

  test("inspectPayload flags prototype-polluting keys in untrusted arguments", () => {
    const hostile = JSON.parse('{"userKey":"u1","__proto__":{"isAdmin":true}}');
    expect(inspectPayload(hostile) ?? "").toContain("forbidden key");
    expect(inspectPayload({ constructor: { prototype: {} } }) ?? "").toContain("forbidden key");
    expect(inspectPayload({ userKey: "u1" })).toBeNull();
  });

  test("hardened MCP tools reject polluted arguments before Zod parses them", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = new DirectoryClient({ fetch, token: "t", maxRetries: 0 });
    const hostile = JSON.parse('{"userKey":"u1","__proto__":{"isAdmin":true}}');
    await expect(callHardenedMcpTool("users_get", hostile, client)).rejects.toThrow();
    expect(({} as Record<string, unknown>).isAdmin).toBeUndefined();
  });

  test("HardenedDirectoryClient strips polluting keys from the serialized body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { id: "g1" }));
    const client = new HardenedDirectoryClient({ fetch, token: "t", maxRetries: 0 });
    const hostile = JSON.parse('{"email":"team@example.com","__proto__":{"polluted":true}}');
    await client.groupsInsert(hostile);
    expect(Object.keys(bodyOf(calls[0]))).toEqual(["email"]);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("4. CRLF / header injection", () => {
  test("rejects CR, LF, NUL and malformed header names", () => {
    expect(() => assertSafeHeader("X-Test", "a\r\nX-Injected: 1")).toThrow();
    expect(() => assertSafeHeader("X-Test", "a\nb")).toThrow();
    expect(() => assertSafeHeader("X-Test", "a\0b")).toThrow();
    expect(() => assertSafeHeader("X Test", "value")).toThrow();
    expect(() => assertSafeHeader("X-Test:", "value")).toThrow();
    expect(() => assertSafeHeader("__proto__", "value")).toThrow();
    expect(assertSafeHeader("X-Test", "safe-value")).toBe("safe-value");
  });

  test("the transport refuses injected custom headers and bearer tokens", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const injectedHeader = new DirectoryClient({ fetch, headers: { "X-Test": "a\r\nX-Injected: 1" }, maxRetries: 0 });
    await expect(injectedHeader.usersGet("u1")).rejects.toThrow(/control characters/);

    const injectedToken = new DirectoryClient({ fetch, token: "abc\r\nX-Injected: 1", maxRetries: 0 });
    await expect(injectedToken.usersGet("u1")).rejects.toThrow(/control characters/);

    const hardened = new HardenedDirectoryClient({ fetch, token: "abc\r\nX-Injected: 1", maxRetries: 0 });
    await expect(hardened.usersGet("u1")).rejects.toThrow(/control characters/);
  });

  test("the default client still sends clean headers unchanged", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = new DirectoryClient({ fetch, token: "clean-token", headers: { "X-Test": "ok" }, maxRetries: 0 });
    await client.usersGet("u1");
    expect(headerOf(calls[0], "Authorization")).toBe("Bearer clean-token");
    expect(headerOf(calls[0], "X-Test")).toBe("ok");
  });
});

describe("5. ReDoS, oversized payload and deep nesting", () => {
  test("path, header and redaction handling stay linear on adversarial input", () => {
    const adversarial = `${"%2e".repeat(5000)}${"a/".repeat(5000)}`;
    const pathMs = elapsedMs(() => {
      expect(() => assertSafePathParam(adversarial)).toThrow();
    });
    const headerMs = elapsedMs(() => {
      expect(assertSafeHeader("X-Test", "a".repeat(100000)).length).toBe(100000);
    });
    const redactMs = elapsedMs(() => {
      redactSecrets(`${"Bearer a".repeat(5000)}${"?token=x&".repeat(5000)}`);
    });
    expect(pathMs).toBeLessThan(2000);
    expect(headerMs).toBeLessThan(2000);
    expect(redactMs).toBeLessThan(2000);
  });

  test("inspectPayload rejects oversized strings, huge arrays and deep nesting", () => {
    expect(inspectPayload("x".repeat(MAX_PAYLOAD_STRING + 1))).toBe("string value is too long");
    expect(inspectPayload(new Array(600).fill("x"))).toBe("array is too long");
    expect(inspectPayload(nest(40))).toBe("payload nesting is too deep");
    expect(inspectPayload(nest(4))).toBeNull();
  });

  test("sanitizePayload refuses payloads nested past the supported depth", () => {
    expect(() => sanitizePayload(nest(40))).toThrow(/nesting exceeds/);
    expect(sanitizePayload(nest(4))).toEqual(nest(4));
  });

  test("hardened MCP schemas reject denial-of-service payloads", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = new DirectoryClient({ fetch, token: "t", maxRetries: 0 });
    await expect(callHardenedMcpTool("users_patch", { userKey: "u1", body: nest(40) }, client)).rejects.toThrow();
    await expect(
      callHardenedMcpTool("users_patch", { userKey: "u1", body: { notes: "x".repeat(MAX_PAYLOAD_STRING + 1) } }, client)
    ).rejects.toThrow();
  });

  test("hardened MCP tools keep one-to-one endpoint parity with the base tools", () => {
    expect(HARDENED_MCP_TOOLS).toHaveLength(MCP_TOOLS.length);
    for (const [index, tool] of HARDENED_MCP_TOOLS.entries()) {
      expect(tool.method).toBe(MCP_TOOLS[index]?.method ?? "");
      expect(tool.path).toBe(MCP_TOOLS[index]?.path ?? "");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
  });
});

describe("6. Token leakage and OAuth refresh races", () => {
  test("redactSecrets removes bearer tokens and secret query values", () => {
    const message = "HTTP 401 for GET https://admin.googleapis.com/x?access_token=super-secret Bearer abc.def-ghi";
    const redacted = redactSecrets(message);
    expect(redacted).not.toContain("super-secret");
    expect(redacted).not.toContain("abc.def-ghi");
    expect(redacted).toContain("[redacted]");
  });

  test("hardened client error messages never leak the bearer token", async () => {
    const { fetch } = mockTransport(() => jsonResponse(401, { error: { message: "unauthorized" } }));
    const client = new HardenedDirectoryClient({ fetch, token: "top-secret-token", maxRetries: 0 });
    const err = await client
      .request("GET", "/admin/directory/v1/users", { query: { access_token: "top-secret-token" } })
      .catch((failure: unknown) => failure);
    expect(err instanceof DirectoryApiError).toBe(true);
    const apiError = err as DirectoryApiError;
    expect(apiError.status).toBe(401);
    expect(apiError.message).not.toContain("top-secret-token");
    expect(apiError.message).toContain("[redacted]");
  });

  test("singleFlightToken collapses concurrent refreshes into one call", async () => {
    let calls = 0;
    const refresh = singleFlightToken(async () => {
      calls += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `token-${calls}`;
    });
    const results = await Promise.all([refresh(), refresh(), refresh(), refresh()]);
    expect(calls).toBe(1);
    expect(new Set(results).size).toBe(1);
    await refresh();
    expect(calls).toBe(2);
  });

  test("concurrent requests through the hardened client perform a single refresh", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let refreshes = 0;
    const client = new HardenedDirectoryClient({
      fetch,
      maxRetries: 0,
      getToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return "shared-token";
      },
    });
    await Promise.all([
      client.usersGet("u1"),
      client.usersGet("u2"),
      client.groupsGet("g1"),
      client.customersGet("my_customer"),
    ]);
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(4);
    for (const call of calls) {
      expect(headerOf(call, "Authorization")).toBe("Bearer shared-token");
    }
  });
});

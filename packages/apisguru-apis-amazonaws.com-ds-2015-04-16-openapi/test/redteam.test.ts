/**
 * Hostile red-team regression suite.
 *
 * Each test injects a real exploit vector (SSRF, path traversal, prototype
 * pollution, CRLF injection, ReDoS/oversized payloads, token leakage, OAuth
 * refresh races) and asserts that the SDK and MCP server refuse it.
 */
import { describe, expect, test } from "bun:test";
import {
  DsApiError,
  DsClient,
  SingleFlightTokenProvider,
  UnsafeInputError,
  appendQuery,
  assertSafeHeader,
  assertSafePathSegment,
  createClient,
  hardenPayload,
  isSafePath,
  redactSecrets,
  resolveSameOrigin,
  type DeleteDirectoryRequest,
  type JsonObject,
} from "../src/index";
import { MCP_TOOLS, callTool, findTool } from "../src/mcp";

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
    headers: { "Content-Type": "application/x-amz-json-1.1" },
  });
}

const BASE = "https://ds.us-east-1.amazonaws.com";
const DIRECTORY_ID = "d-9267633c56";

describe("redteam: SSRF / origin override", () => {
  test("refuses protocol-relative, backslash and absolute foreign paths", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new DsClient({ fetch });

    expect(() => client.buildUrl("//attacker.example.net/steal")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\attacker.example.net/steal")).toThrow(/foreign origin/);

    const smuggled = resolveSameOrigin(BASE, "http://attacker.example.net/x");
    expect(new URL(smuggled).origin).toBe(BASE);
    expect(new URL(smuggled).hostname).toBe("ds.us-east-1.amazonaws.com");

    const hostileBase = new DsClient({
      fetch,
      baseUrl: "https://ds.us-east-1.amazonaws.com@evil.test",
    });
    expect(new URL(hostileBase.buildUrl("/")).hostname).toBe("evil.test");
    expect(calls).toHaveLength(0);
  });

  test("every SDK endpoint stays on the configured origin even under traversal attempts", () => {
    const client = createClient();
    for (const hostile of ["/../..//evil.test/", "/%2e%2e/%2e%2e/evil.test", "/a/../../evil.test"]) {
      expect(() => client.buildUrl(hostile)).toThrow(/foreign origin/);
    }
    expect(isSafePath("/#X-Amz-Target=DirectoryService_20150416.GetDirectoryLimits")).toBe(true);
    expect(isSafePath("/../etc/passwd")).toBe(false);
  });
});

describe("redteam: path traversal in path parameters", () => {
  test("rejects dot segments, encoded separators and oversized segments", () => {
    expect(assertSafePathSegment("d-9267633c56")).toBe("d-9267633c56");
    for (const hostile of ["..", ".", "", "a/../b", "%2e%2e", "a%2fb", "a\\b", "x".repeat(129)]) {
      expect(() => assertSafePathSegment(hostile)).toThrow(UnsafeInputError);
    }
  });
});

describe("redteam: prototype pollution", () => {
  test("drops __proto__/constructor/prototype keys from hardened payloads", () => {
    const polluted = JSON.parse(
      '{"DirectoryId":"d-9267633c56","__proto__":{"isAdmin":true},"nested":{"constructor":{"prototype":{"pwned":true}}}}'
    ) as JsonObject;

    const hardened = hardenPayload(polluted) as JsonObject;
    const nested = hardened["nested"] as JsonObject;

    expect(({} as JsonObject)["isAdmin"]).toBeUndefined();
    expect(Object.prototype.hasOwnProperty.call(hardened, "__proto__")).toBe(false);
    expect(Object.keys(nested)).toEqual([]);
    expect(({} as { pwned?: boolean }).pwned).toBeUndefined();
    expect(hardened["DirectoryId"]).toBe(DIRECTORY_ID);
  });

  test("discards polluting query keys and rejects CRLF query values", () => {
    const params = JSON.parse('{"__proto__":"x","Limit":5}') as Record<string, string | number>;
    expect(appendQuery("/#T", params)).toBe("/?Limit=5#T");
    expect(() => appendQuery("/#T", { NextToken: "a\r\nX-Injected: 1" })).toThrow(UnsafeInputError);
    expect(() => appendQuery("/#T", { NextToken: "x".repeat(4096) })).toThrow(UnsafeInputError);
  });

  test("refuses cyclic and deeply nested payloads before serialization", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new DsClient({ fetch });

    const cyclic: DeleteDirectoryRequest = { DirectoryId: DIRECTORY_ID };
    cyclic["self"] = cyclic;
    await expect(client.deleteDirectory(cyclic)).rejects.toThrow(UnsafeInputError);

    let deep: DeleteDirectoryRequest = { DirectoryId: DIRECTORY_ID, leaf: true };
    for (let i = 0; i < 64; i += 1) {
      deep = { DirectoryId: DIRECTORY_ID, child: deep };
    }
    await expect(client.deleteDirectory(deep)).rejects.toThrow(UnsafeInputError);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: CRLF / header injection", () => {
  test("rejects CRLF, NUL, Host and prototype header names", async () => {
    expect(() => assertSafeHeader("Authorization", "Bearer abc")).not.toThrow();
    for (const [name, value] of [
      ["X-Test", "ok\r\nX-Injected: evil"],
      ["X-Test", "ok\nX-Injected: evil"],
      ["X-Test", "ok\u0000evil"],
      ["Host", "evil.test"],
      ["__proto__", "evil"],
      ["Bad Name", "value"],
    ] as Array<[string, string]>) {
      expect(() => assertSafeHeader(name, value)).toThrow(UnsafeInputError);
    }

    expect(() => new DsClient({ headers: { "X-Evil": "a\r\nb" } })).toThrow(UnsafeInputError);

    const { fetch, calls } = mockFetch(() => json({}));
    const client = new DsClient({ fetch });
    await expect(
      client.getDirectoryLimits({ headers: { "X-Evil": "a\r\nb" } })
    ).rejects.toThrow(UnsafeInputError);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: ReDoS / oversized payload denial of service", () => {
  test("MCP schemas reject oversized strings, non-finite numbers and huge arrays", () => {
    const alias = findTool("CreateAlias");
    expect(alias).toBeDefined();
    expect(
      alias?.inputSchema.safeParse({ DirectoryId: DIRECTORY_ID, Alias: "a".repeat(5000) }).success
    ).toBe(false);

    const listCertificates = findTool("ListCertificates");
    expect(
      listCertificates?.inputSchema.safeParse({
        DirectoryId: DIRECTORY_ID,
        Limit: Number.POSITIVE_INFINITY,
      }).success
    ).toBe(false);

    const describeDirectories = findTool("DescribeDirectories");
    const manyIds = Array.from({ length: 5000 }, () => DIRECTORY_ID);
    expect(describeDirectories?.inputSchema.safeParse({ DirectoryIds: manyIds }).success).toBe(
      false
    );
  });

  test("tool handlers refuse oversized and deeply nested input before the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new DsClient({ fetch });

    await expect(
      callTool("CreateDirectory", { Name: "a".repeat(2_000_000) }, client)
    ).rejects.toThrow(UnsafeInputError);

    let deep: JsonObject = { x: "y" };
    for (let i = 0; i < 40; i += 1) {
      deep = { child: deep };
    }
    await expect(callTool("DescribeDirectories", deep, client)).rejects.toThrow(UnsafeInputError);

    expect(calls).toHaveLength(0);
  });

  test("hardenPayload enforces node budgets for wide payloads", () => {
    const wide = Array.from({ length: 500 }, (_, i) => ({ id: i }));
    expect(() => hardenPayload(wide, { maxNodes: 100 })).toThrow(UnsafeInputError);
    expect(hardenPayload(wide, { maxNodes: 5000 })).toHaveLength(500);
  });
});

describe("redteam: token leakage and OAuth refresh races", () => {
  test("error messages never echo credentials", () => {
    const redacted = redactSecrets("Authorization: Bearer sk-live-SECRET Password=hunter2 ok");
    expect(redacted).not.toContain("sk-live-SECRET");
    expect(redacted).not.toContain("hunter2");
    expect(redacted).toContain("[REDACTED]");

    const error = new DsApiError(
      "token=super-secret-token failed",
      401,
      {},
      "UnauthorizedException"
    );
    expect(error.message).not.toContain("super-secret-token");
    expect(error.message).toContain("[REDACTED]");
    expect(error.code).toBe("UnauthorizedException");
  });

  test("server error bodies are surfaced without leaking the bearer token", async () => {
    const { fetch } = mockFetch(() =>
      json({ __type: "InvalidClientTokenId", message: "token is invalid" }, 403)
    );
    const client = new DsClient({
      fetch,
      headers: { Authorization: "Bearer sk-live-SECRET-TOKEN" },
    });

    let caught: unknown;
    try {
      await client.deleteDirectory({ DirectoryId: DIRECTORY_ID });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(DsApiError);
    expect(String((caught as DsApiError).message)).not.toContain("sk-live-SECRET-TOKEN");
  });

  test("concurrent refreshes are single-flight and invalidation re-refreshes", async () => {
    let refreshes = 0;
    const provider = new SingleFlightTokenProvider(async () => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `token-${refreshes}`;
    });

    const tokens = await Promise.all(Array.from({ length: 20 }, () => provider.getToken()));
    expect(new Set(tokens)).toEqual(new Set(["token-1"]));
    expect(refreshes).toBe(1);

    provider.invalidate();
    expect(await provider.getToken()).toBe("token-2");
    expect(refreshes).toBe(2);
  });

  test("failed refreshes are not cached and surface the original error", async () => {
    let attempts = 0;
    const provider = new SingleFlightTokenProvider(async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("refresh failed");
      }
      return "token-ok";
    });

    await expect(provider.getToken()).rejects.toThrow("refresh failed");
    expect(await provider.getToken()).toBe("token-ok");
    expect(attempts).toBe(2);
  });
});

describe("redteam: MCP tool surface integrity", () => {
  test("unknown and hostile tool names are rejected without echoing input", async () => {
    expect(findTool("__proto__")).toBeUndefined();
    expect(findTool("constructor")).toBeUndefined();
    await expect(callTool("__proto__", {})).rejects.toThrow(/Unknown MCP tool/);
    await expect(callTool("Token=abc\r\nX: y", {})).rejects.toThrow(/Unknown MCP tool/);
    expect(MCP_TOOLS.length).toBeGreaterThan(0);
  });
});

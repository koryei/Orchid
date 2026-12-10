import { describe, expect, test } from "bun:test";
import {
  NetworkManagerApiError,
  NetworkManagerClient,
  createClient,
  fillPath,
  appendQuery,
  resolveSameOrigin,
} from "../src/client";
import { HardenedNetworkManagerClient, createSecureClient } from "../src/hardened";
import { findTool } from "../src/mcp";
import {
  InvalidInputError,
  MAX_JSON_DEPTH,
  PayloadLimitError,
  SingleFlightTokenCache,
  assertSafeHeader,
  assertSafePathValue,
  isPollutingKey,
  isSafePathValue,
  isWithinJsonLimits,
  redactSecrets,
  safeHeaders,
  sanitizeJson,
} from "../src/security";

const BASE = "https://networkmanager.us-east-1.amazonaws.com";
const GN = "global-network-0123456789abcdef0";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  responder: (call: Recorded) => Response | Promise<Response>
): { fetch: typeof globalThis.fetch; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const call: Recorded = {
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

describe("redteam: SSRF and origin override", () => {
  test("protocol-relative, backslash and absolute URLs cannot escape the origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//attacker.example.com/steal")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\attacker.example.com/steal")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\r\nHost: attacker.example.com")).toThrow(/control characters/);
    expect(resolveSameOrigin(BASE, "/global-networks")).toBe(`${BASE}/global-networks`);
  });

  test("host header override and credentialed base URLs are rejected", async () => {
    expect(() => assertSafeHeader("Host", "attacker.example.com")).toThrow(InvalidInputError);
    expect(() => assertSafeHeader("Transfer-Encoding", "chunked")).toThrow(InvalidInputError);
    expect(() =>
      createSecureClient({ baseUrl: "https://user:pass@networkmanager.us-east-1.amazonaws.com" })
    ).toThrow(/credentials/);
    expect(() => createSecureClient({ baseUrl: "file:///etc/passwd" })).toThrow(/protocol/);

    const { fetch, calls } = mockFetch(() => json({}));
    const client = createSecureClient({ fetch });
    await expect(
      client.getDevices(
        { path: { globalNetworkId: GN } },
        { headers: { Host: "attacker.example.com" } }
      )
    ).rejects.toBeInstanceOf(InvalidInputError);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: path traversal", () => {
  test("dot segments, percent-encoded dots and encoded slashes are refused", () => {
    for (const hostile of [
      "../secrets",
      "..",
      "%2e%2e/escape",
      "%252e%252e/escape",
      "..%2F..%2Fadmin",
      "a/../../etc/passwd",
      "..\\windows",
      "value\u0000tail",
      "x".repeat(9000),
    ]) {
      expect(isSafePathValue(hostile)).toBe(false);
    }
    expect(isSafePathValue(GN)).toBe(true);
    expect(() => fillPath("/attachments/{attachmentId}", { attachmentId: "../../admin" })).toThrow(
      /traversal|control|empty/
    );
    expect(() => assertSafePathValue("attachmentId", "%2e%2e")).toThrow(InvalidInputError);
    expect(fillPath("/attachments/{attachmentId}", { attachmentId: "attachment-0123abcd" })).toBe(
      "/attachments/attachment-0123abcd"
    );
  });

  test("a hostile path parameter never reaches fetch", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new NetworkManagerClient({ fetch });
    await expect(
      client.deleteAttachment({ path: { attachmentId: "../../resource-policy/arn:aws:iam::1:root" } })
    ).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: prototype pollution", () => {
  test("payload pollution keys are stripped and never touch Object.prototype", () => {
    const hostile = JSON.parse(
      '{"Description":"ok","__proto__":{"polluted":"yes"},"constructor":{"prototype":{"polluted":"yes"}}}'
    ) as Record<string, unknown>;
    const clean = sanitizeJson(hostile) as Record<string, unknown>;
    expect(clean.Description).toBe("ok");
    expect(Object.keys(clean)).toEqual(["Description"]);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(isPollutingKey("__proto__")).toBe(true);
    expect(isPollutingKey("constructor")).toBe(true);
    expect(isPollutingKey("description")).toBe(false);
  });

  test("query and MCP schemas reject polluting keys", () => {
    const hostileQuery = JSON.parse('{"__proto__":"x"}') as Record<string, string>;
    expect(() => appendQuery("/p", hostileQuery)).toThrow(InvalidInputError);

    const tool = findTool("GetDevices");
    expect(tool).toBeDefined();
    const parsed = tool?.inputSchema.safeParse({
      path: { globalNetworkId: GN },
      query: JSON.parse('{"__proto__":"evil"}'),
    });
    expect(parsed?.success).toBe(false);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("header names and values carrying CRLF are rejected", () => {
    expect(() => assertSafeHeader("X-Test", "value\r\nX-Injected: 1")).toThrow(InvalidInputError);
    expect(() => assertSafeHeader("X-Test", "value\nX-Injected: 1")).toThrow(InvalidInputError);
    expect(() => assertSafeHeader("X-Test", "value\u0000")).toThrow(InvalidInputError);
    expect(() => assertSafeHeader("Bad Name", "value")).toThrow(InvalidInputError);
    expect(() => assertSafeHeader("Connection", "close")).toThrow(InvalidInputError);
    expect(safeHeaders({ "X-Ok": "fine" })).toEqual({ "X-Ok": "fine" });
  });

  test("injected auth and query headers are refused before any request is made", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const secure = createSecureClient({ fetch });
    await expect(
      secure.describeGlobalNetworks({}, { headers: { Authorization: "Bearer abc\r\nX-Evil: 1" } })
    ).rejects.toBeInstanceOf(InvalidInputError);
    expect(calls).toHaveLength(0);

    const queryHostile = mockFetch(() => json({}));
    const queryClient = new NetworkManagerClient({ fetch: queryHostile.fetch });
    await expect(
      queryClient.getDevices({ path: { globalNetworkId: GN }, query: { siteId: "a\r\nX-Evil: 1" } })
    ).rejects.toBeInstanceOf(InvalidInputError);
    expect(queryHostile.calls).toHaveLength(0);
  });
});

describe("redteam: ReDoS and payload denial of service", () => {
  test("deeply nested JSON is rejected without exhausting the stack", () => {
    let deep: Record<string, unknown> = { leaf: true };
    for (let i = 0; i < MAX_JSON_DEPTH + 10; i += 1) {
      deep = { nested: deep };
    }
    expect(isWithinJsonLimits(deep)).toBe(false);
    expect(() => sanitizeJson(deep)).toThrow(PayloadLimitError);
    expect(isWithinJsonLimits({ a: { b: 1 } })).toBe(true);

    const tool = findTool("CreateGlobalNetwork");
    expect(tool?.inputSchema.safeParse({ body: deep }).success).toBe(false);
  });

  test("oversized values and arrays are rejected in linear time", () => {
    const huge = "a".repeat(9000);
    expect(
      findTool("GetDevices")?.inputSchema.safeParse({ path: { globalNetworkId: huge } }).success
    ).toBe(false);
    const wide = Array.from({ length: 5000 }, (_v, i) => `device-${i}`);
    expect(
      findTool("GetDevices")?.inputSchema.safeParse({
        path: { globalNetworkId: GN },
        query: { deviceIds: wide },
      }).success
    ).toBe(false);

    const started = Date.now();
    findTool("GetDevices")?.inputSchema.safeParse({ path: { globalNetworkId: "a".repeat(200000) } });
    expect(Date.now() - started).toBeLessThan(1000);
  });

  test("an oversized response body is rejected", async () => {
    const { fetch } = mockFetch(() => json({ Payload: "x".repeat(4096) }));
    const client = new HardenedNetworkManagerClient({ fetch, maxResponseBytes: 64 });
    await expect(client.listCoreNetworks()).rejects.toBeInstanceOf(PayloadLimitError);
  });
});

describe("redteam: auth token leakage and OAuth refresh race", () => {
  test("credentials are scrubbed from error messages and bodies", async () => {
    const { fetch } = mockFetch(() =>
      json(
        {
          __type: "AccessDeniedException",
          message: "bad token",
          SessionToken: "x-amz-security-token: SUPER_SECRET_SESSION",
        },
        403
      )
    );
    const client = new HardenedNetworkManagerClient({ fetch, maxRetries: 0 });
    let caught: unknown;
    try {
      await client.listCoreNetworks();
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(NetworkManagerApiError);
    const apiError = caught as NetworkManagerApiError;
    const serialized = JSON.stringify(apiError.body);
    expect(serialized).not.toContain("SUPER_SECRET_SESSION");
    expect(apiError.message).not.toContain("SUPER_SECRET_SESSION");
    expect(redactSecrets("Authorization: Bearer abcdef123456")).not.toContain("abcdef123456");
    expect(redactSecrets("key AKIAIOSFODNN7EXAMPLE here")).not.toContain("AKIAIOSFODNN7EXAMPLE");
  });

  test("concurrent token refreshes collapse into a single flight", async () => {
    let issued = 0;
    const cache = new SingleFlightTokenCache(async () => {
      issued += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `token-${issued}`;
    });
    const results = await Promise.all(Array.from({ length: 25 }, () => cache.get()));
    expect(new Set(results).size).toBe(1);
    expect(issued).toBe(1);
    expect(cache.refreshCount).toBe(1);

    cache.invalidate();
    expect(await cache.get()).toBe("token-2");
    expect(cache.refreshCount).toBe(2);
  });

  test("a failed refresh does not poison the cache", async () => {
    let attempt = 0;
    const cache = new SingleFlightTokenCache(async () => {
      attempt += 1;
      if (attempt === 1) {
        throw new Error("identity provider unavailable");
      }
      return "recovered";
    });
    await expect(cache.get()).rejects.toThrow(/unavailable/);
    expect(await cache.get()).toBe("recovered");
  });
});

import { describe, expect, test } from "bun:test";
import {
  PrivateNetworksClient,
  SecurityError,
  appendQuery,
  assertSafeJson,
  createTokenRefresher,
  fillPath,
  originOverrideReason,
  redactSecrets,
  resolveSameOrigin,
  sanitizeHeaders,
} from "../src/client";
import { PrivateNetworksApiError } from "../src/client";
import { callTool, findTool } from "../src/mcp";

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

const BASE = "https://private-networks.us-east-1.amazonaws.com";
const ARN = "arn:aws:private-networks:us-east-1:123456789012:network/8a1b2c3d";

describe("redteam: SSRF and origin override", () => {
  test("absolute, protocol-relative and backslash paths cannot retarget the origin", async () => {
    const { fetch, calls } = mockFetch();
    const client = new PrivateNetworksClient({ fetch });

    for (const hostile of [
      "//attacker.example.com/v1/networks",
      "https://attacker.example.com/v1/networks",
      "/\\attacker.example.com/v1/networks",
      "////attacker.example.com",
    ]) {
      await expect(client.getNetwork({ networkArn: hostile })).rejects.toBeInstanceOf(SecurityError);
    }
    expect(calls).toHaveLength(0);
    expect(originOverrideReason("//evil.example.com")).toBe("protocol-relative path");
    expect(originOverrideReason("/v1/networks/abc")).toBeNull();
    expect(() => resolveSameOrigin(BASE, "/ok/../..//attacker.example.com")).toThrow(
      /foreign origin/
    );
  });
});

describe("redteam: path traversal", () => {
  test("dot segments, encoded dots and encoded slashes are refused in path parameters", async () => {
    const { fetch, calls } = mockFetch();
    const client = new PrivateNetworksClient({ fetch });

    for (const hostile of [
      "../../v1/networks",
      "%2e%2e%2fv1%2fnetworks",
      "arn/..%2f..%2fadmin",
      "arn%2f..%2fadmin",
      "..%5cwindows",
    ]) {
      await expect(client.getOrder({ orderArn: hostile })).rejects.toBeInstanceOf(SecurityError);
    }
    expect(() => fillPath("/v1/networks/{networkArn}", { networkArn: "../admin" })).toThrow(
      /path traversal/
    );
    expect(calls).toHaveLength(0);
    expect(fillPath("/v1/networks/{networkArn}", { networkArn: ARN })).toBe(
      `/v1/networks/${encodeURIComponent(ARN)}`
    );
  });
});

describe("redteam: prototype pollution", () => {
  test("__proto__ and constructor.payload keys are refused and never pollute", async () => {
    const { fetch, calls } = mockFetch();
    const client = new PrivateNetworksClient({ fetch });
    const poisoning = JSON.parse('{"__proto__":{"polluted":true}}') as Record<string, unknown>;
    const nested = JSON.parse('{"constructor":{"prototype":{"polluted":true}}}') as Record<
      string,
      unknown
    >;

    expect(() => assertSafeJson(poisoning)).toThrow(/unsafe object key/);
    expect(() => assertSafeJson(nested)).toThrow(/unsafe object key/);
    await expect(
      client.createNetwork({
        networkName: "net-1",
        tags: poisoning as unknown as Record<string, string>,
      })
    ).rejects.toBeInstanceOf(SecurityError);
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();

    await expect(
      callTool("CreateNetwork", { networkName: "net-1", tags: poisoning as never }, client)
    ).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("header names and values with CRLF, NUL or prototype names are refused", () => {
    expect(() => sanitizeHeaders({ "X-Test": "ok\r\nX-Injected: 1" })).toThrow(/control characters/);
    expect(() => sanitizeHeaders({ "X-Test": "ok\u0000bad" })).toThrow(/control characters/);
    expect(() => sanitizeHeaders({ "Bad Name": "ok" })).toThrow(/invalid header name/);
    expect(() => sanitizeHeaders(JSON.parse('{"__proto__":"x"}') as Record<string, string>)).toThrow(
      /invalid header name/
    );
    expect(() => new PrivateNetworksClient({ headers: { "X-Token": "a\r\nX-Evil: 1" } })).toThrow(
      SecurityError
    );
    expect(() => appendQuery("/x", { startToken: "a\r\nb" })).toThrow(/control characters/);
    expect(() =>
      appendQuery("/x", JSON.parse('{"__proto__":"1"}') as unknown as Record<string, string>)
    ).toThrow(/unsafe query key/);
    expect(sanitizeHeaders({ "X-Trace": "abc-123" })).toEqual({ "X-Trace": "abc-123" });
  });

  test("a per-request header injection never reaches fetch", async () => {
    const { fetch, calls } = mockFetch();
    const client = new PrivateNetworksClient({ fetch });

    await expect(
      client.ping({}, { headers: { "X-Amz-Security-Token": "a\r\nX-Injected: yes" } })
    ).rejects.toBeInstanceOf(SecurityError);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("deep nesting and oversized payloads are refused", () => {
    const deep = JSON.parse(`${"[".repeat(200)}${"]".repeat(200)}`) as unknown;
    expect(() => assertSafeJson(deep)).toThrow(/nesting depth/);
    const wide = JSON.parse(JSON.stringify(new Array(30_000).fill(1))) as unknown;
    expect(() => assertSafeJson(wide)).toThrow(/maximum of/);
    expect(() => assertSafeJson({ a: { b: { c: 1 } } })).not.toThrow();
  });

  test("Zod MCP schemas stay bounded on pathological strings", () => {
    const schema = findTool("GetNetwork")?.inputSchema;
    const started = Date.now();
    expect(schema?.safeParse({ networkArn: "a".repeat(200_000) }).success).toBe(false);
    expect(schema?.safeParse({ networkArn: `${"a".repeat(2048)}\r\n` }).success).toBe(false);
    expect(schema?.safeParse({ networkArn: ARN }).success).toBe(true);
    expect(Date.now() - started).toBeLessThan(1000);
    expect(
      findTool("ListNetworks")?.inputSchema.safeParse({
        filters: { STATUS: new Array(500).fill("x") },
      }).success
    ).toBe(false);
  });
});

describe("redteam: credential leakage", () => {
  test("tokens are redacted from error messages, codes and refresh failures", async () => {
    const secret = "sk-live-SUPERSECRET123";
    expect(redactSecrets(`Authorization: Bearer ${secret}`)).not.toContain(secret);
    expect(redactSecrets(`token=${secret}&x=1`)).not.toContain(secret);
    expect(redactSecrets(`{"api_key":"${secret}"}`)).not.toContain(secret);

    const apiError = new PrivateNetworksApiError(
      `failed with Bearer ${secret}`,
      401,
      {},
      "Bearer leak"
    );
    expect(apiError.message).not.toContain(secret);

    const failing = createTokenRefresher(async () => {
      throw new Error(`refresh rejected for Bearer ${secret}`);
    });
    let caught: unknown;
    try {
      await failing.getToken();
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(SecurityError);
    expect((caught as Error).message).not.toContain(secret);
  });
});

describe("redteam: OAuth refresh race", () => {
  test("concurrent refreshes are coalesced into one in-flight request", async () => {
    let refreshes = 0;
    const refresher = createTokenRefresher(async () => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `token-${refreshes}`;
    });

    const tokens = await Promise.all(Array.from({ length: 16 }, () => refresher.getToken()));

    expect(refreshes).toBe(1);
    expect(new Set(tokens)).toEqual(new Set(["token-1"]));
    await refresher.getToken();
    expect(refreshes).toBe(1);
  });
});

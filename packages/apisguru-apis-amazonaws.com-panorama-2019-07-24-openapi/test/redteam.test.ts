import { describe, expect, test } from "bun:test";
import { PanoramaClient, createClient } from "../src/client";
import { assertSafeInput, callTool, findTool } from "../src/mcp";
import { TokenProvider, assertSafeHeaderPart, redactSecrets } from "../src/security";
import { encodePathParam, fillPath, resolveSameOrigin } from "../src/url";

const BASE = "https://panorama.us-east-1.amazonaws.com";
const SECRET = "tok_live_SUPERSECRET_1234567890";

interface RecordedCall {
  url: string;
  headers: Headers;
}

function mockFetch(): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    calls.push({ url, headers: new Headers(init?.headers) });
    return new Response("{}", { status: 200, headers: { "Content-Type": "application/json" } });
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("redteam: SSRF and origin override", () => {
  test("absolute, protocol-relative and backslash host overrides are refused", () => {
    const client = createClient();
    expect(() => client.buildUrl("https://evil.example.com/steal")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("//evil.example.com/steal")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\\\evil.example.com/steal")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/devices")).toBe(`${BASE}/devices`);
  });

  test("control characters cannot be normalised into a foreign origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//\t/evil.example.com")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/devices\r\nHost: evil.example.com")).toThrow(/foreign origin/);
  });

  test("a hostile path parameter never changes the request origin", async () => {
    const { fetch, calls } = mockFetch();
    const client = new PanoramaClient({ fetch });
    await client.describeNode("node-1");
    expect(new URL(calls[0]?.url ?? "").origin).toBe(BASE);
    expect(() => client.describeNode("@evil.example.com")).toThrow(/Unsafe path parameter/);
  });
});

describe("redteam: path traversal", () => {
  test("dot segments, encoded dots and backslashes are refused", () => {
    expect(() => encodePathParam("../../etc/passwd")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("..%2f..%2fadmin")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("%2e%2e/secret")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam(".%2E/secret")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("a\\b")).toThrow(/Unsafe path parameter/);
    expect(() => fillPath("/devices/{DeviceId}", { DeviceId: ".." })).toThrow(
      /Unsafe path parameter/
    );
  });

  test("a traversal attempt through the SDK never dispatches a request", async () => {
    const { fetch, calls } = mockFetch();
    const client = new PanoramaClient({ fetch });
    let error: Error | undefined;
    try {
      await client.describeDevice("../../nodes/n1");
    } catch (err) {
      error = err as Error;
    }
    expect(error?.message).toMatch(/Unsafe path parameter/);
    expect(calls).toHaveLength(0);
  });

  test("ordinary ids with slashes and dots stay usable", () => {
    expect(encodePathParam("package/abc_1-2")).toBe("package/abc_1-2");
    expect(encodePathParam("v1.0")).toBe("v1.0");
    expect(encodePathParam("a#b?c")).toBe("a%23b%3Fc");
  });
});

describe("redteam: prototype pollution", () => {
  test("JSON parsed __proto__ payloads are rejected before validation", () => {
    const payload = JSON.parse('{"__proto__":{"polluted":true}}') as unknown;
    expect(() => assertSafeInput(payload)).toThrow(/unsafe key/);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("constructor.prototype payloads are rejected by the MCP layer", async () => {
    const payload = JSON.parse('{"constructor":{"prototype":{"polluted":true}}}') as Record<
      string,
      unknown
    >;
    await expect(callTool("ListDevices", payload)).rejects.toThrow(/unsafe key/);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("header values containing CRLF are refused", () => {
    expect(() => assertSafeHeaderPart("X-Trace", "a\r\nX-Injected: 1")).toThrow(
      /unsafe value for header X-Trace/
    );
  });

  test("header names that are not RFC 7230 tokens are refused", () => {
    expect(() => assertSafeHeaderPart("X Bad: 1\r\n", "v")).toThrow(/unsafe header name/);
    expect(() => assertSafeHeaderPart("X-Good", "plain")).not.toThrow();
  });

  test("a client configured with an injected header never starts", () => {
    expect(() => new PanoramaClient({ headers: { Authorization: "a\r\nX-Evil: 1" } })).toThrow(
      /unsafe value for header Authorization/
    );
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("a pathological 100k-character id is rejected in linear time", () => {
    const tool = findTool("DeleteDevice");
    const hostile = "a".repeat(100_000) + "!";
    const started = Date.now();
    const result = tool?.inputSchema.safeParse({ DeviceId: hostile });
    expect(result?.success).toBe(false);
    expect(Date.now() - started).toBeLessThan(1000);
  });

  test("deeply nested and over-wide payloads are refused", () => {
    let deep: unknown = "leaf";
    for (let i = 0; i < 40; i += 1) {
      deep = { nested: deep };
    }
    expect(() => assertSafeInput(deep)).toThrow(/nesting too deep/);
    const wide = Array.from({ length: 5000 }, () => "x");
    expect(() => assertSafeInput(wide)).toThrow(/too many values/);
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("concurrent callers share exactly one refresh", async () => {
    let refreshes = 0;
    const provider = new TokenProvider({
      refresh: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return SECRET;
      },
    });
    const tokens = await Promise.all([provider.getToken(), provider.getToken(), provider.getToken()]);
    expect(refreshes).toBe(1);
    expect(tokens).toEqual([SECRET, SECRET, SECRET]);
  });

  test("credentials are redacted from messages before they escape", () => {
    const message = `denied for Bearer ${SECRET} and ?token=${SECRET}`;
    const safe = redactSecrets(message);
    expect(safe).not.toContain(SECRET);
    expect(safe).toContain("[redacted]");
  });

  test("MCP validation errors report field paths but never the submitted secret", async () => {
    let error: Error | undefined;
    try {
      await callTool("ListDevices", { NextToken: `${SECRET}${"x".repeat(5000)}` });
    } catch (err) {
      error = err as Error;
    }
    expect(error).toBeDefined();
    expect(error?.message).toContain("NextToken");
    expect(error?.message).not.toContain(SECRET);
  });

  test("transport errors never echo the authorization token", async () => {
    const failing = (async (): Promise<Response> => {
      throw new Error(`connect failed with Authorization: Bearer ${SECRET}`);
    }) as unknown as typeof globalThis.fetch;
    const client = new PanoramaClient({ fetch: failing, maxRetries: 0 });
    let error: Error | undefined;
    try {
      await client.listDevices();
    } catch (err) {
      error = err as Error;
    }
    expect(error).toBeDefined();
    expect(error?.message).not.toContain(SECRET);
    expect(error?.message).toContain("[redacted]");
  });
});

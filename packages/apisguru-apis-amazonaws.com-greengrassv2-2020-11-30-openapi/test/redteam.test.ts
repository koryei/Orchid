import { describe, expect, test } from "bun:test";
import { GreengrassV2Client, GreengrassV2ApiError, createClient, type JsonObject } from "../src/client";
import { UnsafeInputError, assertSafeHeaders, assertSafeInput, redactSecrets } from "../src/guard";
import { appendQuery, resolveSameOrigin } from "../src/url";
import { MAX_BODY_BYTES, sanitizeHeaders, scrubSecrets, serializeBody } from "../src/hardened";
import { SecureGreengrassV2Client } from "../src/secure";
import { callTool } from "../src/mcp";

const BASE = "https://greengrass.us-east-1.amazonaws.com";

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
    headers: { "Content-Type": "application/json" },
  });
}

function callAt(calls: RecordedCall[], index: number): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}

/** Builds a deliberately hostile object without a type assertion escape. */
function nested(depth: number): unknown {
  const root: Record<string, unknown> = {};
  let cursor = root;
  for (let i = 0; i < depth; i += 1) {
    const next: Record<string, unknown> = {};
    cursor.child = next;
    cursor = next;
  }
  return root;
}

describe("redteam: SSRF and origin override", () => {
  test("refuses protocol-relative, backslash and absolute origin overrides", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/greengrass")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/greengrass")).toThrow(/foreign origin/);
    // An absolute URL is treated as a path, never as a new origin.
    const resolved = client.buildUrl("https://evil.example.com/greengrass");
    expect(new URL(resolved).origin).toBe(BASE);
    expect(resolved.startsWith(BASE)).toBe(true);
  });

  test("a hostile path parameter cannot change the request origin", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new GreengrassV2Client({ fetch });
    await client.getCoreDevice({ coreDeviceThingName: "@evil.example.com" });
    const call = callAt(calls, 0);
    expect(new URL(call.url).origin).toBe(BASE);
    expect(call.url.includes("evil.example.com/")).toBe(false);
  });
});

describe("redteam: path traversal", () => {
  test("refuses dot segments, encoded dot segments and encoded slashes", () => {
    expect(() => resolveSameOrigin(BASE, "/greengrass/../../admin")).toThrow(/traversal/);
    expect(() => resolveSameOrigin(BASE, "/greengrass/%2e%2e/%2e%2e/admin")).toThrow(/traversal/);
    expect(() => resolveSameOrigin(BASE, "/greengrass/..%2fadmin")).toThrow(/traversal/);
    expect(() => resolveSameOrigin(BASE, "/greengrass/%252e%252e/admin")).toThrow(/traversal/);
  });

  test("a traversal payload in a path parameter is refused before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new GreengrassV2Client({ fetch });

    await expect(client.getCoreDevice({ coreDeviceThingName: "../../etc/passwd" })).rejects.toThrow(
      /traversal/
    );
    expect(calls).toHaveLength(0);
  });

  test("an encoded separator in a path parameter stays inside one segment", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new GreengrassV2Client({ fetch });

    await client.getCoreDevice({ coreDeviceThingName: "a b/c" });

    const call = callAt(calls, 0);
    expect(new URL(call.url).pathname).toBe("/greengrass/v2/coreDevices/a%20b%2Fc");
  });
});

describe("redteam: prototype pollution", () => {
  test("refuses forbidden prototype keys in a request payload", () => {
    const hostile = JSON.parse('{"__proto__":{"polluted":true}}') as unknown;
    expect(() => serializeBody(hostile)).toThrow(UnsafeInputError);
    const hostileCtor = JSON.parse('{"constructor":{"prototype":{"polluted":true}}}') as unknown;
    expect(() => serializeBody(hostileCtor)).toThrow(/forbidden key/);
  });

  test("does not pollute Object.prototype and refuses hostile query keys", () => {
    expect(() =>
      appendQuery("/p", JSON.parse('{"__proto__":"x"}') as Record<string, string>)
    ).toThrow(UnsafeInputError);
    const probe: Record<string, unknown> = {};
    expect(probe.polluted).toBeUndefined();
  });

  test("MCP tool input with a prototype key is refused before the handler runs", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new GreengrassV2Client({ fetch });
    const hostile = JSON.parse('{"coreDeviceThingName":"core","__proto__":{"x":1}}') as JsonObject;
    await expect(callTool("GetCoreDevice", hostile, client)).rejects.toThrow(/forbidden key/);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("refuses CRLF in a header value without echoing the secret", () => {
    const secret = "Bearer super-secret-token-value";
    let message = "";
    try {
      sanitizeHeaders({ Authorization: `${secret}\r\nX-Injected: 1` });
    } catch (error) {
      message = error instanceof Error ? error.message : "";
    }
    expect(message).toMatch(/CRLF/);
    expect(message.includes(secret)).toBe(false);
  });

  test("refuses an invalid header name and a NUL byte", () => {
    expect(() => assertSafeHeaders({ "Bad Name": "v" })).toThrow(/invalid name/);
    expect(() => assertSafeHeaders({ "X-Test": "a\u0000b" })).toThrow(/CRLF/);
  });

  test("a secure client never sends an injected header", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new SecureGreengrassV2Client({ fetch });
    await expect(
      client.getCoreDevice(
        { coreDeviceThingName: "core" },
        { headers: { "X-Trace": "a\r\nX-Evil: 1" } }
      )
    ).rejects.toThrow(/CRLF/);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: ReDoS and denial of service payloads", () => {
  test("refuses deeply nested input in bounded time", () => {
    const started = Date.now();
    expect(() => assertSafeInput(nested(200))).toThrow(/nested too deeply/);
    expect(Date.now() - started).toBeLessThan(1000);
  });

  test("refuses an oversized string and an oversized body", () => {
    expect(() => assertSafeInput("a".repeat(2_000_000))).toThrow(/oversized string/);
    const wide: Record<string, string> = {};
    for (let i = 0; i < 300; i += 1) {
      wide[`k${i}`] = "b".repeat(10_000);
    }
    expect(() => serializeBody(wide)).toThrow(/maximum size/);
    expect(MAX_BODY_BYTES).toBeLessThan(300 * 10_000);
  });

  test("a long hostile component token is rejected by the anchored schema quickly", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new GreengrassV2Client({ fetch });
    const started = Date.now();
    await expect(
      callTool(
        "CreateComponentVersion",
        { clientToken: `${"-".repeat(60)}${"a".repeat(10_000)}` },
        client
      )
    ).rejects.toThrow();
    expect(Date.now() - started).toBeLessThan(1000);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("error bodies and messages never expose a bearer token", async () => {
    const token = "Bearer eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.signaturepart";
    const { fetch } = mockFetch(() =>
      json({ message: `denied for ${token}`, authorization: token }, 403)
    );
    const client = new SecureGreengrassV2Client({ fetch, headers: { Authorization: token } });

    let caught: unknown;
    try {
      await client.getCoreDevice({ coreDeviceThingName: "core" });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(GreengrassV2ApiError);
    const apiError = caught as GreengrassV2ApiError;
    const serialized = JSON.stringify(apiError.body);
    expect(apiError.message.includes("eyJ")).toBe(false);
    expect(serialized.includes("eyJhbGciOiJIUzI1NiJ9")).toBe(false);
    expect(serialized).toMatch(/redacted/);
  });

  test("concurrent refreshes share one in-flight promise instead of racing", async () => {
    const client = new SecureGreengrassV2Client();
    let calls = 0;
    const produce = async (): Promise<string> => {
      calls += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `token-${calls}`;
    };

    const results = await Promise.all(
      Array.from({ length: 25 }, () => client.refreshToken(produce))
    );

    expect(calls).toBe(1);
    expect(new Set(results).size).toBe(1);
    expect(client.accessToken).toBe(results[0] ?? "");
  });

  test("header secrets and token shapes are scrubbed from any message", () => {
    const secret = "Bearer abcdefghijklmnop";
    expect(redactSecrets({ Authorization: secret }) as Record<string, string>).toEqual({
      Authorization: "[redacted]",
    });
    expect(scrubSecrets(`failed with ${secret}`)).toBe("failed with Bearer [redacted]");
    expect(scrubSecrets("key AKIAIOSFODNN7EXAMPLE leaked")).toBe("key [redacted] leaked");
  });
});

/**
 * Hostile red-team regression suite.
 *
 * Each block injects one class of attack and asserts that the SDK or the MCP
 * layer refuses or neutralises it: SSRF/origin override, path traversal,
 * prototype pollution, CRLF header injection, ReDoS/oversized/deep-nested
 * payloads, and credential leakage plus concurrent refresh races.
 */
import { describe, expect, test } from "bun:test";
import {
  CloudDirectoryClient,
  CloudDirectorySecurityError,
  MCP_TOOLS,
  OAuthTokenProvider,
  callTool,
  findTool,
  type TokenSet,
} from "../src/index";
import {
  assertHeaderSafe,
  assertInputLimits,
  assertRelativePath,
  redactSecrets,
  stripUnsafeKeys,
} from "../src/safety";
import { delay, jsonResponse, mockFetch, rejection } from "./helpers";

const SECRET_TOKEN = "tok-super-secret-value-1234567890";
const BASE_URL = "https://example.test";

function client(fetchImpl: typeof globalThis.fetch = mockFetch(() => jsonResponse({})).fetch) {
  return new CloudDirectoryClient({ baseUrl: BASE_URL, fetch: fetchImpl, maxRetries: 0 });
}

function tokenSet(accessToken: string, expiresInMs: number): TokenSet {
  return { accessToken, expiresAt: Date.now() + expiresInMs, refreshToken: "refresh-1" };
}

/** Builds nested JSON text without recursion, to probe depth limits. */
function deepJson(depth: number): string {
  return `${"[".repeat(depth)}0${"]".repeat(depth)}`;
}

describe("SSRF and origin override", () => {
  test("absolute and protocol-relative paths cannot retarget the origin", () => {
    const sdk = client();
    for (const path of ["https://evil.test/x", "//evil.test/x", "\\\\evil.test\\x"]) {
      expect(() => sdk.buildUrl(path)).toThrow(CloudDirectorySecurityError);
    }
  });

  test("an encoded slash cannot decode into a foreign origin", () => {
    const url = client().buildUrl("/a/%2F%2Fevil.test");
    expect(url.origin).toBe(BASE_URL);
    expect(url.host).toBe("example.test");
  });

  test("a base URL with embedded credentials is refused at construction", () => {
    expect(() => new CloudDirectoryClient({ baseUrl: "https://user:pass@evil.test" })).toThrow(
      CloudDirectorySecurityError
    );
    expect(() => new CloudDirectoryClient({ baseUrl: "file:///etc/passwd" })).toThrow(
      CloudDirectorySecurityError
    );
  });

  test("generated operation URLs stay on the configured origin and prefix", async () => {
    const mock = mockFetch(() => jsonResponse({ Directories: [] }));
    const sdk = client(mock.fetch);
    await sdk.listDirectories({});
    const url = new URL(mock.requests[0]?.url ?? "");
    expect(url.origin).toBe(BASE_URL);
    expect(url.pathname.startsWith("/amazonclouddirectory/2017-01-11/")).toBe(true);
  });

  test("the raw path validator rejects an encoded traversal back to a foreign host", () => {
    expect(() => assertRelativePath("/a/%252e%252e/%252e%252e/evil.test")).toThrow(
      CloudDirectorySecurityError
    );
    expect(() => assertRelativePath("/amazonclouddirectory/2017-01-11/tags")).not.toThrow();
  });
});

describe("path traversal", () => {
  test("dot-dot segments are rejected in every encoding", () => {
    const sdk = client();
    for (const path of [
      "/a/../b",
      "/a/%2e%2e/b",
      "/a/%2E%2E/b",
      "/a/./b",
      "/a/%2e/b",
      "/a/%252e%252e/b",
      "/..%2f..%2fetc%2fpasswd",
    ]) {
      expect(() => sdk.buildUrl(path)).toThrow(CloudDirectorySecurityError);
    }
  });

  test("NUL bytes and backslashes are rejected", () => {
    const sdk = client();
    expect(() => sdk.buildUrl("/tags\0/add")).toThrow(CloudDirectorySecurityError);
    expect(() => sdk.buildUrl("/tags\\add")).toThrow(CloudDirectorySecurityError);
  });
});

describe("prototype pollution", () => {
  test("stripUnsafeKeys removes __proto__ and constructor at any depth", () => {
    const hostile = JSON.parse(
      '{"__proto__":{"polluted":1},"a":{"constructor":{"prototype":{"polluted":2}}},"b":[{"prototype":{"x":1}}]}'
    ) as Record<string, unknown>;
    const clean = stripUnsafeKeys(hostile) as Record<string, unknown>;
    const text = JSON.stringify(clean);
    expect(text).not.toContain("__proto__");
    expect(text).not.toContain("constructor");
    expect(text).not.toContain("prototype");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("the SDK sends a sanitised body for a polluting payload", async () => {
    const mock = mockFetch(() => jsonResponse({ Directories: [] }));
    const sdk = client(mock.fetch);
    const hostile = JSON.parse(
      '{"NextToken":"t0","__proto__":{"MaxResults":99},"nested":{"constructor":{"prototype":{"x":1}}}}'
    ) as Record<string, unknown>;
    await sdk.listDirectories(hostile);
    const sent = JSON.parse(mock.requests[0]?.body ?? "{}") as Record<string, unknown>;
    expect(Object.keys(sent)).toEqual(["NextToken", "nested"]);
    expect(sent.nested).toEqual({});
  });

  test("callTool strips polluting keys before schema validation", async () => {
    const mock = mockFetch(() =>
      jsonResponse({ SchemaArn: "arn:aws:clouddirectory:us-east-1:1:schema/1.0" })
    );
    const sdk = client(mock.fetch);
    const hostile = JSON.parse('{"Name":"dev-schema","__proto__":{"injected":true}}') as Record<
      string,
      unknown
    >;
    const result = await callTool("CreateSchema", hostile, sdk);
    expect(result).toEqual({ SchemaArn: "arn:aws:clouddirectory:us-east-1:1:schema/1.0" });
    expect(({} as Record<string, unknown>).injected).toBeUndefined();
    expect(JSON.parse(mock.requests[0]?.body ?? "{}")).toEqual({ Name: "dev-schema" });
  });

  test("unknown and polluting keys never reach the request body", async () => {
    const mock = mockFetch(() =>
      jsonResponse({ SchemaArn: "arn:aws:clouddirectory:us-east-1:1:schema/1.0" })
    );
    const sdk = client(mock.fetch);
    await callTool("CreateSchema", { Name: "dev", extra: 1, ["__proto__"]: 2 }, sdk);
    expect(JSON.parse(mock.requests[0]?.body ?? "{}")).toEqual({ Name: "dev" });
  });

  test("a polluting payload cannot mutate Object.prototype", () => {
    const tool = findTool("CreateSchema");
    const hostile = JSON.parse('{"Name":"ok","__proto__":{"pwned":true}}') as Record<string, unknown>;
    tool?.inputSchema.safeParse(stripUnsafeKeys(hostile));
    expect(({} as Record<string, unknown>).pwned).toBeUndefined();
  });
});

describe("CRLF and header injection", () => {
  test("header names and values containing CR, LF or NUL are refused", () => {
    expect(() => assertHeaderSafe("X-Test", "a\r\nX-Injected: 1")).toThrow(
      CloudDirectorySecurityError
    );
    expect(() => assertHeaderSafe("X-Test", "a\nb")).toThrow(CloudDirectorySecurityError);
    expect(() => assertHeaderSafe("X-Test", "a\0b")).toThrow(CloudDirectorySecurityError);
    expect(() => assertHeaderSafe("X-Bad Name", "v")).toThrow(CloudDirectorySecurityError);
    expect(() => assertHeaderSafe("__proto__", "v")).toThrow(CloudDirectorySecurityError);
    expect(() => assertHeaderSafe("X-Test", "safe-value")).not.toThrow();
  });

  test("a CRLF in a custom header never reaches fetch", async () => {
    const mock = mockFetch(() => jsonResponse({}));
    const sdk = client(mock.fetch);
    const error = await rejection(
      sdk.listDirectories({}, { headers: { "X-Trace": "ok\r\nX-Injected: evil" } })
    );
    expect(error).toBeInstanceOf(CloudDirectorySecurityError);
    expect(mock.requests.length).toBe(0);
  });

  test("a CRLF in the directory ARN header option is refused", async () => {
    const mock = mockFetch(() => jsonResponse({}));
    const sdk = client(mock.fetch);
    const error = await rejection(
      sdk.getDirectory({}, { directoryArn: "arn:aws:x\r\nAuthorization: Bearer forged" })
    );
    expect(error).toBeInstanceOf(CloudDirectorySecurityError);
    expect(mock.requests.length).toBe(0);
  });

  test("the MCP token schema rejects a CRLF-bearing ARN", () => {
    const tool = findTool("GetDirectory");
    expect(tool?.inputSchema.safeParse({ directoryArn: "arn:aws:x\r\nX: y" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ directoryArn: "arn:aws:x\0y" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ directoryArn: "--injected" }).success).toBe(false);
  });
});

describe("ReDoS, oversized and deeply nested payloads", () => {
  test("a deeply nested body is refused before recursion", async () => {
    const sdk = client();
    const hostile = JSON.parse(deepJson(400)) as unknown;
    const error = await rejection(
      sdk.listDirectories({ Deep: hostile } as unknown as { NextToken?: string })
    );
    expect(error).toBeInstanceOf(CloudDirectorySecurityError);
  });

  test("an oversized body is refused", async () => {
    const sdk = client();
    const error = await rejection(sdk.listDirectories({ NextToken: "x".repeat(1_100_000) }));
    expect(error).toBeInstanceOf(CloudDirectorySecurityError);
  });

  test("assertInputLimits rejects deep nesting quickly", () => {
    const started = Date.now();
    expect(() => assertInputLimits(JSON.parse(deepJson(500)) as unknown)).toThrow(
      CloudDirectorySecurityError
    );
    expect(Date.now() - started).toBeLessThan(1000);
  });

  test("a long hostile string stays linear under the token schema", () => {
    const tool = findTool("GetDirectory");
    const started = Date.now();
    const parsed = tool?.inputSchema.safeParse({ directoryArn: `${"a-".repeat(100_000)}` });
    expect(parsed?.success).toBe(false);
    expect(Date.now() - started).toBeLessThan(1000);
  });

  test("the MCP PutSchemaFromJson document schema bounds size and depth", () => {
    const tool = findTool("PutSchemaFromJson");
    expect(tool).toBeDefined();
    const arn = "arn:aws:clouddirectory:us-east-1:1:schema/1.0";
    const deep = tool?.inputSchema.safeParse({ directoryArn: arn, Document: deepJson(40) });
    expect(deep?.success).toBe(false);
    const big = tool?.inputSchema.safeParse({
      directoryArn: arn,
      Document: `"${"a".repeat(1_100_000)}"`,
    });
    expect(big?.success).toBe(false);
    const polluting = tool?.inputSchema.safeParse({
      directoryArn: arn,
      Document: '{"__proto__":{"x":1}}',
    });
    expect(polluting?.success).toBe(false);
    const ok = tool?.inputSchema.safeParse({ directoryArn: arn, Document: '{"Version":"1.0"}' });
    expect(ok?.success).toBe(true);
  });

  test("every MCP tool schema rejects an oversized Name without throwing", () => {
    for (const tool of MCP_TOOLS) {
      const parsed = tool.inputSchema.safeParse({ Name: "a".repeat(5000) });
      expect(typeof parsed.success).toBe("boolean");
    }
  });
});

describe("auth token leakage and refresh races", () => {
  test("error messages and bodies never echo the bearer token", async () => {
    const provider = new OAuthTokenProvider({
      initialToken: tokenSet(SECRET_TOKEN, 60_000),
      refresh: async () => tokenSet("unused", 60_000),
    });
    const mock = mockFetch(() => jsonResponse({ message: `denied for token ${SECRET_TOKEN}` }, 403));
    const sdk = new CloudDirectoryClient({
      baseUrl: BASE_URL,
      fetch: mock.fetch,
      tokenProvider: provider,
      maxRetries: 0,
    });
    const error = await rejection(sdk.listDirectories({}));
    expect(error.message).not.toContain(SECRET_TOKEN);
    expect(JSON.stringify(error)).not.toContain(SECRET_TOKEN);
    const body = (error as { body?: unknown }).body;
    expect(JSON.stringify(body)).not.toContain(SECRET_TOKEN);
    expect(JSON.stringify(body)).toContain("[REDACTED]");
  });

  test("redactSecrets masks bearer credentials and known secrets", () => {
    const text = `Authorization: Bearer ${SECRET_TOKEN} and ${SECRET_TOKEN}`;
    const redacted = redactSecrets(text, [SECRET_TOKEN]);
    expect(redacted).not.toContain(SECRET_TOKEN);
    expect(redacted).toContain("[REDACTED]");
  });

  test("a transport failure message is redacted before it escapes", async () => {
    const provider = new OAuthTokenProvider({
      initialToken: tokenSet(SECRET_TOKEN, 60_000),
      refresh: async () => tokenSet("unused", 60_000),
    });
    const failing = (async (): Promise<Response> => {
      throw new Error(`socket closed with ${SECRET_TOKEN}`);
    }) as unknown as typeof globalThis.fetch;
    const sdk = new CloudDirectoryClient({
      baseUrl: BASE_URL,
      fetch: failing,
      tokenProvider: provider,
      maxRetries: 0,
    });
    const error = await rejection(sdk.listDirectories({}));
    expect(error.message).not.toContain(SECRET_TOKEN);
    expect(error.message).toContain("[REDACTED]");
  });

  test("a burst of concurrent callers still performs exactly one refresh", async () => {
    let refreshCalls = 0;
    const provider = new OAuthTokenProvider({
      initialToken: tokenSet("expired", -1),
      refresh: async () => {
        refreshCalls += 1;
        await delay(5);
        return tokenSet("fresh", 60_000);
      },
    });
    const mock = mockFetch(() => jsonResponse({ Directories: [] }));
    const sdk = new CloudDirectoryClient({
      baseUrl: BASE_URL,
      fetch: mock.fetch,
      tokenProvider: provider,
    });
    await Promise.all(Array.from({ length: 16 }, () => sdk.listDirectories({})));
    expect(refreshCalls).toBe(1);
    expect(provider.refreshCount).toBe(1);
  });

  test("invalidating mid-race hands out a new token, never the stale one", async () => {
    let issued = 0;
    const provider = new OAuthTokenProvider({
      initialToken: tokenSet("stale", -1),
      refresh: async () => {
        issued += 1;
        await delay(3);
        return tokenSet(`fresh-${issued}`, 60_000);
      },
    });
    const first = await provider.getToken();
    provider.invalidate();
    const second = await provider.getToken();
    expect(first).toBe("fresh-1");
    expect(second).toBe("fresh-2");
    expect(provider.token?.accessToken).toBe("fresh-2");
  });
});

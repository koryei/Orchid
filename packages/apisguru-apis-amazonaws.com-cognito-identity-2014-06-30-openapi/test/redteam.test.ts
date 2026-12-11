import { describe, expect, test } from "bun:test";
import {
  ApiError,
  CognitoIdentityClient,
  createClient,
  type FetchLike,
  type GetIdInput,
} from "../src/client";
import { createMcpServer } from "../src/mcp";
import {
  assertPublicHost,
  inspectInput,
  isPrivateHost,
  redactSecret,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizePayload,
} from "../src/guard";

const poolId = "us-east-1:0f0f0f0f-1111-2222-3333-444444444444";
const identityId = "us-east-1:aaaa1111-bbbb-2222-cccc-3333dddd4444";
const poolArn = "arn:aws:cognito-identity:us-east-1:123456789012:identitypool/us-east-1:0f0f";
const secretToken = "eyJhbGciOiJIUzI1NiJ9.super-secret-token";

interface Recorded {
  url: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(
  handler: (call: number, url: URL) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return handler(calls.length, url);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/x-amz-json-1.1" },
  });
}

function deep(value: unknown, depth: number): unknown {
  let node: unknown = value;
  for (let i = 0; i < depth; i += 1) {
    node = [node];
  }
  return node;
}

describe("SSRF and origin override", () => {
  test("blocks metadata, loopback, link-local and private base URLs", () => {
    const hostile = [
      "http://169.254.169.254/latest/meta-data",
      "http://localhost:8080",
      "http://127.0.0.1",
      "http://10.0.0.5",
      "http://192.168.1.10",
      "http://172.20.0.1",
      "http://[::1]:9000",
      "http://metadata.google.internal",
    ];
    for (const baseUrl of hostile) {
      expect(() => new CognitoIdentityClient({ baseUrl })).toThrow("SSRF");
    }
  });

  test("allows public hosts and an explicit private-host escape hatch", () => {
    const publicClient = new CognitoIdentityClient({
      baseUrl: "https://cognito-identity.us-east-1.amazonaws.com",
    });
    expect(publicClient.buildUrl("/#X-Amz-Target=AWSCognitoIdentityService.GetId").origin).toBe(
      "https://cognito-identity.us-east-1.amazonaws.com"
    );
    const localClient = new CognitoIdentityClient({
      baseUrl: "http://127.0.0.1:9000",
      allowPrivateHosts: true,
    });
    expect(localClient.buildUrl("/x").origin).toBe("http://127.0.0.1:9000");
  });

  test("classifies hosts without trusting suffix tricks", () => {
    expect(isPrivateHost("169.254.169.254")).toBe(true);
    expect(isPrivateHost("metadata.google.internal")).toBe(true);
    expect(isPrivateHost("fe80::1")).toBe(true);
    expect(isPrivateHost("cognito-identity.eu-west-1.amazonaws.com")).toBe(false);
    expect(() => assertPublicHost("127.0.0.1")).toThrow("SSRF");
    expect(() => assertPublicHost("172.20.0.1")).toThrow("SSRF");
    expect(() => assertPublicHost("172.32.0.1")).not.toThrow();
  });
});

describe("path traversal", () => {
  const client = createClient({ baseUrl: "https://cognito-identity.us-east-1.amazonaws.com" });

  test("rejects dot segments in plain, encoded and double-encoded form", () => {
    const attacks = [
      "/../../etc/passwd",
      "/%2e%2e/%2e%2e/secret",
      "/a/%2E%2E/b",
      "/..%2f..%2fetc",
      "/%252e%252e/x",
      "/..\\..\\windows",
    ];
    for (const attack of attacks) {
      expect(() => client.buildUrl(attack)).toThrow();
    }
    expect(client.buildUrl("/a/b").pathname).toBe("/a/b");
  });

  test("rejects CRLF, control characters and malformed encoding in paths", () => {
    expect(() => client.buildUrl("/x\r\nSet-Cookie: y")).toThrow("Control characters");
    expect(() => client.buildUrl("/%zz")).toThrow("percent-encoding");
    expect(() => client.buildUrl("/ok/../still-traversal")).toThrow("Path traversal");
  });
});

describe("prototype pollution", () => {
  test("strips __proto__ and constructor.prototype from the serialised body", async () => {
    const hostile = JSON.parse(
      '{"IdentityPoolId":"us-east-1:0f0f0f0f-1111-2222-3333-444444444444","__proto__":{"polluted":"yes"},"nested":{"constructor":{"prototype":{"polluted":"yes"}}}}'
    ) as unknown as GetIdInput;
    const { fetch, calls } = mockFetch(() => json({ IdentityId: identityId }));
    await createClient({ fetch }).getId(hostile);
    const body = calls[0]?.body ?? "";
    expect(body.includes("__proto__")).toBe(false);
    expect(body.includes("constructor")).toBe(false);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("sanitizePayload preserves data and drops unsafe keys", () => {
    const clean = sanitizePayload(
      JSON.parse('{"a":1,"__proto__":{"b":2},"list":[{"constructor":3,"keep":4}]}')
    );
    expect(clean).toEqual({ a: 1, list: [{ keep: 4 }] });
  });

  test("MCP schemas reject pollution keys inside maps", async () => {
    const server = createMcpServer(createClient({ fetch: mockFetch(() => json({})).fetch }));
    const hostileTags = JSON.parse(
      `{"ResourceArn":"${poolArn}","Tags":{"__proto__":"x","safe":"y"}}`
    );
    const tagsResult = await server.callTool("tag_resource", hostileTags);
    expect(tagsResult.isError).toBe(true);
    const hostileLogins = JSON.parse(
      `{"IdentityPoolId":"${poolId}","Logins":{"constructor":"token"}}`
    );
    const loginResult = await server.callTool("get_id", hostileLogins);
    expect(loginResult.isError).toBe(true);
  });
});

describe("header injection", () => {
  test("rejects CRLF and NUL in custom and auth header values", async () => {
    const { fetch } = mockFetch(() => json({}));
    const injected = createClient({ fetch, headers: { "X-Test": "a\r\nX-Evil: 1" } });
    await expect(injected.getId({ IdentityPoolId: poolId })).rejects.toThrow("CRLF");
    const nul = createClient({ fetch });
    expect(() => nul.setAuthToken(`Bearer${String.fromCharCode(0)}x`)).toThrow("CRLF");
    expect(() => sanitizeHeaderValue("a\u0000b")).toThrow("CRLF");
  });

  test("rejects header names that are not RFC 7230 tokens", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = createClient({ fetch, headers: { "X-Bad Header": "v" } });
    await expect(client.getId({ IdentityPoolId: poolId })).rejects.toThrow("Invalid header name");
    expect(() => sanitizeHeaderName("X\r\nInjected")).toThrow("Invalid header name");
    expect(sanitizeHeaderName("X-Amz-Target")).toBe("X-Amz-Target");
  });

  test("sets an Authorization header that cannot break out of its line", async () => {
    const { fetch, calls } = mockFetch(() => json({ IdentityId: identityId }));
    const client = createClient({ fetch });
    client.setAuthToken("token-value");
    await client.getId({ IdentityPoolId: poolId });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(() => client.setAuthToken("bad\r\nX-Evil: 1")).toThrow("CRLF");
  });
});

describe("ReDoS and denial of service", () => {
  test("refuses deeply nested and oversized MCP input before Zod runs", async () => {
    const server = createMcpServer(createClient({ fetch: mockFetch(() => json({})).fetch }));
    const deepResult = await server.callTool("get_id", deep(poolId, 40));
    expect(deepResult.isError).toBe(true);
    expect(deepResult.content[0]?.text).toContain("too deeply nested");
    const huge = "a".repeat(300_000);
    const bigResult = await server.callTool("describe_identity", { IdentityId: huge });
    expect(bigResult.isError).toBe(true);
  });

  test("large flat arrays are rejected with a bounded message", async () => {
    const server = createMcpServer(createClient({ fetch: mockFetch(() => json({})).fetch }));
    const ids = Array.from({ length: 5_000 }, () => identityId);
    const result = await server.callTool("delete_identities", { IdentityIdsToDelete: ids });
    expect(result.isError).toBe(true);
    expect((result.content[0]?.text ?? "").length).toBeLessThan(1_000);
  });

  test("inspectInput is iterative, cycle safe and reports depth", () => {
    const cyclic: Record<string, unknown> = { name: "x" };
    cyclic.self = cyclic;
    const stats = inspectInput(cyclic);
    expect(stats.depth).toBeLessThanOrEqual(2);
    expect(stats.unbounded).toBe(false);
    expect(inspectInput(deep("x", 5)).depth).toBe(5);
    expect(inspectInput({}, 1).unbounded).toBe(true);
  });
});

describe("auth token leakage", () => {
  test("error messages never contain the bearer token", async () => {
    const { fetch } = mockFetch(() => json({ message: `bad token ${secretToken}` }, 403));
    const client = createClient({ fetch, maxRetries: 0 });
    client.setAuthToken(secretToken);
    const error = await client.getId({ IdentityPoolId: poolId }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof Error) {
      expect(error.message.includes(secretToken)).toBe(false);
      expect(error.message).toContain("403");
    }
    expect(redactSecret(`leak ${secretToken} here`, secretToken)).toBe("leak [REDACTED] here");
  });

  test("MCP tool errors are redacted and never echo tokens", async () => {
    const { fetch } = mockFetch(() => json({ message: `denied for ${secretToken}` }, 403));
    const server = createMcpServer(createClient({ fetch, maxRetries: 0 }));
    const result = await server.callTool("get_id", { IdentityPoolId: poolId });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.includes(secretToken)).toBe(false);
  });
});

describe("concurrent OAuth refresh", () => {
  test("a burst of 401s coalesces into exactly one refresh call", async () => {
    let refreshes = 0;
    const { fetch } = mockFetch((call) =>
      call <= 3 ? json({ message: "expired" }, 401) : json({ IdentityId: identityId })
    );
    const client = createClient({ fetch, maxRetries: 2 });
    client.setAuthToken("stale");
    client.setRefreshCallback(async () => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `fresh-${refreshes}`;
    });
    const results = await Promise.all([
      client.getId({ IdentityPoolId: poolId }),
      client.getId({ IdentityPoolId: poolId }),
      client.getId({ IdentityPoolId: poolId }),
    ]);
    expect(results).toHaveLength(3);
    expect(refreshes).toBe(1);
    expect(client.authToken).toBe("fresh-1");
  });

  test("refresh failures surface as ApiError without leaking the stale token", async () => {
    const { fetch } = mockFetch(() => json({ message: "expired" }, 401));
    const client = createClient({ fetch, maxRetries: 0 });
    client.setAuthToken(secretToken);
    client.setRefreshCallback(async () => {
      throw new Error(`refresh failed for ${secretToken}`);
    });
    const error = await client.getId({ IdentityPoolId: poolId }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof Error) {
      expect(error.message.includes(secretToken)).toBe(false);
      expect(error.message).toContain("401");
    }
    await expect(createClient({ fetch }).refreshAuth()).rejects.toThrow("No refresh callback");
  });
});

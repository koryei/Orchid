/**
 * Hostile red-team regression suite.
 *
 * Each test injects one class of exploit (SSRF, path traversal, prototype
 * pollution, CRLF/header injection, schema denial-of-service, token leakage
 * and OAuth refresh races) and asserts the SDK/MCP surface refuses it.
 */
import { describe, expect, test } from "bun:test";
import {
  ManagementApiError,
  ManagementServiceClient,
  TokenProvider,
  createClient,
} from "../src/client";
import { boundedJsonProblem, redactSecrets } from "../src/security";
import { callTool, findTool } from "../src/mcp";

const BASE = "https://management-test.adyen.com/v3";

type Responder = () => Response | Promise<Response>;

function mockFetch(responder: Responder): { fetch: typeof globalThis.fetch; urls: string[] } {
  const urls: string[] = [];
  const impl = async (input: string | URL | Request): Promise<Response> => {
    urls.push(typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url);
    return responder();
  };
  return { fetch: impl as typeof globalThis.fetch, urls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

describe("red-team: SSRF and origin override", () => {
  test("rejects non-HTTP base URLs and embedded credentials", () => {
    expect(() => createClient({ baseUrl: "ftp://evil.example/v3" })).toThrow(/Unsupported base URL protocol/);
    expect(() => createClient({ baseUrl: "javascript:alert(1)" })).toThrow(/Unsupported base URL protocol/);
    expect(() => createClient({ baseUrl: "https://user:pass@evil.example/v3" })).toThrow(/must not embed credentials/);
    expect(() => createClient({ baseUrl: "not a url" })).toThrow(/Invalid base URL/);
  });

  test("refuses protocol-relative and absolute paths that would retarget the origin", () => {
    const client = createClient({ baseUrl: BASE });
    expect(() => client.buildUrl("//evil.example/steal")).toThrow(/unsafe endpoint path/);
    expect(() => client.buildUrl("https://evil.example/steal")).toThrow(/must start with/);
    expect(() => client.buildUrl("/me\\@evil.example")).toThrow(/unsafe endpoint path/);
    expect(client.buildUrl("/me")).toBe(`${BASE}/me`);
  });
});

describe("red-team: path traversal", () => {
  test("rejects dot-dot, encoded dot-dot and encoded slashes in path parameters", () => {
    const path = "/merchants/{merchantId}/stores/{storeId}";
    expect(() => ManagementServiceClient.fillPath(path, { merchantId: "../../admin", storeId: "S1" })).toThrow(
      /Unsafe path parameter/
    );
    expect(() => ManagementServiceClient.fillPath(path, { merchantId: "%2e%2e%2fadmin", storeId: "S1" })).toThrow(
      /Unsafe path parameter/
    );
    expect(() => ManagementServiceClient.fillPath(path, { merchantId: "..%5cadmin", storeId: "S1" })).toThrow(
      /Unsafe path parameter/
    );
    expect(() => ManagementServiceClient.fillPath(path, { merchantId: "M1", storeId: "a\u0000b" })).toThrow(
      /Unsafe path parameter/
    );
    expect(ManagementServiceClient.fillPath(path, { merchantId: "M1", storeId: "S/1" })).toBe("/merchants/M1/stores/S%2F1");
  });
});

describe("red-team: prototype pollution", () => {
  test("rejects __proto__, constructor and prototype keys in request bodies", async () => {
    const { fetch, urls } = mockFetch(() => json({ ok: true }));
    const client = new ManagementServiceClient({ fetch });
    const polluted = JSON.parse('{"__proto__":{"isAdmin":true}}') as Record<string, unknown>;
    await expect(client.call("POST", "/merchants", { body: polluted })).rejects.toThrow(/Forbidden object key/);
    await expect(client.call("POST", "/merchants", { body: { nested: { constructor: "x" } } })).rejects.toThrow(
      /Forbidden object key/
    );
    expect(urls).toHaveLength(0);
    expect(({} as Record<string, unknown>)["isAdmin"]).toBeUndefined();
  });

  test("MCP body schema rejects polluting keys before the handler runs", () => {
    const tool = findTool("post-merchants");
    expect(tool).toBeDefined();
    const polluted = JSON.parse('{"body":{"__proto__":{"admin":true}}}') as Record<string, unknown>;
    expect(tool?.inputSchema.safeParse(polluted).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ body: { legal: "value" } }).success).toBe(true);
  });
});

describe("red-team: CRLF and header injection", () => {
  test("rejects CRLF, control bytes and malformed header names", () => {
    expect(() => createClient({ apiKey: "key\r\nX-Injected: 1" })).toThrow(/Unsafe header value/);
    expect(() => createClient({ headers: { "X-Custom": "value\nSet-Cookie: evil=1" } })).toThrow(/Unsafe header value/);
    expect(() => createClient({ headers: { "X Bad Name": "value" } })).toThrow(/Unsafe header name/);
    expect(() => createClient({ headers: { "X-Good": "value" } })).not.toThrow();
  });

  test("rejects per-call header injection without issuing a request", async () => {
    const { fetch, urls } = mockFetch(() => json({ ok: true }));
    const client = new ManagementServiceClient({ fetch });
    await expect(client.call("GET", "/me", { headers: { Authorization: "Bearer a\r\nX-Evil: 1" } })).rejects.toThrow(
      /Unsafe header value/
    );
    await expect(client.call("GET", "/me", { headers: { "Bad Header": "x" } })).rejects.toThrow(/Unsafe header name/);
    expect(urls).toHaveLength(0);
  });
});

describe("red-team: schema denial of service", () => {
  test("rejects deeply nested JSON before it reaches the network", async () => {
    const { fetch, urls } = mockFetch(() => json({ ok: true }));
    const client = new ManagementServiceClient({ fetch });
    let deep: Record<string, unknown> = { leaf: true };
    for (let i = 0; i < 30; i += 1) {
      deep = { child: deep };
    }
    await expect(client.call("POST", "/merchants", { body: deep })).rejects.toThrow(/nesting too deep/);
    expect(urls).toHaveLength(0);
  });

  test("rejects oversized strings and node floods with bounded validation", () => {
    expect(boundedJsonProblem({ blob: "x".repeat(9000) })).toBe("JSON payload string too long");
    expect(boundedJsonProblem({ list: Array.from({ length: 3000 }, (_unused, i) => i) })).toBe(
      "JSON payload exceeds node budget"
    );
    expect(boundedJsonProblem({ ok: "small", nested: [1, 2, { three: true }] })).toBeNull();
    const tool = findTool("post-merchants");
    expect(tool?.inputSchema.safeParse({ body: { blob: "x".repeat(9000) } }).success).toBe(false);
  });

  test("rejects oversized and control-byte query values", () => {
    const client = createClient({ baseUrl: BASE });
    expect(() => client.buildUrl("/companies", { pageSize: "x".repeat(3000) })).toThrow(/Unsafe query parameter/);
    expect(() => client.buildUrl("/companies", { searchQuery: "a\r\nHost: evil" })).toThrow(/Unsafe query parameter/);
    expect(client.buildUrl("/companies", { pageSize: 5 })).toBe(`${BASE}/companies?pageSize=5`);
  });
});

describe("red-team: token leakage and refresh races", () => {
  test("redacts secrets from error messages", async () => {
    const apiKey = "super-secret-api-key-123456";
    const { fetch } = mockFetch(() => json({ message: "denied" }, 401));
    const client = new ManagementServiceClient({ fetch, apiKey });
    let caught: unknown;
    try {
      await client.call("GET", "/me");
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(ManagementApiError);
    const message = (caught as ManagementApiError).message;
    expect(message).not.toContain(apiKey);
    expect(message).toContain("HTTP 401");
    expect(redactSecrets(`Authorization: Bearer ${apiKey}`)).not.toContain(apiKey);
  });

  test("collapses concurrent OAuth refreshes into a single in-flight request", async () => {
    let refreshes = 0;
    const provider = new TokenProvider(async () => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `token-${refreshes}`;
    });
    const tokens = await Promise.all([provider.getToken(), provider.getToken(), provider.getToken(), provider.getToken()]);
    expect(refreshes).toBe(1);
    expect(new Set(tokens).size).toBe(1);
    provider.invalidate();
    const refreshed = await provider.getToken();
    expect(refreshes).toBe(2);
    expect(refreshed).toBe("token-2");
  });

  test("attaches the refreshed token to the request header", async () => {
    const seen: string[] = [];
    const impl = async (_input: string | URL | Request, init?: RequestInit): Promise<Response> => {
      seen.push(new Headers(init?.headers).get("Authorization") ?? "");
      return json({ ok: true });
    };
    const provider = new TokenProvider(async () => "bearer-abc");
    const client = new ManagementServiceClient({ fetch: impl as typeof globalThis.fetch, tokenProvider: provider });
    await client.call("GET", "/me");
    expect(seen).toEqual(["bearer-abc"]);
    expect(provider.header).toBe("Authorization");
  });

  test("MCP tool rejects traversal input before any network call", async () => {
    const { fetch, urls } = mockFetch(() => json({ ok: true }));
    const client = new ManagementServiceClient({ fetch });
    await expect(callTool("get-merchants-merchantId", { merchantId: "../../me" }, client)).rejects.toThrow();
    expect(urls).toHaveLength(0);
  });
});

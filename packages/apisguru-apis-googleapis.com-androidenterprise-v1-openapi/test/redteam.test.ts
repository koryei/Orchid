import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike, type QueryParams } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers) });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function nested(depth: number): Record<string, unknown> {
  let node: Record<string, unknown> = { leaf: true };
  for (let i = 0; i < depth; i += 1) {
    node = { child: node };
  }
  return node;
}

describe("red-team: SSRF and origin override", () => {
  test("rejects credential-bearing base URLs and never leaves the configured origin", () => {
    expect(() => new OrchidClient({ baseUrl: "https://user:pass@androidenterprise.googleapis.com" })).toThrow(
      "Base URL must not contain credentials"
    );
    const client = new OrchidClient({ baseUrl: "https://example.test" });
    const url = client.buildUrl("/androidenterprise/v1/enterprises", { next: "https://evil.test/steal" });
    expect(url.origin).toBe("https://example.test");
    expect(url.host).toBe("example.test");
    const absolute = client.buildUrl("https://evil.test/androidenterprise/v1/enterprises");
    expect(absolute.origin).toBe("https://example.test");
  });

  test("rejects protocol-relative and control-character paths before any network call", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.call("GET", "//evil.test/androidenterprise/v1/enterprises")).rejects.toThrow(
      "Path traversal blocked in request path"
    );
    await expect(client.call("GET", "/androidenterprise/v1/enterprises\r\nHost: evil.test")).rejects.toThrow(
      "Invalid control character in request path"
    );
    expect(calls).toHaveLength(0);
  });
});

describe("red-team: path traversal", () => {
  test("blocks dot-dot, encoded dot segments, backslashes, null bytes and oversized values", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const path = "/androidenterprise/v1/enterprises/{enterpriseId}";
    for (const hostile of ["../../admin", "..%2f..%2fadmin", "%2e%2e/admin", "..\\admin", "ent\u0000erprise"]) {
      await expect(client.call("GET", path, { pathParams: { enterpriseId: hostile } })).rejects.toThrow(
        /Path traversal blocked|Invalid control character/
      );
    }
    await expect(client.call("GET", path, { pathParams: { enterpriseId: "a".repeat(2048) } })).rejects.toThrow(
      "Path parameter too long: enterpriseId"
    );
    expect(calls).toHaveLength(0);
  });

  test("still encodes benign values containing slashes as a single segment", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "w1" }));
    const client = new OrchidClient({ fetch });
    await client.androidenterpriseWebappsGet("ent-1", "app/com.example.app");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/androidenterprise/v1/enterprises/ent-1/webApps/app%2Fcom.example.app");
    expect(url.pathname.split("/")).toHaveLength(7);
  });
});

describe("red-team: prototype pollution", () => {
  test("rejects __proto__ and constructor keys in bodies and query maps", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const hostileBody = JSON.parse('{"__proto__":{"polluted":true}}') as Record<string, unknown>;
    await expect(client.androidenterpriseStorelayoutpagesInsert("ent-1", hostileBody)).rejects.toThrow(
      "Forbidden JSON key: __proto__"
    );
    const hostileQuery = JSON.parse('{"constructor":"x"}') as QueryParams;
    await expect(client.androidenterpriseProductsList("ent-1", hostileQuery)).rejects.toThrow(
      "Forbidden query parameter name: constructor"
    );
    const probe: Record<string, unknown> = {};
    expect(probe.polluted).toBeUndefined();
    expect(calls).toHaveLength(0);
  });

  test("rejects cyclic bodies without hanging", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const cyclic: Record<string, unknown> = { name: "loop" };
    cyclic.self = cyclic;
    await expect(client.androidenterpriseUsersInsert("ent-1", cyclic)).rejects.toThrow(
      "JSON body contains a cyclic reference"
    );
  });
});

describe("red-team: CRLF and header injection", () => {
  test("rejects CRLF in header names, header values, bearer tokens and query values", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    await expect(
      new OrchidClient({ fetch, maxRetries: 0, headers: { "X-Evil\r\nInjected": "1" } }).androidenterpriseEnterprisesList()
    ).rejects.toThrow("Invalid header name");
    await expect(
      new OrchidClient({ fetch, maxRetries: 0, headers: { "X-Evil": "value\r\nInjected: 1" } }).androidenterpriseEnterprisesList()
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    await expect(
      new OrchidClient({ fetch, maxRetries: 0, accessToken: "token\r\nX-Injected: 1" }).androidenterpriseEnterprisesList()
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    await expect(
      new OrchidClient({ fetch, maxRetries: 0 }).androidenterpriseEnterprisesList({ domain: "a\r\nSet-Cookie: x=1" })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(calls).toHaveLength(0);
  });

  test("rejects oversized header values", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, maxRetries: 0, headers: { "X-Long": "a".repeat(9000) } });
    await expect(client.androidenterpriseEnterprisesList()).rejects.toThrow("Header value exceeds maximum length");
  });
});

describe("red-team: ReDoS and oversized payload denial of service", () => {
  test("rejects deeply nested, node-heavy and oversized request bodies", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const shallow = new OrchidClient({ fetch, maxRetries: 0, maxBodyDepth: 4 });
    await expect(shallow.androidenterpriseUsersInsert("ent-1", nested(12))).rejects.toThrow(
      "JSON body exceeds maximum nesting depth"
    );
    const small = new OrchidClient({ fetch, maxRetries: 0, maxBodyNodes: 5 });
    await expect(small.androidenterpriseUsersInsert("ent-1", { list: [1, 2, 3, 4, 5, 6, 7, 8] })).rejects.toThrow(
      "JSON body exceeds maximum node count"
    );
    const tiny = new OrchidClient({ fetch, maxRetries: 0, maxBodyBytes: 16 });
    await expect(tiny.androidenterpriseUsersInsert("ent-1", { blob: "x".repeat(64) })).rejects.toThrow(
      "JSON body exceeds maximum serialized size"
    );
    expect(calls).toHaveLength(0);
  });

  test("rejects oversized responses instead of buffering them", async () => {
    const { fetch } = mockFetch(() => new Response("x".repeat(200), { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0, maxBodyBytes: 32 });
    const error = await client.androidenterpriseEnterprisesList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Response body exceeds maximum size");
    }
  });

  test("MCP Zod schemas reject deep nesting, oversized strings and traversal in path parameters", () => {
    const enroll = MCP_TOOLS.find((tool) => tool.operationId === "androidenterprise.enterprises.enroll");
    const webapps = MCP_TOOLS.find(
      (tool) => tool.method === "GET" && tool.path.endsWith("/webApps/{webAppId}")
    );
    if (!enroll || !webapps) {
      throw new Error("expected MCP tools are missing");
    }
    expect(enroll.inputSchema.safeParse({ body: nested(40) }).success).toBe(false);
    expect(webapps.inputSchema.safeParse({ enterpriseId: "ent-1", webAppId: "../admin" }).success).toBe(false);
    expect(webapps.inputSchema.safeParse({ enterpriseId: "ent-1", webAppId: "a".repeat(4096) }).success).toBe(false);
    expect(enroll.inputSchema.safeParse({ query: { q: "a".repeat(4096) } }).success).toBe(false);
    expect(webapps.inputSchema.safeParse({ enterpriseId: "ent-1", webAppId: "w-1" }).success).toBe(true);
  });

  test("MCP schemas reject prototype pollution payloads", () => {
    const enroll = MCP_TOOLS.find((tool) => tool.operationId === "androidenterprise.enterprises.enroll");
    if (!enroll) {
      throw new Error("enroll tool missing");
    }
    const hostile = JSON.parse('{"__proto__":{"polluted":true}}') as Record<string, unknown>;
    expect(enroll.inputSchema.safeParse({ body: hostile }).success).toBe(false);
    const probe: Record<string, unknown> = {};
    expect(probe.polluted).toBeUndefined();
  });
});

describe("red-team: credential leakage and OAuth refresh races", () => {
  test("redacts bearer tokens and API keys from error bodies and messages", async () => {
    const secretToken = "supersecret-token-value";
    const secretKey = "supersecret-api-key";
    const { fetch } = mockFetch(() =>
      json({ message: `invalid ${secretToken}`, echo: `https://api/?key=${secretKey}` }, 401)
    );
    const client = new OrchidClient({ fetch, accessToken: secretToken, apiKey: secretKey, maxRetries: 0 });
    const error = await client.androidenterpriseEnterprisesList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message.includes(secretToken)).toBe(false);
      const serialized = JSON.stringify(error.body);
      expect(serialized.includes(secretToken)).toBe(false);
      expect(serialized.includes(secretKey)).toBe(false);
      expect(serialized.includes("[REDACTED]")).toBe(true);
    }
  });

  test("redacts tokens from transport failure messages", async () => {
    const secretToken = "transport-secret-token";
    const failing: FetchLike = async () => {
      throw new Error(`connect ECONNREFUSED while using ${secretToken}`);
    };
    const client = new OrchidClient({ fetch: failing, accessToken: secretToken, maxRetries: 0 });
    const error = await client.androidenterpriseEnterprisesList().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message.includes(secretToken)).toBe(false);
      expect(error.message.includes("[REDACTED]")).toBe(true);
    }
  });

  test("concurrent requests share one in-flight token refresh", async () => {
    let refreshes = 0;
    const provider = async (): Promise<string> => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return "fresh-token";
    };
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch, accessTokenProvider: provider });
    await Promise.all(Array.from({ length: 6 }, () => client.androidenterpriseEnterprisesList()));
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(6);
    expect(calls.every((call) => call.headers.get("Authorization") === "Bearer fresh-token")).toBe(true);
    await client.androidenterpriseEnterprisesList();
    expect(refreshes).toBe(1);
  });

  test("a failed refresh does not poison later requests", async () => {
    let attempts = 0;
    const provider = async (): Promise<string> => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("refresh failed");
      }
      return "recovered-token";
    };
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch, accessTokenProvider: provider, maxRetries: 0 });
    await expect(client.androidenterpriseEnterprisesList()).rejects.toThrow("refresh failed");
    await expect(client.androidenterpriseEnterprisesList()).resolves.toEqual({ ok: true });
    expect(attempts).toBe(2);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer recovered-token");
  });
});

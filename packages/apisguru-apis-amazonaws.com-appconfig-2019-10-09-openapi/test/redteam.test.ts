import { describe, expect, test } from "bun:test";
import {
  ApiError,
  AppConfigClient,
  assertPollutionFree,
  encodePathParam,
  redactDeep,
  redactSecrets,
  safeHeader,
  safeHeaderName,
  serializeBody,
  type FetchLike,
  type JsonValue,
} from "../src/client";
import { createMcpServer } from "../src/mcp";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    });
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

const app = { Id: "abc1234", Name: "Example-Application" };

describe("red-team: SSRF / origin override", () => {
  test("path parameters cannot retarget the request origin", () => {
    const client = new AppConfigClient({ fetch: mockFetch(() => json(app)).fetch });
    const payloads = [
      "https://evil.example",
      "//evil.example",
      "\\\\evil.example",
      "@evil.example",
      "abc1234#@evil.example",
      "abc1234?.evil.example",
    ];
    for (const payload of payloads) {
      const url = client.buildUrl("/applications/{ApplicationId}", { ApplicationId: payload });
      expect(url.origin).toBe("https://appconfig.us-east-1.amazonaws.com");
      expect(url.host).toBe("appconfig.us-east-1.amazonaws.com");
      expect(url.pathname.startsWith("/applications/")).toBe(true);
      expect(url.search).toBe("");
      expect(url.hash).toBe("");
    }
  });

  test("base URLs with embedded credentials or non-HTTP protocols are rejected", () => {
    expect(() =>
      new AppConfigClient({ baseUrl: "https://user:pass@evil.example" }).buildUrl("/applications")
    ).toThrow("Embedded credentials in base URL are not allowed");
    expect(() =>
      new AppConfigClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/applications")
    ).toThrow("Unsupported protocol");
    expect(() =>
      new AppConfigClient({ baseUrl: "javascript:alert(1)" }).buildUrl("/applications")
    ).toThrow("Unsupported protocol");
  });

  test("a base path prefix is preserved and cannot be escaped", () => {
    const client = new AppConfigClient({ baseUrl: "https://example.test/api" });
    const url = client.buildUrl("/applications/{ApplicationId}", { ApplicationId: "abc1234" });
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/applications/abc1234");
    expect(() =>
      client.buildUrl("/applications/{ApplicationId}", { ApplicationId: "../../admin" })
    ).toThrow("Path traversal blocked");
  });
});

describe("red-team: path traversal", () => {
  test("dot segments are rejected in every encoding", () => {
    const payloads = ["..", ".", "%2e%2e", "%2E.", ".%2e", "..%2f", "a/..", "a\\..", "%2e%2e%2fetc"];
    for (const payload of payloads) {
      expect(() => encodePathParam("ApplicationId", payload)).toThrow("Path traversal blocked");
    }
  });

  test("encoded slashes and double-encoding stay inert literals", () => {
    const encoded = encodePathParam("ApplicationId", "a%2fb%252fc");
    expect(encoded).toBe("a%252fb%25252fc");
    expect(decodeURIComponent(encoded).split("/")).toHaveLength(1);
  });

  test("control characters and oversized path parameters are rejected", () => {
    expect(() => encodePathParam("ApplicationId", "abc\r\nX-Injected: 1")).toThrow(
      "Invalid control character"
    );
    expect(() => encodePathParam("ApplicationId", "a".repeat(2_049))).toThrow(
      "Path parameter too long"
    );
  });
});

describe("red-team: prototype pollution", () => {
  test("dangerous keys are rejected at any depth", () => {
    expect(() => assertPollutionFree(JSON.parse('{"a":{"__proto__":{"polluted":true}}}'))).toThrow(
      "Prototype pollution key blocked: __proto__"
    );
    expect(() => assertPollutionFree({ constructor: { prototype: { x: 1 } } })).toThrow(
      "Prototype pollution key blocked: constructor"
    );
    expect(() => serializeBody(JSON.parse('{"nested":[{"prototype":1}]}') as JsonValue)).toThrow(
      "Prototype pollution key blocked: prototype"
    );
    expect(({} as { polluted?: boolean }).polluted).toBeUndefined();
  });

  test("legitimate bodies still serialize", () => {
    expect(serializeBody({ Name: "Example-Application", Tags: { env: "prod" } })).toBe(
      '{"Name":"Example-Application","Tags":{"env":"prod"}}'
    );
  });

  test("the MCP schema rejects __proto__ in bodies and unknown query keys", async () => {
    const { fetch, calls } = mockFetch(() => json(app));
    const server = createMcpServer(new AppConfigClient({ fetch }));
    const polluted = await server.callTool("create_application", {
      body: JSON.parse('{"__proto__":{"admin":true}}'),
    });
    expect(polluted.isError).toBe(true);
    expect(polluted.content[0]?.text).toContain("forbidden key: __proto__");
    const pollutedQuery = await server.callTool(
      "list_applications",
      JSON.parse('{"__proto__":{"max_results":1}}')
    );
    expect(pollutedQuery.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("oversized and deeply nested payloads are rejected instead of exploding", async () => {
    const { fetch, calls } = mockFetch(() => json(app));
    const server = createMcpServer(new AppConfigClient({ fetch }));
    let deep: Record<string, unknown> = { leaf: true };
    for (let i = 0; i < 64; i += 1) {
      deep = { nested: deep };
    }
    const nested = await server.callTool("create_application", { body: deep });
    expect(nested.isError).toBe(true);
    expect(nested.content[0]?.text).toContain("nested too deeply");
    const huge: Record<string, number> = {};
    for (let i = 0; i < 300; i += 1) {
      huge[`key${i}`] = i;
    }
    const wide = await server.callTool("create_application", { body: huge });
    expect(wide.isError).toBe(true);
    expect(wide.content[0]?.text).toContain("at most 256 top-level keys");
    expect(calls).toHaveLength(0);
  });

  test("ReDoS-shaped input is bounded by max lengths, not catastrophic backtracking", () => {
    const client = new AppConfigClient({ fetch: mockFetch(() => json(app)).fetch });
    const hostile = `${"a".repeat(500)}${"!".repeat(500)}`;
    const started = Date.now();
    const url = client.buildUrl("/applications/{ApplicationId}", { ApplicationId: hostile });
    expect(Date.now() - started).toBeLessThan(250);
    expect(url.searchParams.toString()).toBe("");
    expect(() =>
      client.buildUrl("/applications", {}, { next_token: "x".repeat(8_193) })
    ).toThrow("Query parameter too long");
    expect(() =>
      client.buildUrl("/applications", {}, { next_token: "a\r\nb" })
    ).toThrow("Invalid control character in query parameter");
  });
});

describe("red-team: CRLF / header injection", () => {
  test("header values and names are validated", async () => {
    expect(() => safeHeader("ok")).not.toThrow();
    expect(() => safeHeader("a\r\nSet-Cookie: x=1")).toThrow("Invalid CRLF sequence");
    expect(() => safeHeader("a\u0000b")).toThrow("Invalid CRLF sequence");
    expect(() => safeHeaderName("X-Evil\r\nHost")).toThrow("Invalid header name");
    const { fetch, calls } = mockFetch(() => json(app));
    const client = new AppConfigClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.getApplication({ ApplicationId: app.Id })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
    expect(calls).toHaveLength(0);
  });

  test("per-call headers cannot override through injected names", async () => {
    const { fetch } = mockFetch(() => json(app));
    const client = new AppConfigClient({ fetch });
    await expect(
      client.getApplication({ ApplicationId: app.Id }, { headers: { "X-Bad\nHost": "evil" } })
    ).rejects.toThrow("Invalid header name");
  });
});

describe("red-team: auth leakage and refresh races", () => {
  test("credentials are redacted from error bodies and messages", async () => {
    const { fetch } = mockFetch(() =>
      json(
        {
          message: "token expired: Bearer eyJhbGciOiJIUzI1NiJ9.payload.sig",
          AccessToken: "super-secret-token",
          nested: { client_secret: "shhh", ok: 1 },
        },
        403
      )
    );
    const client = new AppConfigClient({ fetch, maxRetries: 0 });
    const error = await client.getApplication({ ApplicationId: app.Id }).catch(
      (err: unknown) => err
    );
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      const serialized = JSON.stringify(error.body);
      expect(serialized).not.toContain("super-secret-token");
      expect(serialized).not.toContain("shhh");
      expect(serialized).toContain("[REDACTED]");
      expect(serialized).toContain('"ok":1');
      expect(error.message).not.toContain("eyJhbGciOiJIUzI1NiJ9");
    }
  });

  test("redactSecrets covers bearer tokens, AWS keys and key/value pairs", () => {
    const text = redactSecrets(
      "Authorization: Bearer abc.def.ghi AKIAABCDEFGHIJKLMNOP token=tok-abc api_key: key-xyz"
    );
    expect(text).not.toContain("abc.def.ghi");
    expect(text).not.toContain("AKIAABCDEFGHIJKLMNOP");
    expect(text).not.toContain("tok-abc");
    expect(text).not.toContain("key-xyz");
    expect(text).toContain("[REDACTED]");
    expect(redactDeep({ AccessToken: "opaque-value" })).toEqual({ AccessToken: "[REDACTED]" });
    expect(redactDeep(["token=opaque-value"])).toEqual(["token=[REDACTED]"]);
    const cyclic: Record<string, unknown> = { name: "x" };
    cyclic.self = cyclic;
    expect(JSON.stringify(redactDeep(cyclic))).toContain("[REDACTED]");
  });

  test("concurrent 401s collapse into exactly one token refresh", async () => {
    let token = "expired-token";
    let refreshes = 0;
    const { fetch, calls } = mockFetch((_url, init) => {
      const auth = new Headers(init?.headers).get("Authorization");
      if (auth === "Bearer expired-token") {
        return json({ message: "expired" }, 401);
      }
      return json(app);
    });
    const client = new AppConfigClient({
      fetch,
      maxRetries: 0,
      tokenProvider: () => token,
      tokenRefresher: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        token = "fresh-token";
      },
    });
    const results = await Promise.all([
      client.getApplication({ ApplicationId: app.Id }),
      client.getApplication({ ApplicationId: app.Id }),
      client.getApplication({ ApplicationId: app.Id }),
    ]);
    expect(results).toEqual([app, app, app]);
    expect(refreshes).toBe(1);
    expect(calls.length).toBe(6);
    expect(calls.at(-1)?.headers.get("Authorization")).toBe("Bearer fresh-token");
  });

  test("tokens with CRLF are rejected before any request is sent", async () => {
    const { fetch, calls } = mockFetch(() => json(app));
    const client = new AppConfigClient({
      fetch,
      tokenProvider: () => "abc\r\nX-Injected: 1",
    });
    await expect(client.listApplications()).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });
});

import { describe, expect, test } from "bun:test";
import { MesheryApiError, MesheryClient } from "../src/client";
import {
  HardenedMesheryClient,
  TokenStore,
  callHardenedTool,
  sanitizeBody,
  sanitizeQuery,
} from "../src/hardened";
import {
  assertSafeHeaderName,
  assertSafeHeaderValue,
  assertSafePathSegment,
  MAX_DEPTH,
  payloadProblem,
  redactSecret,
} from "../src/security";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

function mockTransport(status = 200, payload: unknown = {}): {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
} {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
    });
    return new Response(JSON.stringify(payload), {
      status,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

function hardened(
  fetchImpl: typeof globalThis.fetch,
  extra: { token?: string; headers?: Record<string, string> } = {}
): HardenedMesheryClient {
  return new HardenedMesheryClient({
    baseUrl: "http://meshery.local",
    token: extra.token ?? "session-token",
    headers: extra.headers,
    fetch: fetchImpl,
    maxRetries: 0,
    baseDelayMs: 1,
  });
}

function deepObject(depth: number): Record<string, unknown> {
  let node: Record<string, unknown> = { leaf: true };
  for (let i = 0; i < depth; i++) {
    node = { nested: node };
  }
  return node;
}

describe("redteam: SSRF and origin override", () => {
  test("absolute, protocol-relative and dot-segment paths cannot retarget the host", async () => {
    const { fetch, calls } = mockTransport();
    const client = hardened(fetch);
    await expect(client.request("GET", "http://evil.example/steal")).rejects.toThrow(
      "API path must be relative"
    );
    await expect(client.request("GET", "//evil.example/steal")).rejects.toThrow(
      "Unsafe request path rejected"
    );
    await expect(client.request("GET", "/api\\..\\evil")).rejects.toThrow(
      "Unsafe request path rejected"
    );
    await expect(client.request("GET", "/api/../evil")).rejects.toThrow(
      "Unsafe request path segment rejected"
    );
    await expect(client.request("GET", "/api/%2e%2e/evil")).rejects.toThrow(
      "Unsafe request path segment rejected"
    );
    expect(calls).toHaveLength(0);
  });

  test("a legitimate path still reaches the configured origin", async () => {
    const { fetch, calls } = mockTransport();
    const client = hardened(fetch);
    await client.request("GET", "/api/system/version");
    expect(calls).toHaveLength(1);
    expect(new URL(String(calls[0]?.url)).host).toBe("meshery.local");
  });

  test("path parameters cannot smuggle an absolute URL or authority", () => {
    expect(() => assertSafePathSegment("http://evil.example")).toThrow();
    expect(() => assertSafePathSegment("https%3A%2F%2Fevil.example")).toThrow();
    expect(assertSafePathSegment("app-1")).toBe("app-1");
  });
});

describe("redteam: path traversal", () => {
  const attacks = ["../../etc/passwd", "%2e%2e%2fetc%2fpasswd", "%252e%252e%252f", "..\\..\\win"];

  for (const attack of attacks) {
    test(`traversal attack is refused: ${attack}`, async () => {
      const { fetch, calls } = mockTransport();
      const client = hardened(fetch);
      expect(() => assertSafePathSegment(attack)).toThrow();
      await expect(
        client.request("GET", `/api/application/${encodeURIComponent(attack)}`)
      ).rejects.toThrow();
      expect(calls).toHaveLength(0);
    });
  }

  test("encoded slash inside a path parameter is refused, plain ids pass", async () => {
    const { fetch, calls } = mockTransport();
    const client = hardened(fetch);
    await expect(client.request("GET", "/api/application/%2Fadmin")).rejects.toThrow();
    await client.request("GET", "/api/application/app-1");
    expect(calls[0]?.url).toBe("http://meshery.local/api/application/app-1");
  });
});

describe("redteam: prototype pollution", () => {
  test("pollution keys in JSON payloads are refused before serialisation", () => {
    const polluted = JSON.parse('{"name":"ok","__proto__":{"isAdmin":true}}') as Record<string, unknown>;
    expect(() => sanitizeBody(polluted)).toThrow("forbidden key: __proto__");
    const nested = JSON.parse('{"a":{"constructor":{"prototype":{"x":1}}}}') as Record<string, unknown>;
    expect(() => sanitizeBody(nested)).toThrow("forbidden key");
    expect(({} as Record<string, unknown>).isAdmin).toBeUndefined();
  });

  test("pollution keys in query parameters are refused", async () => {
    const { fetch, calls } = mockTransport();
    const client = hardened(fetch);
    const query = JSON.parse('{"__proto__":"x"}') as Record<string, string>;
    await expect(client.request("GET", "/api/provider", { query })).rejects.toThrow(
      "Forbidden query parameter name"
    );
    expect(() => sanitizeQuery(JSON.parse('{"constructor":"y"}') as Record<string, string>)).toThrow();
    expect(calls).toHaveLength(0);
  });

  test("clean payloads survive sanitisation unchanged", () => {
    expect(sanitizeBody({ name: "pattern", list: [1, "two", null] })).toEqual({
      name: "pattern",
      list: [1, "two", null],
    });
  });
});

describe("redteam: CRLF and header injection", () => {
  test("header values with CR or LF are refused", () => {
    expect(() => assertSafeHeaderValue("value\r\nX-Injected: 1")).toThrow();
    expect(() => assertSafeHeaderValue("value\nX-Injected: 1")).toThrow();
    expect(assertSafeHeaderValue("value")).toBe("value");
  });

  test("header names must be RFC 7230 tokens", () => {
    expect(() => assertSafeHeaderName("X-Evil\r\nHost")).toThrow();
    expect(() => assertSafeHeaderName("X-Good")).not.toThrow();
  });

  test("a CRLF-bearing session token never reaches the transport", async () => {
    const { fetch, calls } = mockTransport();
    const client = hardened(fetch, { token: "abc\r\nSet-Cookie: admin=1" });
    await expect(client.request("GET", "/api/system/version")).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: ReDoS and resource exhaustion", () => {
  test("oversized path and query values are refused quickly", async () => {
    const { fetch, calls } = mockTransport();
    const client = hardened(fetch);
    await expect(client.request("GET", `/api/application/${"a".repeat(2000)}`)).rejects.toThrow();
    await expect(
      client.request("GET", "/api/provider", { query: { provider: "b".repeat(5000) } })
    ).rejects.toThrow("exceeds maximum length");
    expect(calls).toHaveLength(0);
  });

  test("deeply nested payloads are refused iteratively without a stack overflow", () => {
    expect(payloadProblem(deepObject(MAX_DEPTH + 5))).toBe("Payload exceeds maximum nesting depth");
    expect(payloadProblem(deepObject(3))).toBeNull();
    const pathological = `${"a".repeat(50_000)}!`;
    expect(payloadProblem({ value: pathological })).toBeNull();
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("error messages never echo the session token", async () => {
    const token = "super-secret-token-value";
    const failing = async (): Promise<Response> => {
      throw new Error(`connect failed for Cookie: token=${token}`);
    };
    const client = hardened(failing as unknown as typeof globalThis.fetch, { token });
    const err = await client.request("GET", "/api/system/version").catch((caught: unknown) => caught);
    expect(err instanceof Error).toBe(true);
    expect(String((err as Error).message)).not.toContain(token);
    expect(String((err as Error).message)).toContain("[redacted]");
  });

  test("API errors keep status and body while redacting the token", async () => {
    const token = "rotating-oauth-token";
    const { fetch } = mockTransport(401, { message: `bad token ${token}` });
    const client = hardened(fetch, { token });
    const err = await client.request("GET", "/api/user/token").catch((caught: unknown) => caught);
    expect(err instanceof MesheryApiError).toBe(true);
    expect((err as MesheryApiError).status).toBe(401);
    expect(String((err as Error).message)).not.toContain(token);
  });

  test("concurrent refreshes collapse into a single OAuth request", async () => {
    const store = new TokenStore("old-token");
    let calls = 0;
    const factory = async (): Promise<string> => {
      calls += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return "fresh-token";
    };
    const results = await Promise.all([
      store.refresh(factory),
      store.refresh(factory),
      store.refresh(factory),
      store.refresh(factory),
    ]);
    expect(calls).toBe(1);
    expect(results).toEqual(["fresh-token", "fresh-token", "fresh-token", "fresh-token"]);
    expect(store.current()).toBe("fresh-token");
    await store.refresh(factory);
    expect(calls).toBe(2);
  });

  test("a failed refresh does not leak the previous token and can be retried", async () => {
    const store = new TokenStore("stale-secret");
    const failing = async (): Promise<string> => {
      throw new Error("refresh rejected for stale-secret");
    };
    const err = await store.refresh(failing).catch((caught: unknown) => caught);
    expect(String((err as Error).message)).not.toContain("stale-secret");
    await expect(store.refresh(async () => "next-token")).resolves.toBe("next-token");
    expect(store.current()).toBe("next-token");
  });

  test("redactSecret removes both the known secret and token assignments", () => {
    const out = redactSecret("token=abc123 and secret-key", "secret-key");
    expect(out).not.toContain("abc123");
    expect(out).not.toContain("secret-key");
  });
});

describe("redteam: MCP argument hardening", () => {
  test("pollution keys in tool arguments are refused", async () => {
    const { fetch } = mockTransport();
    const client = new MesheryClient({ baseUrl: "http://meshery.local", fetch, maxRetries: 0 });
    const args = JSON.parse('{"id":"app-1","__proto__":{"polluted":true}}') as Record<string, unknown>;
    await expect(callHardenedTool("get_application", args, client)).rejects.toThrow(
      "forbidden key: __proto__"
    );
  });

  test("oversized and deeply nested tool arguments are refused", async () => {
    const { fetch } = mockTransport();
    const client = new MesheryClient({ baseUrl: "http://meshery.local", fetch, maxRetries: 0 });
    await expect(callHardenedTool("get_application", deepObject(MAX_DEPTH + 5), client)).rejects.toThrow(
      "maximum nesting depth"
    );
    await expect(
      callHardenedTool("get_application", { id: "x".repeat(200_000) }, client)
    ).rejects.toThrow("maximum length");
  });

  test("schema violations and unknown tools are rejected with safe messages", async () => {
    const { fetch, calls } = mockTransport();
    const client = new MesheryClient({ baseUrl: "http://meshery.local", fetch, maxRetries: 0 });
    await expect(callHardenedTool("get_application", { id: "" }, client)).rejects.toThrow(
      "Invalid arguments for MCP tool"
    );
    await expect(callHardenedTool("nope", {}, client)).rejects.toThrow("Unknown MCP tool");
    expect(calls).toHaveLength(0);
  });

  test("valid arguments still reach the SDK client", async () => {
    const { fetch, calls } = mockTransport(200, { name: "app" });
    const client = new MesheryClient({ baseUrl: "http://meshery.local", fetch, maxRetries: 0 });
    await expect(callHardenedTool("get_application", { id: "app-9" }, client)).resolves.toEqual({
      name: "app",
    });
    expect(calls[0]?.url).toBe("http://meshery.local/api/application/app-9");
  });
});

import { describe, expect, test } from "bun:test";
import {
  OrchidClient,
  SecurityError,
  assertSafeKey,
  encodeSegment,
  isUnsafeSegment,
  redact,
  type Asset,
  type FetchLike,
} from "../src/client";
import { SingleFlightTokenSource, createAuthenticatedFetch, type TokenProvider } from "../src/auth";
import { createMcpServer } from "../src/mcp";

const SCOPE = {
  subscriptionId: "00000000-0000-0000-0000-000000000000",
  resourceGroup: "my-resource-group",
  workspace: "my-workspace",
};

interface Recorded {
  url: string;
  headers: Headers;
}

function mockFetch(response: () => Response): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: new URL(input instanceof Request ? input.url : String(input)).toString(),
      headers: new Headers(init?.headers),
    });
    return response();
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

/** Build a nested object without any unsafe cast. */
function deepObject(depth: number): Record<string, unknown> {
  let node: Record<string, unknown> = { leaf: true };
  for (let i = 0; i < depth; i += 1) {
    node = { nested: node };
  }
  return node;
}

function capture(run: () => unknown): unknown {
  try {
    run();
  } catch (error) {
    return error;
  }
  return undefined;
}

describe("redteam: SSRF and origin override", () => {
  test("non-http protocols, embedded credentials and malformed bases are refused", () => {
    for (const baseUrl of ["ftp://evil.test", "file:///etc/passwd", "https://user:pass@evil.test", "not a url"]) {
      const error = capture(() => new OrchidClient({ baseUrl }));
      expect(error instanceof SecurityError).toBe(true);
    }
    const client = new OrchidClient({ baseUrl: "https://azure.local" });
    expect(client.buildUrl("/models").origin).toBe("https://azure.local");
  });

  test("a request path cannot escape the configured origin", () => {
    const client = new OrchidClient({ baseUrl: "https://azure.local" });
    for (const path of ["//evil.test/steal", "/\\evil.test", "/a/../..//evil.test", "/a/%2e%2e/b"]) {
      const error = capture(() => client.buildUrl(path));
      expect(error instanceof SecurityError).toBe(true);
    }
  });
});

describe("redteam: path traversal", () => {
  test("dot segments, encoded slashes and absolute paths are refused", () => {
    for (const value of ["../etc/passwd", "..%2fadmin", "a%2Fb", "a%5Cb", "C:\\windows", "/absolute", ".hidden", "a\u0000b"]) {
      expect(isUnsafeSegment(value)).toBe(true);
      const error = capture(() => encodeSegment(value));
      expect(error instanceof SecurityError).toBe(true);
    }
    expect(encodeSegment("asset-1:1")).toBe("asset-1%3A1");
  });

  test("the SDK never emits a traversal segment in the request URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "asset-1" }));
    const client = new OrchidClient({ fetch, ...SCOPE });
    for (const id of ["../models", "..%2f..%2fservices", "a/../../b"]) {
      const error = await client.getAsset(id).catch((err: unknown) => err);
      expect(error instanceof SecurityError).toBe(true);
    }
    expect(calls).toHaveLength(0);
    await client.getAsset("asset 1:1");
    const pathname = new URL(calls[0]?.url ?? "").pathname;
    expect(pathname.endsWith("/assets/asset%201%3A1")).toBe(true);
    expect(pathname.includes("..")).toBe(false);
  });
});

describe("redteam: prototype pollution", () => {
  test("__proto__ and constructor keys are refused before dispatch", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "asset-1" }));
    const client = new OrchidClient({ fetch, ...SCOPE });
    const polluted = JSON.parse('{"name":"asset-1","__proto__":{"polluted":true}}') as Asset;
    const error = await client.createAsset(polluted).catch((err: unknown) => err);
    expect(error instanceof SecurityError).toBe(true);
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(capture(() => assertSafeKey("constructor")) instanceof SecurityError).toBe(true);
    expect(capture(() => assertSafeKey("prototype")) instanceof SecurityError).toBe(true);
  });

  test("polluted query parameter names are refused", () => {
    const client = new OrchidClient({ baseUrl: "https://azure.local" });
    const query = JSON.parse('{"__proto__":{"x":"1"}}') as Record<string, string>;
    expect(capture(() => client.buildUrl("/models", query)) instanceof SecurityError).toBe(true);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("hostile header names and values are refused at construction", () => {
    expect(capture(() => new OrchidClient({ headers: { "X-Test": "a\r\nSet-Cookie: admin=1" } })) instanceof SecurityError).toBe(true);
    expect(capture(() => new OrchidClient({ headers: { "Bad Header": "x" } })) instanceof SecurityError).toBe(true);
    expect(capture(() => new OrchidClient({ headers: { Host: "evil.test" } })) instanceof SecurityError).toBe(true);
  });

  test("CRLF in a query value is refused instead of splitting the request", () => {
    const client = new OrchidClient({ baseUrl: "https://azure.local" });
    expect(capture(() => client.buildUrl("/models", { name: "a\r\nX-Injected: 1" })) instanceof SecurityError).toBe(true);
  });
});

describe("redteam: denial of service", () => {
  test("deeply nested payloads are refused without stack overflow", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "asset-1" }));
    const client = new OrchidClient({ fetch, ...SCOPE });
    const error = await client
      .createAsset(deepObject(5_000) as unknown as Asset)
      .catch((err: unknown) => err);
    expect(error instanceof SecurityError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("oversized payloads and adversarial strings are refused quickly", async () => {
    const { fetch } = mockFetch(() => json({ name: "asset-1" }));
    const client = new OrchidClient({ fetch, ...SCOPE });
    const huge = { name: "asset-1", artifacts: Array.from({ length: 25_000 }, (_value, index) => ({ id: `a-${index}` })) };
    const error = await client.createAsset(huge as Asset).catch((err: unknown) => err);
    expect(error instanceof SecurityError).toBe(true);

    const started = performance.now();
    const hostile = `Bearer ${"a".repeat(200_000)}`;
    const cleaned = redact(hostile);
    expect(performance.now() - started).toBeLessThan(1_000);
    expect(cleaned.includes("a".repeat(1_000))).toBe(false);
  });
});

describe("redteam: token leakage and OAuth refresh race", () => {
  test("secrets are redacted from error messages", () => {
    const message = redact("HTTP 401 for GET /services/svc?access_token=supersecret&x=1 with Authorization: Bearer abc123");
    expect(message.includes("supersecret")).toBe(false);
    expect(message.includes("abc123")).toBe(false);
    expect(message.includes("[redacted]")).toBe(true);
  });

  test("a CRLF-bearing token is refused and never echoed", async () => {
    const provider: TokenProvider = {
      async getToken(): Promise<string> {
        return "abc\r\nX-Injected: 1";
      },
    };
    const source = new SingleFlightTokenSource(provider);
    const error = await source.acquire().catch((err: unknown) => err);
    expect(error instanceof SecurityError).toBe(true);
    if (error instanceof Error) {
      expect(error.message.includes("abc")).toBe(false);
    }
  });

  test("concurrent rejected tokens collapse into exactly one refresh", async () => {
    let refreshes = 0;
    const provider: TokenProvider = {
      async getToken(): Promise<string> {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `token-${refreshes}`;
      },
    };
    const source = new SingleFlightTokenSource(provider);
    const stale = await source.acquire();
    const settled = await Promise.all(Array.from({ length: 30 }, () => source.acquire(stale)));
    expect(new Set(settled)).toEqual(new Set(["token-2"]));
    expect(refreshes).toBe(2);
  });

  test("a refresh failure is reported with the token redacted", async () => {
    const provider: TokenProvider = {
      async getToken(): Promise<string> {
        throw new Error("refresh failed for Bearer abc123");
      },
    };
    const auth = createAuthenticatedFetch({ provider });
    const error = await auth.tokens.acquire().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message.includes("abc123")).toBe(false);
    }
  });
});

describe("redteam: MCP schema abuse", () => {
  test("strict schemas reject prototype-polluting keys", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "asset-1" }));
    const server = createMcpServer(new OrchidClient({ fetch, ...SCOPE }));
    const polluted = JSON.parse('{"body":{"name":"a","__proto__":{"polluted":true}}}');
    const result = await server.callTool("assets_create", polluted);
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("deeply nested tool input is refused before any HTTP call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "asset-1" }));
    const server = createMcpServer(new OrchidClient({ fetch, ...SCOPE }));
    const result = await server.callTool("assets_patch", {
      id: "asset-1:1",
      body: [{ op: "add", path: "/meta", value: deepObject(5_000) }],
    });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });
});

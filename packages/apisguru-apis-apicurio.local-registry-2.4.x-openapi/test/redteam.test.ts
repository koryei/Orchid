import { describe, expect, test } from "bun:test";
import { OrchidClient, type QueryValue } from "../src/client";
import {
  MAX_BODY_BYTES,
  MAX_QUERY_VALUE_LENGTH,
  SecurityError,
  TokenCache,
  assertNoPrototypePollution,
  assertSafeHeaderName,
  assertSafeHeaderValue,
  assertSafePathParam,
  boundedJsonIssue,
  redactSecrets,
} from "../src/security";
import { createMcpServer } from "../src/mcp";

const BASE = "https://registry.example.com/apis/registry/v2";

interface Captured {
  url: string;
  headers: Headers;
  body: string | undefined;
}

function captureFetch(body = "{}", status = 200): {
  fetch: (input: string | URL | Request, init?: RequestInit) => Promise<Response>;
  calls: Captured[];
} {
  const calls: Captured[] = [];
  const fetch = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return new Response(body, { status, headers: { "Content-Type": "application/json" } });
  };
  return { fetch, calls };
}

function clientWith(
  options: {
    fetch?: (input: string | URL | Request, init?: RequestInit) => Promise<Response>;
    headers?: Record<string, string>;
    maxResponseChars?: number;
  } = {}
): OrchidClient {
  const mocked = options.fetch ?? captureFetch().fetch;
  return new OrchidClient({
    baseUrl: BASE,
    fetch: mocked,
    headers: options.headers,
    maxRetries: 0,
    maxResponseChars: options.maxResponseChars,
  });
}

describe("redteam: SSRF and origin override", () => {
  test("a protocol-relative path cannot change the request origin", () => {
    const client = clientWith();
    const url = client.buildUrl("//evil.example.com/steal");
    expect(url.origin).toBe("https://registry.example.com");
    expect(url.host).toBe("registry.example.com");
  });

  test("rejects paths that escape the configured base path", () => {
    const client = clientWith();
    expect(() => client.buildUrl("/../../etc/passwd")).toThrow(SecurityError);
    expect(() => client.buildUrl("/../admin")).toThrow(SecurityError);
  });

  test("rejects a non-HTTP scheme in the configured base URL", () => {
    const client = new OrchidClient({ baseUrl: "file:///etc/passwd" });
    expect(() => client.buildUrl("/system/info")).toThrow(SecurityError);
  });

  test("keeps injected absolute URLs inside the encoded path segment", async () => {
    const mocked = captureFetch();
    const client = clientWith({ fetch: mocked.fetch });
    await client.getGroupById("https://evil.example.com/collect");
    const url = new URL(mocked.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://registry.example.com");
    expect(url.host).toBe("registry.example.com");
    expect(url.pathname.startsWith("/apis/registry/v2/groups/")).toBe(true);
    expect(url.pathname.includes("evil.example.com")).toBe(true);
  });

  test("rejects a base URL carrying embedded credentials", () => {
    const client = new OrchidClient({ baseUrl: "https://user:pass@registry.example.com/apis/registry/v2" });
    expect(() => client.buildUrl("/system/info")).toThrow(SecurityError);
  });
});

describe("redteam: path traversal", () => {
  const vectors = ["../admin", "..%2fadmin", "%2e%2e/admin", "a/../../b", "..\\windows", "group%2f..%2f.."];

  for (const vector of vectors) {
    test(`blocks traversal vector ${JSON.stringify(vector)} before any request`, async () => {
      const mocked = captureFetch();
      const client = clientWith({ fetch: mocked.fetch });
      await expect(client.getGroupById(vector)).rejects.toThrow(SecurityError);
      expect(mocked.calls.length).toBe(0);
    });
  }

  test("blocks CRLF and NUL characters in path parameters", () => {
    expect(() => assertSafePathParam("groupId", "a\r\nX-Injected: 1")).toThrow(SecurityError);
    expect(() => assertSafePathParam("groupId", "a\u0000b")).toThrow(SecurityError);
    expect(assertSafePathParam("groupId", "my-group_1.2")).toBe("my-group_1.2");
  });
});

describe("redteam: prototype pollution", () => {
  test("rejects __proto__ in a JSON request body", async () => {
    const mocked = captureFetch();
    const client = clientWith({ fetch: mocked.fetch });
    const polluted = JSON.parse('{"id":"g","__proto__":{"isAdmin":true}}') as unknown;
    await expect(client.createGroup(polluted as never)).rejects.toThrow(SecurityError);
    expect(mocked.calls.length).toBe(0);
    expect(({} as Record<string, unknown>).isAdmin).toBeUndefined();
  });

  test("rejects constructor.prototype chains in nested JSON", () => {
    const payload = JSON.parse('{"a":{"constructor":{"prototype":{"polluted":1}}}}') as unknown;
    expect(() => assertNoPrototypePollution(payload)).toThrow(SecurityError);
    expect(boundedJsonIssue(payload)).toContain("Prototype pollution");
  });

  test("rejects polluted query parameter names", () => {
    const client = clientWith();
    const query = JSON.parse('{"__proto__":"x"}') as Record<string, QueryValue>;
    expect(() => client.buildUrl("/search/artifacts", undefined, query)).toThrow(SecurityError);
    expect(() => client.buildUrl("/search/artifacts", undefined, JSON.parse('{"constructor":"x"}'))).toThrow(
      SecurityError
    );
  });

  test("strips polluted keys from parsed responses", async () => {
    const mocked = captureFetch('{"__proto__":{"compromised":true},"ok":true}');
    const client = clientWith({ fetch: mocked.fetch });
    const info = (await client.getSystemInfo()) as Record<string, unknown>;
    expect(info.ok).toBe(true);
    expect(({} as Record<string, unknown>).compromised).toBeUndefined();
    expect(Object.prototype.hasOwnProperty.call(info, "__proto__")).toBe(false);
  });

  test("MCP content schema rejects nested prototype pollution without a request", async () => {
    const mocked = captureFetch();
    const server = createMcpServer(clientWith({ fetch: mocked.fetch }));
    const content = JSON.parse('{"schema":{"__proto__":{"isAdmin":true}}}') as unknown;
    const result = await server.callTool("create_artifact", { groupId: "g1", content });
    expect(result.isError).toBe(true);
    expect(mocked.calls.length).toBe(0);
    expect(({} as Record<string, unknown>).isAdmin).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CRLF in configured default headers", async () => {
    const mocked = captureFetch();
    const client = clientWith({ fetch: mocked.fetch, headers: { Authorization: "Bearer abc\r\nX-Evil: 1" } });
    await expect(client.getSystemInfo()).rejects.toThrow(SecurityError);
    expect(mocked.calls.length).toBe(0);
  });

  test("rejects CRLF in artifact headers", async () => {
    const mocked = captureFetch();
    const client = clientWith({ fetch: mocked.fetch });
    await expect(
      client.createArtifact("g1", { openapi: "3.0.2" }, { artifactId: "ok\r\nSet-Cookie: sid=1" })
    ).rejects.toThrow(SecurityError);
    expect(mocked.calls.length).toBe(0);
  });

  test("rejects malformed header names and control characters", () => {
    expect(() => assertSafeHeaderName("X-Registry-ArtifactId")).not.toThrow();
    expect(() => assertSafeHeaderName("Bad Header")).toThrow(SecurityError);
    expect(() => assertSafeHeaderName("X-Bad:\r\n")).toThrow(SecurityError);
    expect(() => assertSafeHeaderValue("value\u0000")).toThrow(SecurityError);
    expect(assertSafeHeaderValue("plain value")).toBe("plain value");
  });
});

describe("redteam: ReDoS, oversized payloads and deep nesting", () => {
  test("rejects deeply nested JSON bodies", async () => {
    const client = clientWith();
    let nested: Record<string, unknown> = { leaf: true };
    for (let i = 0; i < 200; i += 1) {
      nested = { child: nested };
    }
    await expect(client.createGroup({ id: "g", properties: nested as never })).rejects.toThrow(SecurityError);
  });

  test("rejects oversized request bodies", async () => {
    const mocked = captureFetch();
    const client = clientWith({ fetch: mocked.fetch });
    const huge = "x".repeat(MAX_BODY_BYTES + 1);
    await expect(client.createGroup({ id: "g", description: huge })).rejects.toThrow(SecurityError);
    expect(mocked.calls.length).toBe(0);
  });

  test("rejects oversized query values", () => {
    const client = clientWith();
    expect(() =>
      client.buildUrl("/search/artifacts", undefined, { name: "a".repeat(MAX_QUERY_VALUE_LENGTH + 1) })
    ).toThrow(SecurityError);
    expect(client.buildUrl("/search/artifacts", undefined, { name: "a".repeat(16) }).searchParams.get("name")).toBe(
      "a".repeat(16)
    );
  });

  test("rejects oversized responses", async () => {
    const mocked = captureFetch(JSON.stringify({ padding: "x".repeat(200) }));
    const client = clientWith({ fetch: mocked.fetch, maxResponseChars: 32 });
    await expect(client.getSystemInfo()).rejects.toThrow(SecurityError);
  });

  test("MCP identifier schema stays linear on hostile long inputs", () => {
    const server = createMcpServer(clientWith());
    const entry = server.tools.find((candidate) => candidate.name === "get_group_by_id");
    expect(entry).toBeDefined();
    const hostile = `${"a.".repeat(100_000)}!`;
    const started = performance.now();
    const parsed = entry?.inputSchema.safeParse({ groupId: hostile });
    const elapsed = performance.now() - started;
    expect(parsed?.success).toBe(false);
    expect(elapsed).toBeLessThan(1_000);
  });

  test("MCP content schema rejects excessively deep nesting", async () => {
    const mocked = captureFetch();
    const server = createMcpServer(clientWith({ fetch: mocked.fetch }));
    let nested: Record<string, unknown> = { leaf: true };
    for (let i = 0; i < 60; i += 1) {
      nested = { child: nested };
    }
    const result = await server.callTool("create_artifact", { groupId: "g1", content: nested });
    expect(result.isError).toBe(true);
    expect(mocked.calls.length).toBe(0);
  });

  test("MCP content schema rejects excessive object width", async () => {
    const mocked = captureFetch();
    const server = createMcpServer(clientWith({ fetch: mocked.fetch }));
    const wide: Record<string, number> = {};
    for (let i = 0; i < 10_001; i += 1) {
      wide[`k${i}`] = i;
    }
    const result = await server.callTool("create_artifact", { groupId: "g1", content: wide });
    expect(result.isError).toBe(true);
    expect(mocked.calls.length).toBe(0);
  });
});

describe("redteam: secret leakage and OAuth refresh races", () => {
  test("error messages never echo authorization header values", async () => {
    const secret = "s3cr3t-bearer-value";
    const failing = async (): Promise<Response> => {
      throw new Error(`upstream rejected Bearer ${secret}`);
    };
    const client = clientWith({ fetch: failing, headers: { Authorization: `Bearer ${secret}` } });
    let message = "";
    try {
      await client.getSystemInfo();
    } catch (error) {
      message = error instanceof Error ? error.message : "";
    }
    expect(message.length).toBeGreaterThan(0);
    expect(message.includes(secret)).toBe(false);
  });

  test("non-2xx error messages are redacted too", async () => {
    const secret = "tok_abcdef123456";
    const mocked = captureFetch('{"error_code":401,"message":"denied"}', 401);
    const client = clientWith({ fetch: mocked.fetch, headers: { "X-Api-Key": secret } });
    let message = "";
    try {
      await client.getSystemInfo();
    } catch (error) {
      message = error instanceof Error ? error.message : "";
    }
    expect(message.includes(secret)).toBe(false);
    expect(message.includes("401")).toBe(true);
  });

  test("MCP results redact bearer tokens returned by the registry", async () => {
    const mocked = captureFetch('{"token":"abc","note":"issued Bearer abcdef123456"}');
    const server = createMcpServer(clientWith({ fetch: mocked.fetch }));
    const result = await server.callTool("get_system_info", {});
    const text = result.content[0]?.text ?? "";
    expect(text.includes("Bearer abcdef123456")).toBe(false);
    expect(text.includes("[redacted]")).toBe(true);
  });

  test("redactSecrets removes every known secret occurrence", () => {
    const text = "key=abc123 key=abc123";
    expect(redactSecrets(text, ["abc123"])).toBe("key=[redacted] key=[redacted]");
  });

  test("concurrent callers share a single OAuth refresh", async () => {
    let refreshes = 0;
    const cache = new TokenCache(async () => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `token-${refreshes}`;
    }, 60_000);
    const tokens = await Promise.all(Array.from({ length: 50 }, () => cache.get()));
    expect(new Set(tokens).size).toBe(1);
    expect(refreshes).toBe(1);
    expect(cache.refreshCount).toBe(1);
  });

  test("a cached token is reused until it expires or is invalidated", async () => {
    let now = 0;
    let refreshes = 0;
    const cache = new TokenCache(
      async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
      100,
      () => now
    );
    expect(await cache.get()).toBe("token-1");
    expect(await cache.get()).toBe("token-1");
    expect(refreshes).toBe(1);
    now = 101;
    expect(await cache.get()).toBe("token-2");
    cache.invalidate();
    expect(await cache.get()).toBe("token-3");
  });

  test("a failed refresh is not cached and the next caller retries", async () => {
    let attempts = 0;
    const cache = new TokenCache(async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("oauth endpoint unavailable");
      }
      return "token-after-retry";
    }, 60_000);
    await expect(cache.get()).rejects.toThrow("oauth endpoint unavailable");
    expect(await cache.get()).toBe("token-after-retry");
    expect(attempts).toBe(2);
  });

  test("tokens containing CRLF are rejected before being cached", async () => {
    const cache = new TokenCache(async () => "bad\r\nX-Injected: 1", 60_000);
    await expect(cache.get()).rejects.toThrow(SecurityError);
  });
});

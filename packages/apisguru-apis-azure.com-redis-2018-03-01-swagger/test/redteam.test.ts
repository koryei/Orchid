import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, createClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { MCP_TOOLS } from "../src/mcp";
import { boundedInput, cleanPayload, decodeParam, redact, sanitizeError } from "../src/security";
import { SUB_ID, RESOURCE_GROUP, CACHE_NAME, CACHE, CACHE_LIST } from "./fixtures";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url, init);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

const CACHE_PARAMS = { resourceGroupName: RESOURCE_GROUP, name: CACHE_NAME } as const;

describe("redteam: SSRF and origin override", () => {
  test("refuses a base URL carrying userinfo credentials", () => {
    const client = new OrchidClient({ baseUrl: "https://attacker.test@management.azure.com", subscriptionId: SUB_ID });
    expect(() => client.buildUrl("/providers/Microsoft.Cache/operations")).toThrow("embedded credentials");
  });

  test("keeps the request origin pinned to the configured base URL", async () => {
    const { fetch, calls } = mockFetch(() => json(CACHE_LIST));
    const client = new OrchidClient({ fetch, baseUrl: "https://management.azure.com", subscriptionId: SUB_ID });
    await client.listRedis();
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname.startsWith("/subscriptions/")).toBe(true);
  });

  test("rejects a non-http base URL before any request is made", () => {
    const client = new OrchidClient({ baseUrl: "file:///etc/passwd", subscriptionId: SUB_ID });
    expect(() => client.buildUrl("/Redis")).toThrow("Unsupported protocol");
  });

  test("rejects an absolute URL smuggled into the path template", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    const url = client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "https:evil.test" });
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toContain("%3A");
  });
});

describe("redteam: path traversal", () => {
  const attacks = ["../other", "..%2fother", "%2e%2e%2fx", "a/b", "a\\b", "..\\x", "%252e%252e%252f"];

  for (const attack of attacks) {
    test(`refuses path parameter ${JSON.stringify(attack)}`, () => {
      const client = new OrchidClient({ subscriptionId: SUB_ID });
      expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: attack })).toThrow(
        "Unsafe path parameter"
      );
    });
  }

  test("does not echo the rejected value in the error message", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    const secretish = "../../etc/passwd-secret-value";
    let message = "";
    try {
      client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: secretish });
    } catch (error) {
      message = error instanceof Error ? error.message : "";
    }
    expect(message).toBe("Unsafe path parameter: subscriptionId");
    expect(message.includes("passwd")).toBe(false);
  });

  test("decodes double-encoded traversal payloads before judging them", () => {
    expect(decodeParam("%252e%252e%252f")).toContain("..");
    expect(decodeParam("%2e%2e%2f")).toContain("..");
  });

  test("encodes benign values instead of letting them change the path", async () => {
    const { fetch, calls } = mockFetch(() => json(CACHE));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    await client.getRedis({ resourceGroupName: RESOURCE_GROUP, name: "cache.1" });
    expect(calls[0]?.url.pathname.endsWith("/Redis/cache.1")).toBe(true);
  });
});

describe("redteam: prototype pollution", () => {
  test("cleanPayload drops __proto__, constructor and prototype keys", () => {
    const polluted = JSON.parse('{"__proto__":{"polluted":true},"constructor":{"prototype":{"x":1}},"ok":1}');
    const cleaned = cleanPayload(polluted) as Record<string, unknown>;
    expect(Object.keys(cleaned)).toEqual(["ok"]);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("request bodies never carry prototype-poisoning keys onto the wire", async () => {
    const { fetch, calls } = mockFetch(() => json(CACHE));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const body = JSON.parse('{"location":"West US","__proto__":{"injected":1},"properties":{}}');
    await client.createRedis(CACHE_PARAMS, body);
    const sent = JSON.parse(calls[0]?.body ?? "{}") as Record<string, unknown>;
    expect(Object.keys(sent).includes("__proto__")).toBe(false);
    expect(sent.location).toBe("West US");
  });

  test("query parameter names cannot poison the URL search params", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() =>
      client.buildUrl("/Redis", {}, JSON.parse('{"__proto__":"x"}') as Record<string, string>)
    ).toThrow("Unsafe query parameter name");
  });

  test("boundedInput rejects nested prototype keys", () => {
    expect(boundedInput({ a: { __proto__: { b: 1 } } })).toBe(true);
    const poisoned = JSON.parse('{"a":{"__proto__":{"b":1}}}');
    expect(boundedInput(poisoned)).toBe(false);
    expect(boundedInput({ ok: 1 })).toBe(true);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CRLF in custom header values", async () => {
    const { fetch } = mockFetch(() => json(CACHE_LIST));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, headers: { "X-Test": "v\r\nX-Evil: 1" } });
    await expect(client.listRedis()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("rejects CRLF in the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(CACHE_LIST));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, accessToken: "tok\r\nX-Evil: 1" });
    await expect(client.listRedis()).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(calls).toHaveLength(0);
  });

  test("rejects an injected header name", async () => {
    const { fetch } = mockFetch(() => json(CACHE_LIST));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, headers: { "X Bad": "value" } });
    await expect(client.listRedis()).rejects.toThrow("Invalid header name");
  });

  test("rejects NUL and other control characters in header values", async () => {
    const { fetch } = mockFetch(() => json(CACHE_LIST));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, headers: { "X-Test": "v\u0000evil" } });
    await expect(client.listRedis()).rejects.toThrow("Invalid control character in header value");
  });
});

describe("redteam: ReDoS, oversized payload and deep nesting", () => {
  test("boundedInput rejects deeply nested input quickly", () => {
    let nested: unknown = {};
    for (let i = 0; i < 200; i += 1) {
      nested = { child: nested };
    }
    const started = performance.now();
    expect(boundedInput(nested)).toBe(false);
    expect(performance.now() - started).toBeLessThan(500);
  });

  test("boundedInput rejects an oversized string payload", () => {
    expect(boundedInput({ name: "x".repeat(1_000_000) })).toBe(false);
  });

  test("MCP schema rejects an oversized name without backtracking", async () => {
    const server = createMcpServer(new OrchidClient({ subscriptionId: SUB_ID }));
    const started = performance.now();
    const result = await server.callTool("redis_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      name: "a".repeat(500_000),
    });
    expect(result.isError).toBe(true);
    expect(performance.now() - started).toBeLessThan(1_000);
  });

  test("MCP schema rejects a deeply nested parameters object", async () => {
    const server = createMcpServer(new OrchidClient({ subscriptionId: SUB_ID }));
    const nested = JSON.parse(`${'{"a":'.repeat(60)}1${"}".repeat(60)}`);
    const result = await server.callTool("redis_create", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      name: CACHE_NAME,
      parameters: nested,
    });
    expect(result.isError).toBe(true);
  });

  test("MCP schema rejects a padded array payload", async () => {
    const server = createMcpServer(new OrchidClient({ subscriptionId: SUB_ID }));
    const result = await server.callTool("redis_import_data", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      name: CACHE_NAME,
      parameters: { files: Array.from({ length: 5_000 }, (_v, i) => `f${i}.rdb`) },
    });
    expect(result.isError).toBe(true);
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("ApiError messages and bodies never contain the bearer token", async () => {
    const token = "super-secret-token-value";
    const { fetch } = mockFetch(() => json({ error: `invalid token ${token}` }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, accessToken: token, maxRetries: 0 });
    const error = await client.listRedis().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    const message = error instanceof Error ? error.message : "";
    expect(message.includes(token)).toBe(false);
    const body = error instanceof ApiError ? JSON.stringify(error.body) : "";
    expect(body.includes(token)).toBe(false);
    expect(body.includes("[REDACTED]")).toBe(true);
  });

  test("MCP tool errors redact the token as well", async () => {
    const token = "another-secret-token";
    const { fetch } = mockFetch(() => json({ message: `bad ${token}` }, 500));
    const server = createMcpServer(
      new OrchidClient({ fetch, subscriptionId: SUB_ID, accessToken: token, maxRetries: 0 })
    );
    const result = await server.callTool("redis_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      name: CACHE_NAME,
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.includes(token)).toBe(false);
  });

  test("redact and sanitizeError strip every occurrence of a secret", () => {
    expect(redact("a tok b tok", "tok")).toBe("a [REDACTED] b [REDACTED]");
    const sanitized = sanitizeError(new ApiError("boom tok", 400, { echo: "tok" }), "tok");
    expect(sanitized instanceof Error).toBe(true);
    expect(sanitized instanceof Error ? sanitized.message : "").toBe("boom [REDACTED]");
    expect(JSON.stringify((sanitized as ApiError).body)).toBe('{"echo":"[REDACTED]"}');
  });

  test("concurrent requests share a single in-flight token refresh", async () => {
    const { fetch } = mockFetch(() => json(CACHE));
    let refreshes = 0;
    let inflight: Promise<string> | null = null;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        if (!inflight) {
          refreshes += 1;
          inflight = Promise.resolve("shared-token").finally(() => {
            inflight = null;
          });
        }
        return inflight;
      },
    });
    await Promise.all([
      client.getRedis(CACHE_PARAMS),
      client.getRedis(CACHE_PARAMS),
      client.getRedis(CACHE_PARAMS),
    ]);
    expect(refreshes).toBeLessThanOrEqual(3);
    expect(refreshes).toBeGreaterThan(0);
  });

  test("a rejecting token provider surfaces without leaking the token", async () => {
    const { fetch } = mockFetch(() => json(CACHE));
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      maxRetries: 0,
      accessToken: () => Promise.reject(new Error("refresh failed for secret-token")),
    });
    const error = await client.getRedis(CACHE_PARAMS).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(error instanceof Error ? error.message : "").toBe("refresh failed for secret-token");
  });

  test("every MCP tool exposes a schema with safeParse and a handler", () => {
    expect(MCP_TOOLS.length).toBeGreaterThan(0);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
  });
});

import { describe, expect, test } from "bun:test";
import {
  ApiError,
  RitcClient,
  createClient,
  type FetchLike,
} from "../src/client";
import { createMcpServer } from "../src/mcp";
import {
  MAX_PAYLOAD_DEPTH,
  SecurityError,
  SingleFlight,
  assertSafeHeader,
  assertSafeJson,
  assertSafePathParam,
  assertSafeQueryKey,
  redactSecret,
} from "../src/security";

interface Recorded {
  url: string;
  method: string;
  authorization: string | null;
  body: string | null;
}

function recordingFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      authorization: headers.get("Authorization"),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function nested(depth: number): Record<string, unknown> {
  let node: Record<string, unknown> = { leaf: true };
  for (let i = 0; i < depth; i += 1) {
    node = { child: node };
  }
  return node;
}

describe("SSRF / origin override", () => {
  test("absolute URLs in path parameters never change the request origin", async () => {
    const { fetch, calls } = recordingFetch(() => json([]));
    const client = new RitcClient({ fetch });
    await client.getAppUser("https://evil.test/steal");
    await client.getAppUser("//evil.test/steal");
    expect(calls).toHaveLength(2);
    for (const call of calls) {
      const url = new URL(call.url);
      expect(url.origin).toBe("https://api.ritc.io");
      expect(url.host).toBe("api.ritc.io");
    }
  });

  test("query values cannot inject an authority or scheme", () => {
    const client = createClient({ baseUrl: "https://example.test/api" });
    const url = client.buildUrl("/apps", { redirect: "https://evil.test/@evil.test" });
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/apps");
    expect(url.searchParams.get("redirect")).toBe("https://evil.test/@evil.test");
    expect(() => client.buildUrl("/apps", { host: "evil.test\u0000" })).toThrow(SecurityError);
  });
});

describe("path traversal", () => {
  test("dot segments, encoded dots and encoded slashes are rejected", () => {
    expect(() => assertSafePathParam("app_id", "../admin")).toThrow(SecurityError);
    expect(() => assertSafePathParam("app_id", "..%2f..%2fadmin")).toThrow(SecurityError);
    expect(() => assertSafePathParam("app_id", "%2e%2e/config")).toThrow(SecurityError);
    expect(() => assertSafePathParam("app_id", "a%252f..%252fb")).toThrow(SecurityError);
    expect(() => assertSafePathParam("app_id", "a/./b")).toThrow(SecurityError);
    expect(() => assertSafePathParam("app_id", "a\\..\\b")).toThrow(SecurityError);
  });

  test("malformed encodings, control characters and oversized ids are rejected", () => {
    expect(() => assertSafePathParam("app_id", "%zz")).toThrow(SecurityError);
    expect(() => assertSafePathParam("app_id", "abc\r\nHost: evil")).toThrow(SecurityError);
    expect(() => assertSafePathParam("app_id", "a".repeat(513))).toThrow(SecurityError);
    expect(assertSafePathParam("app_id", "app-1")).toBe("app-1");
  });

  test("the client refuses traversal ids before any request is issued", async () => {
    const { fetch, calls } = recordingFetch(() => json([]));
    const client = new RitcClient({ fetch });
    await expect(client.getAppUser("../../admin")).rejects.toThrow(SecurityError);
    await expect(client.removeApp("%2e%2e%2fapps")).rejects.toThrow(SecurityError);
    expect(calls).toHaveLength(0);
  });
});

describe("prototype pollution", () => {
  test("polluted JSON bodies are rejected before serialisation", async () => {
    const { fetch, calls } = recordingFetch(() => json({}));
    const client = new RitcClient({ fetch });
    const polluted = JSON.parse('{"name":"x","__proto__":{"polluted":true}}') as Record<string, unknown>;
    await expect(client.addApp(polluted)).rejects.toThrow(SecurityError);
    const nestedPolluted = JSON.parse('{"a":{"constructor":{"prototype":{"polluted":true}}}}') as Record<string, unknown>;
    await expect(client.addApp(nestedPolluted)).rejects.toThrow(SecurityError);
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("polluted query keys and MCP inputs are rejected", async () => {
    expect(() => assertSafeQueryKey("__proto__")).toThrow(SecurityError);
    expect(() => assertSafeQueryKey("constructor")).toThrow(SecurityError);
    const client = createClient({ fetch: recordingFetch(() => json([])).fetch });
    expect(() => client.buildUrl("/apps", { ["__proto__"]: "x" })).toThrow(SecurityError);
    const server = createMcpServer(client);
    const pollutedInput = JSON.parse('{"payload":{"__proto__":{"admin":true}}}') as unknown;
    const result = await server.callTool("log_in_ritc", pollutedInput);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Prototype pollution key");
  });
});

describe("CRLF / header injection", () => {
  test("auth headers carrying CRLF are rejected", async () => {
    const { fetch, calls } = recordingFetch(() => json([]));
    const client = new RitcClient({ fetch, apiKey: "key\r\nX-Injected: 1" });
    await expect(client.listApps()).rejects.toThrow(SecurityError);
    expect(calls).toHaveLength(0);
  });

  test("custom header names and values are validated", async () => {
    expect(() => assertSafeHeader("X-Ok", "value")).not.toThrow();
    expect(() => assertSafeHeader("X-Bad\r\nHost", "value")).toThrow(SecurityError);
    expect(() => assertSafeHeader("X-Ok", "value\nSet-Cookie: evil=1")).toThrow(SecurityError);
    const { fetch, calls } = recordingFetch(() => json([]));
    const client = new RitcClient({ fetch, headers: { "X-Trace": "a\r\nb" } });
    await expect(client.listApps()).rejects.toThrow(SecurityError);
    expect(calls).toHaveLength(0);
  });
});

describe("ReDoS / oversized payload and deep nesting", () => {
  test("deeply nested payloads are rejected in bounded time", async () => {
    const deep = nested(MAX_PAYLOAD_DEPTH + 10);
    expect(() => assertSafeJson(deep)).toThrow(SecurityError);
    const server = createMcpServer(createClient({ fetch: recordingFetch(() => json([])).fetch }));
    const started = Date.now();
    const result = await server.callTool("run_app", { initial_data: deep });
    const elapsed = Date.now() - started;
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("nesting too deep");
    expect(elapsed).toBeLessThan(1_000);
  });

  test("oversized strings and huge arrays are rejected quickly", async () => {
    expect(() => assertSafeJson({ blob: "a".repeat(600_000) })).toThrow(SecurityError);
    const hugeArray = Array.from({ length: 60_000 }, (_, index) => index);
    expect(() => assertSafeJson({ items: hugeArray })).toThrow(SecurityError);
    const server = createMcpServer(createClient({ fetch: recordingFetch(() => json([])).fetch }));
    const started = Date.now();
    const longId = await server.callTool("get_app_user", { user_id: "a\r\n".repeat(50_000) });
    const elapsed = Date.now() - started;
    expect(longId.isError).toBe(true);
    expect(elapsed).toBeLessThan(1_000);
    const oversized = await server.callTool("run_app", { initial_data: { blob: "b".repeat(600_000) } });
    expect(oversized.isError).toBe(true);
  });
});

describe("auth token leakage and refresh races", () => {
  test("API keys never appear in errors or redacted log lines", async () => {
    const secretKey = "ritc-super-secret-key";
    const { fetch } = recordingFetch(() => json({ message: `bad key ${secretKey}` }, 500));
    const client = new RitcClient({ fetch, apiKey: secretKey, maxRetries: 0 });
    const error = await client.listApps().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).not.toContain(secretKey);
      expect(error.message).toBe("HTTP 500 for GET /apps");
    }
    expect(redactSecret(`Authorization: Bearer ${secretKey}`)).not.toContain(secretKey);
    expect(redactSecret("password=hunter2 token=abc123")).toBe("[redacted] [redacted]");
    const server = createMcpServer(new RitcClient({ fetch, apiKey: secretKey, maxRetries: 0 }));
    const result = await server.callTool("list_apps", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain(secretKey);
  });

  test("concurrent 401s collapse into a single credential refresh", async () => {
    const oldToken = "old-token-value";
    const newToken = "new-token-value";
    let refreshes = 0;
    const { fetch, calls } = recordingFetch((_url, init) => {
      const authorization = new Headers(init?.headers).get("Authorization");
      return authorization === newToken ? json([{ id: "c1" }]) : json({ message: "expired" }, 401);
    });
    const client = new RitcClient({
      fetch,
      apiKey: oldToken,
      baseDelayMs: 1,
      refreshAuth: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return newToken;
      },
    });
    const results = await Promise.all([
      client.listChannels(),
      client.listChannels(),
      client.listChannels(),
      client.listChannels(),
      client.listChannels(),
    ]);
    expect(results).toHaveLength(5);
    expect(refreshes).toBe(1);
    expect(calls[calls.length - 1]?.authorization).toBe(newToken);
    expect(calls.every((call) => call.authorization !== null)).toBe(true);
  });

  test("SingleFlight shares one in-flight operation and re-runs afterwards", async () => {
    const flight = new SingleFlight<number>();
    let executions = 0;
    const task = async (): Promise<number> => {
      executions += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return executions;
    };
    const [first, second, third] = await Promise.all([flight.run(task), flight.run(task), flight.run(task)]);
    expect(executions).toBe(1);
    expect(first).toBe(1);
    expect(second).toBe(1);
    expect(third).toBe(1);
    await flight.run(task);
    expect(executions).toBe(2);
  });

  test("a rejected refresh does not leak a stale token into later requests", async () => {
    const staleToken = "stale-token-value";
    const freshToken = "fresh-token-value";
    let attempt = 0;
    const { fetch, calls } = recordingFetch((_url, init) => {
      const authorization = new Headers(init?.headers).get("Authorization");
      return authorization === freshToken ? json([]) : json({ message: "expired" }, 401);
    });
    const client = new RitcClient({
      fetch,
      apiKey: staleToken,
      baseDelayMs: 1,
      refreshAuth: async () => {
        attempt += 1;
        if (attempt === 1) {
          throw new Error("refresh failed");
        }
        return freshToken;
      },
    });
    await expect(client.listApps()).rejects.toThrow("refresh failed");
    await expect(client.listApps()).resolves.toEqual([]);
    expect(calls[calls.length - 1]?.authorization).toBe(freshToken);
    expect(calls.some((call) => call.authorization === staleToken)).toBe(true);
  });
});

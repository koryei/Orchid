import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers) });
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

const TOKEN = "super-secret-token-value";
const CACHE_PARAMS = { subscriptionId: "sub", resourceGroupName: "rg1", name: "cache1" };

describe("SSRF and origin override", () => {
  test("refuses a base URL carrying userinfo credentials", async () => {
    const { fetch, calls } = mockFetch();
    const client = new OrchidClient({ fetch, baseUrl: "https://management.azure.com@evil.test" });
    await expect(client.operationsList()).rejects.toThrow("Credentials in URL are not allowed");
    expect(calls).toHaveLength(0);
  });

  test("keeps the request on the configured origin despite a hostile path", async () => {
    const { fetch, calls } = mockFetch();
    const client = new OrchidClient({ fetch, baseUrl: "https://management.azure.com" });
    const url = client.buildUrl("//evil.test/providers/Microsoft.Cache/operations");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.host).toBe("management.azure.com");
    await client.operationsList();
    const call = calls[0];
    if (!call) throw new Error("no call recorded");
    expect(new URL(call.url).origin).toBe("https://management.azure.com");
  });

  test("rejects non-http protocols supplied as the base URL", async () => {
    const { fetch } = mockFetch();
    const client = new OrchidClient({ fetch, baseUrl: "file:///etc/passwd" });
    await expect(client.operationsList()).rejects.toThrow("Unsupported protocol");
  });
});

describe("Path traversal in path parameters", () => {
  test("blocks ../ and encoded traversal in a path parameter", async () => {
    const { fetch, calls } = mockFetch();
    const client = new OrchidClient({ fetch });
    for (const hostile of ["../other", "..%2fother", "%2e%2e/other", "a/../../b"]) {
      await expect(client.redisGet({ ...CACHE_PARAMS, name: hostile })).rejects.toThrow(
        "Path traversal blocked"
      );
    }
    expect(calls).toHaveLength(0);
  });

  test("blocks encoded slashes and control characters", async () => {
    const { fetch } = mockFetch();
    const client = new OrchidClient({ fetch });
    await expect(client.redisGet({ ...CACHE_PARAMS, name: "cache\u0000x" })).rejects.toThrow(
      "Invalid control character"
    );
    await expect(client.redisGet({ ...CACHE_PARAMS, name: "x".repeat(600) })).rejects.toThrow(
      "Path parameter too long"
    );
  });

  test("still encodes benign separators instead of passing them through", async () => {
    const { fetch, calls } = mockFetch();
    const client = new OrchidClient({ fetch });
    await client.redisGet({ ...CACHE_PARAMS, name: "cache/1" });
    const call = calls[0];
    if (!call) throw new Error("no call recorded");
    expect(new URL(call.url).pathname.endsWith("/Redis/cache%2F1")).toBe(true);
  });
});

describe("Prototype pollution", () => {
  test("JSON __proto__ keys never mutate Object.prototype", async () => {
    const { fetch } = mockFetch();
    const client = new OrchidClient({ fetch });
    const polluted = JSON.parse('{"__proto__":{"polluted":"yes"},"location":"west"}') as Record<string, unknown>;
    await expect(client.redisCreate({ ...CACHE_PARAMS, body: polluted })).rejects.toThrow(
      "Forbidden key in payload"
    );
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("constructor.prototype payloads are refused by the client and the MCP schema", async () => {
    const { fetch } = mockFetch();
    const client = new OrchidClient({ fetch });
    const nested = JSON.parse('{"properties":{"constructor":{"prototype":{"x":1}}}}') as Record<string, unknown>;
    await expect(client.redisUpdate({ ...CACHE_PARAMS, body: nested })).rejects.toThrow(
      "Forbidden key in payload"
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("redis_update", {
      ...CACHE_PARAMS,
      body: { tags: JSON.parse('{"__proto__":"x"}') },
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Forbidden key");
  });
});

describe("CRLF and header injection", () => {
  test("refuses CRLF in custom header values and names", async () => {
    const { fetch } = mockFetch();
    const injected = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nX-Evil: 1" } });
    await expect(injected.operationsList()).rejects.toThrow("Invalid CRLF sequence");
    const badName = new OrchidClient({ fetch, headers: { "X Bad": "value" } });
    await expect(badName.operationsList()).rejects.toThrow("Invalid header name");
  });

  test("refuses a CRLF injected bearer token without echoing it", async () => {
    const { fetch } = mockFetch();
    const client = new OrchidClient({ fetch, accessToken: `abc\r\nX-Evil: ${TOKEN}` });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect((error as Error).message).toContain("Invalid CRLF sequence");
    expect((error as Error).message).not.toContain(TOKEN);
  });

  test("refuses CRLF in query values", async () => {
    const { fetch } = mockFetch();
    const client = new OrchidClient({ fetch });
    await expect(
      client.redisListUpgradeNotifications({ ...CACHE_PARAMS, history: 10, apiVersion: "1\r\nX: y" })
    ).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("ReDoS and denial of service in MCP schemas", () => {
  test("rejects oversized strings and arrays quickly", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch().fetch }));
    const huge = await server.callTool("redis_get", { ...CACHE_PARAMS, name: "x".repeat(300) });
    expect(huge.isError).toBe(true);
    const started = Date.now();
    const files = await server.callTool("redis_import_data", {
      ...CACHE_PARAMS,
      body: { files: Array.from({ length: 500 }, () => "a".repeat(100)) },
    });
    expect(files.isError).toBe(true);
    expect(Date.now() - started).toBeLessThan(2_000);
  });

  test("rejects deeply nested input without overflowing the stack", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch().fetch }));
    let nested: unknown = "leaf";
    for (let index = 0; index < 10_000; index += 1) {
      nested = { child: nested };
    }
    const result = await server.callTool("redis_get", { ...CACHE_PARAMS, name: "cache1", body: nested });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("nested too deeply");
  });

  test("rejects cyclic structures", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch().fetch }));
    const cyclic: Record<string, unknown> = { tags: {} };
    const inner = cyclic.tags as Record<string, unknown>;
    inner.self = cyclic;
    const result = await server.callTool("redis_update", { ...CACHE_PARAMS, body: cyclic });
    expect(result.isError).toBe(true);
  });
});

describe("Auth token leakage and refresh races", () => {
  test("error messages never contain the bearer token", async () => {
    const failing: FetchLike = async () => {
      throw new Error(`socket closed while sending Bearer ${TOKEN}`);
    };
    const client = new OrchidClient({ fetch: failing, accessToken: TOKEN, maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect((error as Error).message).not.toContain(TOKEN);
    expect((error as Error).message).toContain("[REDACTED]");
  });

  test("HTTP failures do not echo the token", async () => {
    const unauthorized: FetchLike = async () =>
      new Response(JSON.stringify({ error: `bad token ${TOKEN}` }), { status: 401 });
    const client = new OrchidClient({ fetch: unauthorized, accessToken: TOKEN, maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect((error as Error).message).not.toContain(TOKEN);
  });

  test("concurrent refreshes collapse into a single in-flight call", async () => {
    const client = new OrchidClient({ fetch: mockFetch().fetch });
    let refreshes = 0;
    const refresh = async (): Promise<boolean> => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return true;
    };
    const results = await Promise.all(Array.from({ length: 8 }, () => client.refreshOnce("token", refresh)));
    expect(results.every((value) => value)).toBe(true);
    expect(refreshes).toBe(1);
    await client.refreshOnce("token", refresh);
    expect(refreshes).toBe(2);
  });
});

describe("Schema hardening", () => {
  test("every MCP tool refuses a prototype key in a path parameter", () => {
    for (const tool of MCP_TOOLS) {
      const parsed = tool.inputSchema.safeParse({ subscriptionId: "__proto__" });
      expect(parsed.success).toBe(false);
    }
  });
});

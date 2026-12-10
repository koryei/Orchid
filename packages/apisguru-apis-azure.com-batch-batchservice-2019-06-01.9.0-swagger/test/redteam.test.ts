import { describe, expect, test } from "bun:test";
import { ApiError, BatchClient, redact, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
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

function toolByName(name: string): (typeof MCP_TOOLS)[number] {
  const tool = MCP_TOOLS.find((entry) => entry.name === name);
  if (!tool) {
    throw new Error(`${name} tool missing`);
  }
  return tool;
}

describe("red-team: SSRF and origin override", () => {
  test("keeps every request on the configured origin despite hostile paths", () => {
    const client = new BatchClient({ baseUrl: "https://acct.test" });
    const hostilePaths = ["/pools", "//evil.test/pools", "https://evil.test/pools", "/pools?next=https://evil.test"];
    for (const path of hostilePaths) {
      const url = client.buildUrl(path);
      expect(url.origin).toBe("https://acct.test");
      expect(url.hostname).toBe("acct.test");
    }
  });

  test("rejects credentials embedded in the base URL", () => {
    const client = new BatchClient({ baseUrl: "https://user:pass@acct.test" });
    expect(() => client.buildUrl("/pools")).toThrow("Credentials in the base URL are not allowed");
  });

  test("refuses to follow redirects that could pivot to another host", async () => {
    const fetchImpl: FetchLike = async () => new Response(null, { status: 302, headers: { Location: "https://evil.test/" } });
    const client = new BatchClient({ fetch: fetchImpl, baseUrl: "https://acct.test", maxRetries: 0 });
    await expect(client.poolList()).rejects.toThrow("Redirect responses are not followed");
  });

  test("rejects prototype keys smuggled through query parameters", () => {
    const client = new BatchClient({ baseUrl: "https://acct.test" });
    const query: Record<string, string> = JSON.parse('{"__proto__":"evil"}');
    expect(() => client.buildUrl("/pools", query)).toThrow("Forbidden query parameter name");
  });
});

describe("red-team: path traversal", () => {
  test("encodes dot-dot segments in ordinary path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new BatchClient({ fetch, baseUrl: "https://acct.test" });
    await client.poolGet("../../jobs/1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://acct.test");
    expect(url.pathname.startsWith("/pools/")).toBe(true);
    expect(url.pathname.includes("/jobs/1")).toBe(false);
  });

  test("blocks dot-dot segments and backslashes in file paths", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new BatchClient({ fetch, baseUrl: "https://acct.test" });
    await expect(client.fileGetFromTask("job", "task", "../../secrets.txt")).rejects.toThrow("Path traversal blocked");
    await expect(client.fileGetFromTask("job", "task", "wd\\..\\secrets.txt")).rejects.toThrow("Path traversal blocked");
  });

  test("keeps percent-encoded traversal inside the endpoint path", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new BatchClient({ fetch, baseUrl: "https://acct.test" });
    await client.fileGetFromTask("job", "task", "%2e%2e/secret.txt");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/jobs/job/tasks/task/files/%252e%252e/secret.txt");
    expect(url.pathname.includes("/../")).toBe(false);
  });

  test("rejects traversal in raw call templates", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new BatchClient({ fetch, baseUrl: "https://acct.test" });
    await expect(client.call({ method: "GET", path: "/pools/../../jobs", options: {}, pathParams: {} })).rejects.toThrow(
      "Path traversal blocked in request path"
    );
  });
});

describe("red-team: prototype pollution", () => {
  test("rejects __proto__ and constructor.prototype keys in JSON bodies", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new BatchClient({ fetch, baseUrl: "https://acct.test" });
    const topLevel: unknown = JSON.parse('{"id":"pool-1","__proto__":{"polluted":true}}');
    const nested: unknown = JSON.parse('{"a":{"constructor":{"prototype":{"polluted":true}}}}');
    await expect(client.poolAdd(topLevel)).rejects.toThrow("Forbidden property name");
    await expect(client.poolAdd(nested)).rejects.toThrow("Forbidden property name");
    expect(calls).toHaveLength(0);
  });

  test("rejects circular and over-deep JSON bodies", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new BatchClient({ fetch, baseUrl: "https://acct.test" });
    const circular: Record<string, unknown> = { id: "pool-1" };
    circular.self = circular;
    await expect(client.poolAdd(circular)).rejects.toThrow("circular reference");
    let deep: unknown = { leaf: true };
    for (let i = 0; i < 40; i += 1) {
      deep = { nested: deep };
    }
    await expect(client.poolAdd(deep)).rejects.toThrow("maximum nesting depth");
  });

  test("never mutates Object.prototype", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new BatchClient({ fetch, baseUrl: "https://acct.test" });
    await client.poolAdd(JSON.parse('{"__proto__":{"polluted":true}}')).catch(() => undefined);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(Object.prototype.hasOwnProperty.call(Object.prototype, "polluted")).toBe(false);
  });
});

describe("red-team: CRLF and header injection", () => {
  test("rejects CRLF in header values, names, credentials and query values", async () => {
    const { fetch } = mockFetch(() => json({}));
    const valueClient = new BatchClient({ fetch, maxRetries: 0, headers: { "x-evil": "a\r\nb" } });
    await expect(valueClient.poolList()).rejects.toThrow("Invalid CRLF sequence");
    const nameClient = new BatchClient({ fetch, maxRetries: 0, headers: { "x-evil\r\nInjected": "1" } });
    await expect(nameClient.poolList()).rejects.toThrow("Invalid header name");
    const hostClient = new BatchClient({ fetch, maxRetries: 0, headers: { Host: "evil.test" } });
    await expect(hostClient.poolList()).rejects.toThrow("Forbidden header: host");
    const credentialClient = new BatchClient({ fetch, maxRetries: 0, credential: "Bearer a\r\nX-Injected: 1" });
    await expect(credentialClient.poolList()).rejects.toThrow("Invalid CRLF sequence");
    const queryClient = new BatchClient({ fetch, maxRetries: 0 });
    await expect(queryClient.jobList({ filter: "state eq 'active'\r\nX-Injected: 1" })).rejects.toThrow(
      "Invalid CRLF sequence in query value"
    );
  });
});

describe("red-team: resource exhaustion in MCP schemas", () => {
  test("caps oversized path and query strings", () => {
    const tool = toolByName("pool_get");
    expect(tool.inputSchema.safeParse({ poolId: "a".repeat(2_000) }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ poolId: "pool-1", filter: "a".repeat(20_000) }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ poolId: "pool-1", ocpDate: "Fri\r\nX-Injected: 1" }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ poolId: "pool-1" }).success).toBe(true);
  });

  test("caps deep, wide and polluted JSON bodies", () => {
    const tool = toolByName("job_add");
    let deep: unknown = { leaf: true };
    for (let i = 0; i < 20; i += 1) {
      deep = { nested: deep };
    }
    expect(tool.inputSchema.safeParse({ body: deep }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ body: JSON.parse('{"__proto__":{"x":1}}') }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ body: new Array(5_000).fill("x") }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ body: { id: "job-1" } }).success).toBe(true);
  });

  test("parses hostile strings in linear time", () => {
    const tool = toolByName("job_list");
    const hostile = `${"a".repeat(4_000)}\r${"b".repeat(4_000)}`;
    const started = performance.now();
    const result = tool.inputSchema.safeParse({ filter: hostile });
    const elapsed = performance.now() - started;
    expect(result.success).toBe(false);
    expect(elapsed).toBeLessThan(500);
  });
});

describe("red-team: credential leakage and refresh races", () => {
  test("redacts bearer tokens from diagnostics", () => {
    const message = redact("Authorization: Bearer abcdefghijklmnop.qrstuvwx and SharedAccessSignature sig%3D1");
    expect(message).not.toContain("abcdefghijklmnop");
    expect(message).toContain("[redacted]");
  });

  test("refreshes a credential exactly once for concurrent callers", async () => {
    let refreshCount = 0;
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new BatchClient({
      fetch,
      baseUrl: "https://acct.test",
      credential: "stale",
      credentialTtlMs: 60_000,
      refreshCredential: async () => {
        refreshCount += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return { credential: `fresh-${refreshCount}`, expiresAt: Date.now() + 60_000 };
      },
    });
    await Promise.all(Array.from({ length: 10 }, () => client.poolList()));
    expect(refreshCount).toBe(1);
    expect(calls).toHaveLength(10);
    for (const call of calls) {
      expect(call.headers.get("Authorization")).toBe("fresh-1");
    }
    await client.poolList();
    expect(refreshCount).toBe(1);
  });

  test("forces a single refresh after a 401 and reuses the new token", async () => {
    let refreshCount = 0;
    const { fetch, calls } = mockFetch((_url, _init, call) => (call === 1 ? json({ code: "TokenExpired" }, 401) : json({ value: [] })));
    const client = new BatchClient({
      fetch,
      baseUrl: "https://acct.test",
      maxRetries: 2,
      baseDelayMs: 1,
      refreshCredential: () => {
        refreshCount += 1;
        return { credential: `token-${refreshCount}`, expiresAt: Date.now() + 60_000 };
      },
    });
    await client.poolList();
    expect(refreshCount).toBe(2);
    expect(calls[0]?.headers.get("Authorization")).toBe("token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("token-2");
  });

  test("never echoes the credential in ApiError messages or tool results", async () => {
    const { fetch } = mockFetch(() => json({ code: "ServerError" }, 500));
    const client = new BatchClient({ fetch, credential: "Bearer topsecretvalue", maxRetries: 0, baseUrl: "https://acct.test" });
    const error = await client.poolList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    const message = error instanceof Error ? error.message : "";
    expect(message).toContain("HTTP 500");
    expect(message).not.toContain("topsecretvalue");

    const failing: FetchLike = async () => {
      throw new Error("upstream rejected Bearer supersecrettokenvalue1234567890");
    };
    const server = createMcpServer(new BatchClient({ fetch: failing, baseUrl: "https://acct.test", maxRetries: 0, baseDelayMs: 1 }));
    const result = await server.callTool("pool_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text ?? "").not.toContain("supersecrettokenvalue1234567890");
  });
});

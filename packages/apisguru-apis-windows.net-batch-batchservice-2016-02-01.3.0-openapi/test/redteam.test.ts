import { describe, expect, test } from "bun:test";
import { BatchClient, createClient, type FetchLike } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (url: URL) => Response): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const SECRET = "super-secret-token-value";

describe("redteam: SSRF and origin override", () => {
  test("absolute path parameter cannot override the request origin", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new BatchClient({ fetch, baseUrl: "https://batch.core.windows.net" });
    await client.applicationGet("https://attacker.test/steal");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://batch.core.windows.net");
    expect(url.pathname.startsWith("/applications/")).toBe(true);
    expect(url.pathname.includes("//")).toBe(false);
  });

  test("protocol smuggling through the base URL is refused", () => {
    expect(() => new BatchClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/pools")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new BatchClient({ baseUrl: "javascript:alert(1)" }).buildUrl("/pools")).toThrow();
  });
});

describe("redteam: path traversal", () => {
  const attacks = ["../../../etc/passwd", "..%2f..%2fadmin", "%2e%2e/%2e%2e/secret", "a\\..\\b", "job\u0000id"];

  for (const attack of attacks) {
    test(`path parameter ${JSON.stringify(attack)} is rejected`, () => {
      const client = new BatchClient();
      expect(() => client.buildUrl("/jobs/{jobId}", { jobId: attack })).toThrow("Unsafe path parameter: jobId");
    });
  }

  test("unknown path parameters cannot be injected", () => {
    const client = new BatchClient();
    expect(() => client.buildUrl("/pools/{poolId}", { poolId: "p1", extra: "x" })).toThrow(
      "Unknown path parameter: extra"
    );
  });
});

describe("redteam: prototype pollution", () => {
  test("__proto__ in a JSON body is rejected before the request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new BatchClient({ fetch });
    const polluted = JSON.parse('{"__proto__":{"isAdmin":true}}') as Record<string, never>;
    await expect(client.poolAdd({ body: polluted })).rejects.toThrow("Unsafe request body key: __proto__");
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).isAdmin).toBeUndefined();
  });

  test("constructor.prototype nested in a body is rejected", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new BatchClient({ fetch });
    const polluted = JSON.parse('{"a":{"constructor":{"prototype":{"polluted":1}}}}') as Record<string, never>;
    await expect(client.poolAdd({ body: polluted })).rejects.toThrow("Unsafe request body key: constructor");
    expect(calls).toHaveLength(0);
  });

  test("__proto__ query key is rejected", () => {
    const client = new BatchClient();
    const query = JSON.parse('{"__proto__":"x"}') as Record<string, string>;
    expect(() => client.buildUrl("/pools", {}, query)).toThrow("Unsafe query parameter: __proto__");
  });

  test("MCP schema rejects polluted body payloads", () => {
    const tool = createMcpTools(new BatchClient()).find((entry) => entry.name === "pool_add");
    if (!tool) {
      throw new Error("pool_add tool missing");
    }
    const polluted = JSON.parse('{"body":{"__proto__":{"x":1}}}') as unknown;
    expect(tool.inputSchema.safeParse(polluted).success).toBe(false);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("CRLF in the bearer token is rejected", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new BatchClient({ fetch, token: "abc\r\nX-Injected: 1" });
    await expect(client.jobList()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("forbidden and malformed header names are rejected", async () => {
    const { fetch } = mockFetch(() => json({}));
    await expect(new BatchClient({ fetch, headers: { Host: "evil.test" } }).jobList()).rejects.toThrow(
      "Forbidden header: Host"
    );
    await expect(new BatchClient({ fetch, headers: { "Bad Header": "x" } }).jobList()).rejects.toThrow(
      "Invalid header name"
    );
  });
});

describe("redteam: ReDoS and payload limits", () => {
  test("deeply nested MCP body is rejected without blowing the stack", () => {
    const tool = createMcpTools(new BatchClient()).find((entry) => entry.name === "pool_add");
    if (!tool) {
      throw new Error("pool_add tool missing");
    }
    let nested = "1";
    for (let i = 0; i < 200; i += 1) {
      nested = `[${nested}]`;
    }
    const payload = JSON.parse(`{"body":${nested}}`) as unknown;
    expect(tool.inputSchema.safeParse(payload).success).toBe(false);
    expect(tool.inputSchema.safeParse({ body: { id: "pool-1" } }).success).toBe(true);
  });

  test("oversized query values are rejected by the MCP schema", () => {
    const tool = createMcpTools(new BatchClient()).find((entry) => entry.name === "pool_list");
    if (!tool) {
      throw new Error("pool_list tool missing");
    }
    expect(tool.inputSchema.safeParse({ query: { $filter: "a".repeat(9000) } }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ query: { $filter: "state eq 'active'" } }).success).toBe(true);
  });

  test("SDK rejects control characters in query values", () => {
    const client = new BatchClient();
    expect(() => client.buildUrl("/pools", {}, { $filter: "a\r\nb" })).toThrow(
      "Invalid control character in query parameter: $filter"
    );
  });
});

describe("redteam: token leakage and OAuth refresh races", () => {
  test("network errors never echo the bearer token", async () => {
    const fetchImpl: FetchLike = async () => {
      throw new Error(`connect failed for Authorization: Bearer ${SECRET}`);
    };
    const client = new BatchClient({ fetch: fetchImpl, token: SECRET, maxRetries: 0 });
    const error = await client.jobList().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message.includes(SECRET)).toBe(false);
      expect(error.message.includes("[redacted]")).toBe(true);
    }
  });

  test("MCP tool errors never echo the bearer token", async () => {
    const fetchImpl: FetchLike = async () => {
      throw new Error(`boom ${SECRET}`);
    };
    const server = createMcpServer(new BatchClient({ fetch: fetchImpl, token: SECRET, maxRetries: 0 }));
    const result = await server.callTool("pool_get", { poolId: "pool-1" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.includes(SECRET)).toBe(false);
  });

  test("concurrent callers share a single token refresh", async () => {
    let refreshes = 0;
    const tokenProvider = async (): Promise<string> => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return SECRET;
    };
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, tokenProvider });
    await Promise.all([client.poolList(), client.jobList(), client.taskList("job-1")]);
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(3);
    expect(calls.every((call) => call.headers.get("Authorization") === `Bearer ${SECRET}`)).toBe(true);
  });
});

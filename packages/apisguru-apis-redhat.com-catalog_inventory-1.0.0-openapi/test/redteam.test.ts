import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";
import { checkJsonBounds, MAX_FIELD_LENGTH, MAX_OBJECT_ENTRIES, redactSecrets } from "../src/security";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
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

const TASK_ID = "3fa85f64-5717-4562-b3fc-2c963f66afa6";
const SECRET = "sup3r-s3cr3t-token-value";

describe("redteam: SSRF and origin override", () => {
  test("rejects an origin-override path before any request is sent", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    expect(() => client.buildUrl("//evil.example/steal")).toThrow("URL origin mismatch");
    expect(() => client.buildUrl("\\\\evil.example/steal")).toThrow("URL origin mismatch");
    expect(calls).toHaveLength(0);
  });

  test("rejects a userinfo-bearing, fragment-bearing or non-http base URL", () => {
    expect(() => new OrchidClient({ baseUrl: "https://user:pass@api.example" })).toThrow("credentials");
    expect(() => new OrchidClient({ baseUrl: "https://api.example/#evil" })).toThrow("fragment");
    expect(() => new OrchidClient({ baseUrl: "file:///etc/passwd" })).toThrow("Unsupported protocol");
    expect(() => new OrchidClient({ baseUrl: "not a url" })).toThrow("Invalid base URL");
  });

  test("keeps the request on the configured origin for a normal path", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: [] }));
    const client = createClient({ fetch, baseUrl: "https://api.example.test/v1" });
    await client.listSources();
    expect(new URL(calls[0]?.url ?? "").origin).toBe("https://api.example.test");
  });
});

describe("redteam: path traversal", () => {
  test("rejects traversal and encoded separators in a resource id", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    for (const attack of ["../../etc/passwd", "%2e%2e%2fadmin", "1%2F2", "..\\windows", "1/2", "1?x=2", "0x10"]) {
      await expect(client.showSource(attack)).rejects.toThrow("Invalid resource id");
    }
    expect(calls).toHaveLength(0);
  });

  test("rejects traversal in a raw path passed to buildUrl", () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.buildUrl("/sources/../admin")).toThrow("Path traversal rejected");
    expect(() => client.buildUrl("/sources/%2e%2e/admin")).toThrow("Encoded path traversal rejected");
    expect(() => client.buildUrl("/sources/%2Fadmin")).toThrow("Encoded path traversal rejected");
    expect(() => client.buildUrl("/sources/..\\admin")).toThrow("URL origin mismatch");
    expect(() => client.buildUrl("/sources/a\u0000b")).toThrow("Invalid character in request path");
  });

  test("rejects traversal in an MCP id before the SDK is called", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("show_source", { id: "../admin" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("resource id must be numeric");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: prototype pollution", () => {
  test("rejects __proto__ and constructor in filter and sort keys", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: [] }));
    const client = new OrchidClient({ fetch });
    const pollutedFilter = JSON.parse('{"__proto__":{"isAdmin":true}}') as Record<string, string>;
    await expect(client.listSources({ filter: pollutedFilter })).rejects.toThrow("Unsafe query key rejected");
    await expect(client.listSources({ sortBy: { constructor: "desc" } })).rejects.toThrow("Unsafe query key rejected");
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).isAdmin).toBeUndefined();
  });

  test("rejects a polluted query key in buildUrl", () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    const polluted = JSON.parse('{"__proto__":"x"}') as Record<string, string>;
    expect(() => client.buildUrl("/sources", polluted)).toThrow("Unsafe query key rejected");
    expect(() => client.buildUrl("/sources", {}, [["filter[__proto__]", "x"]])).toThrow("Unsafe query key rejected");
    expect(() => client.buildUrl("/sources", {}, [["filter[a]=b", "x"]])).toThrow("Invalid query parameter name");
  });

  test("rejects __proto__ in an MCP JSON body schema", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "post_graphql");
    if (!tool) {
      throw new Error("post_graphql tool missing");
    }
    const variables = JSON.parse('{"__proto__":{"polluted":true}}') as Record<string, unknown>;
    expect(tool.inputSchema.safeParse({ query: "{ sources { id } }", variables }).success).toBe(false);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CRLF and control characters in a configured header value", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    for (const value of ["a\r\nX-Injected: 1", "a\nb", "a\rb", "a\u0000b"]) {
      const client = new OrchidClient({ fetch, headers: { "X-Evil": value } });
      await expect(client.listTags()).rejects.toThrow();
    }
    expect(calls).toHaveLength(0);
  });

  test("rejects an invalid header name", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "Bad Header\r\n": "1" } });
    await expect(client.listTags()).rejects.toThrow("Invalid header name");
    expect(calls).toHaveLength(0);
  });

  test("sets only sanitised headers on the wire", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: [] }));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "abc-123", Authorization: `Bearer ${SECRET}` } });
    await client.listTags();
    const headers = calls[0]?.headers;
    expect(headers?.get("x-trace")).toBe("abc-123");
    expect(headers?.get("authorization")).toBe(`Bearer ${SECRET}`);
    expect(headers?.get("accept")).toBe("application/json");
  });
});

describe("redteam: ReDoS, oversized and deep-nesting payloads", () => {
  test("measures deep nesting iteratively without overflowing the stack", () => {
    let deep: unknown = "leaf";
    for (let i = 0; i < 20_000; i += 1) {
      deep = { child: deep };
    }
    expect(checkJsonBounds(deep)).toContain("nesting exceeds");
  });

  test("refuses an oversized GraphQL query through the MCP schema", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "post_graphql");
    if (!tool) {
      throw new Error("post_graphql tool missing");
    }
    const started = Date.now();
    expect(tool.inputSchema.safeParse({ query: "a".repeat(64) }).success).toBe(true);
    expect(tool.inputSchema.safeParse({ query: "a".repeat(1_000_000) }).success).toBe(false);
    expect(Date.now() - started).toBeLessThan(1_000);
  });

  test("refuses an oversized or deeply nested variables object", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "post_graphql");
    if (!tool) {
      throw new Error("post_graphql tool missing");
    }
    let nested: unknown = 1;
    for (let i = 0; i < 50; i += 1) {
      nested = { level: nested };
    }
    const variables = nested as Record<string, unknown>;
    expect(tool.inputSchema.safeParse({ query: "{ a }", variables }).success).toBe(false);
    const many: Record<string, number> = {};
    for (let i = 0; i < 100; i += 1) {
      many[`k${i}`] = i;
    }
    expect(tool.inputSchema.safeParse({ query: "{ a }", variables: many }).success).toBe(false);
  });

  test("refuses an oversized or deeply nested request body in the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    let nested: unknown = 1;
    for (let i = 0; i < 50; i += 1) {
      nested = { level: nested };
    }
    const body = JSON.parse(JSON.stringify({ query: "{ a }", variables: nested })) as { query: string };
    await expect(client.postGraphQL(body)).rejects.toThrow("Refused request body");
    await expect(client.postGraphQL({ query: "a".repeat(200_000) })).rejects.toThrow("Refused request body");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: token leakage and concurrent refresh", () => {
  test("redacts the auth token from a network error message", async () => {
    const fetchImpl: FetchLike = () => Promise.reject(new Error(`connect failed for Bearer ${SECRET}`));
    const client = new OrchidClient({ fetch: fetchImpl, headers: { Authorization: `Bearer ${SECRET}` }, maxRetries: 0 });
    const error = await client.listTags().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(String((error as Error).message)).not.toContain(SECRET);
    expect(String((error as Error).message)).toContain("[redacted]");
  });

  test("redacts the auth token from an ApiError message", () => {
    const error = new ApiError(`HTTP 401 for token ${SECRET}`, 401, {});
    expect(error.message).not.toContain(SECRET);
  });

  test("redacts the token from MCP tool error results", async () => {
    const fetchImpl: FetchLike = () => Promise.reject(new Error(`boom Bearer ${SECRET}`));
    const server = createMcpServer(
      new OrchidClient({ fetch: fetchImpl, headers: { Authorization: `Bearer ${SECRET}` }, maxRetries: 0 })
    );
    const result = await server.callTool("list_tags", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain(SECRET);
  });

  test("redacts token-shaped substrings from arbitrary messages", () => {
    const out = redactSecrets("GET https://u:p@api.example/v1?token=abc123&x=1");
    expect(out).not.toContain("abc123");
    expect(out).not.toContain("u:p@");
    expect(out).toContain("x=1");
  });

  test("a concurrent refresh burst sends one request per call and never leaks", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: [] }));
    const client = new OrchidClient({ fetch, headers: { Authorization: `Bearer ${SECRET}` }, maxRetries: 0 });
    const results = await Promise.all(
      Array.from({ length: 25 }, () => client.refreshSource("7").then(() => "ok" as const))
    );
    expect(results.every((value) => value === "ok")).toBe(true);
    expect(calls).toHaveLength(25);
    expect(calls.every((call) => call.method === "PATCH")).toBe(true);
    expect(calls.every((call) => new URL(call.url).origin === "https://cloud.redhat.com")).toBe(true);
  });

  test("a refresh failure does not expose the token to the caller", async () => {
    const fetchImpl: FetchLike = async () => {
      throw new Error(`refresh rejected for ${SECRET}`);
    };
    const client = new OrchidClient({ fetch: fetchImpl, headers: { Authorization: `Bearer ${SECRET}` }, maxRetries: 0 });
    const results = await Promise.allSettled([client.refreshSource("7"), client.refreshSource("7")]);
    for (const result of results) {
      expect(result.status).toBe("rejected");
      if (result.status === "rejected") {
        expect(String(result.reason)).not.toContain(SECRET);
      }
    }
  });
});

describe("redteam: depth pass on remaining hostile surfaces", () => {
  test("rejects an oversized GraphQL operationName", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "post_graphql");
    if (!tool) {
      throw new Error("post_graphql tool missing");
    }
    const tooLong = { query: "{ a }", operationName: "b".repeat(MAX_FIELD_LENGTH + 1) };
    expect(tool.inputSchema.safeParse(tooLong).success).toBe(false);
    expect(tool.inputSchema.safeParse({ query: "{ a }", operationName: "Sources" }).success).toBe(true);
  });

  test("rejects a polluted tag body and an empty tag list", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "tag_service_inventory");
    if (!tool) {
      throw new Error("tag_service_inventory tool missing");
    }
    const polluted = JSON.parse('{"id":"1","tags":[{"__proto__":{"x":1}}]}') as Record<string, unknown>;
    expect(tool.inputSchema.safeParse(polluted).success).toBe(false);
    expect(tool.inputSchema.safeParse({ id: "1", tags: [] }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ id: "1", tags: [{ tag: "/a=b" }] }).success).toBe(true);
  });

  test("rejects a polluted order body and a traversal plan id", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "order_service_offering");
    if (!tool) {
      throw new Error("order_service_offering tool missing");
    }
    const polluted = JSON.parse('{"id":"1","serviceParameters":{"constructor":{"prototype":{"x":1}}}}');
    expect(tool.inputSchema.safeParse(polluted).success).toBe(false);
    expect(tool.inputSchema.safeParse({ id: "1", servicePlanId: "../9" }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ id: "1", servicePlanId: "9" }).success).toBe(true);
  });

  test("rejects deep nesting in a task output body", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "update_task");
    if (!tool) {
      throw new Error("update_task tool missing");
    }
    let nested: unknown = 1;
    for (let i = 0; i < 40; i += 1) {
      nested = { level: nested };
    }
    const input = { id: TASK_ID, output: nested };
    expect(tool.inputSchema.safeParse(input).success).toBe(false);
    expect(tool.inputSchema.safeParse({ id: TASK_ID, output: { ok: true } }).success).toBe(true);
  });

  test("rejects out-of-range pagination and too many filter entries", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "list_sources");
    if (!tool) {
      throw new Error("list_sources tool missing");
    }
    expect(tool.inputSchema.safeParse({ limit: 0 }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ limit: 1001 }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ offset: -1 }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ limit: Number.POSITIVE_INFINITY }).success).toBe(false);
    const many: Record<string, number> = {};
    for (let i = 0; i < MAX_OBJECT_ENTRIES + 1; i += 1) {
      many[`k${i}`] = i;
    }
    expect(tool.inputSchema.safeParse({ filter: many }).success).toBe(false);
  });

  test("rejects a query key with metacharacters or a control character", () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.buildUrl("/sources", { "a b": "1" })).toThrow("Invalid query key");
    expect(() => client.buildUrl("/sources", { "a&b": "1" })).toThrow("Invalid query key");
    expect(() => client.buildUrl("/sources", { "a\u0000": "1" })).toThrow("Invalid query key");
    expect(() => client.buildUrl("/sources", {}, [["filter[a\u0000]", "1"]])).toThrow("Invalid query parameter name");
  });

  test("rejects traversal in a task UUID", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.showTask("../tasks/1")).rejects.toThrow("Invalid task UUID");
    await expect(client.updateTask(`${TASK_ID}/../../sources`, {})).rejects.toThrow("Invalid task UUID");
    expect(calls).toHaveLength(0);
  });

  test("redacts a token-shaped unknown tool name", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool(`evil?token=${SECRET}`, {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain(SECRET);
  });
});

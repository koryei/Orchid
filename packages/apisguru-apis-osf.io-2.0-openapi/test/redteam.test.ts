import { describe, expect, test } from "bun:test";
import {
  MAX_STRING,
  OrchidClient,
  createClient,
  safePayload,
  type FetchLike,
} from "../src/client";
import {
  MCP_TOOLS,
  createMcpServer,
  createMcpTools,
  scanUnsafeInput,
  toolInputSchema,
} from "../src/mcp";

interface Recorded {
  url: string;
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
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/vnd.api+json" },
  });
}

describe("redteam: SSRF and origin override", () => {
  test("absolute URLs and protocol-relative values cannot escape the origin", () => {
    const client = createClient();
    for (const hostile of ["//evil.test/x", "https://evil.test/", "a/b", "..%2f.."]) {
      expect(() => client.buildUrl("/nodes/{node_id}/", { node_id: hostile })).toThrow(
        "Invalid path parameter: node_id"
      );
    }
    const url = client.buildUrl("/nodes/{node_id}/", { node_id: "evil.test:8080" });
    expect(url.origin).toBe("https://api.test.osf.io");
    expect(url.pathname).toBe("/v2/nodes/evil.test%3A8080/");
  });

  test("credentials embedded in the base URL are refused", () => {
    const client = new OrchidClient({ baseUrl: "https://user:pass@api.test.osf.io/v2" });
    expect(() => client.buildUrl("/nodes/")).toThrow("URL origin mismatch (SSRF blocked)");
  });

  test("unsupported protocols never reach fetch", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/nodes/")).toThrow("Unsupported protocol");
  });
});

describe("redteam: path traversal", () => {
  test("dot segments and encoded slashes are rejected at every encoding depth", () => {
    const client = createClient();
    const hostile = [
      "..",
      ".",
      "../etc/passwd",
      "..%2f..%2fetc",
      "%2e%2e%2f",
      "%252e%252e%252f",
      "a%5c..%5cb",
      "a\\b",
      "a/b",
    ];
    for (const value of hostile) {
      expect(() => client.buildUrl("/files/{file_id}/", { file_id: value })).toThrow(
        "Invalid path parameter: file_id"
      );
    }
  });

  test("control characters and oversized path parameters are rejected", () => {
    const client = createClient();
    expect(() => client.buildUrl("/files/{file_id}/", { file_id: "a\nb" })).toThrow(
      "Invalid path parameter: file_id"
    );
    expect(() => client.buildUrl("/files/{file_id}/", { file_id: "a%00b" })).toThrow(
      "Invalid path parameter: file_id"
    );
    expect(() => client.buildUrl("/files/{file_id}/", { file_id: "x".repeat(600) })).toThrow(
      "Invalid path parameter: file_id"
    );
  });
});

describe("redteam: prototype pollution", () => {
  test("__proto__ and constructor keys are stripped from request bodies", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: { id: "new" } }, 201));
    const client = new OrchidClient({ fetch });
    const hostile = JSON.parse(
      '{"data":{"type":"nodes","attributes":{"__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}},"title":"ok"}}}'
    ) as unknown;
    await client.ops.nodes_create({ body: hostile });
    const sent = JSON.parse(calls[0]?.body ?? "null") as {
      data: { attributes: Record<string, unknown> };
    };
    expect(sent.data.attributes.title).toBe("ok");
    expect(Object.prototype.hasOwnProperty.call(sent.data.attributes, "__proto__")).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(sent.data.attributes, "constructor")).toBe(false);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("prototype keys in query strings are rejected before the request", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: [] }));
    const client = new OrchidClient({ fetch });
    const query = JSON.parse('{"__proto__":"polluted"}') as Record<string, string>;
    await expect(client.ops.nodes_list({ query })).rejects.toThrow("Invalid query parameter");
    expect(calls).toHaveLength(0);
  });

  test("safePayload drops prototype keys and keeps real data", () => {
    const hostile = JSON.parse('{"__proto__":{"x":1},"keep":2}') as Record<string, unknown>;
    const cleaned = safePayload(hostile) as Record<string, unknown>;
    expect(cleaned.keep).toBe(2);
    expect(Object.keys(cleaned)).toEqual(["keep"]);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("CRLF in header values is rejected", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: [] }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.ops.nodes_list({ headers: { "X-Trace": "ok\r\nSet-Cookie: pwned=1" } })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    await expect(
      client.ops.nodes_list({ headers: { "X-Trace": "ok\nX-Injected: 1" } })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(calls).toHaveLength(0);
  });

  test("CRLF inside a header name is rejected", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: [] }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.ops.nodes_list({ headers: { "X-Trace\r\nX-Injected": "1" } })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: ReDoS, oversized payloads and deep nesting", () => {
  test("deeply nested bodies are rejected without exhausting the stack", () => {
    const schema = toolInputSchema("/nodes/");
    let deep: unknown = "leaf";
    for (let i = 0; i < 500; i += 1) {
      deep = { nested: deep };
    }
    const started = Date.now();
    const result = schema.safeParse({ body: deep });
    expect(Date.now() - started).toBeLessThan(1000);
    expect(result.success).toBe(false);
    expect(scanUnsafeInput(deep)).toContain("nesting exceeds");
  });

  test("oversized strings and arrays are rejected quickly", () => {
    const schema = toolInputSchema("/nodes/{node_id}/");
    const started = Date.now();
    expect(schema.safeParse({ query: { q: "a".repeat(MAX_STRING + 1) } }).success).toBe(false);
    expect(schema.safeParse({ body: "a".repeat(MAX_STRING + 1) }).success).toBe(false);
    expect(schema.safeParse({ query: { q: new Array(20_000).fill("x") } }).success).toBe(false);
    expect(Date.now() - started).toBeLessThan(1000);
  });

  test("every generated MCP tool schema refuses hostile keys and accepts clean input", () => {
    const protoQuery = JSON.parse('{"__proto__":"x"}') as unknown;
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({ query: protoQuery }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ headers: { "X-Test": "a\r\nb" } }).success).toBe(false);
      expect(tool.inputSchema.safeParse({}).success).toBe(true);
    }
  });
});

describe("redteam: auth token leakage and refresh races", () => {
  const TOKEN = "subq-live-token-value-1234";

  test("tokens are redacted from surfaced transport errors", async () => {
    const fetchImpl: FetchLike = async () => {
      throw new Error(`connect failed for Bearer ${TOKEN}`);
    };
    const client = new OrchidClient({
      fetch: fetchImpl,
      headers: { Authorization: `Bearer ${TOKEN}` },
      maxRetries: 0,
    });
    const error = await client.ops.nodes_list().catch((err: unknown) => err);
    const message = error instanceof Error ? error.message : "";
    expect(message).not.toContain(TOKEN);
    expect(message).toContain("[redacted]");
  });

  test("tokens are redacted from MCP tool error results", async () => {
    const fetchImpl: FetchLike = async () => {
      throw new Error(`boom ${TOKEN}`);
    };
    const tools = createMcpTools(
      new OrchidClient({
        fetch: fetchImpl,
        headers: { Authorization: `Bearer ${TOKEN}` },
        maxRetries: 0,
      })
    );
    const tool = tools.find((entry) => entry.operationId === "nodes_list");
    if (!tool) {
      throw new Error("nodes_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain(TOKEN);
  });

  test("concurrent 401 responses share exactly one refresh", async () => {
    let refreshes = 0;
    const { fetch } = mockFetch((_url, init) => {
      const auth = new Headers(init?.headers).get("Authorization");
      return auth === "Bearer fresh" ? json({ data: [] }) : json({ errors: [] }, 401);
    });
    const client = new OrchidClient({
      fetch,
      headers: { Authorization: "Bearer stale" },
      refreshAuth: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return { Authorization: "Bearer fresh" };
      },
    });
    const results = await Promise.all([
      client.ops.nodes_list(),
      client.ops.users_list(),
      client.ops.preprints_list(),
      client.ops.registrations_list(),
      client.ops.taxonomies_list(),
    ]);
    expect(results).toHaveLength(5);
    expect(refreshes).toBe(1);
  });

  test("refreshed headers are themselves CRLF-sanitised", async () => {
    const { fetch } = mockFetch(() => json({ errors: [] }, 401));
    const server = createMcpServer(
      new OrchidClient({
        fetch,
        maxRetries: 0,
        refreshAuth: () => ({ Authorization: "Bearer ok\r\nX-Injected: 1" }),
      })
    );
    const result = await server.callTool("nodes_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Invalid CRLF sequence in header value");
  });
});

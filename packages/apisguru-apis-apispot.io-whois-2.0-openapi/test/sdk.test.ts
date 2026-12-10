import { describe, expect, test } from "bun:test";
import {
  ApiError,
  BulkWhoisClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : null,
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

const sampleBatch = {
  id: "b_1",
  status: "completed",
  operation: "whois",
  completed: true,
  count: 2,
  created_at: "2024-01-01T00:00:00.000Z",
  results: [{ domain: "foo.com" }, { domain: "foo.net" }],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /batch",
      "POST /batch",
      "DELETE /batch/{id}",
      "GET /batch/{id}",
      "GET /db",
      "GET /domains/{domain}/check",
      "GET /domains/{domain}/rank",
      "GET /domains/{domain}/whois",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("BulkWhoisClient", () => {
  test("getBatches hits /batch and sends the API key header", async () => {
    const { fetch, calls } = mockFetch(() => json({ batches: [sampleBatch] }));
    const client = new BulkWhoisClient({ fetch, apiKey: "secret-key" });
    const result = await client.getBatches();
    expect(result.batches?.[0]?.id).toBe("b_1");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://apispot.io/api/v2/batch");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("X-API-KEY")).toBe("secret-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createBatch posts the normalized payload as JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleBatch));
    const client = createClient({ fetch });
    const batch = await client.createBatch({
      operation: "whois",
      domains: ["Foo.COM", "foo.net"],
      options: { format: "json" },
    });
    expect(batch.completed).toBe(true);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      operation: "whois",
      domains: ["foo.com", "foo.net"],
      options: { format: "json" },
    });
    await expect(client.createBatch({ operation: "check", domains: [] })).rejects.toThrow(
      "at least one domain"
    );
  });

  test("getBatch and deleteBatch address the batch id path", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(sampleBatch) : new Response("", { status: 200 })
    );
    const client = new BulkWhoisClient({ fetch });
    const batch = await client.getBatch("b_1");
    expect(batch.count).toBe(2);
    await expect(client.deleteBatch("b_1")).resolves.toBeUndefined();
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      "GET /api/v2/batch/b_1",
      "DELETE /api/v2/batch/b_1",
    ]);
  });

  test("queryDb encodes the query string", async () => {
    const { fetch, calls } = mockFetch(() => json({ total: 1, domains: ["foo.com"] }));
    const client = new BulkWhoisClient({ fetch });
    const result = await client.queryDb("foo.com");
    expect(result.total).toBe(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v2/db");
    expect(url.searchParams.get("query")).toBe("foo.com");
    await expect(client.queryDb("  ")).rejects.toThrow("must not be empty");
  });

  test("checkDomain and domainRank decode their payloads", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/check") ? json({ isAvailable: true }) : json({ rank: 42.5 })
    );
    const client = new BulkWhoisClient({ fetch });
    const check = await client.checkDomain("Example.com");
    expect(check.isAvailable).toBe(true);
    const rank = await client.domainRank("example.com");
    expect(rank.rank).toBe(42.5);
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/api/v2/domains/example.com/check",
      "/api/v2/domains/example.com/rank",
    ]);
  });

  test("whois forwards the optional format and tolerates plain text", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response("Domain Name: EXAMPLE.COM", { status: 200 })
    );
    const client = new BulkWhoisClient({ fetch });
    const raw = await client.whois("example.com", { format: "raw" });
    expect(raw).toBe("Domain Name: EXAMPLE.COM");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v2/domains/example.com/whois");
    expect(url.searchParams.get("format")).toBe("raw");
  });

  test("rejects path traversal and invalid domains", async () => {
    const client = new BulkWhoisClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.getBatch("../secret")).rejects.toThrow("Unsafe path parameter");
    await expect(client.checkDomain("a/b.com")).rejects.toThrow("Invalid domain");
    await expect(client.domainRank("no-dot")).rejects.toThrow("Invalid domain");
    expect(() => client.buildUrl("/batch/{id}", {})).toThrow("Missing required path parameter");
  });

  test("rejects unsupported protocols and normalizes the base path", () => {
    expect(() => new BulkWhoisClient({ baseUrl: "ftp://example.test" }).buildUrl("/batch")).toThrow(
      "Unsupported protocol"
    );
    const client = new BulkWhoisClient({ baseUrl: "https://example.test/api/v2/" });
    expect(client.buildUrl("/batch").toString()).toBe("https://example.test/api/v2/batch");
    expect(client.buildUrl("/db", {}, { query: "foo", empty: "" }).toString()).toBe(
      "https://example.test/api/v2/db?query=foo"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ batches: [] })
    );
    const client = new BulkWhoisClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getBatches()).resolves.toEqual({ batches: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new BulkWhoisClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getBatches().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "missing" }, 404));
    const client = new BulkWhoisClient({ fetch, maxRetries: 3 });
    await expect(client.getBatch("nope")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new BulkWhoisClient({ fetch, maxRetries: 0 });
    await expect(client.getBatches()).rejects.toThrow("Malformed JSON response");
  });

  test("forwards custom headers and aborts via the caller signal", async () => {
    const controller = new AbortController();
    const seen: Headers[] = [];
    const fetchImpl: FetchLike = (_input, init) => {
      seen.push(new Headers(init?.headers));
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    };
    const client = new BulkWhoisClient({ fetch: fetchImpl, headers: { "X-Trace": "abc" }, maxRetries: 0 });
    await expect(client.getBatches({ signal: controller.signal })).rejects.toThrow("aborted");
    expect(seen[0]?.get("X-Trace")).toBe("abc");
  });

  test("rejects CRLF header injection", async () => {
    const client = new BulkWhoisClient({
      fetch: mockFetch(() => json({ batches: [] })).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.getBatches()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("check_domain handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ isAvailable: false }));
    const tools = createMcpTools(new BulkWhoisClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "check_domain");
    if (!tool) {
      throw new Error("check_domain tool missing");
    }
    const result = await tool.handler({ domain: "example.com" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"isAvailable\":false}");
  });

  test("whois validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "nope" }, 401));
    const server = createMcpServer(new BulkWhoisClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("whois", { domain: "not a domain" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("whois", { domain: "example.com", format: "json" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("create_batch and delete_batch handlers run end to end", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/batch") ? json(sampleBatch) : json({ ok: true })
    );
    const server = createMcpServer(new BulkWhoisClient({ fetch }));
    const created = await server.callTool("create_batch", {
      operation: "check",
      domains: ["foo.com"],
      options: { format: "formatted" },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").id).toBe("b_1");
    const deleted = await server.callTool("delete_batch", { id: "b_1" });
    expect(deleted.content[0]?.text).toBe("{\"deleted\":\"b_1\"}");
    expect(calls.map((call) => call.method)).toEqual(["POST", "DELETE"]);
    const empty = await server.callTool("create_batch", { operation: "whois", domains: [] });
    expect(empty.isError).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new BulkWhoisClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-apispot.io-whois-2.0-openapi");
    expect(server.version).toBe("2.0");
  });
});

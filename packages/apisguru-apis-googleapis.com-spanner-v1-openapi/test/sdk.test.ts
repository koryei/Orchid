import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SpannerClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, toolNameFor } from "../src/mcp";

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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const BASE = "https://spanner.googleapis.com";
const DATABASE = "projects/demo/instances/main/databases/orders";

describe("endpoint manifest", () => {
  test("covers every OpenAPI operation with method, path and operation id", () => {
    expect(SDK_ENDPOINTS).toHaveLength(40);
    const byId = new Map(SDK_ENDPOINTS.map((entry) => [entry.operationId, entry]));
    expect(byId.get("spanner.projects.instances.databases.getDdl")).toEqual({
      method: "GET",
      path: "/v1/{database}/ddl",
      operationId: "spanner.projects.instances.databases.getDdl",
    });
    expect(byId.get("spanner.projects.instances.databases.updateDdl")?.method).toBe("PATCH");
    expect(byId.get("spanner.projects.instances.databases.dropDatabase")?.method).toBe("DELETE");
    expect(byId.get("spanner.projects.instances.databases.sessions.executeSql")?.path).toBe(
      "/v1/{session}:executeSql"
    );
    expect(byId.get("spanner.projects.instances.databases.sessions.batchCreate")?.path).toBe(
      "/v1/{database}/sessions:batchCreate"
    );
    expect(byId.get("spanner.projects.instances.backups.copy")?.path).toBe(
      "/v1/{parent}/backups:copy"
    );
  });
});

describe("SpannerClient", () => {
  test("getDatabaseDdl calls the typed endpoint with the default base URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ statements: ["CREATE TABLE t (id INT64)"] }));
    const client = new SpannerClient({ fetch });
    const ddl = await client.getDatabaseDdl(DATABASE);
    expect(ddl).toEqual({ statements: ["CREATE TABLE t (id INT64)"] });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(`${BASE}/v1/${DATABASE}/ddl`);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("call() forwards query parameters and keeps resource-name slashes", async () => {
    const { fetch, calls } = mockFetch(() => json({ sessions: [] }));
    const client = createClient({ fetch });
    await client.call("spanner.projects.instances.databases.sessions.list", {
      path: { database: DATABASE },
      query: { pageSize: 10, filter: "labels.env:dev", pageToken: undefined },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/v1/${DATABASE}/sessions`);
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("filter")).toBe("labels.env:dev");
    expect(url.searchParams.has("pageToken")).toBe(false);
  });

  test("call() serialises JSON bodies and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "tx-1" }));
    const client = new SpannerClient({ fetch, accessToken: "test-token" });
    await client.commit("projects/p/instances/i/databases/d/sessions/s1", { transactionId: "tx-1" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(`${BASE}/v1/projects/p/instances/i/databases/d/sessions/s1:commit`);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ transactionId: "tx-1" });
  });

  test("rejects path traversal and unknown operations", async () => {
    const client = new SpannerClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.call("spanner.projects.instances.databases.getDdl", { path: { database: "../secret" } })
    ).rejects.toThrow("Unsafe path parameter");
    await expect(
      client.call("spanner.projects.instances.databases.getDdl", { path: { database: "a\r\nb" } })
    ).rejects.toThrow("Unsafe path parameter");
    expect(() => client.endpoint("spanner.nope.nope")).toThrow("Unknown operation");
    expect(() => client.buildUrl("/v1/{database}", {})).toThrow("Missing required path parameter");
  });

  test("rejects unsupported protocols and accepts custom origins", () => {
    expect(() => new SpannerClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1/x")).toThrow(
      "Unsupported protocol"
    );
    expect(new SpannerClient({ baseUrl: "https://example.test/api" }).buildUrl("/v1/x").toString()).toBe(
      "https://example.test/api/v1/x"
    );
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new SpannerClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getDatabaseDdl(DATABASE)).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new SpannerClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getDatabaseDdl(DATABASE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "missing" }, 404));
    const client = new SpannerClient({ fetch, maxRetries: 3 });
    await expect(client.getDatabaseDdl(DATABASE)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new SpannerClient({ fetch, maxRetries: 0 });
    await expect(client.getDatabaseDdl(DATABASE)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection in custom headers and tokens", async () => {
    const { fetch } = mockFetch(() => json({}));
    await expect(
      new SpannerClient({ fetch, headers: { "X-Bad": "a\r\nInjected: 1" }, maxRetries: 0 }).getDatabaseDdl(
        DATABASE
      )
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    await expect(
      new SpannerClient({ fetch, accessToken: "abc\ndef", maxRetries: 0 }).getDatabaseDdl(DATABASE)
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new SpannerClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getDatabaseDdl(DATABASE, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("builds one tool per endpoint with strict Zod schemas and handlers", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ path: { database: DATABASE } }).success).toBe(true);
      expect(tool.inputSchema.safeParse({ path: { database: "../secret" } }).success).toBe(false);
    }
    expect(toolNameFor("spanner.projects.instances.databases.sessions.executeSql")).toBe(
      "projects_instances_databases_sessions_execute_sql"
    );
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(MCP_TOOLS.length);
  });

  test("handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json({ session: { name: "s1" } }));
    const tools = createMcpTools(new SpannerClient({ fetch }));
    const tool = tools.find(
      (entry) => entry.operationId === "spanner.projects.instances.databases.sessions.create"
    );
    if (!tool) {
      throw new Error("create session tool missing");
    }
    const result = await tool.handler({ path: { database: DATABASE }, body: {} });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"session\":{\"name\":\"s1\"}}");
    expect(calls[0]?.url).toBe(`${BASE}/v1/${DATABASE}/sessions`);
    expect(calls[0]?.method).toBe("POST");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const server = createMcpServer(new SpannerClient({ fetch, maxRetries: 0 }));
    const name = toolNameFor("spanner.projects.instances.databases.getDdl");
    const invalid = await server.callTool(name, { path: { database: "../secret" } });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const missing = await server.callTool(name, { extra: true });
    expect(missing.isError).toBe(true);
    const failure = await server.callTool(name, { path: { database: DATABASE } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new SpannerClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-spanner-v1-openapi");
    expect(server.version).toBe("v1");
  });
});

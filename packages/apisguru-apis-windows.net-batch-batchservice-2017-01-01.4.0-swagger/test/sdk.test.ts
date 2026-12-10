import { describe, expect, test } from "bun:test";
import {
  ApiError,
  MCP_SERVER,
  MCP_TOOLS,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/index";

interface Recorded {
  readonly method: string;
  readonly url: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

interface MockReply {
  readonly status: number;
  readonly body?: unknown;
  readonly headers?: Record<string, string>;
  readonly raw?: string;
}

/** Stateful mock HTTP transport: records requests and serves queued replies. */
function mockFetch(replies: readonly MockReply[]): { fetch: FetchLike; calls: Recorded[]; remaining: () => number } {
  const calls: Recorded[] = [];
  let index = 0;
  const fetch: FetchLike = async (input, init) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ method: init?.method ?? "GET", url, headers, body });
    const reply = replies[Math.min(index, replies.length - 1)];
    index += 1;
    if (!reply) {
      return new Response(null, { status: 204 });
    }
    const payload = reply.raw ?? (reply.body === undefined ? "" : JSON.stringify(reply.body));
    return new Response(payload.length === 0 ? null : payload, {
      status: reply.status,
      headers: { "Content-Type": "application/json", ...(reply.headers ?? {}) },
    });
  };
  return { fetch, calls, remaining: () => replies.length - index };
}

const POOLS_PATH = "/pools";
const POOL_PATH = "/pools/{poolId}";
const TASK_FILES_PATH = "/jobs/{jobId}/tasks/{taskId}/files/{filePath}";
const CERT_PATH = "/certificates(thumbprintAlgorithm={thumbprintAlgorithm},thumbprint={thumbprint})";

function toolFor(operationId: string) {
  const tool = MCP_TOOLS.find((entry) => entry.operationId === operationId);
  if (!tool) {
    throw new Error(`missing tool for ${operationId}`);
  }
  return tool;
}

describe("SDK_ENDPOINTS manifest", () => {
  test("covers every documented operation exactly once", () => {
    expect(SDK_ENDPOINTS.length).toBe(74);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain(`GET ${POOLS_PATH}`);
    expect(keys).toContain(`HEAD ${POOL_PATH}`);
    expect(keys).toContain(`PATCH /jobs/{jobId}`);
    expect(keys).toContain(`GET /poolusagemetrics`);
  });
});

describe("OrchidClient", () => {
  test("GET /pools sends api-version and parses JSON", async () => {
    const mock = mockFetch([{ status: 200, body: { value: [{ id: "testPool" }] } }]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.call<{ value: { id: string }[] }>("GET", POOLS_PATH, {
      query: { maxresults: 10, $filter: "state eq 'active'" },
    });
    expect(result.value[0]?.id).toBe("testPool");
    expect(mock.calls.length).toBe(1);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.pathname).toBe(POOLS_PATH);
    expect(url.searchParams.get("api-version")).toBe("2017-01-01.4.0");
    expect(url.searchParams.get("maxresults")).toBe("10");
    expect(url.searchParams.get("$filter")).toBe("state eq 'active'");
  });

  test("POST /pools sends JSON body and content type", async () => {
    const mock = mockFetch([{ status: 201 }]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    await client.call("POST", POOLS_PATH, { body: { id: "pool", vmSize: "small" } });
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.headers.get("Content-Type")).toContain("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ id: "pool", vmSize: "small" });
  });

  test("path placeholders are expanded and encoded", async () => {
    const mock = mockFetch([{ status: 200, body: {} }]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    await client.call("GET", TASK_FILES_PATH, {
      path: { jobId: "job 1", taskId: "task/2", filePath: "wd\\test file.txt" },
    });
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/jobs/job%201/tasks/task%2F2/files/wd%5Ctest%20file.txt");
  });

  test("missing path parameter throws", async () => {
    const mock = mockFetch([{ status: 200, body: {} }]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    await expect(client.call("GET", POOL_PATH, {})).rejects.toThrow("Missing path parameter: poolId");
    expect(mock.calls.length).toBe(0);
  });

  test("retries 429 honouring Retry-After then succeeds", async () => {
    const mock = mockFetch([
      { status: 429, headers: { "Retry-After": "0" }, body: { code: "Throttled" } },
      { status: 200, body: { ok: true } },
    ]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test", maxRetries: 1 });
    const result = await client.call<{ ok: boolean }>("GET", POOLS_PATH);
    expect(result.ok).toBe(true);
    expect(mock.calls.length).toBe(2);
  });

  test("non-retryable error surfaces as ApiError with status and body", async () => {
    const mock = mockFetch([{ status: 404, body: { code: "PoolNotFound", message: "nope" } }]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const error = await client.call("GET", POOL_PATH, { path: { poolId: "missing" } }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect((error as ApiError).status).toBe(404);
    expect((error as ApiError).body).toEqual({ code: "PoolNotFound", message: "nope" });
  });

  test("malformed JSON on success throws ApiError", async () => {
    const mock = mockFetch([{ status: 200, raw: "{not json" }]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    await expect(client.call("GET", POOLS_PATH)).rejects.toThrow("Malformed JSON response");
  });

  test("CRLF header injection is rejected", async () => {
    const mock = mockFetch([{ status: 200, body: {} }]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    await expect(
      client.call("GET", POOLS_PATH, { headers: { "If-Match": "abc\r\nX-Evil: 1" } })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("basic auth header is derived from account credentials", () => {
    const client = new OrchidClient({ accountName: "acct", accountKey: "secret" });
    expect(client.authHeader()).toBe(`SharedKey ${btoa("acct:secret")}`);
    expect(new OrchidClient({ bearerToken: "tok" }).authHeader()).toBe("Bearer tok");
    expect(new OrchidClient({}).authHeader()).toBeUndefined();
  });
});

describe("MCP server", () => {
  test("MCP_TOOLS contains one tool per SDK endpoint with strict schemas", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("MCP_SERVER.callTool executes a tool handler against the SDK", async () => {
    const mock = mockFetch([{ status: 200, body: { value: [{ id: "pool-1" }] } }]);
    const client = new OrchidClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const { createMcpServer } = await import("../src/mcp");
    const server = createMcpServer(client);
    const toolName = toolFor("Pool_List").name;
    const result = await server.callTool(toolName, { query: { maxresults: 100 } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("pool-1");
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2017-01-01.4.0");
  });

  test("tool handler requires path parameters", async () => {
    const tool = toolFor("Certificate_Get");
    const result = await tool.handler({});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.length).toBeGreaterThan(0);
  });

  test("tool handler forwards path parameters", async () => {
    const mock = mockFetch([{ status: 200, body: { thumbprint: "abc" } }]);
    const client = new OrchidClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const { createMcpTools } = await import("../src/mcp");
    const tool = createMcpTools(client).find((entry) => entry.operationId === "Certificate_Get");
    const result = await tool?.handler({ thumbprintAlgorithm: "sha1", thumbprint: "abc" });
    expect(result?.isError).toBeUndefined();
    expect(decodeURIComponent(new URL(mock.calls[0]?.url ?? "").pathname)).toBe(
      CERT_PATH.replace("{thumbprintAlgorithm}", "sha1").replace("{thumbprint}", "abc")
    );
  });

  test("tool handler reports API errors without throwing", async () => {
    const mock = mockFetch([{ status: 500, body: { code: "InternalError" } }]);
    const client = new OrchidClient({ fetch: mock.fetch, baseUrl: "https://example.test", maxRetries: 0 });
    const { createMcpTools } = await import("../src/mcp");
    const tool = createMcpTools(client).find((entry) => entry.operationId === "Pool_List");
    const result = await tool?.handler({});
    expect(result?.isError).toBe(true);
    expect(result?.content[0]?.text).toContain("500");
  });

  test("MCP_SERVER lists tools and rejects unknown names", async () => {
    expect(MCP_SERVER.listTools().length).toBe(SDK_ENDPOINTS.length);
    const result = await MCP_SERVER.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
  });
});

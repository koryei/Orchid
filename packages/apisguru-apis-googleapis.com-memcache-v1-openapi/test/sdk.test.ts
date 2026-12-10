import { describe, expect, test } from "bun:test";
import {
  ApiError,
  MemcacheClient,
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

const BASE = "https://memcache.googleapis.com";

describe("endpoint manifest", () => {
  test("covers every method/path pair of the OpenAPI document", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(12);
    expect(keys).toContain("POST /v1/{instance}:rescheduleMaintenance");
    expect(keys).toContain("DELETE /v1/{name}");
    expect(keys).toContain("GET /v1/{name}");
    expect(keys).toContain("PATCH /v1/{name}");
    expect(keys).toContain("GET /v1/{name}/locations");
    expect(keys).toContain("GET /v1/{name}/operations");
    expect(keys).toContain("POST /v1/{name}:applyParameters");
    expect(keys).toContain("POST /v1/{name}:cancel");
    expect(keys).toContain("PATCH /v1/{name}:updateParameters");
    expect(keys).toContain("POST /v1/{name}:upgrade");
    expect(keys).toContain("GET /v1/{parent}/instances");
    expect(keys).toContain("POST /v1/{parent}/instances");
  });

  test("operation ids are unique and resolvable", () => {
    const ids = SDK_ENDPOINTS.map((entry) => entry.operationId);
    expect(new Set(ids).size).toBe(ids.length);
    const client = new MemcacheClient({ fetch: mockFetch(() => json({})).fetch });
    for (const operationId of ids) {
      expect(client.endpoint(operationId).operationId).toBe(operationId);
    }
  });
});

describe("MemcacheClient", () => {
  test("listInstances calls the typed endpoint with the default base URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ instances: [] }));
    const client = new MemcacheClient({ fetch });
    const result = await client.listInstances("projects/demo/locations/us-central1");
    expect(result).toEqual({ instances: [] });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(`${BASE}/v1/projects/demo/locations/us-central1/instances`);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("call() forwards query parameters and encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ locations: [] }));
    const client = createClient({ fetch });
    await client.call("memcache.projects.locations.list", {
      path: { name: "projects/demo" },
      query: { pageSize: 10, filter: "displayName=tokyo", pageToken: undefined },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/projects/demo/locations");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("filter")).toBe("displayName=tokyo");
    expect(url.searchParams.has("pageToken")).toBe(false);
  });

  test("call() serialises JSON bodies for POST operations", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/1" }));
    const client = new MemcacheClient({ fetch, accessToken: "test-token" });
    await client.createInstance(
      "projects/demo/locations/us-central1",
      { name: "instance", nodeCount: 1 },
      { query: { instanceId: "my-instance" } }
    );
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: "instance", nodeCount: 1 });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("instanceId")).toBe("my-instance");
  });

  test("rejects path traversal and unknown operations", async () => {
    const client = new MemcacheClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.call("memcache.projects.locations.operations.get", { path: { name: "../secret" } })
    ).rejects.toThrow("Unsafe path parameter");
    await expect(
      client.call("memcache.projects.locations.operations.get", { path: { name: "projects/../../secret" } })
    ).rejects.toThrow("Unsafe path parameter");
    await expect(
      client.call("memcache.projects.locations.operations.get", { path: { name: "projects/%2e%2e/secret" } })
    ).rejects.toThrow("Unsafe path parameter");
    await expect(
      client.call("memcache.projects.locations.operations.get", { path: { name: "projects/a\r\nb" } })
    ).rejects.toThrow("Unsafe path parameter");
    expect(() => client.endpoint("memcache.nope.nope")).toThrow("Unknown operation");
    expect(() => client.buildUrl("/v1/{name}", {})).toThrow("Missing required path parameter");
  });

  test("rejects unsupported protocols and keeps URLs same-origin", () => {
    expect(() => new MemcacheClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1/ops")).toThrow(
      "Unsupported protocol"
    );
    expect(new MemcacheClient({ baseUrl: "https://example.test/api" }).buildUrl("/v1/ops").toString()).toBe(
      "https://example.test/api/v1/ops"
    );
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new MemcacheClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getOperation("operations/1")).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new MemcacheClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getOperation("operations/1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "missing" }, 404));
    const client = new MemcacheClient({ fetch, maxRetries: 3 });
    await expect(client.getOperation("operations/1")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new MemcacheClient({ fetch, maxRetries: 0 });
    await expect(client.getOperation("operations/1")).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection in custom headers and tokens", async () => {
    const { fetch } = mockFetch(() => json({}));
    await expect(
      new MemcacheClient({ fetch, headers: { "X-Bad": "a\r\nInjected: 1" }, maxRetries: 0 }).getOperation(
        "operations/1"
      )
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    await expect(
      new MemcacheClient({ fetch, accessToken: "abc\ndef", maxRetries: 0 }).getOperation("operations/1")
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new MemcacheClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getOperation("operations/1", { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("times out slow responses with AbortController", async () => {
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("timeout")));
      });
    const client = new MemcacheClient({ fetch: fetchImpl, timeoutMs: 5, maxRetries: 0 });
    await expect(client.getOperation("operations/1")).rejects.toThrow("timeout");
  });
});

describe("MCP server", () => {
  test("builds one tool per endpoint with strict Zod schemas and handlers", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ path: { name: "operations/1" } }).success).toBe(true);
      expect(tool.inputSchema.safeParse({ path: { name: "../../etc/passwd" } }).success).toBe(false);
    }
    expect(toolNameFor("memcache.projects.locations.instances.rescheduleMaintenance")).toBe(
      "projects_locations_instances_reschedule_maintenance"
    );
  });

  test("handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/1", done: true }));
    const tools = createMcpTools(new MemcacheClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "memcache.projects.locations.operations.get");
    if (!tool) {
      throw new Error("operations get tool missing");
    }
    const result = await tool.handler({ path: { name: "operations/1" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"name\":\"operations/1\",\"done\":true}");
    expect(calls[0]?.url).toBe(`${BASE}/v1/operations/1`);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const server = createMcpServer(new MemcacheClient({ fetch, maxRetries: 0 }));
    const name = toolNameFor("memcache.projects.locations.operations.get");
    const invalid = await server.callTool(name, { path: { name: "../secret" } });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const missing = await server.callTool(name, { extra: true });
    expect(missing.isError).toBe(true);
    const failure = await server.callTool(name, { path: { name: "operations/1" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new MemcacheClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-memcache-v1-openapi");
    expect(server.version).toBe("v1");
  });
});

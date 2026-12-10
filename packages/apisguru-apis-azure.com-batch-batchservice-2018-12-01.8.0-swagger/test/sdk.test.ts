import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  readonly method: string;
  readonly url: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

interface MockRoute {
  readonly status?: number;
  readonly body?: string;
  readonly contentType?: string;
  readonly headers?: Record<string, string>;
}

function mockFetch(routes: readonly MockRoute[]): { fetch: typeof fetch; calls: Recorded[] } {
  const calls: Recorded[] = [];
  let index = 0;
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const route = routes[Math.min(index, routes.length - 1)] ?? {};
    index += 1;
    const url = input instanceof Request ? input.url : String(input);
    calls.push({
      method: (init?.method ?? "GET").toUpperCase(),
      url,
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    const status = route.status ?? 200;
    return new Response(route.body ?? "", {
      status,
      headers: { "content-type": route.contentType ?? "application/json", ...(route.headers ?? {}) },
    });
  };
  return { fetch: impl as typeof fetch, calls };
}

describe("SDK_ENDPOINTS", () => {
  test("declares a unique method/path pair for every operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(50);
    expect(keys).toContain("GET /pools");
    expect(keys).toContain("POST /jobs/{jobId}/tasks");
    expect(keys).toContain("HEAD /pools/{poolId}");
  });
});

describe("OrchidClient", () => {
  test("builds a URL with the api-version and query parameters", () => {
    const client = createClient();
    const url = client.buildUrl("/pools", { maxresults: 5, $filter: "state eq 'active'" });
    expect(url.origin).toBe("https://batch.core.windows.net");
    expect(url.pathname).toBe("/pools");
    expect(url.searchParams.get("api-version")).toBe("2018-12-01.8.0");
    expect(url.searchParams.get("maxresults")).toBe("5");
    expect(url.searchParams.get("$filter")).toBe("state eq 'active'");
  });

  test("performs a GET request and parses the JSON response", async () => {
    const mock = mockFetch([{ body: JSON.stringify({ value: [{ id: "pool-1" }] }) }]);
    const client = new OrchidClient({ fetch: mock.fetch, apiKey: "secret-key" });
    const result = await client.call<{ value: { id: string }[] }>("GET", "/pools");
    expect(result.value[0]?.id).toBe("pool-1");
    expect(mock.calls).toHaveLength(1);
    const call = mock.calls[0] as Recorded;
    expect(call.method).toBe("GET");
    expect(call.url).toContain("/pools?api-version=2018-12-01.8.0");
    expect(call.headers.get("authorization")).toBe("Bearer secret-key");
  });

  test("substitutes and encodes path parameters", async () => {
    const mock = mockFetch([{ body: JSON.stringify({ id: "job 1" }) }]);
    const client = new OrchidClient({ fetch: mock.fetch });
    await client.call("GET", "/jobs/{jobId}", { path: { jobId: "job 1" } });
    expect(mock.calls[0]?.url).toContain("/jobs/job%201");
  });

  test("serializes a JSON body for POST operations", async () => {
    const mock = mockFetch([{ status: 201, body: "" }]);
    const client = new OrchidClient({ fetch: mock.fetch, maxRetries: 0 });
    const payload = { id: "job-1", poolInfo: { poolId: "pool-1" } };
    const result = await client.call("POST", "/jobs", { body: payload });
    expect(result).toBeUndefined();
    const call = mock.calls[0] as Recorded;
    expect(call.method).toBe("POST");
    expect(call.body).toBe(JSON.stringify(payload));
    expect(call.headers.get("content-type")).toContain("application/json");
  });

  test("retries on 429 and honors Retry-After before succeeding", async () => {
    const mock = mockFetch([
      { status: 429, body: JSON.stringify({ code: "TooManyRequests" }), headers: { "retry-after": "0" } },
      { status: 200, body: JSON.stringify({ ok: true }) },
    ]);
    const client = new OrchidClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.call<{ ok: boolean }>("GET", "/jobs");
    expect(result.ok).toBe(true);
    expect(mock.calls).toHaveLength(2);
  });

  test("throws ApiError with the status and parsed body on failure", async () => {
    const mock = mockFetch([{ status: 404, body: JSON.stringify({ code: "PoolNotFound" }) }]);
    const client = new OrchidClient({ fetch: mock.fetch, maxRetries: 0 });
    const error = await client.call("GET", "/pools/{poolId}", { path: { poolId: "missing" } }).catch((err) => err);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(404);
    expect((error as ApiError).body).toEqual({ code: "PoolNotFound" });
  });

  test("rejects CRLF header injection", async () => {
    const mock = mockFetch([{ body: "{}" }]);
    const client = new OrchidClient({ fetch: mock.fetch, headers: { "x-bad": "a\r\nb" } });
    await expect(client.call("GET", "/pools")).rejects.toThrow(/CRLF/);
    expect(mock.calls).toHaveLength(0);
  });

  test("rejects a missing path parameter", async () => {
    const mock = mockFetch([{ body: "{}" }]);
    const client = new OrchidClient({ fetch: mock.fetch });
    await expect(client.call("GET", "/jobs/{jobId}")).rejects.toThrow(/Missing path parameter/);
  });
});

describe("MCP_TOOLS", () => {
  test("exposes one tool per SDK endpoint with a Zod schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({}).success).toBe(true);
      expect(tool.method).toBe(tool.method.toUpperCase());
      expect(tool.path.startsWith("/")).toBe(true);
    }
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
  });

  test("handler executes the underlying SDK call", async () => {
    const mock = mockFetch([{ body: JSON.stringify({ id: "pool-1", state: "active" }) }]);
    const client = new OrchidClient({ fetch: mock.fetch });
    const tool = createMcpTools(client).find((entry) => entry.operationId === "Pool_Get");
    expect(tool).toBeDefined();
    const result = await tool?.handler({ path: { poolId: "pool-1" }, query: { timeout: 10 } });
    expect(result?.isError).toBeUndefined();
    expect(result?.content[0]?.text).toContain("pool-1");
    expect(mock.calls[0]?.url).toContain("/pools/pool-1");
    expect(mock.calls[0]?.url).toContain("timeout=10");
  });

  test("handler reports validation errors without calling the API", async () => {
    const mock = mockFetch([{ body: "{}" }]);
    const client = new OrchidClient({ fetch: mock.fetch });
    const tool = createMcpTools(client)[0];
    const result = await tool?.handler({ unknownField: 1 });
    expect(result?.isError).toBe(true);
    expect(mock.calls).toHaveLength(0);
  });

  test("server dispatches by tool name and rejects unknown tools", async () => {
    const mock = mockFetch([{ body: JSON.stringify({ value: [] }) }]);
    const server = createMcpServer(new OrchidClient({ fetch: mock.fetch }));
    const listPools = MCP_TOOLS.find((tool) => tool.operationId === "Pool_List");
    expect(listPools).toBeDefined();
    const ok = await server.callTool(listPools?.name ?? "", {});
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify({ value: [] }));
    const missing = await server.callTool("does_not_exist", {});
    expect(missing.isError).toBe(true);
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
  });
});

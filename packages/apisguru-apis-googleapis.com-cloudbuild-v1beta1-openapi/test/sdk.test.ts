import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "DELETE /v1beta1/{name}",
      "GET /v1beta1/{name}",
      "PATCH /v1beta1/{name}",
      "POST /v1beta1/{name}:cancel",
      "GET /v1beta1/{parent}/workerPools",
      "POST /v1beta1/{parent}/workerPools",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getWorkerPool encodes the resource name into the path", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/p/locations/l/workerPools/w" }));
    const client = new OrchidClient({ fetch });
    const pool = await client.getWorkerPool({ name: "projects/p/locations/l/workerPools/w" });
    expect(pool.name).toBe("projects/p/locations/l/workerPools/w");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/v1beta1/projects/p/locations/l/workerPools/w"
    );
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("deleteWorkerPool forwards etag and global query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/123", done: true }));
    const client = new OrchidClient({ fetch });
    const op = await client.deleteWorkerPool({
      name: "projects/p/locations/l/workerPools/w",
      etag: "abc",
      prettyPrint: true,
      quotaUser: "quota-1",
    });
    expect(op.done).toBe(true);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("DELETE");
    expect(url.searchParams.get("etag")).toBe("abc");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("quotaUser")).toBe("quota-1");
    expect(calls[0]?.body).toBeUndefined();
  });

  test("patchWorkerPool sends a JSON body and the update mask", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/1" }));
    const client = createClient({ fetch });
    await client.patchWorkerPool({
      name: "projects/p/locations/l/workerPools/w",
      updateMask: "displayName",
      body: { displayName: "renamed" },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("PATCH");
    expect(url.searchParams.get("updateMask")).toBe("displayName");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual({ displayName: "renamed" });
  });

  test("cancelOperation posts to the :cancel verb path", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    const result = await client.cancelOperation({ name: "operations/42", body: {} });
    expect(result).toEqual({});
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.pathname).toBe("/v1beta1/operations/42:cancel");
  });

  test("listWorkerPools returns the response envelope", async () => {
    const pools = [{ name: "a" }, { name: "b" }];
    const { fetch, calls } = mockFetch(() => json({ workerPools: pools }));
    const client = new OrchidClient({ fetch });
    const response = await client.listWorkerPools({ parent: "projects/p/locations/l" });
    expect(response.workerPools).toEqual(pools);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/v1beta1/projects/p/locations/l/workerPools"
    );
  });

  test("createWorkerPool passes workerPoolId and the pool body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/9" }));
    const client = new OrchidClient({ fetch });
    await client.createWorkerPool({
      parent: "projects/p/locations/l",
      workerPoolId: "pool-1",
      body: { displayName: "Pool" },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.searchParams.get("workerPoolId")).toBe("pool-1");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual({ displayName: "Pool" });
  });

  test("sends the bearer token and the $.xgafv system parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    await client.listWorkerPools({ parent: "projects/p/locations/l", xgafv: "2" });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$.xgafv")).toBe("2");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ workerPools: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listWorkerPools({ parent: "p" })).resolves.toEqual({ workerPools: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getWorkerPool({ name: "w" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getWorkerPool({ name: "w" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getWorkerPool({ name: "w" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getWorkerPool({ name: "w" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and cross-origin paths", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1beta1/x")).toThrow("Unsupported protocol");
    const safe = new OrchidClient({ baseUrl: "https://example.test/api" });
    expect(safe.buildUrl("/v1beta1/x").toString()).toBe("https://example.test/api/v1beta1/x");
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nb" }, maxRetries: 0 });
    await expect(client.getWorkerPool({ name: "w" })).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "DELETE /v1beta1/{name}",
      "GET /v1beta1/{name}",
      "PATCH /v1beta1/{name}",
      "POST /v1beta1/{name}:cancel",
      "GET /v1beta1/{parent}/workerPools",
      "POST /v1beta1/{parent}/workerPools",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_worker_pools handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ workerPools: [{ name: "a" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_worker_pools");
    if (!tool) {
      throw new Error("list_worker_pools tool missing");
    }
    const result = await tool.handler({ parent: "projects/p/locations/l" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"workerPools\":[{\"name\":\"a\"}]}");
  });

  test("get_worker_pool validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_worker_pool", { name: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_worker_pool", { name: "w" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("create_worker_pool rejects an invalid workerPoolId pattern", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "create_worker_pool");
    if (!tool) {
      throw new Error("create_worker_pool tool missing");
    }
    expect(tool.inputSchema.safeParse({ parent: "p", workerPoolId: "Bad_ID" }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ parent: "p", workerPoolId: "good-id" }).success).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});

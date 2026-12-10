import { describe, expect, test } from "bun:test";
import {
  BatchApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  findEndpoint,
  type FetchLike,
} from "../src/client";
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
  test("declares one entry per OpenAPI operation with unique keys", () => {
    expect(SDK_ENDPOINTS.length).toBe(74);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("GET /pools");
    expect(keys).toContain("HEAD /jobs/{jobId}/tasks/{taskId}/files/{filePath}");
    expect(keys).toContain(
      "DELETE /certificates(thumbprintAlgorithm={thumbprintAlgorithm},thumbprint={thumbprint})"
    );
  });

  test("findEndpoint resolves operation ids", () => {
    expect(findEndpoint("Pool_Get")?.path).toBe("/pools/{poolId}");
    expect(findEndpoint("Pool_Get")?.method).toBe("GET");
  });
});

describe("OrchidClient", () => {
  test("listPools sends api-version and decodes the OData envelope", async () => {
    const payload = { value: [{ id: "pool1", state: "active" }], "odata.nextLink": "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listPools({ query: { maxresults: 10 } });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://batch.core.windows.net");
    expect(url.pathname).toBe("/pools");
    expect(url.searchParams.get("api-version")).toBe("2017-05-01.5.0");
    expect(url.searchParams.get("maxresults")).toBe("10");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getPool encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "p 1/2" }));
    const client = createClient({ fetch, baseUrl: "https://example.test/batch" });
    await client.getPool("p 1/2");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/batch/pools/p%201%2F2");
  });

  test("getTask rejects a missing path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    const error = await client.call("Task_Get", { path: { jobId: "job1" } }).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("addTask posts a JSON body with the OData content type", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 201 }));
    const client = new OrchidClient({ fetch });
    await client.addTask("job1", { id: "task1", commandLine: "cmd /c hostname" });
    const call = calls[0];
    expect(call?.method).toBe("POST");
    expect(new URL(call?.url ?? "").pathname).toBe("/jobs/job1/tasks");
    expect(call?.headers.get("Content-Type")).toBe("application/json; odata=minimalmetadata");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ id: "task1", commandLine: "cmd /c hostname" });
  });

  test("head operations return no body and use HEAD", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await client.call("Pool_Exists", { path: { poolId: "pool1" } });
    expect(calls[0]?.method).toBe("HEAD");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "TooManyRequests" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listJobs()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces BatchApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServerBusy", message: { value: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listPools().catch((err: unknown) => err);
    expect(error instanceof BatchApiError).toBe(true);
    if (error instanceof BatchApiError) {
      expect(error.status).toBe(503);
      expect(error.code).toBe("ServerBusy");
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "AuthenticationFailed" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listJobs()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(
      () => new Response("{not-json", { status: 200, headers: { "Content-Type": "application/json" } })
    );
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listPools()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listPools({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and header injection", async () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/pools")).toThrow(
      "Unsupported protocol"
    );
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nb" } });
    await expect(client.listPools()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("pool_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "pool1", state: "active" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "pool_get");
    if (!tool) {
      throw new Error("pool_get tool missing");
    }
    const result = await tool.handler({ poolId: "pool1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ id: "pool1", state: "active" }));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/pools/pool1");
  });

  test("task_add forwards path, query and body to the SDK", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 201 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("task_add", {
      jobId: "job1",
      body: { id: "task1", commandLine: "echo hi" },
      query: { timeout: 30 },
    });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/jobs/job1/tasks");
    expect(url.searchParams.get("timeout")).toBe("30");
    expect(calls[0]?.method).toBe("POST");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "AuthenticationFailed" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("pool_get", {});
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("pool_get", { poolId: "pool1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools is complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});

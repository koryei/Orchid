import { describe, expect, test } from "bun:test";
import { ApiError, BatchClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const BASE = "https://batch.core.windows.net";

describe("SDK endpoint manifest", () => {
  test("covers all 74 OpenAPI operations exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(74);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("GET /applications");
    expect(keys).toContain("HEAD /pools/{poolId}");
    expect(keys).toContain("POST /pools/{poolId}/upgradeos");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });

  test("BatchClient.endpoint resolves operation metadata", () => {
    const endpoint = BatchClient.endpoint("Task_ListSubtasks");
    expect(endpoint?.method).toBe("GET");
    expect(endpoint?.path).toBe("/jobs/{jobId}/tasks/{taskId}/subtasksinfo");
    expect(BatchClient.endpoint("Nope_Missing")).toBeUndefined();
  });
});

describe("BatchClient request building", () => {
  test("buildUrl substitutes path parameters, encodes them and adds api-version", () => {
    const client = new BatchClient();
    const url = client.buildUrl("/jobs/{jobId}/tasks/{taskId}", { jobId: "job 1", taskId: "t/2" }, { timeout: 30 });
    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe("/jobs/job%201/tasks/t%2F2");
    expect(url.searchParams.get("api-version")).toBe("2016-07-01.3.1");
    expect(url.searchParams.get("timeout")).toBe("30");
  });

  test("buildUrl rejects missing path parameters and non-http protocols", () => {
    const client = new BatchClient();
    expect(() => client.buildUrl("/jobs/{jobId}")).toThrow("Missing path parameter: jobId");
    expect(() => new BatchClient({ baseUrl: "ftp://example.test" }).buildUrl("/jobs")).toThrow(
      "Unsupported protocol"
    );
  });

  test("jobList forwards OData query parameters as a GET", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, apiVersion: "2016-07-01.3.1" });
    const result = await client.jobList({ filter: "state eq 'active'", maxResults: 5, select: "id" });
    expect(result).toEqual({ value: [] });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.pathname).toBe("/jobs");
    expect(url.searchParams.get("$filter")).toBe("state eq 'active'");
    expect(url.searchParams.get("maxresults")).toBe("5");
    expect(url.searchParams.get("$select")).toBe("id");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("poolAdd posts a JSON body with the OData minimal-metadata content type", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 201 }));
    const client = new BatchClient({ fetch, accessToken: "token-123" });
    await client.poolAdd({ id: "pool1", vmSize: "small" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toBe(JSON.stringify({ id: "pool1", vmSize: "small" }));
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json; odata=minimalmetadata");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("certificateGet encodes the OData-style path and sends conditional headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ thumbprint: "abc" }));
    const client = new BatchClient({ fetch });
    await client.certificateGet("sha1", "abc", { ifMatch: "etag-1", ocpDate: "Wed, 21 Oct 2015 07:28:00 GMT" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/certificates(thumbprintAlgorithm=sha1,thumbprint=abc)");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-1");
    expect(calls[0]?.headers.get("ocp-date")).toBe("Wed, 21 Oct 2015 07:28:00 GMT");
  });

  test("HEAD operations return undefined for an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new BatchClient({ fetch });
    await expect(client.poolExists("pool1")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("HEAD");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/pools/pool1");
  });

  test("fileDeleteFromTask sends the recursive query flag", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new BatchClient({ fetch });
    await client.fileDeleteFromTask("job1", "task1", "wd/output.txt", { recursive: true });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/jobs/job1/tasks/task1/files/wd%2Foutput.txt");
    expect(url.searchParams.get("recursive")).toBe("true");
    expect(calls[0]?.method).toBe("DELETE");
  });
});

describe("BatchClient resilience", () => {
  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "TooManyRequests" }, 429, { "Retry-After": "0" }) : json({ id: "job1" })
    );
    const client = new BatchClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.jobGet("job1")).resolves.toEqual({ id: "job1" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError with code when exhausted", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ code: "ServerBusy", message: "try later" }, 503)
    );
    const client = new BatchClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.jobGet("job1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.code).toBe("ServerBusy");
      expect(error.message).toBe("HTTP 503: try later");
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "JobNotFound", message: "missing" }, 404));
    const client = new BatchClient({ fetch, maxRetries: 3 });
    const error = await client.jobGet("nope").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.code).toBe("JobNotFound");
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(
      () => new Response("{not-json", { status: 200, headers: { "Content-Type": "application/json" } })
    );
    const client = new BatchClient({ fetch, maxRetries: 0 });
    await expect(client.jobGet("job1")).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new BatchClient({ fetch });
    await expect(
      client.jobGet("job1", { ifMatch: "etag\r\nX-Injected: 1" })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("invoke rejects unknown operation ids", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new BatchClient({ fetch });
    await expect(client.invoke("Nope_Missing")).rejects.toThrow("Unknown operation: Nope_Missing");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new BatchClient({ fetch: fetchImpl, maxRetries: 0 });
    const pending = client.invoke("Job_Get", {
      pathParams: { jobId: "job1" },
      signal: controller.signal,
    });
    await expect(pending).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(74);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(74);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_pools handler executes the SDK call with OData parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ id: "pool1" }] }));
    const tools = createMcpTools(new BatchClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "pool_list");
    if (!tool) {
      throw new Error("pool_list tool missing");
    }
    expect(tool.inputSchema.safeParse({ filter: "state eq 'active'", maxResults: 2 }).success).toBe(true);
    expect(tool.inputSchema.safeParse({ maxResults: 5000 }).success).toBe(false);
    const result = await tool.handler({ filter: "state eq 'active'", maxResults: 2 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ value: [{ id: "pool1" }] }));
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/pools");
    expect(url.searchParams.get("$filter")).toBe("state eq 'active'");
    expect(url.searchParams.get("maxresults")).toBe("2");
  });

  test("get_task handler substitutes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "task1" }));
    const server = createMcpServer(new BatchClient({ fetch }));
    const result = await server.callTool("task_get", { jobId: "job1", taskId: "task1", select: "id" });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/jobs/job1/tasks/task1");
    expect(url.searchParams.get("$select")).toBe("id");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "PoolNotFound", message: "missing" }, 404));
    const server = createMcpServer(new BatchClient({ fetch }));
    const invalid = await server.callTool("pool_get", {});
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("pool_get", { poolId: "nope" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text).toBe("404: PoolNotFound HTTP 404: missing");
  });

  test("unknown tools return an error result and listTools is complete", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new BatchClient({ fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(74);
    expect(server.name).toBe("apisguru-apis-windows.net-batch-batchservice-2016-07-01.3.1-swagger");
  });

  test("add_job handler sends the JSON body through to the service", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 201 }));
    const server = createMcpServer(new BatchClient({ fetch }));
    const result = await server.callTool("job_add", { body: { id: "job1", poolInfo: { poolId: "pool1" } } });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toBe(JSON.stringify({ id: "job1", poolInfo: { poolId: "pool1" } }));
  });
});

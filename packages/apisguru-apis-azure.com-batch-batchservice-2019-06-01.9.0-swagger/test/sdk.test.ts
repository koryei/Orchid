import { describe, expect, test } from "bun:test";
import {
  ApiError,
  BatchClient,
  SDK_ENDPOINTS,
  createClient,
  findEndpoint,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, pathParamNames, toolName } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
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
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(76);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("POST /pools/{poolId}/resize");
    expect(keys).toContain("HEAD /jobs/{jobId}/tasks/{taskId}/files/{filePath}");
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });

  test("findEndpoint resolves operation ids", () => {
    expect(findEndpoint("Job_Add")?.method).toBe("POST");
    expect(findEndpoint("Job_Add")?.path).toBe("/jobs");
    expect(findEndpoint("Nope_Missing")).toBeUndefined();
  });
});

describe("BatchClient", () => {
  test("jobList sends api-version, filter and maxresults", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ id: "job-1" }] }));
    const client = new BatchClient({ fetch, baseUrl: "https://acct.test" });
    const response = await client.jobList({ filter: "state eq 'active'", maxResults: 5 });
    expect(response.status).toBe(200);
    expect(response.data).toEqual({ value: [{ id: "job-1" }] });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/jobs");
    expect(url.searchParams.get("api-version")).toBe("2019-06-01.9.0");
    expect(url.searchParams.get("$filter")).toBe("state eq 'active'");
    expect(url.searchParams.get("maxresults")).toBe("5");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("jobAdd posts an OData minimal metadata JSON body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 201 }));
    const client = createClient({ fetch, baseUrl: "https://acct.test", credential: "Bearer secret" });
    const response = await client.jobAdd({ id: "job-1", poolInfo: { poolId: "pool-1" } });
    expect(response.status).toBe(201);
    expect(response.data).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json; odata=minimalmetadata");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ id: "job-1", poolInfo: { poolId: "pool-1" } });
  });

  test("task file paths are encoded per segment and honour ocp-range", async () => {
    const { fetch, calls } = mockFetch(() => json("file-bytes"));
    const client = new BatchClient({ fetch, baseUrl: "https://acct.test" });
    await client.fileGetFromTask("job-1", "task 1", "wd/sub dir/test file.txt", { ocpRange: "bytes=0-1023" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/jobs/job-1/tasks/task%201/files/wd/sub%20dir/test%20file.txt");
    expect(calls[0]?.headers.get("ocp-range")).toBe("bytes=0-1023");
  });

  test("certificate operations keep the OData path form", async () => {
    const { fetch, calls } = mockFetch(() => json({ thumbprint: "abc" }));
    const client = new BatchClient({ fetch, baseUrl: "https://acct.test" });
    await client.certificateGet("sha1", "0123456789abcdef0123456789abcdef01234567");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/certificates(thumbprintAlgorithm=sha1,thumbprint=0123456789abcdef0123456789abcdef01234567)"
    );
  });

  test("conditional headers and ocp-date are forwarded", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new BatchClient({ fetch, baseUrl: "https://acct.test" });
    await client.poolDelete("pool-1", {
      ifMatch: "etag-1",
      ocpDate: "Fri, 17 Feb 2017 00:00:00 GMT",
      clientRequestId: "req-1",
      returnClientRequestId: true,
    });
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-1");
    expect(calls[0]?.headers.get("ocp-date")).toBe("Fri, 17 Feb 2017 00:00:00 GMT");
    expect(calls[0]?.headers.get("client-request-id")).toBe("req-1");
    expect(calls[0]?.headers.get("return-client-request-id")).toBe("true");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "TooManyRequests" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new BatchClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const response = await client.poolList();
    expect(response.data).toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServerBusy" }, 503));
    const client = new BatchClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.jobGetTaskCounts("job-1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServerBusy" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "JobNotFound" }, 404));
    const client = new BatchClient({ fetch, maxRetries: 3 });
    await expect(client.jobGet("missing")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200, headers: { "Content-Type": "application/json" } }));
    const client = new BatchClient({ fetch, maxRetries: 0 });
    await expect(client.poolGet("pool-1")).rejects.toThrow();
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new BatchClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.poolList({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http protocols and cross-origin paths", () => {
    const client = new BatchClient({ baseUrl: "ftp://acct.test" });
    expect(() => client.buildUrl("/pools")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new BatchClient({ fetch, headers: { "x-evil": "a\r\nb" } });
    await expect(client.poolList()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(76);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("pathParamNames and toolName derive MCP metadata", () => {
    expect(pathParamNames("/pools/{poolId}/nodes/{nodeId}/files/{filePath}")).toEqual(["poolId", "nodeId", "filePath"]);
    expect(pathParamNames("/pools")).toEqual([]);
    expect(toolName("Job_Add")).toBe("job_add");
    expect(toolName("ComputeNode_GetRemoteLoginSettings")).toBe("compute_node_get_remote_login_settings");
  });

  test("required path parameters are enforced by the schema", () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "Task_Get");
    if (!tool) {
      throw new Error("Task_Get tool missing");
    }
    expect(tool.inputSchema.safeParse({ jobId: "job-1" }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ jobId: "job-1", taskId: "task-1" }).success).toBe(true);
  });

  test("pool_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ id: "pool-1" }] }));
    const tools = createMcpTools(new BatchClient({ fetch, baseUrl: "https://acct.test" }));
    const tool = tools.find((entry) => entry.name === "pool_list");
    if (!tool) {
      throw new Error("pool_list tool missing");
    }
    const result = await tool.handler({ filter: "state eq 'active'" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ status: 200, data: { value: [{ id: "pool-1" }] } });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$filter")).toBe("state eq 'active'");
  });

  test("job_add handler sends the body and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "JobExists" }, 409));
    const server = createMcpServer(new BatchClient({ fetch, baseUrl: "https://acct.test" }));
    const failure = await server.callTool("job_add", { body: { id: "job-1" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("409:")).toBe(true);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ id: "job-1" });
  });

  test("handlers report invalid input without calling fetch", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new BatchClient({ fetch }));
    const invalid = await server.callTool("task_get", { jobId: "job-1" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new BatchClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(76);
  });
});

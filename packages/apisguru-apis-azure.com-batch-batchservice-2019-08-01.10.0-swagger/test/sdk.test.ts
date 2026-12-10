import { describe, expect, test } from "bun:test";
import { ApiError, BatchClient, SDK_ENDPOINTS, createClient } from "../src/client";
import { MCP_SERVER, MCP_TOOLS, createMcpServer } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  responder: (recorded: Recorded) => Response | Promise<Response>
): { fetch: (input: string | URL | Request, init?: RequestInit) => Promise<Response>; calls: Recorded[] } {
  const calls: Recorded[] = [];
  return {
    calls,
    fetch: async (input, init) => {
      const request = new Request(input, init);
      const recorded: Recorded = {
        url: request.url,
        method: request.method,
        headers: request.headers,
        body: init?.body === undefined ? undefined : String(init.body),
      };
      calls.push(recorded);
      return responder(recorded);
    },
  };
}

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "content-type": "application/json" },
  });
}

describe("BatchClient", () => {
  test("applicationList sends GET /applications with api-version and parses the page", async () => {
    const mock = mockFetch(() => jsonResponse({ value: [{ id: "app", displayName: "App", versions: ["1.0"] }] }));
    const client = new BatchClient({ baseUrl: "https://acct.batch.azure.com", fetch: mock.fetch });

    const result = await client.applicationList({ maxResults: 5 });

    expect(mock.calls).toHaveLength(1);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.pathname).toBe("/applications");
    expect(url.searchParams.get("api-version")).toBe("2019-08-01.10.0");
    expect(url.searchParams.get("maxresults")).toBe("5");
    expect(result.value?.[0]?.displayName).toBe("App");
  });

  test("jobAdd posts the JSON body with the OData content type", async () => {
    const mock = mockFetch(() => new Response(null, { status: 201 }));
    const client = createClient({ baseUrl: "https://acct.batch.azure.com", fetch: mock.fetch });

    const result = await client.jobAdd({ id: "job-1", poolInfo: { poolId: "pool-1" } });

    expect(result.status).toBe(201);
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(new URL(call?.url ?? "").pathname).toBe("/jobs");
    expect(call?.headers.get("content-type")).toBe("application/json; odata=minimalmetadata");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ id: "job-1", poolInfo: { poolId: "pool-1" } });
  });

  test("jobGet encodes path segments and sends the OData select clause", async () => {
    const mock = mockFetch(() => jsonResponse({ id: "my job" }));
    const client = new BatchClient({ baseUrl: "https://acct.batch.azure.com", fetch: mock.fetch });

    const job = await client.jobGet("my job", { select: "id,state" });

    const call = mock.calls[0];
    const url = new URL(call?.url ?? "");
    expect(url.pathname).toBe("/jobs/my%20job");
    expect(url.searchParams.get("$select")).toBe("id,state");
    expect(job.id).toBe("my job");
  });

  test("jobDelete forwards conditional headers and the ocp-date", async () => {
    const mock = mockFetch(() => new Response(null, { status: 202 }));
    const client = new BatchClient({ baseUrl: "https://acct.batch.azure.com", fetch: mock.fetch });

    await client.jobDelete("job-1", {
      ifMatch: "etag-1",
      ifNoneMatch: "etag-2",
      ocpDate: "Fri, 17 Feb 2017 00:00:00 GMT",
    });

    const call = mock.calls[0];
    expect(call?.method).toBe("DELETE");
    expect(call?.headers.get("If-Match")).toBe("etag-1");
    expect(call?.headers.get("If-None-Match")).toBe("etag-2");
    expect(call?.headers.get("ocp-date")).toBe("Fri, 17 Feb 2017 00:00:00 GMT");
  });

  test("certificateGet builds the OData key path", async () => {
    const mock = mockFetch(() => jsonResponse({ thumbprint: "abc", state: "active" }));
    const client = new BatchClient({ baseUrl: "https://acct.batch.azure.com", fetch: mock.fetch });

    const certificate = await client.certificateGet("sha1", "abc");

    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/certificates(thumbprintAlgorithm=sha1,thumbprint=abc)"
    );
    expect(certificate.state).toBe("active");
  });

  test("poolExists returns false on 404 and true on 200", async () => {
    const mock = mockFetch((recorded) =>
      recorded.url.includes("missing") ? new Response(null, { status: 404 }) : new Response(null, { status: 200 })
    );
    const client = new BatchClient({ baseUrl: "https://acct.batch.azure.com", fetch: mock.fetch });

    expect(await client.poolExists("present")).toBe(true);
    expect(await client.poolExists("missing")).toBe(false);
  });

  test("retries 429 responses honouring Retry-After then succeeds", async () => {
    let attempts = 0;
    const mock = mockFetch(() => {
      attempts += 1;
      if (attempts === 1) {
        return new Response(JSON.stringify({ error: { code: "TooManyRequests" } }), {
          status: 429,
          headers: { "content-type": "application/json", "retry-after": "0" },
        });
      }
      return jsonResponse({ active: 1, running: 0, completed: 2, succeeded: 2, failed: 0 });
    });
    const client = new BatchClient({
      baseUrl: "https://acct.batch.azure.com",
      fetch: mock.fetch,
      baseDelayMs: 1,
    });

    const counts = await client.jobGetTaskCounts("job-1");

    expect(attempts).toBe(2);
    expect(counts.completed).toBe(2);
  });

  test("throws ApiError for a non-retryable failure", async () => {
    const mock = mockFetch(() => jsonResponse({ error: { code: "JobNotFound" } }, 404));
    const client = new BatchClient({ baseUrl: "https://acct.batch.azure.com", fetch: mock.fetch });

    let caught: unknown = null;
    try {
      await client.jobGet("nope");
    } catch (error) {
      caught = error;
    }

    expect(caught instanceof ApiError).toBe(true);
    expect((caught as ApiError).status).toBe(404);
  });

  test("rejects path parameters containing traversal sequences", async () => {
    const mock = mockFetch(() => jsonResponse({}));
    const client = new BatchClient({ baseUrl: "https://acct.batch.azure.com", fetch: mock.fetch });

    let message = "";
    try {
      await client.jobGet("../../pools");
    } catch (error) {
      message = error instanceof Error ? error.message : "";
    }
    expect(message).toContain("Unsafe path parameter");
    expect(mock.calls).toHaveLength(0);
  });

  test("fileGetFromTask returns raw file content", async () => {
    const mock = mockFetch(
      () =>
        new Response("file-body", {
          status: 200,
          headers: { "content-type": "application/octet-stream" },
        })
    );
    const client = new BatchClient({ baseUrl: "https://acct.batch.azure.com", fetch: mock.fetch });

    const content = await client.fileGetFromTask("job-1", "task-1", "wd/testFile.txt");

    expect(content).toBe("file-body");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/jobs/job-1/tasks/task-1/files/wd%2FtestFile.txt");
  });

  test("SDK_ENDPOINTS exposes every operation with a unique method and path", () => {
    expect(SDK_ENDPOINTS.length).toBe(76);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(76);
    expect(keys.has("GET /jobs")).toBe(true);
    expect(keys.has("POST /pools/{poolId}/resize")).toBe(true);
  });
});

describe("MCP server", () => {
  test("MCP_TOOLS covers every SDK endpoint with a strict schema and a handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
  });

  test("tool input schemas reject unknown fields", () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "Job_Get");
    const parsed = tool?.inputSchema.safeParse({ jobId: "j", unexpected: true });
    expect(parsed?.success).toBe(false);
  });

  test("job_get handler performs the HTTP call and returns the payload", async () => {
    const mock = mockFetch(() => jsonResponse({ id: "job-1", state: "active" }));
    const server = createMcpServer(new BatchClient({ baseUrl: "https://acct.batch.azure.com", fetch: mock.fetch }));

    const result = await server.callTool("job_get", { jobId: "job-1", select: "id,state" });

    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ id: "job-1", state: "active" });
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/jobs/job-1");
    expect(url.searchParams.get("$select")).toBe("id,state");
  });

  test("job_terminate handler forwards the optional body", async () => {
    const mock = mockFetch(() => new Response(null, { status: 202 }));
    const server = createMcpServer(new BatchClient({ baseUrl: "https://acct.batch.azure.com", fetch: mock.fetch }));

    const result = await server.callTool("job_terminate", { jobId: "job-1", body: { terminateReason: "done" } });

    expect(result.isError).toBeUndefined();
    expect(mock.calls[0]?.method).toBe("POST");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({ terminateReason: "done" });
  });

  test("handler returns an error result when the service fails", async () => {
    const mock = mockFetch(() => jsonResponse({ error: { code: "PoolNotFound" } }, 404));
    const server = createMcpServer(new BatchClient({ baseUrl: "https://acct.batch.azure.com", fetch: mock.fetch }));

    const result = await server.callTool("pool_get", { poolId: "missing" });

    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("404");
  });

  test("handler returns an error result for invalid input", async () => {
    const mock = mockFetch(() => jsonResponse({}));
    const server = createMcpServer(new BatchClient({ baseUrl: "https://acct.batch.azure.com", fetch: mock.fetch }));

    const result = await server.callTool("pool_get", { poolId: "" });

    expect(result.isError).toBe(true);
  });

  test("unknown tools are reported as errors", async () => {
    const result = await MCP_SERVER.callTool("does_not_exist", {});

    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Unknown tool");
  });

  test("listTools returns every tool with a description and schema", () => {
    const tools = MCP_SERVER.listTools();
    expect(tools.length).toBe(76);
    for (const tool of tools) {
      expect(tool.name.length).toBeGreaterThan(0);
      expect(tool.description.length).toBeGreaterThan(0);
    }
  });

  test("file_get_from_task handler returns raw file text", async () => {
    const mock = mockFetch(
      () => new Response("hello", { status: 200, headers: { "content-type": "application/octet-stream" } })
    );
    const server = createMcpServer(new BatchClient({ baseUrl: "https://acct.batch.azure.com", fetch: mock.fetch }));

    const result = await server.callTool("file_get_from_task", {
      jobId: "job-1",
      taskId: "task-1",
      filePath: "stdout.txt",
    });

    expect(result.content[0]?.text).toBe("hello");
  });
});

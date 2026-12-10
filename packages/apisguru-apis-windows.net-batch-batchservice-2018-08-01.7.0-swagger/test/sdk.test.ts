import { describe, expect, test } from "bun:test";
import {
  ApiError,
  BatchClient,
  DEFAULT_API_VERSION,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { OPERATIONS, expandPath, operationKey } from "../src/operations";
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
    const body = typeof init?.body === "string" ? init.body : null;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const EXPECTED_OPERATIONS = 77;

describe("endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(EXPECTED_OPERATIONS);
    expect(OPERATIONS).toHaveLength(EXPECTED_OPERATIONS);
    const keys = SDK_ENDPOINTS.map((entry) => operationKey(entry.method, entry.path));
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("GET /applications");
    expect(keys).toContain("POST /jobs/{jobId}/tasks");
    expect(keys).toContain("HEAD /jobs/{jobId}/tasks/{taskId}/files/{filePath}");
    expect(keys).toContain("DELETE /certificates(thumbprintAlgorithm={thumbprintAlgorithm},thumbprint={thumbprint})");
    expect(keys).toContain("GET /poolusagemetrics");
  });

  test("every operation carries an operationId and uses only OpenAPI verbs", () => {
    const verbs = new Set(["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD"]);
    for (const entry of SDK_ENDPOINTS) {
      expect(entry.operationId.length).toBeGreaterThan(0);
      expect(verbs.has(entry.method)).toBe(true);
      expect(entry.path.startsWith("/")).toBe(true);
    }
    const ids = SDK_ENDPOINTS.map((entry) => entry.operationId);
    expect(new Set(ids).size).toBe(ids.length);
  });

  test("expandPath substitutes and encodes templated parameters", () => {
    expect(expandPath("/jobs/{jobId}/tasks/{taskId}", { jobId: "a b", taskId: "t1" })).toBe(
      "/jobs/a%20b/tasks/t1"
    );
    expect(() => expandPath("/jobs/{jobId}", {})).toThrow("Missing required path parameter: jobId");
  });
});

describe("BatchClient", () => {
  test("builds URLs off the documented service root with api-version", () => {
    const client = new BatchClient();
    expect(client.baseUrl).toBe(DEFAULT_BASE_URL);
    expect(client.apiVersion).toBe(DEFAULT_API_VERSION);
    const url = client.buildUrl("/jobs", { "maxresults": 10, "$filter": "state eq 'active'" });
    expect(url.origin).toBe("https://batch.core.windows.net");
    expect(url.pathname).toBe("/jobs");
    expect(url.searchParams.get("api-version")).toBe("2018-08-01.7.0");
    expect(url.searchParams.get("maxresults")).toBe("10");
    expect(url.searchParams.get("$filter")).toBe("state eq 'active'");
  });

  test("GET /applications issues a real request and decodes the JSON body", async () => {
    const payload = { value: [{ id: "app1", displayName: "App", versions: ["v1"] }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const response = await client.call("GET", "/applications");
    expect(response.status).toBe(200);
    expect(response.body).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/applications");
  });

  test("path params and request bodies are serialized for POST operations", async () => {
    const { fetch, calls } = mockFetch(() => json({}, 201));
    const client = new BatchClient({ fetch, apiKey: "Bearer token" });
    await client.call("POST", "/jobs/{jobId}/tasks", {
      pathParams: { jobId: "job-1" },
      body: { id: "task1", commandLine: "cmd /c hostname" },
    });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/jobs/job-1/tasks");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json; odata=minimalmetadata");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      id: "task1",
      commandLine: "cmd /c hostname",
    });
  });

  test("rejects unknown endpoints and missing path parameters", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new BatchClient({ fetch });
    await expect(client.call("GET", "/does-not-exist")).rejects.toThrow("Unknown endpoint");
    await expect(client.call("GET", "/jobs/{jobId}")).rejects.toThrow(
      "Missing required path parameter: jobId"
    );
    await expect(client.callOperation("Nope")).rejects.toThrow("Unknown operation");
  });

  test("retries 429 responses honouring Retry-After then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "TooManyRequests" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new BatchClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const response = await client.call("GET", "/pools");
    expect(response.status).toBe(200);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServerBusy" }, 503));
    const client = new BatchClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.call("GET", "/pools").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServerBusy" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "AuthenticationFailed" }, 401));
    const client = new BatchClient({ fetch, maxRetries: 3 });
    await expect(client.call("GET", "/jobs")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new BatchClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.call("GET", "/jobs", { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    expect(() => new BatchClient({ baseUrl: "ftp://example.test" }).buildUrl("/jobs")).toThrow(
      "Unsupported protocol"
    );
    const { fetch } = mockFetch(() => json({}));
    const client = new BatchClient({ fetch, headers: { "x-bad": "a\r\nb" } });
    await expect(client.call("GET", "/jobs")).rejects.toThrow("Invalid CRLF sequence");
  });

  test("methodFor returns a bound caller for a known operation", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "job-1" }));
    const client = new BatchClient({ fetch });
    const getJob = client.methodFor("Job_Get");
    const response = await getJob({ pathParams: { jobId: "job-1" } });
    expect(response.body).toEqual({ id: "job-1" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/jobs/job-1");
    expect(() => client.methodFor("Missing_Op")).toThrow("Unknown operation");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(EXPECTED_OPERATIONS);
    const keys = MCP_TOOLS.map((tool) => operationKey(tool.method, tool.path));
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((e) => operationKey(e.method, e.path))));
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("path parameters are required by the tool schema", () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "Job_Get");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ pathParams: { jobId: "job-1" } }).success).toBe(true);
  });

  test("handler executes the SDK call for a bodyless GET", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ id: "app1" }] }));
    const tools = createMcpTools(new BatchClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "Application_List");
    if (!tool) {
      throw new Error("Application_List tool missing");
    }
    const result = await tool.handler({ query: { maxresults: 5 } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"id\":\"app1\"}]}");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("maxresults")).toBe("5");
  });

  test("handler forwards path params and body for a POST operation", async () => {
    const { fetch, calls } = mockFetch(() => json({}, 201));
    const tools = createMcpTools(new BatchClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "Task_Add");
    if (!tool) {
      throw new Error("Task_Add tool missing");
    }
    const result = await tool.handler({
      pathParams: { jobId: "job-1" },
      body: { id: "task1" },
    });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/jobs/job-1/tasks");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ id: "task1" });
  });

  test("handler reports HTTP failures as tool errors with the status code", async () => {
    const { fetch } = mockFetch(() => json({ code: "AuthenticationFailed" }, 401));
    const server = createMcpServer(new BatchClient({ fetch }));
    const failure = await server.callTool("pool_list", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("invalid input and unknown tools return error results", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new BatchClient({ fetch }));
    const invalid = await server.callTool("job_get", { pathParams: { nope: "x" } });
    expect(invalid.isError).toBe(true);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(EXPECTED_OPERATIONS);
  });
});

import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  encodePathValue,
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

const PARENT = "projects/123/locations/us-central1";
const JOB_NAME = `${PARENT}/jobs/job01`;
const OP_NAME = `${PARENT}/operations/op-1`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation of the Batch API", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      "DELETE /v1/{name}",
      "GET /v1/{name}",
      "GET /v1/{name}/locations",
      "GET /v1/{name}/operations",
      "POST /v1/{name}:cancel",
      "GET /v1/{parent}/jobs",
      "POST /v1/{parent}/jobs",
      "POST /v1/{parent}/state:report",
      "GET /v1/{parent}/tasks",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listJobs builds the parent path and forwards paging query params", async () => {
    const payload = { jobs: [{ name: JOB_NAME }], nextPageToken: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, accessToken: "tok" });
    const result = await client.listJobs(PARENT, { pageSize: 5, pageToken: "abc", orderBy: "name" });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://batch.googleapis.com");
    expect(url.pathname).toBe(`/v1/${PARENT}/jobs`);
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("pageToken")).toBe("abc");
    expect(url.searchParams.get("orderBy")).toBe("name");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok");
  });

  test("createJob posts the Job body with jobId and requestId query params", async () => {
    const created = { name: JOB_NAME, uid: "u1" };
    const { fetch, calls } = mockFetch(() => json(created));
    const client = createClient({ fetch });
    const job = { taskGroups: [{ taskCount: "1" }] };
    const result = await client.createJob(PARENT, job, { jobId: "job01", requestId: "req-1" });
    expect(result).toEqual(created);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.pathname).toBe(`/v1/${PARENT}/jobs`);
    expect(url.searchParams.get("jobId")).toBe("job01");
    expect(url.searchParams.get("requestId")).toBe("req-1");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(job);
  });

  test("getOperation, cancelOperation and reportAgentState hit their exact paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith(":cancel")
        ? json({})
        : url.pathname.endsWith(":report")
          ? json({ tasks: [] })
          : json({ done: true })
    );
    const client = new OrchidClient({ fetch });

    await expect(client.getOperation(OP_NAME)).resolves.toEqual({ done: true });
    await client.cancelOperation(OP_NAME, {});
    await client.reportAgentState(PARENT, { agentInfo: { state: "AGENT_RUNNING" } });

    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/v1/${OP_NAME}`);
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`/v1/${OP_NAME}:cancel`);
    expect(calls[1]?.method).toBe("POST");
    expect(new URL(calls[2]?.url ?? "").pathname).toBe(`/v1/${PARENT}/state:report`);
    expect(calls[2]?.method).toBe("POST");
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual({ agentInfo: { state: "AGENT_RUNNING" } });
  });

  test("deleteOperation and listTasks use the documented methods", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.includes("tasks") ? json({ tasks: [{ name: "t1" }] }) : json({})
    );
    const client = new OrchidClient({ fetch });
    await client.deleteOperation(OP_NAME, { reason: "cleanup" });
    const tasks = await client.listTasks(`${JOB_NAME}/taskGroups/g1`, { filter: "State=RUNNING" });
    expect(tasks.tasks?.[0]?.name).toBe("t1");
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("reason")).toBe("cleanup");
    expect(calls[1]?.method).toBe("GET");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("filter")).toBe("State=RUNNING");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`/v1/${JOB_NAME}/taskGroups/g1/tasks`);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ locations: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listLocations(PARENT)).resolves.toEqual({ locations: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listOperations(PARENT).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "forbidden" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listJobs(PARENT)).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getOperation(OP_NAME)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listJobs(PARENT, {}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("hardens path parameters against traversal and rejects cross-origin bases", () => {
    expect(encodePathValue("projects/../123/./locations")).toBe("projects/123/locations");
    expect(encodePathValue("a b/c:d")).toBe("a%20b/c%3Ad");
    expect(() => encodePathValue("../..")).toThrow("non-empty segment");
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/{name}", { name: OP_NAME })).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort()).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort()
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_locations handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ locations: [{ locationId: "us-central1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_locations");
    if (!tool) {
      throw new Error("list_locations tool missing");
    }
    const result = await tool.handler({ name: PARENT, pageSize: 1 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ locations: [{ locationId: "us-central1" }] });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("pageSize")).toBe("1");
  });

  test("create_job validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "denied" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("create_job", {});
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("create_job", { parent: PARENT, job: { taskGroups: [] } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});

import { describe, expect, test } from "bun:test";
import {
  ApiError,
  CloudTasksClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "DELETE /v2/{name}",
      "GET /v2/{name}",
      "PATCH /v2/{name}",
      "GET /v2/{name}/locations",
      "POST /v2/{name}:pause",
      "POST /v2/{name}:purge",
      "POST /v2/{name}:resume",
      "POST /v2/{name}:run",
      "GET /v2/{parent}/queues",
      "POST /v2/{parent}/queues",
      "GET /v2/{parent}/tasks",
      "POST /v2/{parent}/tasks",
      "POST /v2/{queue}/tasks/{taskId}:buffer",
      "POST /v2/{resource}:getIamPolicy",
      "POST /v2/{resource}:setIamPolicy",
      "POST /v2/{resource}:testIamPermissions",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("CloudTasksClient", () => {
  test("getTask keeps slashes in the resource name and forwards responseView", async () => {
    const payload = { name: "projects/p/locations/l/queues/q/tasks/t", view: "FULL" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new CloudTasksClient({ fetch });
    const task = await client.getTask("projects/p/locations/l/queues/q/tasks/t", { responseView: "FULL" });
    expect(task).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.pathname).toBe("/v2/projects/p/locations/l/queues/q/tasks/t");
    expect(url.searchParams.get("responseView")).toBe("FULL");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("deleteTask issues a DELETE without a body", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createClient({ fetch });
    const result = await client.deleteTask("projects/p/locations/l/queues/q/tasks/t");
    expect(result).toEqual({});
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.body).toBeNull();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v2/projects/p/locations/l/queues/q/tasks/t");
  });

  test("updateQueue sends a JSON body and the update mask", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/p/locations/l/queues/q", state: "PAUSED" }));
    const client = new CloudTasksClient({ fetch });
    const queue = await client.updateQueue(
      "projects/p/locations/l/queues/q",
      { name: "projects/p/locations/l/queues/q" },
      { updateMask: "rateLimits" }
    );
    expect(queue.state).toBe("PAUSED");
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: "projects/p/locations/l/queues/q" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("updateMask")).toBe("rateLimits");
  });

  test("listQueues forwards filter, pageSize and pageToken", async () => {
    const payload = { queues: [{ name: "projects/p/locations/l/queues/a" }], nextPageToken: "tok" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new CloudTasksClient({ fetch });
    const page = await client.listQueues("projects/p/locations/l", {
      filter: "state: PAUSED",
      pageSize: 25,
      pageToken: "tok",
    });
    expect(page).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/projects/p/locations/l/queues");
    expect(url.searchParams.get("filter")).toBe("state: PAUSED");
    expect(url.searchParams.get("pageSize")).toBe("25");
    expect(url.searchParams.get("pageToken")).toBe("tok");
  });

  test("bufferTask fills both path placeholders", async () => {
    const { fetch, calls } = mockFetch(() => json({ task: { name: "t" } }));
    const client = new CloudTasksClient({ fetch });
    const response = await client.bufferTask("projects/p/locations/l/queues/q", "task-1", { body: {} });
    expect(response.task).toEqual({ name: "t" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v2/projects/p/locations/l/queues/q/tasks/task-1:buffer");
  });

  test("pauseQueue targets the custom verb path", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/p/locations/l/queues/q", state: "PAUSED" }));
    const client = new CloudTasksClient({ fetch });
    const queue = await client.pauseQueue("projects/p/locations/l/queues/q", {});
    expect(queue.state).toBe("PAUSED");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v2/projects/p/locations/l/queues/q:pause");
  });

  test("setIamPolicy and testIamPermissions hit their verb paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith(":setIamPolicy") ? json({ version: 3 }) : json({ permissions: ["cloudtasks.queues.get"] })
    );
    const client = new CloudTasksClient({ fetch });
    const policy = await client.setIamPolicy("projects/p/locations/l/queues/q", { policy: { version: 3 } });
    expect(policy.version).toBe(3);
    const perms = await client.testIamPermissions("projects/p/locations/l/queues/q", { permissions: ["x"] });
    expect(perms.permissions).toEqual(["cloudtasks.queues.get"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v2/projects/p/locations/l/queues/q:setIamPolicy");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/v2/projects/p/locations/l/queues/q:testIamPermissions");
  });

  test("omits undefined and empty query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ tasks: [] }));
    const client = new CloudTasksClient({ fetch });
    await client.listTasks("projects/p/locations/l/queues/q", { pageToken: "", pageSize: undefined });
    const url = new URL(calls[0]?.url ?? "");
    expect([...url.searchParams.keys()]).toEqual([]);
  });

  test("honours a custom baseUrl with a trailing slash", async () => {
    const { fetch, calls } = mockFetch(() => json({ locations: [] }));
    const client = new CloudTasksClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.listLocations("projects/p");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/v2/projects/p/locations");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ name: "q" })
    );
    const client = new CloudTasksClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getTask("projects/p/locations/l/queues/q/tasks/t")).resolves.toEqual({ name: "q" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 503, message: "down" } }, 503));
    const client = new CloudTasksClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listQueues("projects/p/locations/l").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: 503, message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 400, message: "bad name" } }, 400));
    const client = new CloudTasksClient({ fetch, maxRetries: 3 });
    await expect(client.getTask("bad")).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new CloudTasksClient({ fetch, maxRetries: 0 });
    await expect(client.getTask("projects/p/locations/l/queues/q/tasks/t")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new CloudTasksClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.listLocations("projects/p", {}, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols and CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const insecure = new CloudTasksClient({ baseUrl: "ftp://example.test" });
    expect(() => insecure.buildUrl("/v2/{name}", { name: "x" })).toThrow("Unsupported protocol");
    const injected = new CloudTasksClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(injected.deleteTask("x")).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("rejects a path template with a missing parameter", () => {
    const client = new CloudTasksClient();
    expect(() => client.buildUrl("/v2/{queue}/tasks/{taskId}:buffer", { queue: "q" })).toThrow(
      "Missing path parameter: taskId"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("cloudtasks_queues_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ queues: [{ name: "q1" }] }));
    const tools = createMcpTools(new CloudTasksClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "cloudtasks_queues_list");
    if (!tool) {
      throw new Error("cloudtasks_queues_list tool missing");
    }
    const result = await tool.handler({ parent: "projects/p/locations/l", pageSize: 10 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"queues\":[{\"name\":\"q1\"}]}");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("pageSize")).toBe("10");
  });

  test("cloudtasks_tasks_buffer validates input and forwards the task id", async () => {
    const { fetch, calls } = mockFetch(() => json({ task: { name: "t" } }));
    const server = createMcpServer(new CloudTasksClient({ fetch }));
    const invalid = await server.callTool("cloudtasks_tasks_buffer", { queue: "q", taskId: 5 });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("cloudtasks_tasks_buffer", { queue: "projects/p/locations/l/queues/q", taskId: "t1" });
    expect(ok.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v2/projects/p/locations/l/queues/q/tasks/t1:buffer");
  });

  test("cloudtasks_tasks_get reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: 500, message: "boom" } }, 500));
    const server = createMcpServer(new CloudTasksClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("cloudtasks_tasks_get", { name: "projects/p/locations/l/queues/q/tasks/t" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new CloudTasksClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(16);
  });
});

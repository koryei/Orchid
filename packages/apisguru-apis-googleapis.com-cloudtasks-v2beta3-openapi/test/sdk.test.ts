import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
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

const QUEUE_NAME = "projects/p/locations/us-central1/queues/q";
const TASK_NAME = `${QUEUE_NAME}/tasks/t`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "DELETE /v2beta3/{name}",
      "GET /v2beta3/{name}",
      "PATCH /v2beta3/{name}",
      "GET /v2beta3/{name}/locations",
      "POST /v2beta3/{name}:pause",
      "POST /v2beta3/{name}:purge",
      "POST /v2beta3/{name}:resume",
      "POST /v2beta3/{name}:run",
      "GET /v2beta3/{parent}/queues",
      "POST /v2beta3/{parent}/queues",
      "GET /v2beta3/{parent}/tasks",
      "POST /v2beta3/{parent}/tasks",
      "POST /v2beta3/{queue}/tasks/{taskId}:buffer",
      "POST /v2beta3/{resource}:getIamPolicy",
      "POST /v2beta3/{resource}:setIamPolicy",
      "POST /v2beta3/{resource}:testIamPermissions",
    ]);
    expect(new Set(keys).size).toBe(16);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getTask encodes the task name and forwards responseView", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: TASK_NAME, view: "FULL" }));
    const client = new OrchidClient({ fetch });
    const task = await client.getTask(TASK_NAME, { responseView: "FULL" });
    expect(task.name).toBe(TASK_NAME);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://cloudtasks.googleapis.com");
    expect(url.pathname).toBe(`/v2beta3/${TASK_NAME}`);
    expect(url.searchParams.get("responseView")).toBe("FULL");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("deleteTask issues DELETE and tolerates an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = createClient({ fetch });
    const result = await client.deleteTask(TASK_NAME);
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/v2beta3/${TASK_NAME}`);
  });

  test("listQueues forwards paging and readMask query parameters", async () => {
    const payload = { queues: [{ name: QUEUE_NAME, state: "RUNNING" }], nextPageToken: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, apiKey: "client-key" });
    const response = await client.listQueues("projects/p/locations/us-central1", {
      pageSize: 10,
      pageToken: "token",
      readMask: "state",
      filter: "state: RUNNING",
    });
    expect(response.queues?.[0]?.name).toBe(QUEUE_NAME);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2beta3/projects/p/locations/us-central1/queues");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("pageToken")).toBe("token");
    expect(url.searchParams.get("readMask")).toBe("state");
    expect(url.searchParams.get("filter")).toBe("state: RUNNING");
    expect(url.searchParams.get("key")).toBe("client-key");
  });

  test("createQueue posts the queue JSON with a bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: QUEUE_NAME, state: "RUNNING" }));
    const client = new OrchidClient({ fetch, accessToken: "secret-token" });
    const queue = await client.createQueue("projects/p/locations/us-central1", {
      name: QUEUE_NAME,
      rateLimits: { maxDispatchesPerSecond: 5 },
    });
    expect(queue.state).toBe("RUNNING");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: QUEUE_NAME,
      rateLimits: { maxDispatchesPerSecond: 5 },
    });
  });

  test("bufferTask expands both path parameters and aliases the buffer suffix", async () => {
    const { fetch, calls } = mockFetch(() => json({ task: { name: `${QUEUE_NAME}/tasks/abc` } }));
    const client = new OrchidClient({ fetch });
    const response = await client.bufferTask(QUEUE_NAME, "abc", { body: { contentType: "text/plain" } });
    expect(response.task?.name).toBe(`${QUEUE_NAME}/tasks/abc`);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/v2beta3/${QUEUE_NAME}/tasks/abc:buffer`);
  });

  test("testIamPermissions sends the permission list and decodes the response", async () => {
    const { fetch, calls } = mockFetch(() => json({ permissions: ["cloudtasks.queues.get"] }));
    const client = new OrchidClient({ fetch });
    const result = await client.testIamPermissions(QUEUE_NAME, {
      permissions: ["cloudtasks.queues.get", "cloudtasks.queues.update"],
    });
    expect(result.permissions).toEqual(["cloudtasks.queues.get"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/v2beta3/${QUEUE_NAME}:testIamPermissions`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      permissions: ["cloudtasks.queues.get", "cloudtasks.queues.update"],
    });
  });

  test("missing path parameters are rejected before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    const failing = client as unknown as {
      request: (method: string, path: string, params: Record<string, string>, query: Record<string, string>, body: unknown, options: object) => Promise<unknown>;
    };
    await expect(failing.request("GET", "/v2beta3/{name}", {}, {}, undefined, {})).rejects.toThrow(
      "Missing path parameter: name"
    );
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { message: "quota" } }, 429, { "Retry-After": "0" }) : json({ name: QUEUE_NAME })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.pauseQueue(QUEUE_NAME)).resolves.toEqual({ name: QUEUE_NAME });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.resumeQueue(QUEUE_NAME).catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "forbidden" } }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.purgeQueue(QUEUE_NAME)).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listLocations("projects/p")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listTasks(QUEUE_NAME, {}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and header injection", async () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/v2beta3/x")).toThrow(
      "Unsupported protocol"
    );
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nb" } });
    await expect(client.listLocations("projects/p")).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_queues handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json({ queues: [{ name: QUEUE_NAME }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_queues");
    if (!tool) {
      throw new Error("list_queues tool missing");
    }
    const result = await tool.handler({ parent: "projects/p/locations/us-central1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ queues: [{ name: QUEUE_NAME }] }));
  });

  test("create_task validates input and maps HTTP failures to tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "forbidden" } }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("create_task", { parent: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("create_task", {
      parent: QUEUE_NAME,
      task: { name: TASK_NAME },
      responseView: "BASIC",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("get_iam_policy builds the nested options payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ version: 3, bindings: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("get_iam_policy", { resource: QUEUE_NAME, requestedPolicyVersion: 3 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ options: { requestedPolicyVersion: 3 } });
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(16);
  });
});

import { describe, expect, it } from "bun:test";
import {
  ApiError,
  CloudTasksClient,
  MCP_TOOLS,
  SDK_ENDPOINTS,
  callTool,
  createClient,
  createMcpServer,
  findTool,
} from "../src/index";

interface Recorded {
  method: string;
  url: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (req: Recorded, call: number) => Response | Promise<Response>;

function jsonResponse(body: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
    ...init,
  });
}

function mockFetch(responder: Responder): { fetch: typeof globalThis.fetch; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const req: Recorded = {
      method: init?.method ?? "GET",
      url: String(input),
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(req);
    return responder(req, calls.length);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

const hangingFetch = ((_input: RequestInfo | URL, init?: RequestInit): Promise<Response> =>
  new Promise<Response>((_resolve, reject) => {
    init?.signal?.addEventListener("abort", () => {
      reject(new DOMException("Aborted", "AbortError"));
    });
  })) as typeof globalThis.fetch;

const PROJECT = "projects/demo-project";
const LOCATION = `${PROJECT}/locations/us-central1`;
const QUEUE = `${LOCATION}/queues/email`;
const TASK = `${QUEUE}/tasks/task-1`;

describe("SDK_ENDPOINTS parity", () => {
  it("declares every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toEqual([
      "POST /api/queue/update",
      "DELETE /v2beta2/{name}",
      "GET /v2beta2/{name}",
      "PATCH /v2beta2/{name}",
      "GET /v2beta2/{name}/locations",
      "POST /v2beta2/{name}:acknowledge",
      "POST /v2beta2/{name}:cancelLease",
      "POST /v2beta2/{name}:pause",
      "POST /v2beta2/{name}:purge",
      "POST /v2beta2/{name}:renewLease",
      "POST /v2beta2/{name}:resume",
      "POST /v2beta2/{name}:run",
      "GET /v2beta2/{parent}/queues",
      "POST /v2beta2/{parent}/queues",
      "GET /v2beta2/{parent}/tasks",
      "POST /v2beta2/{parent}/tasks",
      "POST /v2beta2/{parent}/tasks:lease",
      "POST /v2beta2/{queue}/tasks/{taskId}:buffer",
      "POST /v2beta2/{resource}:getIamPolicy",
      "POST /v2beta2/{resource}:setIamPolicy",
      "POST /v2beta2/{resource}:testIamPermissions",
    ]);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toHaveLength(21);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });
});

describe("CloudTasksClient", () => {
  it("creates a queue with a JSON body and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ name: QUEUE, state: "RUNNING" }));
    const client = createClient({ baseUrl: "https://tasks.example.test", token: "oauth-token", fetch });

    const queue = await client.createQueue(LOCATION, { name: QUEUE });

    expect(queue.name).toBe(QUEUE);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.url).toBe(`https://tasks.example.test/v2beta2/${LOCATION}/queues`);
    expect(call?.headers.get("Authorization")).toBe("Bearer oauth-token");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ name: QUEUE });
  });

  it("passes query parameters and encodes the resource path", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ tasks: [], nextPageToken: "" }));
    const client = createClient({ baseUrl: "https://tasks.example.test", fetch });

    const page = await client.listTasks(QUEUE, { pageSize: 10, responseView: "FULL" });

    expect(page.tasks).toEqual([]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/v2beta2/${QUEUE}/tasks`);
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("responseView")).toBe("FULL");
    expect(calls[0]?.method).toBe("GET");
  });

  it("percent-encodes each resource segment while keeping separators", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ name: "ok" }));
    const client = createClient({ baseUrl: "https://tasks.example.test", fetch });

    await client.getTask("projects/a b/locations/us central1/queues/q#1/tasks/t 1");

    expect(calls[0]?.url).toBe(
      "https://tasks.example.test/v2beta2/projects/a%20b/locations/us%20central1/queues/q%231/tasks/t%201",
    );
  });

  it("rejects path traversal in resource names", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const client = createClient({ baseUrl: "https://tasks.example.test", fetch });

    const error = await client.getTask("projects/../secrets").catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toContain("Unsafe path parameter");
    expect(calls).toHaveLength(0);
  });

  it("retries 503 then succeeds", async () => {
    const { fetch, calls } = mockFetch((_req, call) =>
      call === 1
        ? new Response(JSON.stringify({ error: { message: "unavailable" } }), { status: 503 })
        : jsonResponse({ name: QUEUE, state: "PAUSED" }),
    );
    const client = createClient({ baseUrl: "https://tasks.example.test", fetch, baseDelayMs: 1 });

    const queue = await client.pauseQueue(QUEUE, {});

    expect(queue.state).toBe("PAUSED");
    expect(calls).toHaveLength(2);
    expect(calls[0]?.url).toBe(`https://tasks.example.test/v2beta2/${QUEUE}:pause`);
  });

  it("honours Retry-After on 429 and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_req, call) =>
      call === 1
        ? new Response("{}", { status: 429, headers: { "Retry-After": "0" } })
        : jsonResponse({ name: TASK, view: "BASIC" }),
    );
    const client = createClient({ baseUrl: "https://tasks.example.test", fetch, baseDelayMs: 1 });

    const task = await client.runTask(TASK, {});

    expect(task.name).toBe(TASK);
    expect(calls).toHaveLength(2);
  });

  it("surfaces the API error message for non-retryable failures", async () => {
    const { fetch, calls } = mockFetch(() =>
      new Response(JSON.stringify({ error: { code: 404, message: "queue not found" } }), { status: 404 }),
    );
    const client = createClient({ baseUrl: "https://tasks.example.test", fetch, baseDelayMs: 1 });

    const error = await client.deleteTask(TASK).catch((err: unknown) => err);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(404);
    expect((error as ApiError).message).toBe("queue not found");
    expect(calls).toHaveLength(1);
  });

  it("aborts a request that exceeds the timeout", async () => {
    const client = new CloudTasksClient({
      baseUrl: "https://tasks.example.test",
      fetch: hangingFetch,
      timeoutMs: 5,
      maxRetries: 0,
    });

    const error = await client.listQueues(LOCATION).catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).name).toBe("AbortError");
  });

  it("rejects unsafe base URLs (SSRF guard)", async () => {
    const client = createClient({ baseUrl: "ftp://tasks.example.test" });

    const error = await client.listQueues(LOCATION).catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toContain("Unsupported protocol");
  });

  it("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => jsonResponse({}));
    const client = createClient({ baseUrl: "https://tasks.example.test", fetch, headers: { "X-Test": "a\r\nb" } });

    const error = await client.listQueues(LOCATION).catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toContain("CRLF");
  });

  it("sends the api key query parameter when configured", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ locations: [] }));
    const client = createClient({ baseUrl: "https://tasks.example.test", apiKey: "api-key-1", fetch });

    await client.listLocations(PROJECT);

    expect(new URL(calls[0]?.url ?? "").searchParams.get("key")).toBe("api-key-1");
  });

  it("posts to the legacy queue.yaml endpoint", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const client = createClient({ baseUrl: "https://tasks.example.test", fetch });

    await client.updateQueue({ contentType: "application/yaml", data: "queue: []" }, { appId: "demo" });

    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/queue/update");
    expect(url.searchParams.get("appId")).toBe("demo");
    expect(calls[0]?.method).toBe("POST");
  });

  it("buffers a task with both path parameters", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ task: { name: TASK } }));
    const client = createClient({ baseUrl: "https://tasks.example.test", fetch });

    const res = await client.bufferTask(QUEUE, "task-1", { body: { contentType: "text/plain" } });

    expect(res.task?.name).toBe(TASK);
    expect(calls[0]?.url).toBe(`https://tasks.example.test/v2beta2/${QUEUE}/tasks/task-1:buffer`);
  });
});

describe("MCP_TOOLS", () => {
  it("covers every endpoint with a strict schema and handler", () => {
    const mcpKeys = MCP_TOOLS.map((t) => `${t.method} ${t.path}`);
    const sdkKeys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(mcpKeys.sort()).toEqual(sdkKeys.sort());
    expect(MCP_TOOLS).toHaveLength(21);
    for (const entry of MCP_TOOLS) {
      expect(entry.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(typeof entry.handler).toBe("function");
      expect(entry.description.length).toBeGreaterThan(10);
      expect(findTool(entry.name)).toBe(entry);
    }
  });

  it("invokes the SDK through a tool handler", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ tasks: [{ name: TASK }] }));
    const client = createClient({ baseUrl: "https://tasks.example.test", fetch });
    const server = createMcpServer(client);

    const result = await server.callTool("list_tasks", { parent: QUEUE, pageSize: 5 });

    expect(result).toEqual({ tasks: [{ name: TASK }] });
    expect(calls).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("pageSize")).toBe("5");
  });

  it("forwards common Google query parameters from tool input", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ name: QUEUE }));
    const client = createClient({ baseUrl: "https://tasks.example.test", fetch });

    await callTool(client, "resume_queue", { name: QUEUE, prettyPrint: true, quotaUser: "worker-1" });

    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("quotaUser")).toBe("worker-1");
  });

  it("rejects invalid arguments before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const client = createClient({ baseUrl: "https://tasks.example.test", fetch });

    const error = await callTool(client, "get_task", { name: "" }).catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect(calls).toHaveLength(0);
  });

  it("rejects unknown tool names", async () => {
    const client = createClient({ baseUrl: "https://tasks.example.test" });

    const error = await callTool(client, "nope", {}).catch((err: unknown) => err);

    expect((error as Error).message).toBe("Unknown MCP tool: nope");
  });

  it("validates enum-constrained query parameters", () => {
    const toolDef = findTool("get_task");
    expect(toolDef?.inputSchema.safeParse({ name: TASK, responseView: "FULL" }).success).toBe(true);
    expect(toolDef?.inputSchema.safeParse({ name: TASK, responseView: "NOPE" }).success).toBe(false);
  });
});

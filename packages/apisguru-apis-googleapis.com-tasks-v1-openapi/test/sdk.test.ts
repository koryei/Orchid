import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  TasksClient,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, toolNameFor } from "../src/mcp";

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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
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

const BASE = "https://tasks.googleapis.com";

describe("endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(14);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.size).toBe(14);
    expect(keys.has("POST /tasks/v1/lists/{tasklist}/clear")).toBe(true);
    expect(keys.has("GET /tasks/v1/lists/{tasklist}/tasks")).toBe(true);
    expect(keys.has("POST /tasks/v1/lists/{tasklist}/tasks/{task}/move")).toBe(true);
    expect(keys.has("GET /tasks/v1/users/@me/lists")).toBe(true);
    expect(keys.has("PUT /tasks/v1/users/@me/lists/{tasklist}")).toBe(true);
  });
});

describe("TasksClient", () => {
  test("lists task lists against the default base URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ kind: "tasks#taskLists", items: [{ id: "a" }] }));
    const client = new TasksClient({ fetch });
    const page = await client.listTaskLists();
    expect(page.items?.[0]?.id).toBe("a");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(`${BASE}/tasks/v1/users/@me/lists`);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("forwards query parameters and encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ items: [] }));
    const client = createClient({ fetch });
    await client.listTasks("list-1", {
      query: { maxResults: 25, showCompleted: false, pageToken: undefined, updatedMin: "2024-01-01T00:00:00Z" },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/tasks/v1/lists/list-1/tasks");
    expect(url.searchParams.get("maxResults")).toBe("25");
    expect(url.searchParams.get("showCompleted")).toBe("false");
    expect(url.searchParams.get("updatedMin")).toBe("2024-01-01T00:00:00Z");
    expect(url.searchParams.has("pageToken")).toBe(false);
  });

  test("serialises JSON bodies and bearer tokens for write operations", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "t1", title: "Buy milk" }));
    const client = new TasksClient({ fetch, accessToken: "test-token" });
    const created = await client.insertTask("list-1", { title: "Buy milk" });
    expect(created.title).toBe("Buy milk");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ title: "Buy milk" });
  });

  test("supports patch, update, move and clear on a stateful mock", async () => {
    const store = new Map<string, { id: string; title: string; position: string }>([
      ["t1", { id: "t1", title: "first", position: "00000000000000000000" }],
    ]);
    const { fetch, calls } = mockFetch((url, init) => {
      const method = init?.method ?? "GET";
      const body: { title?: string } = typeof init?.body === "string" ? JSON.parse(init.body) : {};
      if (url.pathname.endsWith("/clear")) {
        store.clear();
        return new Response(null, { status: 200 });
      }
      const task = store.get("t1");
      if (url.pathname.endsWith("/move")) {
        if (task) {
          task.position = "00000000000000000001";
        }
        return json(task ?? {});
      }
      if (!task) {
        return json({ error: "not found" }, 404);
      }
      if (method === "PATCH") {
        task.title = body.title ?? task.title;
      }
      if (method === "PUT") {
        task.title = body.title ?? task.title;
      }
      return json(task);
    });
    const client = new TasksClient({ fetch, maxRetries: 0 });
    expect((await client.patchTask("list-1", "t1", { title: "patched" })).title).toBe("patched");
    expect((await client.updateTask("list-1", "t1", { title: "renamed" })).title).toBe("renamed");
    expect((await client.moveTask("list-1", "t1", { query: { previous: "t0" } })).position).toBe(
      "00000000000000000001"
    );
    await client.clearTasks("list-1");
    expect(store.size).toBe(0);
    expect(calls).toHaveLength(4);
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "PUT", "POST", "POST"]);
  });

  test("rejects path traversal and unknown operations", async () => {
    const client = new TasksClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.getTask("../secret", "t1")).rejects.toThrow("Unsafe path parameter");
    await expect(client.getTask("list-1", "a/b")).rejects.toThrow("Unsafe path parameter");
    expect(() => client.endpoint("tasks.nope.nope")).toThrow("Unknown operation");
    expect(() => client.buildUrl("/tasks/v1/lists/{tasklist}/tasks", {})).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects unsupported protocols and keeps the base path", () => {
    expect(() => new TasksClient({ baseUrl: "ftp://example.test" }).buildUrl("/tasks")).toThrow(
      "Unsupported protocol"
    );
    expect(new TasksClient({ baseUrl: "https://example.test/api" }).buildUrl("/tasks/v1").toString()).toBe(
      "https://example.test/api/tasks/v1"
    );
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate" }, 429, { "Retry-After": "0" }) : json({ kind: "tasks#taskLists" })
    );
    const client = new TasksClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listTaskLists()).resolves.toEqual({ kind: "tasks#taskLists" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new TasksClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listTaskLists().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "missing" }, 404));
    const client = new TasksClient({ fetch, maxRetries: 3 });
    await expect(client.getTaskList("nope")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new TasksClient({ fetch, maxRetries: 0 });
    await expect(client.listTaskLists()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection in custom headers and tokens", async () => {
    const { fetch } = mockFetch(() => json({}));
    await expect(
      new TasksClient({ fetch, headers: { "X-Bad": "a\r\nInjected: 1" }, maxRetries: 0 }).listTaskLists()
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    await expect(
      new TasksClient({ fetch, accessToken: "abc\ndef", maxRetries: 0 }).listTaskLists()
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new TasksClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listTaskLists({ signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("builds one tool per endpoint with strict Zod schemas and handlers", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ path: { tasklist: "list-1" } }).success).toBe(true);
      expect(tool.inputSchema.safeParse({ path: { tasklist: "../etc" } }).success).toBe(false);
    }
    expect(toolNameFor("tasks.tasks.clear")).toBe("tasks_clear");
    expect(toolNameFor("tasks.tasklists.list")).toBe("tasklists_list");
  });

  test("handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json({ kind: "tasks#taskList", id: "list-1" }));
    const tools = createMcpTools(new TasksClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "tasks.tasklists.get");
    if (!tool) {
      throw new Error("tasklists get tool missing");
    }
    const result = await tool.handler({ path: { tasklist: "list-1" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"kind\":\"tasks#taskList\",\"id\":\"list-1\"}");
    expect(calls[0]?.url).toBe(`${BASE}/tasks/v1/users/@me/lists/list-1`);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const server = createMcpServer(new TasksClient({ fetch, maxRetries: 0 }));
    const name = toolNameFor("tasks.tasks.list");
    const invalid = await server.callTool(name, { path: { tasklist: "../secret" } });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const missing = await server.callTool(name, { extra: true });
    expect(missing.isError).toBe(true);
    const failure = await server.callTool(name, { path: { tasklist: "list-1" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new TasksClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-tasks-v1-openapi");
    expect(server.version).toBe("v1");
  });
});

import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

const noteTarget = { id: "v964735bdev-01", type: "order", url: "https://vtex.local/admin/orders" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /notes",
      "POST /notes",
      "GET /notes/{noteId}",
      "GET /tasks",
      "POST /tasks",
      "GET /tasks/{taskId}",
      "PUT /tasks/{taskId}",
      "POST /tasks/{taskId}/comments",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getNotes forwards target.id, perPage, page and reason", async () => {
    const payload = { items: [{ id: "A08CDB2519AC4FA49EB6099CF72C3642" }], total: 1 };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.getNotes({ targetId: "1172452900788-01", perPage: 20, page: 3, reason: "audit" });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/notes");
    expect(url.searchParams.get("target.id")).toBe("1172452900788-01");
    expect(url.searchParams.get("perPage")).toBe("20");
    expect(url.searchParams.get("page")).toBe("3");
    expect(url.searchParams.get("reason")).toBe("audit");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createNote posts the JSON body with Content-Type", async () => {
    const created = { id: "A08CDB2519AC4FA49EB6099CF72C3642", domain: "oms" };
    const { fetch, calls } = mockFetch(() => json(created));
    const client = createClient({ fetch });
    const result = await client.createNote({
      target: noteTarget,
      domain: "oms",
      description: "Order ID in the marketplace is 786-09.",
    });
    expect(result).toEqual(created);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      target: noteTarget,
      domain: "oms",
      description: "Order ID in the marketplace is 786-09.",
    });
  });

  test("getNote encodes the path parameter and sends the reason", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "654321cba" }));
    const client = new OrchidClient({ fetch });
    const note = await client.getNote("654321cba", "data-validation");
    expect(note).toEqual({ id: "654321cba" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/notes/654321cba");
    expect(url.searchParams.get("reason")).toBe("data-validation");
  });

  test("listTasks forwards the documented filters", async () => {
    const { fetch, calls } = mockFetch(() => json({ items: [], total: 0 }));
    const client = new OrchidClient({ fetch });
    await client.listTasks({
      assigneeEmail: "person@email.com",
      targetId: "786-09",
      context: "Marketplace",
      page: "1",
      perPage: "10",
      status: "-Closed",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/tasks");
    expect(url.searchParams.get("assignee.email")).toBe("person@email.com");
    expect(url.searchParams.get("target.id")).toBe("786-09");
    expect(url.searchParams.get("context")).toBe("Marketplace");
    expect(url.searchParams.get("page")).toBe("1");
    expect(url.searchParams.get("perPage")).toBe("10");
    expect(url.searchParams.get("status")).toBe("-Closed");
  });

  test("createTask, getTask, editTask and addComment hit their paths and methods", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch });

    await client.createTask({
      target: [noteTarget],
      domain: "oms",
      context: "Marketplace",
      name: "pricing",
      priority: "Critical",
      surrogateKey: "505224-0",
      description: "Help with the API docs",
      dueDate: "2016-03-01",
      assignee: { email: "frederico.santos@vtex.com.br", id: null, name: null },
      followers: [{ email: "alan.dantas@vtex.com.br", id: null, name: null }],
      parentTaskId: null,
    });
    await client.getTask("123456abc");
    await client.editTask("123456abc", { status: "InProgress" });
    await client.addComment("123456abc", { text: "write your comment here" });

    const summary = calls.map((call) => `${call.method} ${new URL(call.url).pathname}`);
    expect(summary).toEqual([
      "POST /tasks",
      "GET /tasks/123456abc",
      "PUT /tasks/123456abc",
      "POST /tasks/123456abc/comments",
    ]);
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual({ status: "InProgress" });
    expect(JSON.parse(calls[3]?.body ?? "{}")).toEqual({ text: "write your comment here" });
  });

  test("sends VTEX app key and token headers", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, appKey: "key-1", appToken: "token-1" });
    await client.getTask("abc");
    expect(calls[0]?.headers.get("X-VTEX-API-AppKey")).toBe("key-1");
    expect(calls[0]?.headers.get("X-VTEX-API-AppToken")).toBe("token-1");
  });

  test("omits undefined and empty query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.listTasks({ status: "" });
    const url = new URL(calls[0]?.url ?? "");
    expect([...url.searchParams.keys()]).toEqual([]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ id: "abc" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getTask("abc")).resolves.toEqual({ id: "abc" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getTask("abc").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 400, message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getNote("missing")).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getTask("abc")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getTask("abc", { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/notes")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.getTask("abc")).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /notes",
      "POST /notes",
      "GET /notes/{noteId}",
      "GET /tasks",
      "POST /tasks",
      "GET /tasks/{taskId}",
      "PUT /tasks/{taskId}",
      "POST /tasks/{taskId}/comments",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("create_note handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "note-1" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "create_note");
    if (!tool) {
      throw new Error("create_note tool missing");
    }
    const result = await tool.handler({
      target: noteTarget,
      domain: "oms",
      description: "Note text",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"id\":\"note-1\"}");
    expect(calls[0]?.method).toBe("POST");
  });

  test("edit_task handler validates input and forwards the status", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "InProgress" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("edit_task", { taskId: "abc", status: 5 });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("edit_task", { taskId: "abc", status: "InProgress" });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ status: "InProgress" });
  });

  test("get_notes_by_order_id handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: 500, message: "boom" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("get_notes_by_order_id", { targetId: "786-09" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("add_comment handler posts the comment text", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("add_comment", { taskId: "abc", text: "hello" });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/tasks/abc/comments");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ text: "hello" });
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(8);
  });
});

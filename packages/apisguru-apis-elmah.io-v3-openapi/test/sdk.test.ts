import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ElmahClient,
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
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(22);
    expect(new Set(keys).size).toBe(22);
    expect(keys).toContain("GET /v3/deployments");
    expect(keys).toContain("POST /v3/heartbeats/{logId}/{id}");
    expect(keys).toContain("POST /v3/sourcemaps/{logId}");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("ElmahClient", () => {
  test("sends the api key as a query parameter and decodes a log list", async () => {
    const { fetch, calls } = mockFetch(() => json([{ id: "log-1", name: "Production" }]));
    const client = new ElmahClient({ fetch, apiKey: "secret-key" });
    const logs = await client.logsGetAll();
    expect(logs).toEqual([{ id: "log-1", name: "Production" }]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.elmah.io");
    expect(url.pathname).toBe("/v3/logs");
    expect(url.searchParams.get("api_key")).toBe("secret-key");
  });

  test("creates a log with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ location: "https://api.elmah.io/v3/logs/1" }, 201));
    const client = createClient({ fetch, baseUrl: "https://example.test/" });
    const result = await client.logsCreate({ name: "Staging", color: "red" });
    expect(result.location).toBe("https://api.elmah.io/v3/logs/1");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: "Staging", color: "red" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v3/logs");
  });

  test("encodes path parameters and query options for message retrieval", async () => {
    const { fetch, calls } = mockFetch(() => json({ total: 0, messages: [] }));
    const client = new ElmahClient({ fetch });
    const result = await client.messagesGetAll("log 1/x", {
      pageIndex: 2,
      pageSize: 50,
      query: "severity:Error",
      includeHeaders: true,
    });
    expect(result.total).toBe(0);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v3/messages/log%201%2Fx");
    expect(url.searchParams.get("pageIndex")).toBe("2");
    expect(url.searchParams.get("pageSize")).toBe("50");
    expect(url.searchParams.get("query")).toBe("severity:Error");
    expect(url.searchParams.get("includeHeaders")).toBe("true");
  });

  test("deletes a message and resolves with no payload", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new ElmahClient({ fetch });
    await expect(client.messagesDelete("log-1", "msg-1")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v3/messages/log-1/msg-1");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([{ id: "up-1" }])
    );
    const client = new ElmahClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.uptimeChecksGetAll()).resolves.toEqual([{ id: "up-1" }]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new ElmahClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.logsGetAll().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new ElmahClient({ fetch, maxRetries: 3 });
    await expect(client.logsGet("log-1")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new ElmahClient({ fetch, maxRetries: 0 });
    await expect(client.deploymentsGetAll()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new ElmahClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.logsGetAll({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new ElmahClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v3/logs")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json([]));
    const client = new ElmahClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.logsGetAll()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("uploads a source map as multipart form data", async () => {
    let received: FormData | null = null;
    const fetchImpl: FetchLike = async (_input, init) => {
      received = init?.body instanceof FormData ? init.body : null;
      return new Response(null, { status: 200 });
    };
    const client = new ElmahClient({ fetch: fetchImpl });
    await client.sourceMapsCreateOrUpdate("log-1", {
      path: "/static/app.js",
      sourceMap: "{\"version\":3}",
      minifiedJavaScript: "console.log(1)",
    });
    expect(received).not.toBeNull();
    const form = received as FormData | null;
    expect(form?.get("Path")).toBe("/static/app.js");
    expect(await (form?.get("SourceMap") as Blob).text()).toBe("{\"version\":3}");
    expect(await (form?.get("MinifiedJavaScript") as Blob).text()).toBe("console.log(1)");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(22);
    expect(new Set(keys).size).toBe(22);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("logs_create handler executes the SDK call with validated input", async () => {
    const { fetch, calls } = mockFetch(() => json({ location: "https://api.elmah.io/v3/logs/42" }, 201));
    const tools = createMcpTools(new ElmahClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "logs_create");
    if (!tool) {
      throw new Error("logs_create tool missing");
    }
    const result = await tool.handler({ name: "Api" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"location\":\"https://api.elmah.io/v3/logs/42\"}");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: "Api" });
  });

  test("messages_get_all validates input and forwards paging options", async () => {
    const { fetch, calls } = mockFetch(() => json({ total: 1, messages: [{ id: "m-1" }] }));
    const server = createMcpServer(new ElmahClient({ fetch }));
    const invalid = await server.callTool("messages_get_all", { logId: "log-1", pageSize: "many" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const ok = await server.callTool("messages_get_all", { logId: "log-1", pageSize: 25 });
    expect(ok.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("pageSize")).toBe("25");
  });

  test("messages_hide handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "boom" }, 500));
    const server = createMcpServer(new ElmahClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("messages_hide", { logId: "log-1", id: "m-1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new ElmahClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(22);
  });
});

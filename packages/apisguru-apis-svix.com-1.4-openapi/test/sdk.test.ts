import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OPERATIONS,
  SDK_ENDPOINTS,
  SvixClient,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_SERVER, MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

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

const sampleApp = {
  id: "app_1srOrx2ZWZBpBUvZwXKQmoEYga2",
  name: "My first application",
  uid: "unique-app-identifier",
  createdAt: "2024-01-01T00:00:00.000Z",
  updatedAt: "2024-01-01T00:00:00.000Z",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with unique method/path pairs", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("GET /api/v1/app/");
    expect(keys).toContain("POST /api/v1/app/");
    expect(keys).toContain("DELETE /api/v1/app/{app_id}/");
    expect(keys).toContain("PUT /api/v1/app/{app_id}/");
    expect(keys).toContain("POST /api/v1/app/{app_id}/msg/{msg_id}/endpoint/{endpoint_id}/resend/");
    expect(keys).toContain("GET /api/v1/health/");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(OPERATIONS).toHaveLength(SDK_ENDPOINTS.length);
  });
});

describe("SvixClient", () => {
  test("lists applications with query parameters and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ data: [sampleApp], done: false, iterator: "app_next" })
    );
    const client = new SvixClient({ fetch, token: "tok_test" });
    const result = await client.call<{ data: typeof sampleApp[]; done: boolean }>(
      "GET",
      "/api/v1/app/",
      { query: { limit: 50, order: "descending" } }
    );
    expect(result.data[0]?.name).toBe("My first application");
    expect(result.done).toBe(false);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.svix.com");
    expect(url.pathname).toBe("/api/v1/app/");
    expect(url.searchParams.get("limit")).toBe("50");
    expect(url.searchParams.get("order")).toBe("descending");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok_test");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("creates an application with a JSON body and idempotency header", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleApp, 201));
    const client = createClient({ fetch });
    const created = await client.call<typeof sampleApp>("POST", "/api/v1/app/", {
      body: { name: "My first application", uid: "unique-app-identifier" },
      headers: { "idempotency-key": "idem_1" },
      query: { get_if_exists: true },
    });
    expect(created.id).toBe("app_1srOrx2ZWZBpBUvZwXKQmoEYga2");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("idempotency-key")).toBe("idem_1");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: "My first application",
      uid: "unique-app-identifier",
    });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("get_if_exists")).toBe("true");
  });

  test("substitutes path parameters and repeats array query values", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: [], done: true }));
    const client = new SvixClient({ fetch });
    await client.call("GET", "/api/v1/app/{app_id}/msg/", {
      path: { app_id: "app_123" },
      query: { event_types: ["user.signup", "user.deleted"] },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/app/app_123/msg/");
    expect(url.searchParams.getAll("event_types")).toEqual(["user.signup", "user.deleted"]);
  });

  test("deletes an application and tolerates an empty 204 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new SvixClient({ fetch });
    const result = await client.call("DELETE", "/api/v1/app/{app_id}/", {
      path: { app_id: "app_123" },
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v1/app/app_123/");
  });

  test("rejects unknown operations, missing parameters and missing bodies", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new SvixClient({ fetch });
    await expect(client.call("GET", "/api/v1/unknown/")).rejects.toThrow("Unknown operation");
    await expect(client.call("GET", "/api/v1/app/{app_id}/")).rejects.toThrow(
      "Missing required path parameter: app_id"
    );
    await expect(client.call("POST", "/api/v1/app/")).rejects.toThrow("Request body required");
    expect(calls).toHaveLength(0);
  });

  test("rejects path traversal, unsupported protocols and foreign origins", async () => {
    const client = new SvixClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.call("GET", "/api/v1/app/{app_id}/", { path: { app_id: "../secret" } })
    ).rejects.toThrow("Unsafe path parameter");
    await expect(
      client.call("GET", "/api/v1/app/{app_id}/", { path: { app_id: "a/b" } })
    ).rejects.toThrow("Unsafe path parameter");
    expect(() => new SvixClient({ baseUrl: "ftp://example.test" }).buildUrl("/api/v1/health/")).toThrow(
      "Unsupported protocol"
    );
    expect(new SvixClient({ baseUrl: "https://example.test/root/" }).buildUrl("/api/v1/health/").toString()).toBe(
      "https://example.test/root/api/v1/health/"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "rate", detail: "slow down" }, 429, { "Retry-After": "0" }) : json({ data: [] })
    );
    const client = new SvixClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.call("GET", "/api/v1/app/")).resolves.toEqual({ data: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "unavailable", detail: "down" }, 503));
    const client = new SvixClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.call("GET", "/api/v1/health/").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "unavailable", detail: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors and reports the parsed body", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "not_found", detail: "missing" }, 404));
    const client = new SvixClient({ fetch, maxRetries: 3 });
    const error = await client.call("GET", "/api/v1/app/{app_id}/", { path: { app_id: "app_1" } }).catch(
      (err: unknown) => err
    );
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.message).toContain("HTTP 404");
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new SvixClient({ fetch, maxRetries: 0 });
    await expect(client.call("GET", "/api/v1/app/")).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection", async () => {
    const client = new SvixClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.call("GET", "/api/v1/app/")).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("forwards the caller abort signal to fetch", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new SvixClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.call("GET", "/api/v1/app/", { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(MCP_TOOLS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("health tool handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new SvixClient({ fetch }));
    const tool = tools.find((entry) => entry.method === "GET" && entry.path === "/api/v1/health/");
    if (!tool) {
      throw new Error("health tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v1/health/");
  });

  test("create_message validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "auth", detail: "nope" }, 401));
    const server = createMcpServer(new SvixClient({ fetch, maxRetries: 0 }));
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "create_message_api_v1_app__app_id__msg__post");
    if (!tool) {
      throw new Error("create_message tool missing");
    }
    const invalid = await server.callTool(tool.name, { app_id: "app_123" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const injected = await server.callTool(tool.name, {
      app_id: "../secret",
      body: { eventType: "user.signup", payload: { ok: true } },
    });
    expect(injected.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool(tool.name, {
      app_id: "app_123",
      body: { eventType: "user.signup", payload: { ok: true } },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("endpoint_id query parameter is separated from the endpoint_id path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: [], done: true }));
    const tool = createMcpTools(new SvixClient({ fetch })).find(
      (entry) => entry.operationId === "list_attempts_by_msg_api_v1_app__app_id__attempt_msg__msg_id___get"
    );
    if (!tool) {
      throw new Error("list_attempts_by_msg tool missing");
    }
    const result = await tool.handler({
      app_id: "app_123",
      msg_id: "msg_123",
      endpoint_id_query: "ep_123",
      limit: 10,
    });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/app/app_123/attempt/msg/msg_123/");
    expect(url.searchParams.get("endpoint_id")).toBe("ep_123");
    expect(url.searchParams.get("limit")).toBe("10");
  });

  test("unknown tools return an error result and listTools covers every endpoint", async () => {
    const server = createMcpServer(new SvixClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-svix.com-1.4-openapi");
    expect(MCP_SERVER.tools).toHaveLength(SDK_ENDPOINTS.length);
  });
});

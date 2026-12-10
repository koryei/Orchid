import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  StreamChatClient,
  createClient,
} from "../src/client.js";
import {
  MCP_TOOLS,
  ToolInput,
  createTool,
  findTool,
  findToolByEndpoint,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: string | undefined;
}

const SAMPLE = { duration: "12ms", app: { name: "demo", organization: "orchid" } };

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headerEntries: Record<string, string> = {};
    new Headers(init?.headers ?? {}).forEach((value, key) => {
      headerEntries[key] = value;
    });
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      headers: headerEntries,
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers every documented operation exactly once", () => {
    expect(SDK_ENDPOINTS.length).toBe(116);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const entry of SDK_ENDPOINTS) {
      expect(typeof entry.operationId).toBe("string");
      expect(entry.operationId.length).toBeGreaterThan(0);
    }
    expect(keys).toContain("GET /app");
    expect(keys).toContain("PATCH /app");
    expect(keys).toContain("POST /channels/{type}/{id}/message");
    expect(keys).toContain("DELETE /push_providers/{type}/{name}");
  });

  test("MCP_TOOLS mirrors SDK_ENDPOINTS one-to-one with schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    for (const endpoint of SDK_ENDPOINTS) {
      const tool = findToolByEndpoint(endpoint.method, endpoint.path);
      expect(tool).toBeDefined();
      expect(typeof tool?.handler).toBe("function");
      expect(typeof tool?.inputSchema.safeParse).toBe("function");
    }
    expect(findTool("get_app")?.path).toBe("/app");
  });
});

describe("StreamChatClient", () => {
  test("sends path parameters, query parameters and JSON body", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, apiKey: "key-123" });
    const result = await client.call("POST", "/channels/{type}/{id}/message", {
      pathParams: { type: "messaging", id: "general" },
      query: { client_id: "abc" },
      body: { message: { text: "hello" } },
    });

    expect(result.duration).toBe("12ms");
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://chat.stream-io-api.com");
    expect(url.pathname).toBe("/channels/messaging/general/message");
    expect(url.searchParams.get("client_id")).toBe("abc");
    expect(call?.headers["x-api-key"]).toBe("key-123");
    expect(call?.headers["content-type"]).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ message: { text: "hello" } });
  });

  test("uses a custom base URL and authorization header", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = new StreamChatClient({
      fetch: mock.fetch,
      baseUrl: "https://example.test/api",
      token: "Bearer token-value",
    });
    await client.call("GET", "/app");

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/app");
    expect(mock.calls[0]?.headers.authorization).toBe("Bearer token-value");
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ code: 9, message: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.call("GET", "/app");

    expect(result.duration).toBe("12ms");
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ message: "unavailable" }, 503),
      jsonResponse({ message: "unavailable" }, 503),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.call("GET", "/app");

    expect(result.duration).toBe("12ms");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 400 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ code: 4, message: "bad request" }, 400)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.call("GET", "/app")).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.call("GET", "/app")).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a missing path parameter before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.call("GET", "/messages/{id}", { pathParams: {} })).rejects.toThrow(
      "Missing path parameter: id"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects non-http base URLs", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.call("GET", "/app")).rejects.toThrow("Unsupported protocol: file:");
  });
});

describe("MCP tool handlers", () => {
  test("get_app handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const tool = createTool({ method: "GET", path: "/app", operationId: "GetApp" }, { fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({});
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.duration).toBe("12ms");
    expect(mock.calls.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/app");
  });

  test("path-scoped tool schema requires its path parameters", async () => {
    const tool = findToolByEndpoint("GET", "/messages/{parent_id}/replies");
    expect(tool).toBeDefined();
    if (!tool) return;

    const missing = tool.inputSchema.safeParse({});
    expect(missing.success).toBe(false);

    const mock = makeFetch([jsonResponse({ messages: [] })]);
    const bound = createTool(
      { method: "GET", path: "/messages/{parent_id}/replies", operationId: "GetReplies" },
      { fetch: mock.fetch }
    );
    const ok = bound.inputSchema.safeParse({
      pathParams: { parent_id: "msg-1" },
      query: { id_gte: "a", id_lt: "z" },
    });
    expect(ok.success).toBe(true);
    if (!ok.success) return;

    await bound.handler(ok.data);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/messages/msg-1/replies");
    expect(url.searchParams.get("id_gte")).toBe("a");
  });

  test("ToolInput schema rejects unknown properties", () => {
    expect(ToolInput.safeParse({ unexpected: true }).success).toBe(false);
    expect(ToolInput.safeParse({ query: { limit: 10 } }).success).toBe(true);
  });

  test("handler surfaces API errors from the transport", async () => {
    const mock = makeFetch([jsonResponse({ message: "forbidden" }, 403)]);
    const bound = createTool(
      { method: "GET", path: "/roles", operationId: "ListRoles" },
      { fetch: mock.fetch, baseDelayMs: 1 }
    );
    await expect(bound.handler({})).rejects.toBeInstanceOf(ApiError);
  });
});

import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type RequestOptions,
} from "../src/client";
import { MCP_SERVER, MCP_TOOLS, createDefaultMcpServer, createMcpTools } from "../src/mcp";

const BASE = "https://slack.com/api";

interface RecordedCall {
  readonly url: URL;
  readonly init: RequestInit | undefined;
}

interface MockFetch {
  readonly fetch: FetchLike;
  readonly calls: RecordedCall[];
}

function mockFetch(handler: (call: RecordedCall) => Response | Promise<Response>): MockFetch {
  const calls: RecordedCall[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url =
      typeof input === "string" ? new URL(input) : input instanceof URL ? input : new URL(input.url);
    const call: RecordedCall = { url, init };
    calls.push(call);
    return handler(call);
  };
  return { fetch: fetchImpl, calls };
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function first(mock: MockFetch): RecordedCall {
  const call = mock.calls[0];
  if (!call) {
    throw new Error("expected at least one fetch call");
  }
  return call;
}

function clientWith(mock: MockFetch, options: { token?: string; maxRetries?: number } = {}): OrchidClient {
  return new OrchidClient({
    baseUrl: BASE,
    fetch: mock.fetch,
    maxRetries: options.maxRetries ?? 0,
    baseDelayMs: 1,
    ...(options.token === undefined ? {} : { token: options.token }),
  });
}

describe("SDK endpoint manifest", () => {
  test("exposes a unique, complete operation table", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(100);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(SDK_ENDPOINTS.length);
    const ids = SDK_ENDPOINTS.map((endpoint) => endpoint.operationId);
    expect(new Set(ids).size).toBe(SDK_ENDPOINTS.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(["GET", "POST"]).toContain(endpoint.method);
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });

  test("createClient exposes one callable method per operation", async () => {
    const mock = mockFetch(() => jsonResponse({ ok: true }));
    const client = createClient({ baseUrl: BASE, fetch: mock.fetch, maxRetries: 0 });
    const methods = client as unknown as Record<string, unknown>;
    for (const endpoint of SDK_ENDPOINTS) {
      expect(typeof methods[endpoint.operationId]).toBe("function");
    }
    await client.api_test({});
    expect(first(mock).url.pathname).toBe("/api/api.test");
  });
});

describe("SDK request encoding", () => {
  test("GET sends parameters as query string", async () => {
    const mock = mockFetch(() => jsonResponse({ ok: true, args: { foo: "bar" } }));
    const client = clientWith(mock);
    const result = await client.request<{ ok: boolean }>("GET", "/api.test", { foo: "bar", limit: 5 });
    expect(result.ok).toBe(true);
    const call = first(mock);
    expect(call.init?.method).toBe("GET");
    expect(call.url.searchParams.get("foo")).toBe("bar");
    expect(call.url.searchParams.get("limit")).toBe("5");
    expect(call.init?.body).toBeUndefined();
  });

  test("POST sends parameters as a form-encoded body", async () => {
    const mock = mockFetch(() => jsonResponse({ ok: true, channel: "C1", ts: "1.2" }));
    const client = clientWith(mock);
    await client.request("POST", "/chat.postMessage", { channel: "C1", text: "hello world" });
    const call = first(mock);
    expect(call.init?.method).toBe("POST");
    expect(String(call.init?.body)).toBe("channel=C1&text=hello+world");
    const headers = new Headers(call.init?.headers);
    expect(headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    expect(call.url.search).toBe("");
  });

  test("token is sent as a bearer header and never as a parameter", async () => {
    const mock = mockFetch(() => jsonResponse({ ok: true }));
    const client = clientWith(mock, { token: "xoxb-default" });
    await client.request("GET", "/auth.test", { token: "xoxp-call" });
    const call = first(mock);
    const headers = new Headers(call.init?.headers);
    expect(headers.get("Authorization")).toBe("Bearer xoxp-call");
    expect(call.url.searchParams.get("token")).toBeNull();
  });

  test("rejects header values containing CRLF", async () => {
    const mock = mockFetch(() => jsonResponse({ ok: true }));
    const client = new OrchidClient({
      baseUrl: BASE,
      fetch: mock.fetch,
      headers: { "X-Injected": "value\r\nX-Evil: 1" },
    });
    await expect(client.request("GET", "/api.test", {})).rejects.toThrow(/CRLF/);
  });
});

describe("SDK error handling", () => {
  test("Slack ok:false payloads raise ApiError with the error code", async () => {
    const mock = mockFetch(() => jsonResponse({ ok: false, error: "invalid_auth" }));
    const client = clientWith(mock);
    const failure = client.request("GET", "/auth.test", {});
    await expect(failure).rejects.toBeInstanceOf(ApiError);
    await expect(failure).rejects.toMatchObject({ code: "invalid_auth", status: 200 });
  });

  test("non-2xx responses raise ApiError with the HTTP status", async () => {
    const mock = mockFetch(() => jsonResponse({ ok: false, error: "server_error" }, 500));
    const client = clientWith(mock);
    await expect(client.request("GET", "/team.info", {})).rejects.toMatchObject({ status: 500 });
  });

  test("retries 429 responses honouring Retry-After", async () => {
    let attempt = 0;
    const mock = mockFetch(() => {
      attempt += 1;
      return attempt === 1
        ? jsonResponse({ ok: false, error: "ratelimited" }, 429, { "Retry-After": "0" })
        : jsonResponse({ ok: true, team: "T1" });
    });
    const client = new OrchidClient({ baseUrl: BASE, fetch: mock.fetch, maxRetries: 1, baseDelayMs: 1 });
    const result = await client.request<{ ok: boolean; team: string }>("GET", "/team.info", {});
    expect(result.team).toBe("T1");
    expect(mock.calls.length).toBe(2);
  });

  test("an external abort signal cancels the request", async () => {
    const mock = mockFetch(
      (call) =>
        new Promise<Response>((_, reject) => {
          call.init?.signal?.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
        })
    );
    const client = clientWith(mock);
    const controller = new AbortController();
    const options: RequestOptions = { signal: controller.signal };
    const pending = client.request("GET", "/api.test", {}, options);
    controller.abort();
    await expect(pending).rejects.toThrow(/aborted/);
  });

  test("builds URLs under the configured origin only", () => {
    const mock = mockFetch(() => jsonResponse({ ok: true }));
    const client = clientWith(mock);
    expect(client.buildUrl("/api.test", { a: "b" }).toString()).toBe("https://slack.com/api/api.test?a=b");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP server", () => {
  test("MCP_TOOLS mirrors the SDK endpoint manifest", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse).toBeDefined();
      expect(tool.method).toMatch(/^(GET|POST)$/);
    }
    const tools = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    const endpoints = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(tools).toEqual(endpoints);
  });

  test("tool handler executes the SDK call and returns text content", async () => {
    const mock = mockFetch(() => jsonResponse({ ok: true, args: { foo: "bar" } }));
    const tools = createMcpTools(clientWith(mock));
    const tool = tools.find((entry) => entry.operationId === "api_test");
    if (!tool) {
      throw new Error("api_test tool missing");
    }
    const result = await tool.handler({ foo: "bar" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.type).toBe("text");
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ ok: true, args: { foo: "bar" } });
    expect(first(mock).url.searchParams.get("foo")).toBe("bar");
  });

  test("tool handler rejects invalid input before calling the API", async () => {
    const mock = mockFetch(() => jsonResponse({ ok: true }));
    const tools = createMcpTools(clientWith(mock));
    const tool = tools.find((entry) => entry.operationId === "reactions_add");
    if (!tool) {
      throw new Error("reactions_add tool missing");
    }
    const result = await tool.handler({ name: "thumbsup" });
    expect(result.isError).toBe(true);
    expect(mock.calls.length).toBe(0);
  });

  test("tool handler reports API failures as error content", async () => {
    const mock = mockFetch(() => jsonResponse({ ok: false, error: "channel_not_found" }));
    const tools = createMcpTools(clientWith(mock));
    const tool = tools.find((entry) => entry.operationId === "conversations_history");
    if (!tool) {
      throw new Error("conversations_history tool missing");
    }
    const result = await tool.handler({ channel: "C404" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("channel_not_found");
  });

  test("default server lists and dispatches tools by name", async () => {
    expect(MCP_SERVER.name).toBe("apisguru-apis-slack.com-1.7.0-openapi");
    expect(MCP_SERVER.listTools().length).toBe(MCP_TOOLS.length);
    const mock = mockFetch(() => jsonResponse({ ok: true }));
    const server = createDefaultMcpServer({ baseUrl: BASE, fetch: mock.fetch, maxRetries: 0 });
    const result = await server.callTool("auth_test", { token: "xoxb-test" });
    expect(result.isError).toBeUndefined();
    expect(new Headers(first(mock).init?.headers).get("Authorization")).toBe("Bearer xoxb-test");
    const invalid = await server.callTool("auth_test", {});
    expect(invalid.isError).toBe(true);
    const missing = await server.callTool("does_not_exist", {});
    expect(missing.isError).toBe(true);
  });
});

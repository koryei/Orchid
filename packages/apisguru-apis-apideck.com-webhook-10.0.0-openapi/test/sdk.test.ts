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
  test("covers every OpenAPI path and method exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(10);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(10);
    expect(keys).toContain("GET /webhook/logs");
    expect(keys).toContain("GET /webhook/w/{id}/{serviceId}");
    expect(keys).toContain("POST /webhook/w/{id}/{serviceId}");
    expect(keys).toContain("GET /webhook/webhooks");
    expect(keys).toContain("POST /webhook/webhooks");
    expect(keys).toContain("DELETE /webhook/webhooks/{id}");
    expect(keys).toContain("GET /webhook/webhooks/{id}");
    expect(keys).toContain("PATCH /webhook/webhooks/{id}");
    expect(keys).toContain("POST /webhook/webhooks/{id}/execute/{serviceId}");
    expect(keys).toContain("POST /webhook/webhooks/{id}/x/{serviceId}");
  });
});

describe("OrchidClient", () => {
  test("eventLogsAll sends paging plus deepObject filters and auth headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ status_code: 200, data: [] }));
    const client = new OrchidClient({
      fetch,
      apiKey: "key-123",
      appId: "app-1",
      consumerId: "consumer-1",
    });
    const result = await client.eventLogsAll({
      limit: 5,
      cursor: "abc",
      filter: { event_type: "vault.connection.updated", service: { id: "close" } },
    });
    expect(result.status_code).toBe(200);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://unify.apideck.com");
    expect(url.pathname).toBe("/webhook/logs");
    expect(url.searchParams.get("limit")).toBe("5");
    expect(url.searchParams.get("cursor")).toBe("abc");
    expect(url.searchParams.get("filter[event_type]")).toBe("vault.connection.updated");
    expect(url.searchParams.get("filter[service][id]")).toBe("close");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer key-123");
    expect(calls[0]?.headers.get("x-apideck-app-id")).toBe("app-1");
    expect(calls[0]?.headers.get("x-apideck-consumer-id")).toBe("consumer-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("webhooks CRUD hits the right verbs, paths and JSON bodies", async () => {
    const { fetch, calls } = mockFetch(() => json({ status_code: 200, data: { id: "wh_1" } }));
    const client = createClient({ fetch, baseUrl: "https://example.test/" });

    await client.webhooksAll({ limit: 2 });
    await client.webhooksAdd({
      delivery_url: "https://example.com/hook",
      status: "enabled",
      events: ["vault.connection.created"],
      unified_api: "vault",
      description: "primary",
    });
    await client.webhooksOne({ id: "wh_1" });
    await client.webhooksUpdate({ id: "wh_1", body: { status: "disabled" } });
    await client.webhooksDelete({ id: "wh_1" });

    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      "GET /webhook/webhooks",
      "POST /webhook/webhooks",
      "GET /webhook/webhooks/wh_1",
      "PATCH /webhook/webhooks/wh_1",
      "DELETE /webhook/webhooks/wh_1",
    ]);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("limit")).toBe("2");
    expect(calls[1]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({
      delivery_url: "https://example.com/hook",
      status: "enabled",
      events: ["vault.connection.created"],
      unified_api: "vault",
      description: "primary",
    });
    expect(JSON.parse(calls[3]?.body ?? "{}")).toEqual({ status: "disabled" });
    expect(calls[4]?.body).toBeNull();
  });

  test("connection webhook routes encode path params and forward event query", async () => {
    const { fetch, calls } = mockFetch(() => json({ status_code: 200, data: { ok: true } }));
    const client = new OrchidClient({ fetch });

    await client.webhookVerify({
      id: "jwt/token",
      serviceId: "factorialhr",
      eventType: "Employees::Events::EmployeeCreated",
    });
    await client.webhooksResolve({
      id: "jwt/token",
      serviceId: "factorialhr",
      body: [{ entity_id: "1" }],
    });
    await client.webhooksExecute({
      id: "wh_1",
      serviceId: "close",
      body: { entity_id: "1" },
    });
    await client.webhooksShortExecute({
      id: "wh_1",
      serviceId: "close",
      lookupId: "lookup-9",
      eventType: "crm.company.created",
      body: { entity_id: "2" },
    });

    const paths = calls.map((call) => new URL(call.url).pathname);
    expect(paths).toEqual([
      "/webhook/w/jwt%2Ftoken/factorialhr",
      "/webhook/w/jwt%2Ftoken/factorialhr",
      "/webhook/webhooks/wh_1/execute/close",
      "/webhook/webhooks/wh_1/x/close",
    ]);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("e")).toBe(
      "Employees::Events::EmployeeCreated"
    );
    expect(new URL(calls[3]?.url ?? "").searchParams.get("l_id")).toBe("lookup-9");
    expect(new URL(calls[3]?.url ?? "").searchParams.get("e")).toBe("crm.company.created");
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual({ entity_id: "1" });
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ data: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.webhooksAll()).resolves.toEqual({ data: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError once retries on 503 are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.webhooksOne({ id: "wh_1" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx errors and rejects malformed JSON", async () => {
    const unauthorized = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch: unauthorized.fetch, maxRetries: 3 });
    await expect(client.webhooksAll()).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client2 = new OrchidClient({ fetch: malformed.fetch, maxRetries: 0 });
    await expect(client2.webhooksAll()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path params, non-HTTP base URLs and CRLF headers", async () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/webhook/webhooks/{id}")).toThrow("Missing path parameter: id");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    const crlf = new OrchidClient({ apiKey: "bad\r\nvalue", fetch: async () => json({}) });
    await expect(crlf.webhooksAll()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one strict-Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(10);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)));
  });

  test("webhooks_one handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ data: { id: "wh_1" } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "webhooks_one");
    if (!tool) {
      throw new Error("webhooks_one tool missing");
    }
    const result = await tool.handler({ id: "wh_1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ data: { id: "wh_1" } }));
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("webhooks_all", { limit: 0 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("webhooks_one", { id: "wh_1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("event_logs_all handler forwards filters to the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: [] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "event_logs_all");
    if (!tool) {
      throw new Error("event_logs_all tool missing");
    }
    await tool.handler({ limit: 3, filter: { consumer_id: "test_user_id" } });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/webhook/logs");
    expect(url.searchParams.get("limit")).toBe("3");
    expect(url.searchParams.get("filter[consumer_id]")).toBe("test_user_id");
  });

  test("unknown tools return an error result while listTools covers all tools", async () => {
    const { fetch } = mockFetch(() => json({ data: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(10);
    expect(server.name).toBe("apisguru-apis-apideck.com-webhook-10.0.0-openapi");
  });
});

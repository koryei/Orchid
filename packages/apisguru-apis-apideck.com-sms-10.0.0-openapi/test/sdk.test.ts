import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  SmsClient,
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

const messageInput = {
  from: "+15017122661",
  to: "+15017122662",
  body: "Hi! How are you doing?",
  subject: "Picture",
  type: "sms" as const,
  reference: "CUST001",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(5);
    expect(SDK_ENDPOINTS).toEqual([
      { method: "GET", path: "/sms/messages", operationId: "messagesAll" },
      { method: "POST", path: "/sms/messages", operationId: "messagesAdd" },
      { method: "DELETE", path: "/sms/messages/{id}", operationId: "messagesDelete" },
      { method: "GET", path: "/sms/messages/{id}", operationId: "messagesOne" },
      { method: "PATCH", path: "/sms/messages/{id}", operationId: "messagesUpdate" },
    ]);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(5);
  });
});

describe("SmsClient", () => {
  test("messagesAll sends paging params and auth headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ status_code: 200, data: [] }));
    const client = new SmsClient({
      fetch,
      apiKey: "key-123",
      appId: "app-1",
      consumerId: "consumer-1",
      serviceId: "twilio",
    });
    const result = await client.messagesAll({ limit: 5, cursor: "abc", fields: "id,body" });
    expect(result.status_code).toBe(200);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://unify.apideck.com");
    expect(url.pathname).toBe("/sms/messages");
    expect(url.searchParams.get("limit")).toBe("5");
    expect(url.searchParams.get("cursor")).toBe("abc");
    expect(url.searchParams.get("fields")).toBe("id,body");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer key-123");
    expect(calls[0]?.headers.get("x-apideck-app-id")).toBe("app-1");
    expect(calls[0]?.headers.get("x-apideck-consumer-id")).toBe("consumer-1");
    expect(calls[0]?.headers.get("x-apideck-service-id")).toBe("twilio");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("messagesAdd posts the JSON payload and returns the unified id", async () => {
    const { fetch, calls } = mockFetch(() => json({ status_code: 201, data: { id: "12345" } }, 201));
    const client = createClient({ fetch });
    const created = await client.messagesAdd({ message: messageInput });
    expect(created.data).toEqual({ id: "12345" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(messageInput);
  });

  test("messagesOne encodes path params and forwards fields", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: { id: "12345" } }));
    const client = new SmsClient({ fetch, baseUrl: "https://example.test/" });
    const message = await client.messagesOne({ id: "12345/abc", fields: "id,status" });
    expect(message.data?.id).toBe("12345");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/sms/messages/12345%2Fabc");
    expect(url.searchParams.get("fields")).toBe("id,status");
  });

  test("messagesUpdate patches and messagesDelete deletes the same path", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: { id: "12345" } }));
    const client = new SmsClient({ fetch });
    await client.messagesUpdate({ id: "12345", message: messageInput });
    await client.messagesDelete({ id: "12345", raw: true });
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/sms/messages/12345",
      "/sms/messages/12345",
    ]);
    expect(new URL(calls[1]?.url ?? "").searchParams.get("raw")).toBe("true");
  });

  test("per-call header overrides win over client defaults", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: [] }));
    const client = new SmsClient({ fetch, consumerId: "default-consumer", appId: "default-app" });
    await client.messagesAll({ consumerId: "call-consumer", appId: "call-app" });
    expect(calls[0]?.headers.get("x-apideck-consumer-id")).toBe("call-consumer");
    expect(calls[0]?.headers.get("x-apideck-app-id")).toBe("call-app");
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ data: [] })
    );
    const client = new SmsClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.messagesAll()).resolves.toEqual({ data: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError once 503 retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new SmsClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.messagesOne({ id: "12345" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx errors and rejects malformed JSON", async () => {
    const unauthorized = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new SmsClient({ fetch: unauthorized.fetch, maxRetries: 3 });
    await expect(client.messagesAll()).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client2 = new SmsClient({ fetch: malformed.fetch, maxRetries: 0 });
    await expect(client2.messagesAll()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path params and unsafe base URLs", () => {
    const client = new SmsClient();
    expect(() => client.buildUrl("/sms/messages/{id}")).toThrow("Missing path parameter: id");
    expect(() => new SmsClient({ baseUrl: "ftp://example.test" }).buildUrl("/sms/messages")).toThrow(
      "Unsupported protocol"
    );
    expect(() => client.buildUrl("/sms/messages", undefined, { limit: 10 })).not.toThrow();
  });

  test("blocks CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ data: [] }));
    const client = new SmsClient({ fetch, apiKey: "key\r\nX-Evil: 1" });
    await expect(client.messagesAll()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one strict-Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(5);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort()).toEqual([
      "DELETE /sms/messages/{id}",
      "GET /sms/messages",
      "GET /sms/messages/{id}",
      "PATCH /sms/messages/{id}",
      "POST /sms/messages",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("messages_one handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ data: { id: "12345" } }));
    const tools = createMcpTools(new SmsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "messages_one");
    if (!tool) {
      throw new Error("messages_one tool missing");
    }
    const result = await tool.handler({ id: "12345" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ data: { id: "12345" } }));
  });

  test("messages_add handler forwards the validated payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: { id: "999" } }, 201));
    const server = createMcpServer(new SmsClient({ fetch }));
    const result = await server.callTool("messages_add", { message: messageInput });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(messageInput);
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new SmsClient({ fetch }));
    const invalid = await server.callTool("messages_all", { limit: 0 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("messages_delete", { id: "12345" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools error while listTools covers every tool", async () => {
    const { fetch } = mockFetch(() => json({ data: [] }));
    const server = createMcpServer(new SmsClient({ fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
    expect(server.name).toBe("apisguru-apis-apideck.com-sms-10.0.0-openapi");
    expect(server.version).toBe("10.0.0");
  });
});

import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

const BASE_PATH = "/api/rest/v1";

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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /credits/balance",
      "POST /credits/transfer",
      "GET /shortcode/incoming",
      "GET /sms/incoming",
      "GET /sms/incoming/optout",
      "POST /sms/outgoing/send",
      "POST /sms/outgoing/sendmulti",
      "POST /sms/outgoing/status",
      "GET /sms/scheduled",
      "POST /sms/scheduled/delete",
      "GET /subaccounts",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getCreditBalance sends the AUTHORIZATION header and decodes the body", async () => {
    const payload = { creditBalance: 3645, statusCode: 200, timeStamp: "20170120152253514", version: "1.0" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, apiKey: "test-key" });
    const result = await client.getCreditBalance();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(`https://www.winsms.co.za${BASE_PATH}/credits/balance`);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("AUTHORIZATION")).toBe("test-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("transferCredits posts a JSON body", async () => {
    const payload = { statusCode: 200, transferSuccessful: true, version: "1.0" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.transferCredits({
      sendingAccountNumber: 7564,
      receivingAccountNumber: 10345,
      transferQuantity: 100,
    });
    expect(result.transferSuccessful).toBe(true);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${BASE_PATH}/credits/transfer`);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      sendingAccountNumber: 7564,
      receivingAccountNumber: 10345,
      transferQuantity: 100,
    });
  });

  test("paginated list methods forward offset and limit query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ statusCode: 200, resultsLimit: 5 }));
    const client = new OrchidClient({ fetch });
    await client.getShortCodeMessages({ offset: 10, limit: 5 });
    await client.getIncomingMessages({ offset: 0, limit: 5 });
    await client.getScheduledMessages({ limit: 5 });
    const first = new URL(calls[0]?.url ?? "");
    expect(first.pathname).toBe(`${BASE_PATH}/shortcode/incoming`);
    expect(first.searchParams.get("offset")).toBe("10");
    expect(first.searchParams.get("limit")).toBe("5");
    const second = new URL(calls[1]?.url ?? "");
    expect(second.pathname).toBe(`${BASE_PATH}/sms/incoming`);
    expect(second.searchParams.get("offset")).toBe("0");
    const third = new URL(calls[2]?.url ?? "");
    expect(third.pathname).toBe(`${BASE_PATH}/sms/scheduled`);
    expect(third.searchParams.get("offset")).toBeNull();
  });

  test("omits undefined query parameters and honours a custom baseUrl", async () => {
    const { fetch, calls } = mockFetch(() => json({ statusCode: 200 }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/rest/v1/" });
    await client.getOptoutMessages();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(`${BASE_PATH}/sms/incoming/optout`);
    expect([...url.searchParams.keys()]).toEqual([]);
  });

  test("smsSend and smsStatus serialise their payloads", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ statusCode: 200, recipients: [] }) : json({ statusCode: 200, messageStatuses: [] })
    );
    const client = new OrchidClient({ fetch });
    await client.smsSend({ message: "Hello", recipients: [{ mobileNumber: "27444444444" }] });
    await client.smsStatus([2316, 2317]);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      message: "Hello",
      recipients: [{ mobileNumber: "27444444444" }],
    });
    expect(JSON.parse(calls[1]?.body ?? "[]")).toEqual([2316, 2317]);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${BASE_PATH}/sms/outgoing/status`);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ statusCode: 429 }, 429, { "Retry-After": "0" }) : json({ creditBalance: 10 })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getCreditBalance()).resolves.toEqual({ creditBalance: 10 });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ statusCode: 503, errorMessage: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getSubAccounts().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ statusCode: 503, errorMessage: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ statusCode: 401, errorMessage: "no key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getCreditBalance()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getSubAccounts()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getCreditBalance({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols and CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/subaccounts")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.getSubAccounts()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_credit_balance handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ creditBalance: 42 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_credit_balance");
    if (!tool) {
      throw new Error("get_credit_balance tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"creditBalance\":42}");
  });

  test("send_sms handler validates input and forwards recipients", async () => {
    const { fetch, calls } = mockFetch(() => json({ statusCode: 200, recipients: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("send_sms", { message: "hi" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("send_sms", {
      message: "hi",
      recipients: [{ mobileNumber: "27444444444", clientMessageId: "c-1" }],
      maxSegments: 2,
    });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      message: "hi",
      recipients: [{ mobileNumber: "27444444444", clientMessageId: "c-1" }],
      maxSegments: 2,
    });
  });

  test("get_scheduled_messages handler forwards pagination", async () => {
    const { fetch, calls } = mockFetch(() => json({ statusCode: 200, scheduledMessages: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("get_scheduled_messages", { offset: 2, limit: 7 });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${BASE_PATH}/sms/scheduled`);
    expect(url.searchParams.get("offset")).toBe("2");
    expect(url.searchParams.get("limit")).toBe("7");
  });

  test("get_message_statuses handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ statusCode: 500, errorMessage: "boom" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("get_message_statuses", { apiIds: [2316] });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(11);
  });
});

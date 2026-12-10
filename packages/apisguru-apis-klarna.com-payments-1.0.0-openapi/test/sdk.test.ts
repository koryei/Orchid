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
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : undefined;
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

const ORDER_LINES = [{ name: "Running shoe", quantity: 1, total_amount: 2500, unit_price: 2500 }];

const SESSION_BODY = {
  order_amount: 2500,
  order_lines: ORDER_LINES,
  purchase_country: "GB",
  purchase_currency: "GBP",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "DELETE /payments/v1/authorizations/{authorizationToken}",
      "POST /payments/v1/authorizations/{authorizationToken}/customer-token",
      "POST /payments/v1/authorizations/{authorizationToken}/order",
      "POST /payments/v1/sessions",
      "GET /payments/v1/sessions/{session_id}",
      "POST /payments/v1/sessions/{session_id}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((e) => e.operationId)).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("createCreditSession posts JSON to /payments/v1/sessions", async () => {
    const session = { client_token: "client-token", session_id: "sess-1" };
    const { fetch, calls } = mockFetch(() => json(session));
    const client = new OrchidClient({
      fetch,
      headers: { Authorization: "Basic abc" },
    });
    const result = await client.createCreditSession(SESSION_BODY);
    expect(result).toEqual(session);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.klarna.com/payments/v1/sessions");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Basic abc");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(SESSION_BODY);
  });

  test("readCreditSession encodes the session id in the path", async () => {
    const { fetch, calls } = mockFetch(() => json({ session_id: "a b", status: "incomplete" }));
    const client = createClient({ fetch });
    const result = await client.readCreditSession("a b");
    expect(result.status).toBe("incomplete");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://api.klarna.com/payments/v1/sessions/a%20b");
    expect(calls[0]?.body).toBeUndefined();
  });

  test("updateCreditSession resolves on 204 No Content", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.updateCreditSession("sess-1", { order_amount: 1000 })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://api.klarna.com/payments/v1/sessions/sess-1");
  });

  test("createOrder and purchaseToken target the authorization sub-resources", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/order")
        ? json({ order_id: "order-1", fraud_status: "ACCEPTED" })
        : json({ token_id: "token-1" })
    );
    const client = new OrchidClient({ fetch });
    const order = await client.createOrder("auth-1", { ...SESSION_BODY, auto_capture: true });
    expect(order.order_id).toBe("order-1");
    const token = await client.purchaseToken("auth-1", {
      description: "Subscription",
      intended_use: "SUBSCRIPTION",
      locale: "en-GB",
      purchase_country: "GB",
      purchase_currency: "GBP",
    });
    expect(token.token_id).toBe("token-1");
    expect(calls.map((call) => call.url)).toEqual([
      "https://api.klarna.com/payments/v1/authorizations/auth-1/order",
      "https://api.klarna.com/payments/v1/authorizations/auth-1/customer-token",
    ]);
  });

  test("cancelAuthorization sends DELETE and tolerates an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.cancelAuthorization("auth-1")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe("https://api.klarna.com/payments/v1/authorizations/auth-1");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error_code: "RATE" }, 429, { "Retry-After": "0" }) : json({ client_token: "ct" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.readCreditSession("s1")).resolves.toEqual({ client_token: "ct" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error_code: "DOWN" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.readCreditSession("s1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error_code: "DOWN" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error_code: "BAD" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.createCreditSession(SESSION_BODY)).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.readCreditSession("s1")).rejects.toThrow("Malformed JSON response");
  });

  test("rejects non-http base URLs and CRLF header injection", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/payments/v1/sessions")).toThrow("Unsupported protocol");
    const injected = new OrchidClient({ headers: { Authorization: "a\r\nb" } });
    return expect(injected.readCreditSession("s1")).rejects.toThrow("CRLF");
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

  test("create_credit_session handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ client_token: "ct", session_id: "sess-9", payment_method_categories: [] })
    );
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "create_credit_session");
    if (!tool) {
      throw new Error("create_credit_session tool missing");
    }
    const result = await tool.handler(SESSION_BODY);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      client_token: "ct",
      session_id: "sess-9",
      payment_method_categories: [],
    });
    expect(calls[0]?.url).toBe("https://api.klarna.com/payments/v1/sessions");
  });

  test("read_credit_session validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error_code: "NOT_FOUND" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("read_credit_session", { session_id: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("read_credit_session", { session_id: "sess-1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("update_credit_session splits the path parameter from the body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("update_credit_session", {
      session_id: "sess-2",
      order_amount: 4200,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.url).toBe("https://api.klarna.com/payments/v1/sessions/sess-2");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ order_amount: 4200 });
  });

  test("cancel_authorization and unknown tools behave predictably", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const cancelled = await server.callTool("cancel_authorization", { authorizationToken: "auth-7" });
    expect(cancelled.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
  });
});

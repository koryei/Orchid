import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

const SPEC_OPERATIONS = [
  "GET /v1/payments",
  "POST /v1/payments",
  "GET /v1/payments/{paymentId}",
  "POST /v1/payments/{paymentId}/cancel",
  "POST /v1/payments/{paymentId}/capture",
  "GET /v1/payments/{paymentId}/events",
  "GET /v1/payments/{paymentId}/refunds",
  "POST /v1/payments/{paymentId}/refunds",
  "GET /v1/payments/{paymentId}/refunds/{refundId}",
  "GET /v1/refunds",
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(SPEC_OPERATIONS);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("searchPayments forwards filters as query parameters and the bearer token", async () => {
    const payload = { count: 1, page: 1, total: 1, results: [{ payment_id: "pay-1" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, apiKey: "test-key" });
    const result = await client.searchPayments({ reference: "12345", state: "success", page: "2" });
    expect(result.total).toBe(1);
    const call = calls[0];
    expect(call).toBeDefined();
    const url = new URL(call?.url ?? "");
    expect(url.pathname).toBe("/v1/payments");
    expect(url.searchParams.get("reference")).toBe("12345");
    expect(url.searchParams.get("state")).toBe("success");
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.has("email")).toBe(false);
    expect(call?.headers.get("Authorization")).toBe("Bearer test-key");
    expect(call?.headers.get("Accept")).toBe("application/json");
  });

  test("createPayment posts a JSON body and returns the created payment", async () => {
    const payload = { payment_id: "hu20sqlact5260q2nanm0q8u93", amount: 12000, state: { status: "created" } };
    const { fetch, calls } = mockFetch(() => json(payload, 201));
    const client = createClient({ fetch });
    const created = await client.createPayment({
      amount: 12000,
      description: "New passport application",
      reference: "12345",
      return_url: "https://service-name.gov.uk/transactions/12345",
    });
    expect(created.payment_id).toBe("hu20sqlact5260q2nanm0q8u93");
    const call = calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      amount: 12000,
      description: "New passport application",
      reference: "12345",
      return_url: "https://service-name.gov.uk/transactions/12345",
    });
  });

  test("path parameters are URI-encoded and nested refund paths are built correctly", async () => {
    const { fetch, calls } = mockFetch(() => json({ refund_id: "ref-1", status: "success" }));
    const client = new OrchidClient({ fetch });
    const refund = await client.getPaymentRefund("pay/one", "ref 1");
    expect(refund.refund_id).toBe("ref-1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/payments/pay%2Fone/refunds/ref%201");
    expect(calls[0]?.method).toBe("GET");
  });

  test("cancelPayment resolves with no content on 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.cancelPayment("pay-1")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/payments/pay-1/cancel");
  });

  test("submitPaymentRefund sends the refund amount as JSON", async () => {
    const { fetch, calls } = mockFetch(() => json({ refund_id: "ref-9", amount: 100 }));
    const client = new OrchidClient({ fetch });
    const refund = await client.submitPaymentRefund("pay-1", { amount: 100 });
    expect(refund.amount).toBe(100);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ amount: 100 });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "P0900", description: "Too many requests" }, 429, { "Retry-After": "0" }) : json({ payment_id: "pay-1" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const payment = await client.getPayment("pay-1");
    expect(payment.payment_id).toBe("pay-1");
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting retries on 503", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "P0900", description: "Downstream" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.searchRefunds().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "P0900", description: "Downstream" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "P0102", description: "Invalid" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getPayment("nope")).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getPaymentEvents("pay-1")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getPaymentRefunds("pay-1", { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols and CRLF header injection", async () => {
    const ftp = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftp.buildUrl("/v1/payments")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json({}));
    const evil = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(evil.getPayment("pay-1")).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas and handlers", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(SPEC_OPERATIONS);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_payment handler executes the SDK call and validates input", async () => {
    const { fetch, calls } = mockFetch(() => json({ payment_id: "pay-42" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_payment");
    if (!tool) {
      throw new Error("get_payment tool missing");
    }
    const invalid = await tool.handler({ paymentId: 5 });
    expect(invalid.isError).toBe(true);
    const result = await tool.handler({ paymentId: "pay-42" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"payment_id\":\"pay-42\"}");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/payments/pay-42");
  });

  test("submit_payment_refund forwards the amount and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ refund_id: "ref-1", amount: 250 }) : json({ code: "P0102", description: "Boom" }, 500)
    );
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const ok = await server.callTool("submit_payment_refund", { paymentId: "pay-1", amount: 250 });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ amount: 250 });
    const failure = await server.callTool("submit_payment_refund", { paymentId: "pay-1", amount: 250 });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("search_refunds maps query parameters and unknown tools return an error", async () => {
    const { fetch, calls } = mockFetch(() => json({ count: 0, page: 1, total: 0, results: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("search_refunds", { page: "3", display_size: "100" });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/refunds");
    expect(url.searchParams.get("page")).toBe("3");
    expect(url.searchParams.get("display_size")).toBe("100");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SPEC_OPERATIONS.length);
  });
});

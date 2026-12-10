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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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
  test("covers every OpenAPI operation with a unique method/path pair", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(22);
    expect(new Set(keys).size).toBe(22);
    expect(keys).toContain("POST /api/pub/transactions/{transactionId}/payments");
    expect(keys).toContain("GET /api/pvt/transactions/{transactionId}/settlements");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("startTransaction posts the body and sends the provider credentials", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "T1", transactionId: "T1", status: "Started", value: 100 }));
    const client = new OrchidClient({ fetch, appKey: "key", appToken: "token" });
    const transaction = await client.startTransaction({
      value: 100,
      referenceId: "1234567",
      channel: "store",
      salesChannel: "1",
    });
    expect(transaction.transactionId).toBe("T1");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://vtex.local/api/pvt/transactions");
    expect(calls[0]?.headers.get("X-PROVIDER-API-AppKey")).toBe("key");
    expect(calls[0]?.headers.get("X-PROVIDER-API-AppToken")).toBe("token");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      value: 100,
      referenceId: "1234567",
      channel: "store",
      salesChannel: "1",
    });
  });

  test("getTransaction interpolates and encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "A/B", status: "Cancelling" }));
    const client = createClient({ fetch, baseUrl: "https://merchant.vtexpayments.com.br/" });
    const transaction = await client.getTransaction({ transactionId: "A/B" });
    expect(transaction.status).toBe("Cancelling");
    expect(calls[0]?.url).toBe("https://merchant.vtexpayments.com.br/api/pvt/transactions/A%2FB");
    expect(calls[0]?.method).toBe("GET");
  });

  test("getInstallments maps structured params onto the bracket query names", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: 10, installments: [] }));
    const client = new OrchidClient({ fetch });
    const result = await client.getInstallments({ value: 10, salesChannel: 1, paymentId: 2, paymentValue: 10, bin: 411111 });
    expect(result).toEqual({ value: 10, installments: [] });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/pvt/installments");
    expect(url.searchParams.get("request.value")).toBe("10");
    expect(url.searchParams.get("request.salesChannel")).toBe("1");
    expect(url.searchParams.get("request.paymentDetails[0].id")).toBe("2");
    expect(url.searchParams.get("request.paymentDetails[0].value")).toBe("10");
    expect(url.searchParams.get("request.paymentDetails[0].bin")).toBe("411111");
  });

  test("getPayment resolves the nested payment path", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "P1", paymentSystemName: "Visa", status: "Received" }));
    const client = new OrchidClient({ fetch });
    const payment = await client.getPayment({ transactionId: "T1", paymentId: "P1" });
    expect(payment.paymentSystemName).toBe("Visa");
    expect(calls[0]?.url).toBe("https://vtex.local/api/pvt/transactions/T1/payments/P1");
  });

  test("deleteRule uses the DELETE verb and returns the raw payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ deleted: true }));
    const client = new OrchidClient({ fetch });
    const result = await client.deleteRule({ ruleId: "R1" });
    expect(result).toEqual({ deleted: true });
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe("https://vtex.local/api/pvt/rules/R1");
  });

  test("settleTransaction returns the settle response", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ token: "T", status: 13, statusDetail: "Finished", refundedValue: 0 })
    );
    const client = new OrchidClient({ fetch });
    const settled = await client.settleTransaction({ transactionId: "T1" }, { value: 100 });
    expect(settled.status).toBe(13);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ value: 100 });
  });

  test("getAvailablePaymentMethods defaults to an empty list on an empty body", async () => {
    const { fetch } = mockFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(client.getAvailablePaymentMethods()).resolves.toEqual([]);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([{ id: 2 }])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getAvailablePaymentMethods()).resolves.toEqual([{ id: 2 }]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getAffiliations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "1", message: "bad key" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getRules()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getRules()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.getRule({ ruleId: "" })).rejects.toThrow("Missing path parameter");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.getRules()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getRules({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/api/pvt/rules")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_affiliations handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json([{ id: "aff-1", name: "Cielo" }]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_affiliations");
    if (!tool) {
      throw new Error("list_affiliations tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("[{\"id\":\"aff-1\",\"name\":\"Cielo\"}]");
  });

  test("settle_transaction handler forwards the value", async () => {
    const { fetch, calls } = mockFetch(() => json({ token: "T", status: 13 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("settle_transaction", { transactionId: "T1", value: 100 });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.url).toBe("https://vtex.local/api/pvt/transactions/T1/settlement-request");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ value: 100 });
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_rule", { ruleId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_rule", { ruleId: "R1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools is complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});

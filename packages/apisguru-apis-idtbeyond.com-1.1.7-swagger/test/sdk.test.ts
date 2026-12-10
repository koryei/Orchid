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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : null,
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

const SPEC_ENDPOINTS: readonly string[] = [
  "GET /iatu/balance",
  "GET /iatu/charges/reports/all",
  "GET /iatu/charges/reports/all.csv",
  "GET /iatu/number-validator",
  "GET /iatu/products/promotions",
  "GET /iatu/products/reports/all",
  "GET /iatu/products/reports/all.csv",
  "GET /iatu/products/reports/local-value",
  "POST /iatu/topups",
  "POST /iatu/topups/reports",
  "GET /iatu/topups/reports/all",
  "GET /iatu/topups/reports/all.csv",
  "GET /iatu/topups/reports/totals",
  "POST /iatu/topups/reverse",
  "GET /status",
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([...SPEC_ENDPOINTS]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((e) => e.operationId)).size).toBe(SPEC_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("getBalance sends the credential headers to /iatu/balance", async () => {
    const { fetch, calls } = mockFetch(() => json({ currency: "USD", balance: 1000 }));
    const client = new OrchidClient({ fetch, appId: "APP_ID", appKey: "APP_KEY" });
    const balance = await client.getBalance();
    expect(balance).toEqual({ currency: "USD", balance: 1000 });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.idtbeyond.com/v1/iatu/balance");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("x-idt-beyond-app-id")).toBe("APP_ID");
    expect(calls[0]?.headers.get("x-idt-beyond-app-key")).toBe("APP_KEY");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getChargesReport forwards date_from and date_to query params", async () => {
    const { fetch, calls } = mockFetch(() => json([{ amount: 500 }]));
    const client = createClient({ fetch });
    const report = await client.getChargesReport({ dateFrom: "2016-01-28", dateTo: "2016-02-28" });
    expect(report).toEqual([{ amount: 500 }]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/iatu/charges/reports/all");
    expect(url.searchParams.get("date_from")).toBe("2016-01-28");
    expect(url.searchParams.get("date_to")).toBe("2016-02-28");
  });

  test("CSV endpoints return raw text instead of parsed JSON", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response("date,amount\n2016-01-28,500\n", { status: 200, headers: { "Content-Type": "text/csv" } })
    );
    const client = new OrchidClient({ fetch });
    const csv = await client.getTopupsReportCsv({ dateFrom: "2016-01-28", dateTo: "2016-01-28" });
    expect(csv).toBe("date,amount\n2016-01-28,500\n");
    expect(calls[0]?.headers.get("Accept")).toBe("text/csv, application/json");
    const products = await client.getProductReportCsv();
    expect(products.startsWith("date,amount")).toBe(true);
  });

  test("validateMobileNumber and getLocalValue build typed query strings", async () => {
    const { fetch, calls } = mockFetch(() => json({ valid: true }));
    const client = new OrchidClient({ fetch });
    await client.validateMobileNumber({ countryCode: "BR", mobileNumber: "5521983115555" });
    await client.getLocalValue({ countryCode: "GT", carrierCode: "Claro", amount: 500, currencyCode: "USD" });
    const first = new URL(calls[0]?.url ?? "");
    expect(first.pathname).toBe("/v1/iatu/number-validator");
    expect(first.searchParams.get("country_code")).toBe("BR");
    expect(first.searchParams.get("mobile_number")).toBe("5521983115555");
    const second = new URL(calls[1]?.url ?? "");
    expect(second.pathname).toBe("/v1/iatu/products/reports/local-value");
    expect(second.searchParams.get("amount")).toBe("500");
    expect(second.searchParams.get("currency_code")).toBe("USD");
    expect(second.searchParams.get("carrier_code")).toBe("Claro");
  });

  test("createTopup posts a JSON body and drops undefined fields", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "completed" }, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.createTopup({ mobileNumber: "50231234567", amount: 500, plan: "Sandbox" });
    expect(result).toEqual({ status: "completed" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      amount: 500,
      mobile_number: "50231234567",
      plan: "Sandbox",
    });
  });

  test("searchTopups and reverseTopup marshal the documented body fields", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch });
    await client.searchTopups({ clientTransactionId: "trans0123456789", typeOfReport: "client_transaction_id" });
    await client.reverseTopup({ toServiceNumber: "0123456789" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/iatu/topups/reports");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      client_transaction_id: "trans0123456789",
      type_of_report: "client_transaction_id",
    });
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/v1/iatu/topups/reverse");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ to_service_number: "0123456789" });
  });

  test("getStatus hits the /status utility endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "ok" }));
    const client = new OrchidClient({ fetch });
    await expect(client.getStatus()).resolves.toEqual({ status: "ok" });
    expect(calls[0]?.url).toBe("https://api.idtbeyond.com/v1/status");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ balance: 1 })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getBalance()).resolves.toEqual({ balance: 1 });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getStatus().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getPromotions()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getProductReport()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getTopupsTotals({ dateFrom: "2016-01-28", dateTo: "2016-01-28" }, { signal: controller.signal }))
      .rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/status")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json({ status: "ok" }));
    const injected = new OrchidClient({ fetch, appId: "APP\r\nX-Evil: 1" });
    await expect(injected.getStatus()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([...SPEC_ENDPOINTS]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("date range tools reject malformed dates", async () => {
    const { fetch } = mockFetch(() => json([]));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("get_charges_report", { dateFrom: "28-01-2016", dateTo: "2016-01-28" });
    expect(result.isError).toBe(true);
  });

  test("get_balance handler executes the SDK call and serialises JSON", async () => {
    const { fetch, calls } = mockFetch(() => json({ balance: 42 }));
    const tools = createMcpTools(new OrchidClient({ fetch, appId: "APP_ID" }));
    const tool = tools.find((entry) => entry.name === "get_balance");
    if (!tool) {
      throw new Error("get_balance tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"balance\":42}");
    expect(calls[0]?.headers.get("x-idt-beyond-app-id")).toBe("APP_ID");
  });

  test("create_topup validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("create_topup", { amount: -5 });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("create_topup", { mobileNumber: "50231234567", amount: 500 });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result while listTools stays complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SPEC_ENDPOINTS.length);
  });
});

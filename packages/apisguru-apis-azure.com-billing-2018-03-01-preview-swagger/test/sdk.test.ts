import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type BillingPeriod,
  type FetchLike,
  type Invoice,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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

const INVOICE: Invoice = {
  id: "/subscriptions/subid/providers/Microsoft.Billing/invoices/2017-02-05-123456789",
  name: "2017-02-05-123456789",
  properties: {
    billingPeriodIds: [
      "/subscriptions/subid/providers/Microsoft.Billing/billingPeriods/201702-1",
      "/subscriptions/subid/providers/Microsoft.Billing/billingPeriods/201701-1",
    ],
    downloadUrl: { expiryTime: "2017-02-13T20:46:30Z", url: "https://microsoft.com" },
    invoicePeriodEndDate: "2017-02-01",
    invoicePeriodStartDate: "2017-01-01",
  },
  type: "Microsoft.Billing/invoices",
};

const BILLING_PERIOD: BillingPeriod = {
  id: "/subscriptions/subid/providers/Microsoft.Billing/billingPeriods/201702-1",
  name: "201702-1",
  properties: {
    billingPeriodEndDate: "2017-02-01",
    billingPeriodStartDate: "2017-01-01",
    invoiceIds: ["/subscriptions/subid/providers/Microsoft.Billing/invoices/2017-02-05-123456789"],
  },
  type: "Microsoft.Billing/billingPeriods",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /providers/Microsoft.Billing/enrollmentAccounts",
      "GET /providers/Microsoft.Billing/enrollmentAccounts/{name}",
      "GET /providers/Microsoft.Billing/operations",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Billing/billingPeriods",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Billing/invoices",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Billing/invoices/latest",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Billing/invoices/{invoiceName}",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("enrollmentAccountsList hits the provider path with api-version", async () => {
    const payload = {
      value: [
        {
          id: "/providers/Microsoft.Billing/enrollmentAccounts/e1bf1c8c-5ac6-44a0-bdcd-aa7c1cf60556",
          name: "e1bf1c8c-5ac6-44a0-bdcd-aa7c1cf60556",
          properties: { principalName: "kathy@contoso.com" },
          type: "Microsoft.Billing/enrollmentAccounts",
        },
      ],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.enrollmentAccountsList();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Billing/enrollmentAccounts");
    expect(url.searchParams.get("api-version")).toBe("2018-03-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("enrollmentAccountsGet interpolates and encodes the name segment", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "account one" }));
    const client = createClient({ fetch });
    const result = await client.enrollmentAccountsGet({ name: "account one" });
    expect(result.name).toBe("account one");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/providers/Microsoft.Billing/enrollmentAccounts/account%20one"
    );
  });

  test("operationsList returns the operation list payload", async () => {
    const payload = {
      value: [{ name: "Microsoft.Billing/invoices/read", display: { provider: "Microsoft Billing" } }],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList({ apiVersion: "2018-03-01-preview" });
    expect(result).toEqual(payload);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/providers/Microsoft.Billing/operations");
  });

  test("billingPeriodsList forwards $filter, $skiptoken and $top query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [BILLING_PERIOD] }));
    const client = new OrchidClient({ fetch });
    const result = await client.billingPeriodsList({
      subscriptionId: "sub id",
      filter: "billingPeriodEndDate le 2017-02-01",
      skiptoken: "token",
      top: 5,
    });
    expect(result.value?.[0]?.name).toBe("201702-1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/sub%20id/providers/Microsoft.Billing/billingPeriods");
    expect(url.searchParams.get("$filter")).toBe("billingPeriodEndDate le 2017-02-01");
    expect(url.searchParams.get("$skiptoken")).toBe("token");
    expect(url.searchParams.get("$top")).toBe("5");
  });

  test("billingPeriodsGet uses GET on the named billing period path", async () => {
    const { fetch, calls } = mockFetch(() => json(BILLING_PERIOD));
    const client = new OrchidClient({ fetch });
    const result = await client.billingPeriodsGet({ subscriptionId: "subid", billingPeriodName: "201702-1" });
    expect(result.properties?.billingPeriodStartDate).toBe("2017-01-01");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/providers/Microsoft.Billing/billingPeriods/201702-1"
    );
  });

  test("invoicesList sends expand paging params and the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [INVOICE] }));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.invoicesList({ subscriptionId: "subid", expand: "downloadUrl", top: 1 });
    expect(result.value).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Billing/invoices");
    expect(url.searchParams.get("$expand")).toBe("downloadUrl");
    expect(url.searchParams.get("$top")).toBe("1");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("invoicesGetLatest expands the downloadUrl of the newest invoice", async () => {
    const { fetch, calls } = mockFetch(() => json(INVOICE));
    const client = new OrchidClient({ fetch });
    const result = await client.invoicesGetLatest({ subscriptionId: "subid" });
    expect(result.properties?.downloadUrl?.url).toBe("https://microsoft.com");
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/subscriptions/subid/providers/Microsoft.Billing/invoices/latest");
  });

  test("invoicesGet encodes the invoice name", async () => {
    const { fetch, calls } = mockFetch(() => json(INVOICE));
    const client = new OrchidClient({ fetch });
    const result = await client.invoicesGet({ subscriptionId: "subid", invoiceName: "2017-02-05-123456789" });
    expect(result.name).toBe("2017-02-05-123456789");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/providers/Microsoft.Billing/invoices/2017-02-05-123456789"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(INVOICE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.invoicesGet({ subscriptionId: "subid", invoiceName: "inv" })).resolves.toEqual(INVOICE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "503", message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "503", message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "400", message: "bad request" } }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.enrollmentAccountsList()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.Billing/operations")).toThrow("Unsupported protocol");
    expect(() => client.invoicesGet({ subscriptionId: "", invoiceName: "inv" })).toThrow(
      "Missing required path parameter"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.operationsList({}, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(8);
    expect(keys).toContain("GET /providers/Microsoft.Billing/enrollmentAccounts");
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Billing/invoices/{invoiceName}");
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const payload = { value: [{ name: "Microsoft.Billing/billingPeriods/read" }] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("invoices_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "401", message: "unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("invoices_get", { subscriptionId: "subid" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("invoices_get", { subscriptionId: "subid", invoiceName: "inv" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("billing_periods_list returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({ value: [BILLING_PERIOD] })).fetch }));
    const ok = await server.callTool("billing_periods_list", { subscriptionId: "subid", top: 10 });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify({ value: [BILLING_PERIOD] }));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(8);
  });

  test("invoices_get_latest handler returns the expanded invoice", async () => {
    const { fetch, calls } = mockFetch(() => json(INVOICE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "invoices_get_latest");
    if (!tool) {
      throw new Error("invoices_get_latest tool missing");
    }
    const result = await tool.handler({ subscriptionId: "subid" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(INVOICE));
    expect(calls[0]?.method).toBe("GET");
  });
});

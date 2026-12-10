import { describe, expect, test } from "bun:test";
import {
  ApiError,
  BillingClient,
  SDK_ENDPOINTS,
  buildPath,
  createClient,
  sanitizePathParam,
} from "../src/client.js";
import {
  BillingPeriodsListInput,
  InvoicesListInput,
  MCP_TOOLS,
  createTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
}

const BILLING_PERIOD = {
  id: "/subscriptions/subid/providers/Microsoft.Billing/billingPeriods/201702-1",
  name: "201702-1",
  type: "Microsoft.Billing/billingPeriods",
  properties: {
    billingPeriodEndDate: "2017-02-01",
    billingPeriodStartDate: "2017-01-01",
    invoiceIds: ["/subscriptions/subid/providers/Microsoft.Billing/invoices/2017-02-05-123456789"],
  },
};

const INVOICE = {
  id: "/subscriptions/subid/providers/Microsoft.Billing/invoices/2017-02-05-123456789",
  name: "2017-02-05-123456789",
  type: "Microsoft.Billing/invoices",
  properties: {
    billingPeriodIds: ["/subscriptions/subid/providers/Microsoft.Billing/billingPeriods/201702-1"],
    downloadUrl: { expiryTime: "2017-02-13T20:46:30Z", url: "https://microsoft.com" },
    invoicePeriodEndDate: "2017-02-01",
    invoicePeriodStartDate: "2017-01-01",
  },
};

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
    calls.push({ url: String(input), method: init?.method ?? "GET" });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 6 Billing operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(6);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.has("GET /providers/Microsoft.Billing/operations")).toBe(true);
    expect(keys.has("GET /subscriptions/{subscriptionId}/providers/Microsoft.Billing/billingPeriods")).toBe(true);
    expect(
      keys.has("GET /subscriptions/{subscriptionId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}")
    ).toBe(true);
    expect(keys.has("GET /subscriptions/{subscriptionId}/providers/Microsoft.Billing/invoices")).toBe(true);
    expect(keys.has("GET /subscriptions/{subscriptionId}/providers/Microsoft.Billing/invoices/latest")).toBe(true);
    expect(keys.has("GET /subscriptions/{subscriptionId}/providers/Microsoft.Billing/invoices/{invoiceName}")).toBe(
      true
    );
  });

  test("MCP_TOOLS matches SDK_ENDPOINTS one to one", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    expect(findTool("billing_invoices_get")?.path).toBe(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Billing/invoices/{invoiceName}"
    );
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("path handling", () => {
  test("buildPath substitutes every template parameter", () => {
    expect(
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.Billing/invoices/{invoiceName}", {
        subscriptionId: "sub-1",
        invoiceName: "2017-02-05-123456789",
      })
    ).toBe("/subscriptions/sub-1/providers/Microsoft.Billing/invoices/2017-02-05-123456789");
  });

  test("buildPath throws on a missing parameter", () => {
    expect(() => buildPath("/subscriptions/{subscriptionId}", {})).toThrow("Missing required path parameter");
  });

  test("sanitizePathParam blocks traversal and keeps slashes between segments", () => {
    expect(sanitizePathParam("/subscriptions/abc/resourceGroups/rg")).toBe(
      "/subscriptions/abc/resourceGroups/rg"
    );
    expect(() => sanitizePathParam("../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a%2eb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\r\nb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("")).toThrow("Unsafe path parameter");
  });
});

describe("BillingClient", () => {
  test("listOperations calls the operations endpoint with api-version", async () => {
    const mock = makeFetch([
      jsonResponse({ value: [{ name: "Microsoft.Billing/invoices/read" }], nextLink: "next" }),
    ]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listOperations();

    expect(result?.value?.[0]?.name).toBe("Microsoft.Billing/invoices/read");
    expect(mock.calls[0]?.method).toBe("GET");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Billing/operations");
    expect(url.searchParams.get("api-version")).toBe("2017-04-24-preview");
  });

  test("listBillingPeriods forwards $filter, $skiptoken and $top", async () => {
    const mock = makeFetch([jsonResponse({ value: [BILLING_PERIOD] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listBillingPeriods({
      subscriptionId: "sub-1",
      filter: "billingPeriodEndDate gt 2017-01-01",
      skipToken: "token-1",
      top: 10,
    });

    expect(result?.value?.[0]?.name).toBe("201702-1");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/sub-1/providers/Microsoft.Billing/billingPeriods");
    expect(url.searchParams.get("$filter")).toBe("billingPeriodEndDate gt 2017-01-01");
    expect(url.searchParams.get("$skiptoken")).toBe("token-1");
    expect(url.searchParams.get("$top")).toBe("10");
  });

  test("getBillingPeriod resolves the named billing period path", async () => {
    const mock = makeFetch([jsonResponse(BILLING_PERIOD)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getBillingPeriod({ subscriptionId: "sub-1", billingPeriodName: "201702-1" });

    expect(result?.properties?.invoiceIds?.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.Billing/billingPeriods/201702-1"
    );
  });

  test("listInvoices forwards $expand, $filter, $skiptoken and $top", async () => {
    const mock = makeFetch([jsonResponse({ value: [INVOICE] })]);
    const client = new BillingClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.listInvoices({
      subscriptionId: "sub-1",
      expand: "downloadUrl",
      filter: "invoicePeriodEndDate le 2017-02-01",
      skipToken: "token-2",
      top: 1,
    });

    expect(result?.value?.[0]?.properties?.downloadUrl?.url).toBe("https://microsoft.com");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/subscriptions/sub-1/providers/Microsoft.Billing/invoices");
    expect(url.searchParams.get("$expand")).toBe("downloadUrl");
    expect(url.searchParams.get("$filter")).toBe("invoicePeriodEndDate le 2017-02-01");
    expect(url.searchParams.get("$skiptoken")).toBe("token-2");
    expect(url.searchParams.get("$top")).toBe("1");
  });

  test("getLatestInvoice calls the latest invoice endpoint", async () => {
    const mock = makeFetch([jsonResponse(INVOICE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getLatestInvoice({ subscriptionId: "sub-1" });

    expect(result?.name).toBe("2017-02-05-123456789");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.Billing/invoices/latest"
    );
  });

  test("getInvoice encodes the invoice name", async () => {
    const mock = makeFetch([jsonResponse(INVOICE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getInvoice({ subscriptionId: "sub-1", invoiceName: "2017-02-05-123456789" });

    expect(result?.type).toBe("Microsoft.Billing/invoices");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.Billing/invoices/2017-02-05-123456789"
    );
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse({ value: [INVOICE] }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listInvoices({ subscriptionId: "sub-1" });

    expect(result?.value?.length).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 twice before giving up and throws ApiError", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(client.listOperations()).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: { code: "NotFound" } }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getBillingPeriod({ subscriptionId: "sub-1", billingPeriodName: "x" })).rejects.toBeInstanceOf(
      ApiError
    );
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listOperations()).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an empty subscription id before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.listInvoices({ subscriptionId: "" })).rejects.toThrow("subscriptionId is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(client.listOperations()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.listOperations()).rejects.toThrow("Unsupported protocol");
  });
});

describe("MCP tool handlers", () => {
  test("billing_operations_list handler returns the operation list", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ name: "op" }] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "billing_operations_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({});
    expect(result).toEqual({ value: [{ name: "op" }] });
  });

  test("billing_billing_periods_list handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse({ value: [BILLING_PERIOD] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "billing_billing_periods_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({ subscriptionId: "sub-1", top: 5 });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toBeDefined();
    expect(mock.calls.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("$top")).toBe("5");
  });

  test("billing_billing_periods_get handler returns the billing period", async () => {
    const mock = makeFetch([jsonResponse(BILLING_PERIOD)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "billing_billing_periods_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ subscriptionId: "sub-1", billingPeriodName: "201702-1" });
    expect(result).toEqual(BILLING_PERIOD);
  });

  test("billing_invoices_list handler forwards the expand parameter", async () => {
    const mock = makeFetch([jsonResponse({ value: [INVOICE] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "billing_invoices_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({ subscriptionId: "sub-1", expand: "downloadUrl" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await entry.handler(parsed.data);
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("$expand")).toBe("downloadUrl");
  });

  test("billing_invoices_get_latest handler returns the latest invoice", async () => {
    const mock = makeFetch([jsonResponse(INVOICE)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "billing_invoices_get_latest");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ subscriptionId: "sub-1" });
    expect(result).toEqual(INVOICE);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.Billing/invoices/latest"
    );
  });

  test("billing_invoices_get handler returns the named invoice", async () => {
    const mock = makeFetch([jsonResponse(INVOICE)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "billing_invoices_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ subscriptionId: "sub-1", invoiceName: "2017-02-05-123456789" });
    expect(result).toEqual(INVOICE);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.Billing/invoices/2017-02-05-123456789"
    );
  });
});

describe("Zod schemas", () => {
  test("BillingPeriodsListInput rejects unknown properties", () => {
    expect(BillingPeriodsListInput.safeParse({ subscriptionId: "s", unexpected: true }).success).toBe(false);
  });

  test("BillingPeriodsListInput rejects an empty subscription id and an out-of-range top", () => {
    expect(BillingPeriodsListInput.safeParse({ subscriptionId: "" }).success).toBe(false);
    expect(BillingPeriodsListInput.safeParse({ subscriptionId: "s", top: 101 }).success).toBe(false);
    expect(BillingPeriodsListInput.safeParse({ subscriptionId: "s", top: 100 }).success).toBe(true);
  });

  test("InvoicesListInput requires a positive integer top", () => {
    expect(InvoicesListInput.safeParse({ subscriptionId: "s", top: 0 }).success).toBe(false);
    expect(InvoicesListInput.safeParse({ subscriptionId: "s", top: 1.5 }).success).toBe(false);
    expect(InvoicesListInput.safeParse({ subscriptionId: "s", top: 2 }).success).toBe(true);
  });
});

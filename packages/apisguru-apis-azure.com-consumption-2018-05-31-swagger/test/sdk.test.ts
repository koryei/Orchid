import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ConsumptionClient,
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

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const BILLING_PERIOD = "201702";
const BILLING_ACCOUNT = "1234";
const DEPARTMENT = "5678";
const ENROLLMENT_ACCOUNT = "9012";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/usageDetails",
      "GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/usageDetails",
      "GET /providers/Microsoft.Billing/departments/{departmentId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/usageDetails",
      "GET /providers/Microsoft.Billing/departments/{departmentId}/providers/Microsoft.Consumption/usageDetails",
      "GET /providers/Microsoft.Billing/enrollmentAccounts/{enrollmentAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/usageDetails",
      "GET /providers/Microsoft.Billing/enrollmentAccounts/{enrollmentAccountId}/providers/Microsoft.Consumption/usageDetails",
      "GET /providers/Microsoft.Consumption/operations",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/pricesheets/default",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/usageDetails",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Consumption/forecasts",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Consumption/pricesheets/default",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Consumption/usageDetails",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("ConsumptionClient", () => {
  test("listUsageDetails targets the management host with api-version and OData query", async () => {
    const payload = {
      value: [{ id: "usageDetailsId1", name: "usageDetailsId1", type: "Microsoft.Consumption/usageDetails" }],
      nextLink: "next",
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new ConsumptionClient({ fetch, token: "secret-token" });
    const result = await client.listUsageDetails(SUBSCRIPTION, {
      top: 5,
      filter: "tags eq 'dev:tools'",
      apply: "groupby((tags))",
      expand: "meterDetails",
      skiptoken: "AQAAAA==",
    });
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Consumption/usageDetails`);
    expect(url.searchParams.get("api-version")).toBe("2018-05-31");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$filter")).toBe("tags eq 'dev:tools'");
    expect(url.searchParams.get("$apply")).toBe("groupby((tags))");
    expect(url.searchParams.get("$expand")).toBe("meterDetails");
    expect(url.searchParams.get("$skiptoken")).toBe("AQAAAA==");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(call?.body).toBeUndefined();
  });

  test("billing account and department usage detail scopes resolve to the spec paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listUsageDetailsForBillingPeriodByBillingAccount(BILLING_ACCOUNT, BILLING_PERIOD);
    await client.listUsageDetailsByBillingAccount(BILLING_ACCOUNT, { top: 1 });
    await client.listUsageDetailsForBillingPeriodByDepartment(DEPARTMENT, BILLING_PERIOD);
    await client.listUsageDetailsByDepartment(DEPARTMENT);
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      `/providers/Microsoft.Billing/billingAccounts/${BILLING_ACCOUNT}/providers/Microsoft.Billing/billingPeriods/${BILLING_PERIOD}/providers/Microsoft.Consumption/usageDetails`,
      `/providers/Microsoft.Billing/billingAccounts/${BILLING_ACCOUNT}/providers/Microsoft.Consumption/usageDetails`,
      `/providers/Microsoft.Billing/departments/${DEPARTMENT}/providers/Microsoft.Billing/billingPeriods/${BILLING_PERIOD}/providers/Microsoft.Consumption/usageDetails`,
      `/providers/Microsoft.Billing/departments/${DEPARTMENT}/providers/Microsoft.Consumption/usageDetails`,
    ]);
    expect(new URL(calls[1]?.url ?? "").searchParams.get("$top")).toBe("1");
    expect(new URL(calls[3]?.url ?? "").searchParams.get("$top")).toBeNull();
  });

  test("enrollment account, price sheet, forecast and operations calls hit their paths", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 7 ? json({ value: [{ name: "Microsoft.Consumption/usageDetails/read" }] }) : json({})
    );
    const client = createClient({ fetch });
    await client.listUsageDetailsForBillingPeriodByEnrollmentAccount(ENROLLMENT_ACCOUNT, BILLING_PERIOD);
    await client.listUsageDetailsByEnrollmentAccount(ENROLLMENT_ACCOUNT);
    await client.getPriceSheetByBillingPeriod(SUBSCRIPTION, BILLING_PERIOD, { expand: "meterDetails", top: 3 });
    await client.listUsageDetailsByBillingPeriod(SUBSCRIPTION, BILLING_PERIOD);
    await client.listForecasts(SUBSCRIPTION, { filter: "Grain eq 'Monthly'" });
    await client.getPriceSheet(SUBSCRIPTION, { skiptoken: "AQAAAA==" });
    const operations = await client.listOperations();
    expect(operations).toEqual({ value: [{ name: "Microsoft.Consumption/usageDetails/read" }] });
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      `/providers/Microsoft.Billing/enrollmentAccounts/${ENROLLMENT_ACCOUNT}/providers/Microsoft.Billing/billingPeriods/${BILLING_PERIOD}/providers/Microsoft.Consumption/usageDetails`,
      `/providers/Microsoft.Billing/enrollmentAccounts/${ENROLLMENT_ACCOUNT}/providers/Microsoft.Consumption/usageDetails`,
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Billing/billingPeriods/${BILLING_PERIOD}/providers/Microsoft.Consumption/pricesheets/default`,
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Billing/billingPeriods/${BILLING_PERIOD}/providers/Microsoft.Consumption/usageDetails`,
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Consumption/forecasts`,
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Consumption/pricesheets/default`,
      "/providers/Microsoft.Consumption/operations",
    ]);
    expect(new URL(calls[2]?.url ?? "").searchParams.get("$expand")).toBe("meterDetails");
    expect(new URL(calls[4]?.url ?? "").searchParams.get("$filter")).toBe("Grain eq 'Monthly'");
    expect(new URL(calls[5]?.url ?? "").searchParams.get("$skiptoken")).toBe("AQAAAA==");
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new ConsumptionClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listOperations()).resolves.toEqual({ value: [] });
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const failing = new ConsumptionClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.getPriceSheet(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects malformed JSON, cross-origin base URLs, CRLF headers and path traversal", async () => {
    const malformed = new ConsumptionClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listOperations()).rejects.toThrow("Malformed JSON response");

    expect(() => new ConsumptionClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
    expect(() =>
      new ConsumptionClient({ headers: { "X-Injected": "a\r\nb" }, fetch: mockFetch(() => json({})).fetch }).buildUrl(
        "/providers/Microsoft.Consumption/operations"
      )
    ).not.toThrow();
    const crlf = new ConsumptionClient({
      headers: { "X-Injected": "a\r\nb" },
      fetch: mockFetch(() => json({})).fetch,
      maxRetries: 0,
    });
    await expect(crlf.listOperations()).rejects.toThrow("Invalid CRLF sequence in header value");

    const traversal = new ConsumptionClient({ fetch: mockFetch(() => json({})).fetch, maxRetries: 0 });
    await expect(traversal.listUsageDetails("..")).rejects.toThrow("Path traversal segment rejected");
    await expect(traversal.listUsageDetailsByBillingPeriod("a/b", BILLING_PERIOD)).rejects.toThrow(
      "Path parameter must not contain '/'"
    );
    await expect(traversal.listForecasts("")).rejects.toThrow("Missing path parameter: subscriptionId");
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "Microsoft.Consumption/operations/read" }] }));
    const tools = createMcpTools(new ConsumptionClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"Microsoft.Consumption/operations/read"}]}');
  });

  test("usage_details_list validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Forbidden" } }, 403));
    const server = createMcpServer(new ConsumptionClient({ fetch }));
    const invalid = await server.callTool("usage_details_list", { subscriptionId: "", top: 5000 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("usage_details_list", { subscriptionId: SUBSCRIPTION, top: 10 });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("price_sheet_get_by_billing_period forwards query params and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ properties: { pricesheets: [] } }));
    const server = createMcpServer(new ConsumptionClient({ fetch }));
    const result = await server.callTool("price_sheet_get_by_billing_period", {
      subscriptionId: SUBSCRIPTION,
      billingPeriodName: BILLING_PERIOD,
      expand: "meterDetails",
      top: 2,
    });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Billing/billingPeriods/${BILLING_PERIOD}/providers/Microsoft.Consumption/pricesheets/default`
    );
    expect(url.searchParams.get("$expand")).toBe("meterDetails");
    expect(url.searchParams.get("$top")).toBe("2");

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(12);
  });
});

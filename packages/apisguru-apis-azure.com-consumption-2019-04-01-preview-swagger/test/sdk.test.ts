import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ConsumptionClient,
  SDK_ENDPOINTS,
  buildPath,
  createClient,
  sanitizePathParam,
} from "../src/client.js";
import {
  BudgetsCreateOrUpdateInput,
  MCP_TOOLS,
  UsageDetailsListInput,
  createTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

const BALANCE = {
  id: "/providers/Microsoft.Billing/billingAccounts/123456/providers/Microsoft.Billing/billingPeriods/201702/providers/Microsoft.Consumption/balances/balanceId1",
  name: "balanceId1",
  type: "Microsoft.Consumption/balances",
  properties: { beginningBalance: 3396469.19, endingBalance: 2922371.02, currency: "USD", billingFrequency: "Month" },
};

const BUDGET = {
  id: "subscriptions/sub-1/providers/Microsoft.Consumption/budgets/TestBudget",
  name: "TestBudget",
  type: "Microsoft.Consumption/budgets",
  eTag: '"1d34d012214157f"',
  properties: { amount: 100.65, category: "Cost", timeGrain: "Monthly", timePeriod: { startDate: "2017-10-01T00:00:00Z" } },
};

const USAGE_DETAIL = {
  id: "/subscriptions/sub-1/providers/Microsoft.Billing/billingPeriods/201903/providers/Microsoft.Consumption/usageDetails/usageDetails_Id1",
  name: "usageDetails_Id1",
  type: "Microsoft.Consumption/usageDetails",
  properties: { consumedService: "Microsoft.Storage", cost: 0.000295194820065, currency: "CAD", quantity: 0.7329 },
};

const MARKETPLACE = {
  id: "/subscriptions/sub-1/providers/Microsoft.Billing/billingPeriods/201702/providers/Microsoft.Consumption/marketPlaces/marketplaceId1",
  name: "marketplaceId1",
  type: "Microsoft.Consumption/marketPlaces",
  properties: { consumedQuantity: 0.00328, pretaxCost: 0.67, publisherName: "xyz" },
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function emptyResponse(status: number): Response {
  return new Response(null, { status });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 22 Consumption operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(22);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.has("GET /providers/Microsoft.Consumption/operations")).toBe(true);
    expect(keys.has("GET /{scope}/providers/Microsoft.Consumption/budgets")).toBe(true);
    expect(keys.has("DELETE /{scope}/providers/Microsoft.Consumption/budgets/{budgetName}")).toBe(true);
    expect(keys.has("PUT /{scope}/providers/Microsoft.Consumption/budgets/{budgetName}")).toBe(true);
    expect(keys.has("POST /{scope}/providers/Microsoft.Consumption/usageDetails/download")).toBe(true);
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
    expect(findTool("consumption_usage_details_list")?.path).toBe(
      "/{scope}/providers/Microsoft.Consumption/usageDetails"
    );
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("path handling", () => {
  test("buildPath substitutes every template parameter", () => {
    expect(buildPath("/{scope}/providers/Microsoft.Consumption/tags", { scope: "subscriptions/sub-1" })).toBe(
      "/subscriptions/sub-1/providers/Microsoft.Consumption/tags"
    );
  });

  test("buildPath throws on a missing parameter", () => {
    expect(() => buildPath("/subscriptions/{subscriptionId}", {})).toThrow("Missing required path parameter");
  });

  test("sanitizePathParam blocks traversal and keeps slashes between segments", () => {
    expect(sanitizePathParam("providers/Microsoft.Billing/billingAccounts/1234")).toBe(
      "providers/Microsoft.Billing/billingAccounts/1234"
    );
    expect(() => sanitizePathParam("../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a%2eb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\r\nb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("")).toThrow("Unsafe path parameter");
  });
});

describe("ConsumptionClient", () => {
  test("listOperations calls the operations endpoint with api-version", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ name: "Microsoft.Consumption/operations/read" }] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listOperations();

    expect(result?.value?.[0]?.name).toBe("Microsoft.Consumption/operations/read");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Consumption/operations");
    expect(url.searchParams.get("api-version")).toBe("2019-04-01-preview");
  });

  test("getBalanceByBillingAccount returns the balance payload", async () => {
    const mock = makeFetch([jsonResponse(BALANCE)]);
    const client = new ConsumptionClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.getBalanceByBillingAccount({ billingAccountId: "123456" });

    expect(result?.properties?.currency).toBe("USD");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(
      "/providers/Microsoft.Billing/billingAccounts/123456/providers/Microsoft.Consumption/balances"
    );
  });

  test("getBalanceForBillingPeriodByBillingAccount uses both path parameters", async () => {
    const mock = makeFetch([jsonResponse(BALANCE)]);
    const client = createClient({ fetch: mock.fetch });
    await client.getBalanceForBillingPeriodByBillingAccount({
      billingAccountId: "123456",
      billingPeriodName: "201702",
    });

    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/providers/Microsoft.Billing/billingAccounts/123456/providers/Microsoft.Billing/billingPeriods/201702/providers/Microsoft.Consumption/balances"
    );
  });

  test("listReservationDetailsByReservationOrder forwards $filter", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ name: "detail-1" }] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listReservationDetailsByReservationOrder({
      reservationOrderId: "order-1",
      filter: "properties/usageDate ge '2017-10-01' AND properties/usageDate le '2017-12-05'",
    });

    expect(result?.value?.[0]?.name).toBe("detail-1");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("$filter")).toContain("properties/usageDate ge");
  });

  test("listReservationSummariesByReservationOrder forwards grain", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ name: "summary-1" }] })]);
    const client = createClient({ fetch: mock.fetch });
    await client.listReservationSummariesByReservationOrder({ reservationOrderId: "order-1", grain: "daily" });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/providers/Microsoft.Capacity/reservationorders/order-1/providers/Microsoft.Consumption/reservationSummaries"
    );
    expect(url.searchParams.get("grain")).toBe("daily");
  });

  test("getPriceSheet forwards $expand, $skiptoken and $top", async () => {
    const mock = makeFetch([jsonResponse({ properties: { pricesheets: [] } })]);
    const client = createClient({ fetch: mock.fetch });
    await client.getPriceSheet({ subscriptionId: "sub-1", expand: "meterDetails", skipToken: "tok", top: 5 });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/sub-1/providers/Microsoft.Consumption/pricesheets/default");
    expect(url.searchParams.get("$expand")).toBe("meterDetails");
    expect(url.searchParams.get("$skiptoken")).toBe("tok");
    expect(url.searchParams.get("$top")).toBe("5");
  });

  test("listForecasts forwards $filter", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ name: "forecastId1" }] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listForecasts({ subscriptionId: "sub-1", filter: "Grain eq 'Monthly'" });

    expect(result?.value?.[0]?.name).toBe("forecastId1");
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("$filter")).toBe("Grain eq 'Monthly'");
  });

  test("listMarketplaces forwards paging and filter parameters", async () => {
    const mock = makeFetch([jsonResponse({ value: [MARKETPLACE] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listMarketplaces({
      scope: "subscriptions/sub-1",
      filter: "properties/usageStart ge '2017-02-13'",
      top: 10,
      skipToken: "token-1",
    });

    expect(result?.value?.[0]?.properties?.publisherName).toBe("xyz");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/sub-1/providers/Microsoft.Consumption/marketplaces");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skiptoken")).toBe("token-1");
  });

  test("listUsageDetails forwards metric and paging parameters", async () => {
    const mock = makeFetch([jsonResponse({ value: [USAGE_DETAIL] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listUsageDetails({
      scope: "subscriptions/sub-1",
      metric: "actualcost",
      top: 3,
      expand: "meterDetails",
    });

    expect(result?.value?.[0]?.properties?.consumedService).toBe("Microsoft.Storage");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/sub-1/providers/Microsoft.Consumption/usageDetails");
    expect(url.searchParams.get("metric")).toBe("actualcost");
    expect(url.searchParams.get("$top")).toBe("3");
    expect(url.searchParams.get("$expand")).toBe("meterDetails");
  });

  test("downloadUsageDetails issues a POST and accepts a 202", async () => {
    const mock = makeFetch([emptyResponse(202)]);
    const client = createClient({ fetch: mock.fetch });
    await client.downloadUsageDetails({ scope: "subscriptions/sub-1", metric: "usage" });

    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    const url = new URL(call?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/sub-1/providers/Microsoft.Consumption/usageDetails/download");
    expect(url.searchParams.get("metric")).toBe("usage");
  });

  test("createOrUpdateBudget PUTs the JSON body", async () => {
    const mock = makeFetch([jsonResponse(BUDGET)]);
    const client = createClient({ fetch: mock.fetch });
    const body = {
      properties: {
        amount: 100.65,
        category: "Cost" as const,
        timeGrain: "Monthly" as const,
        timePeriod: { startDate: "2017-10-01T00:00:00Z" },
      },
    };
    const result = await client.createOrUpdateBudget({
      scope: "subscriptions/sub-1",
      budgetName: "TestBudget",
      body,
    });

    expect(result?.name).toBe("TestBudget");
    const call = mock.calls[0];
    expect(call?.method).toBe("PUT");
    expect(call?.body).toBe(JSON.stringify(body));
    expect(new URL(call?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.Consumption/budgets/TestBudget"
    );
  });

  test("deleteBudget accepts 200 with no content", async () => {
    const mock = makeFetch([emptyResponse(200)]);
    const client = createClient({ fetch: mock.fetch });
    await client.deleteBudget({ scope: "subscriptions/sub-1", budgetName: "TestBudget" });

    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("getBudget returns a budget", async () => {
    const mock = makeFetch([jsonResponse(BUDGET)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getBudget({ scope: "subscriptions/sub-1", budgetName: "TestBudget" });

    expect(result?.properties?.timeGrain).toBe("Monthly");
  });

  test("listBudgets returns the budgets list", async () => {
    const mock = makeFetch([jsonResponse({ value: [BUDGET] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listBudgets({ scope: "subscriptions/sub-1" });

    expect(result?.value?.length).toBe(1);
  });

  test("listCharges returns the charge summary", async () => {
    const mock = makeFetch([
      jsonResponse({ name: "chargeSummaryId1", properties: { azureCharges: 5000, currency: "USD" } }),
    ]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listCharges({ scope: "providers/Microsoft.Billing/BillingAccounts/1234" });

    expect(result?.properties?.azureCharges).toBe(5000);
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse({ value: [BUDGET] }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listBudgets({ scope: "subscriptions/sub-1" });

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

    await expect(client.listBudgets({ scope: "subscriptions/sub-1" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listOperations()).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listOperations()).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an empty scope before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.listBudgets({ scope: "" })).rejects.toThrow("scope is required");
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
  test("consumption_usage_details_list handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse({ value: [USAGE_DETAIL] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "consumption_usage_details_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({ scope: "subscriptions/sub-1", metric: "usage" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toBeDefined();
    expect(mock.calls.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("metric")).toBe("usage");
  });

  test("consumption_budgets_create_or_update handler sends the budget body", async () => {
    const mock = makeFetch([jsonResponse(BUDGET)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "consumption_budgets_create_or_update");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({
      scope: "subscriptions/sub-1",
      budgetName: "TestBudget",
      body: {
        properties: {
          amount: 100.65,
          category: "Cost",
          timeGrain: "Monthly",
          timePeriod: { startDate: "2017-10-01T00:00:00Z" },
        },
      },
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await entry.handler(parsed.data);
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toContain("100.65");
  });

  test("consumption_budgets_delete handler resolves a deletion", async () => {
    const mock = makeFetch([emptyResponse(200)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "consumption_budgets_delete");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ scope: "subscriptions/sub-1", budgetName: "TestBudget" });
    expect(result).toEqual({ deleted: true });
    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("consumption_tags_get handler returns the tag result", async () => {
    const tags = { name: "tags1", properties: { tags: [{ key: "Department" }] } };
    const mock = makeFetch([jsonResponse(tags)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "consumption_tags_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ scope: "providers/Microsoft.CostManagement/billingAccounts/1234" });
    expect(result).toEqual(tags);
  });

  test("consumption_usage_details_download handler posts and returns the download url", async () => {
    const payload = { properties: { downloadUrl: "https://account.blob.core.windows.net/x", validTill: "03/05" } };
    const mock = makeFetch([jsonResponse(payload)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "consumption_usage_details_download");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ scope: "subscriptions/sub-1", metric: "usage" });
    expect(result).toEqual(payload);
    expect(mock.calls[0]?.method).toBe("POST");
  });

  test("consumption_operations_list handler returns the operation list", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ name: "op" }] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "consumption_operations_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({});
    expect(result).toEqual({ value: [{ name: "op" }] });
  });

  test("consumption_budgets_get handler returns the budget", async () => {
    const mock = makeFetch([jsonResponse(BUDGET)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "consumption_budgets_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ scope: "subscriptions/sub-1", budgetName: "TestBudget" });
    expect(result).toEqual(BUDGET);
  });
});

describe("Zod schemas", () => {
  test("UsageDetailsListInput rejects unknown properties", () => {
    expect(UsageDetailsListInput.safeParse({ scope: "s", unexpected: true }).success).toBe(false);
  });

  test("UsageDetailsListInput rejects an empty scope", () => {
    expect(UsageDetailsListInput.safeParse({ scope: "" }).success).toBe(false);
  });

  test("BudgetsCreateOrUpdateInput requires the body", () => {
    expect(BudgetsCreateOrUpdateInput.safeParse({ scope: "s", budgetName: "b" }).success).toBe(false);
    expect(
      BudgetsCreateOrUpdateInput.safeParse({
        scope: "s",
        budgetName: "b",
        body: {
          properties: {
            amount: 1,
            category: "Cost",
            timeGrain: "Monthly",
            timePeriod: { startDate: "2017-10-01T00:00:00Z" },
          },
        },
      }).success
    ).toBe(true);
  });
});

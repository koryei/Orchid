import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type Balance,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: URL;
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
      url,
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

const SUB_ID = "00000000-0000-0000-0000-000000000000";
const BILLING_ACCOUNT = "123456";
const BILLING_PERIOD = "201702";
const MANAGEMENT_GROUP = "managementGroupForTest";
const RESERVATION_ORDER = "11111111-1111-1111-1111-111111111111";
const RESERVATION = "22222222-2222-2222-2222-222222222222";
const SCOPE = `subscriptions/${SUB_ID}`;

const BALANCE: Balance = {
  id: `/providers/Microsoft.Billing/billingAccounts/${BILLING_ACCOUNT}/providers/Microsoft.Billing/billingPeriods/${BILLING_PERIOD}/providers/Microsoft.Consumption/balances/balanceId1`,
  name: "balanceId1",
  type: "Microsoft.Consumption/balances",
  properties: { beginningBalance: 3396469.19, endingBalance: 2922371.02, currency: "USD", billingFrequency: "Month" },
};

const OPERATIONS = {
  value: [{ name: "Microsoft.Consumption/operations/read", display: { provider: "Microsoft.Consumption" } }],
};

const USAGE_DETAILS = {
  value: [
    {
      id: "/subscriptions/sub/providers/Microsoft.Consumption/usageDetails/usageDetails_Id1",
      name: "usageDetails_Id1",
      type: "Microsoft.Consumption/usageDetails",
      properties: { cost: 0.000342, currency: "CAD", resourceGroup: "Resource Group 1" },
    },
  ],
};

const DOWNLOAD = {
  id: "/subscriptions/sub/providers/Microsoft.Consumption/operationStatus/00000000-0000-0000-0000-000000000000",
  name: "00000000-0000-0000-0000-000000000000",
  properties: {
    downloadUrl: "https://account.blob.core.windows.net/usageReports/20190409/file",
    validTill: "03/05/2019",
  },
};

const BUDGET = {
  id: `/subscriptions/${SUB_ID}/providers/Microsoft.Consumption/budgets/TestBudget`,
  name: "TestBudget",
  type: "Microsoft.Consumption/budgets",
  eTag: '"1d34d012214157f"',
  properties: { amount: 100.65, category: "Cost", timeGrain: "Monthly" },
};

const TAGS = {
  id: "/providers/Microsoft.CostManagement/billingAccounts/1234/providers/Microsoft.Consumption/tags/tags1",
  name: "tags1",
  type: "Microsoft.Consumption/tags",
  properties: { tags: [{ key: "Department" }, { key: "CostCenter" }] },
};

const AGGREGATED_COST = {
  id: "/providers/Microsoft.Management/managementGroups/managementGroupForTest/providers/Microsoft.Consumption/aggregatedcostId1",
  name: "aggregatedcostId1",
  type: "Microsoft.Consumption/aggregatedcost",
  properties: { azureCharges: 250.9876, currency: "USD", usageStart: "2019-04-01T00:00:00Z" },
};

const PRICE_SHEET = {
  id: `/subscriptions/${SUB_ID}/providers/Microsoft.Billing/billingPeriods/${BILLING_PERIOD}/providers/Microsoft.Consumption/pricesheets/default`,
  name: "default",
  type: "Microsoft.Consumption/pricesheets",
  properties: {
    pricesheets: [{ currencyCode: "EUR", meterId: "00000000-0000-0000-0000-000000000000", unitPrice: 0.00328 }],
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(22);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(22);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(22);
    expect(keys).toContain("GET /providers/Microsoft.Consumption/operations");
    expect(keys).toContain("POST /{scope}/providers/Microsoft.Consumption/usageDetails/download");
    expect(keys).toContain(
      "GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/balances"
    );
    expect(keys).toContain("PUT /{scope}/providers/Microsoft.Consumption/budgets/{budgetName}");
    expect(keys).toContain("DELETE /{scope}/providers/Microsoft.Consumption/budgets/{budgetName}");
  });

  test("every manifest entry is reachable through a client method", () => {
    const methodNames = Object.getOwnPropertyNames(OrchidClient.prototype).filter(
      (name) =>
        name !== "constructor" &&
        !name.startsWith("build") &&
        !name.startsWith("resolve") &&
        !name.startsWith("retry") &&
        name !== "request"
    );
    expect(methodNames).toHaveLength(22);
    const lowerCaseMethods = new Set(methodNames.map((name) => name.toLowerCase()));
    for (const entry of SDK_ENDPOINTS) {
      expect(lowerCaseMethods.has(entry.operationId.replace("_", "").toLowerCase())).toBe(true);
    }
    expect(new OrchidClient({ subscriptionId: SUB_ID }).subscriptionId).toBe(SUB_ID);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the provider operations path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const client = new OrchidClient({ fetch, accessToken: "token-123", subscriptionId: SUB_ID });
    const result = await client.operationsList();
    expect(result).toEqual(OPERATIONS);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe("/providers/Microsoft.Consumption/operations");
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2019-05-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("balance operations interpolate billing account and billing period", async () => {
    const { fetch, calls } = mockFetch(() => json(BALANCE));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const periodBalance = await client.balancesGetForBillingPeriodByBillingAccount({
      billingAccountId: BILLING_ACCOUNT,
      billingPeriodName: BILLING_PERIOD,
    });
    expect(periodBalance.properties?.billingFrequency).toBe("Month");
    const balance = await client.balancesGetByBillingAccount({ billingAccountId: BILLING_ACCOUNT });
    expect(balance.name).toBe("balanceId1");
    expect(calls[0]?.url.pathname).toBe(
      `/providers/Microsoft.Billing/billingAccounts/${BILLING_ACCOUNT}/providers/Microsoft.Billing/billingPeriods/${BILLING_PERIOD}/providers/Microsoft.Consumption/balances`
    );
    expect(calls[1]?.url.pathname).toBe(
      `/providers/Microsoft.Billing/billingAccounts/${BILLING_ACCOUNT}/providers/Microsoft.Consumption/balances`
    );
  });

  test("reservation details and summaries forward grain and $filter", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.reservationsDetailsListByReservationOrder({
      reservationOrderId: RESERVATION_ORDER,
      filter: "properties/usageDate ge '2017-10-01'",
    });
    await client.reservationsSummariesListByReservationOrder({
      reservationOrderId: RESERVATION_ORDER,
      grain: "daily",
      filter: "properties/usageDate le '2017-11-20'",
    });
    await client.reservationsDetailsListByReservationOrderAndReservation({
      reservationOrderId: RESERVATION_ORDER,
      reservationId: RESERVATION,
      filter: "properties/usageDate ge '2017-10-01'",
    });
    await client.reservationsSummariesListByReservationOrderAndReservation({
      reservationOrderId: RESERVATION_ORDER,
      reservationId: RESERVATION,
      grain: "monthly",
    });
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `/providers/Microsoft.Capacity/reservationorders/${RESERVATION_ORDER}/providers/Microsoft.Consumption/reservationDetails`,
      `/providers/Microsoft.Capacity/reservationorders/${RESERVATION_ORDER}/providers/Microsoft.Consumption/reservationSummaries`,
      `/providers/Microsoft.Capacity/reservationorders/${RESERVATION_ORDER}/reservations/${RESERVATION}/providers/Microsoft.Consumption/reservationDetails`,
      `/providers/Microsoft.Capacity/reservationorders/${RESERVATION_ORDER}/reservations/${RESERVATION}/providers/Microsoft.Consumption/reservationSummaries`,
    ]);
    expect(calls[1]?.url.searchParams.get("grain")).toBe("daily");
    expect(calls[3]?.url.searchParams.get("grain")).toBe("monthly");
    expect(calls[0]?.url.searchParams.get("$filter")).toBe("properties/usageDate ge '2017-10-01'");
    expect(calls[3]?.url.searchParams.has("$filter")).toBe(false);
  });

  test("aggregated cost operations target the management group paths", async () => {
    const { fetch, calls } = mockFetch(() => json(AGGREGATED_COST));
    const client = new OrchidClient({ fetch });
    const byPeriod = await client.aggregatedCostGetForBillingPeriodByManagementGroup({
      managementGroupId: MANAGEMENT_GROUP,
      billingPeriodName: "201807",
    });
    expect(byPeriod.properties?.currency).toBe("USD");
    await client.aggregatedCostGetByManagementGroup({
      managementGroupId: MANAGEMENT_GROUP,
      filter: "usageStart ge '2018-08-15'",
    });
    expect(calls[0]?.url.pathname).toBe(
      `/providers/Microsoft.Management/managementGroups/${MANAGEMENT_GROUP}/providers/Microsoft.Billing/billingPeriods/201807/Microsoft.Consumption/aggregatedcost`
    );
    expect(calls[1]?.url.pathname).toBe(
      `/providers/Microsoft.Management/managementGroups/${MANAGEMENT_GROUP}/providers/Microsoft.Consumption/aggregatedcost`
    );
    expect(calls[1]?.url.searchParams.get("$filter")).toBe("usageStart ge '2018-08-15'");
  });

  test("price sheet operations forward expand, top and skiptoken", async () => {
    const { fetch, calls } = mockFetch(() => json(PRICE_SHEET));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    await client.priceSheetGetByBillingPeriod({
      subscriptionId: SUB_ID,
      billingPeriodName: BILLING_PERIOD,
      expand: "meterDetails",
      top: 5,
    });
    await client.priceSheetGet({ subscriptionId: SUB_ID, skiptoken: "AQAAAA==" });
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/providers/Microsoft.Billing/billingPeriods/${BILLING_PERIOD}/providers/Microsoft.Consumption/pricesheets/default`
    );
    expect(calls[0]?.url.searchParams.get("$expand")).toBe("meterDetails");
    expect(calls[0]?.url.searchParams.get("$top")).toBe("5");
    expect(calls[1]?.url.pathname).toBe(`/subscriptions/${SUB_ID}/providers/Microsoft.Consumption/pricesheets/default`);
    expect(calls[1]?.url.searchParams.get("$skiptoken")).toBe("AQAAAA==");
  });

  test("forecasts and reservation recommendations are subscription scoped", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.forecastsList({ subscriptionId: SUB_ID, filter: "Grain eq 'Monthly'" });
    await client.reservationRecommendationsList({ subscriptionId: SUB_ID });
    expect(calls[0]?.url.pathname).toBe(`/subscriptions/${SUB_ID}/providers/Microsoft.Consumption/forecasts`);
    expect(calls[0]?.url.searchParams.get("$filter")).toBe("Grain eq 'Monthly'");
    expect(calls[1]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/providers/Microsoft.Consumption/reservationRecommendations`
    );
  });

  test("budget CRUD keeps the scope as a raw path segment", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") return new Response(null, { status: 200 });
      if (url.pathname.endsWith("/budgets")) return json({ value: [BUDGET] });
      return json(BUDGET);
    });
    const client = new OrchidClient({ fetch });
    const list = await client.budgetsList({ scope: SCOPE });
    expect(list.value?.[0]?.name).toBe("TestBudget");
    await client.budgetsGet({ scope: SCOPE, budgetName: "TestBudget" });
    await client.budgetsCreateOrUpdate(
      { scope: SCOPE, budgetName: "TestBudget" },
      { properties: { amount: 100.65, category: "Cost" } }
    );
    const deleted = await client.budgetsDelete({ scope: SCOPE, budgetName: "TestBudget" });
    expect(deleted).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "DELETE"]);
    expect(calls[0]?.url.pathname).toBe(`/${SCOPE}/providers/Microsoft.Consumption/budgets`);
    expect(calls[1]?.url.pathname).toBe(`/${SCOPE}/providers/Microsoft.Consumption/budgets/TestBudget`);
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual({ properties: { amount: 100.65, category: "Cost" } });
  });

  test("charges, marketplaces, tags and usage details share the scope prefix", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/tags")) return json(TAGS);
      if (url.pathname.endsWith("/marketplaces")) return json({ value: [] });
      if (url.pathname.endsWith("/usageDetails")) return json(USAGE_DETAILS);
      return json({ properties: { azureCharges: 5000 } });
    });
    const client = new OrchidClient({ fetch });
    await client.chargesListByScope({ scope: SCOPE, filter: "usageEnd ge '2018-04-01'" });
    await client.marketplacesList({ scope: SCOPE, top: 10 });
    const tags = await client.tagsGet({ scope: SCOPE });
    expect(tags.properties?.tags?.[0]?.key).toBe("Department");
    const usage = await client.usageDetailsList({ scope: SCOPE, metric: "actualcost", top: 1 });
    expect(usage.value).toHaveLength(1);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `/${SCOPE}/providers/Microsoft.Consumption/charges`,
      `/${SCOPE}/providers/Microsoft.Consumption/marketplaces`,
      `/${SCOPE}/providers/Microsoft.Consumption/tags`,
      `/${SCOPE}/providers/Microsoft.Consumption/usageDetails`,
    ]);
    expect(calls[1]?.url.searchParams.get("$top")).toBe("10");
    expect(calls[3]?.url.searchParams.get("metric")).toBe("actualcost");
    expect(calls[3]?.url.searchParams.get("$top")).toBe("1");
  });

  test("usageDetailsDownload posts to the download sub-path and returns the blob URL", async () => {
    const { fetch, calls } = mockFetch(() => json(DOWNLOAD, 202, { "Retry-After": "10" }));
    const client = new OrchidClient({ fetch });
    const result = await client.usageDetailsDownload({ scope: SCOPE, metric: "usage" });
    expect(result.properties?.downloadUrl).toBe(DOWNLOAD.properties.downloadUrl);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.pathname).toBe(`/${SCOPE}/providers/Microsoft.Consumption/usageDetails/download`);
    expect(calls[0]?.url.searchParams.get("metric")).toBe("usage");
    expect(calls[0]?.body).toBeUndefined();
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(BALANCE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.balancesGetByBillingAccount({ billingAccountId: BILLING_ACCOUNT })).resolves.toEqual(BALANCE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.tagsGet({ scope: SCOPE }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.budgetsGet({ scope: SCOPE, budgetName: "missing" })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "a/b" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    expect(() => client.buildUrl("/{scope}/tags", { scope: "subscriptions/../secrets" })).toThrow(
      "Unsafe path parameter"
    );
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftpClient.buildUrl("/operations")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(BALANCE));
    const client = new OrchidClient({
      fetch,
      headers: { "X-Trace": "ok\r\nX-Injected: 1" },
      maxRetries: 0,
    });
    await expect(client.balancesGetByBillingAccount({ billingAccountId: BILLING_ACCOUNT })).rejects.toThrow(
      "Invalid CRLF sequence"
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
    await expect(client.tagsGet({ scope: SCOPE }, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    let refreshes = 0;
    const client = createClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.operationsList();
    expect(refreshes).toBe(1);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    const toolKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path} ${tool.operationId}`).sort();
    const sdkKeys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path} ${entry.operationId}`).sort();
    expect(toolKeys).toEqual(sdkKeys);
  });

  test("tool names are unique and snake_case", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    for (const name of names) {
      expect(/^[a-z][a-z0-9_]*$/.test(name)).toBe(true);
    }
  });

  test("budgets_list handler executes the SDK call and returns JSON text", async () => {
    const payload = { value: [BUDGET] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "budgets_list");
    if (!tool) {
      throw new Error("budgets_list tool missing");
    }
    const result = await tool.handler({ scope: SCOPE });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
    const invalid = await tool.handler({ scope: "" });
    expect(invalid.isError).toBe(true);
  });

  test("budgets_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("budgets_get", { scope: SCOPE, budgetName: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("budgets_get", { scope: SCOPE, budgetName: "TestBudget" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("budgets_create_or_update and budgets_delete round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 200 }) : json(BUDGET)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("budgets_create_or_update", {
      scope: SCOPE,
      budgetName: "TestBudget",
      budget: { properties: { amount: 100.65, category: "Cost" } },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe("TestBudget");
    const deleted = await server.callTool("budgets_delete", { scope: SCOPE, budgetName: "TestBudget" });
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "DELETE"]);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { amount: 100.65, category: "Cost" } });
  });

  test("reservation summary tools dispatch grain to the right endpoints", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    await server.callTool("reservations_summaries_list_by_reservation_order", {
      reservationOrderId: RESERVATION_ORDER,
      grain: "daily",
    });
    await server.callTool("reservations_summaries_list_by_reservation_order_and_reservation", {
      reservationOrderId: RESERVATION_ORDER,
      reservationId: RESERVATION,
      grain: "monthly",
    });
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `/providers/Microsoft.Capacity/reservationorders/${RESERVATION_ORDER}/providers/Microsoft.Consumption/reservationSummaries`,
      `/providers/Microsoft.Capacity/reservationorders/${RESERVATION_ORDER}/reservations/${RESERVATION}/providers/Microsoft.Consumption/reservationSummaries`,
    ]);
    expect(calls[0]?.url.searchParams.get("grain")).toBe("daily");
    expect(calls[1]?.url.searchParams.get("grain")).toBe("monthly");
    const badGrain = await server.callTool("reservations_summaries_list_by_reservation_order", {
      reservationOrderId: RESERVATION_ORDER,
      grain: "hourly",
    });
    expect(badGrain.isError).toBe(true);
  });

  test("usage details tools return typed payloads and validate metric", async () => {
    const { fetch } = mockFetch((url) => (url.pathname.endsWith("/download") ? json(DOWNLOAD) : json(USAGE_DETAILS)));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const listed = await server.callTool("usage_details_list", { scope: SCOPE, metric: "amortizedcost" });
    expect(listed.isError).toBeUndefined();
    expect(JSON.parse(listed.content[0]?.text ?? "{}").value[0].name).toBe("usageDetails_Id1");
    const downloaded = await server.callTool("usage_details_download", { scope: SCOPE, metric: "usage" });
    expect(downloaded.isError).toBeUndefined();
    expect(JSON.parse(downloaded.content[0]?.text ?? "{}").properties.validTill).toBe("03/05/2019");
    const badMetric = await server.callTool("usage_details_list", { scope: SCOPE, metric: "forecast" });
    expect(badMetric.isError).toBe(true);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-azure.com-consumption-2019-05-01-preview-swagger");
  });
});

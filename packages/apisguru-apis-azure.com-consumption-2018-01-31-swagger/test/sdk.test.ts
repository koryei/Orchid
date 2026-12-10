import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type Budget,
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

function pathOf(call: Recorded | undefined): string {
  return new URL(call?.url ?? "https://management.azure.com").pathname;
}

const BUDGET: Budget = {
  eTag: '"1d34d012214157f"',
  id: "subscriptions/sub/providers/Microsoft.Consumption/budgets/TestBudget",
  name: "TestBudget",
  properties: {
    amount: 100.65,
    category: "Cost",
    timeGrain: "Monthly",
    timePeriod: { startDate: "2017-10-01T00:00:00Z", endDate: "2018-10-31T00:00:00Z" },
  },
  type: "Microsoft.Consumption/budgets",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(19);
    expect(new Set(keys).size).toBe(19);
    expect(keys).toContain("GET /providers/Microsoft.Consumption/operations");
    expect(keys).toContain(
      "GET /providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/providers/Microsoft.Consumption/reservationDetails"
    );
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/pricesheets/default"
    );
    expect(keys).toContain(
      "DELETE /subscriptions/{subscriptionId}/providers/Microsoft.Consumption/budgets/{budgetName}"
    );
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Consumption/budgets/{budgetName}"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the operations path with api-version and bearer auth", async () => {
    const payload = { value: [{ name: "Microsoft.Consumption/usageDetails/read" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.operationsList();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(pathOf(calls[0])).toBe("/providers/Microsoft.Consumption/operations");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.searchParams.get("api-version")).toBe("2018-01-31");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("reservation details and summaries interpolate every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.reservationsDetailsListByReservationOrder({
      reservationOrderId: "order id",
      filter: "properties/usageDate ge '2017-10-01'",
    });
    await client.reservationsSummariesListByReservationOrder({
      reservationOrderId: "order",
      grain: "monthly",
      filter: "properties/usageDate le '2017-11-20'",
    });
    await client.reservationsDetailsListByReservationOrderAndReservation({
      reservationOrderId: "order",
      reservationId: "res/1",
      filter: "properties/usageDate ge '2017-10-01'",
    });
    await client.reservationsSummariesListByReservationOrderAndReservation({
      reservationOrderId: "order",
      reservationId: "res",
      grain: "daily",
    });

    expect(pathOf(calls[0])).toBe(
      "/providers/Microsoft.Capacity/reservationorders/order%20id/providers/Microsoft.Consumption/reservationDetails"
    );
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$filter")).toBe(
      "properties/usageDate ge '2017-10-01'"
    );
    expect(pathOf(calls[1])).toBe(
      "/providers/Microsoft.Capacity/reservationorders/order/providers/Microsoft.Consumption/reservationSummaries"
    );
    expect(new URL(calls[1]?.url ?? "").searchParams.get("grain")).toBe("monthly");
    expect(pathOf(calls[2])).toBe(
      "/providers/Microsoft.Capacity/reservationorders/order/reservations/res%2F1/providers/Microsoft.Consumption/reservationDetails"
    );
    expect(pathOf(calls[3])).toBe(
      "/providers/Microsoft.Capacity/reservationorders/order/reservations/res/providers/Microsoft.Consumption/reservationSummaries"
    );
    expect(new URL(calls[3]?.url ?? "").searchParams.get("grain")).toBe("daily");
  });

  test("billing period list operations build the scoped path and paging query", async () => {
    const payload = { value: [], nextLink: "https://management.azure.com/next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const params = {
      subscriptionId: "sub",
      billingPeriodName: "201702",
      filter: "properties/usageEnd ge '2018-01-14'",
      expand: "meterDetails",
      top: 5,
      skiptoken: "AQAAAA==",
    };
    await client.marketplacesListByBillingPeriod(params);
    await client.priceSheetGetByBillingPeriod(params);
    await client.usageDetailsListByBillingPeriod(params);

    expect(pathOf(calls[0])).toBe(
      "/subscriptions/sub/providers/Microsoft.Billing/billingPeriods/201702/providers/Microsoft.Consumption/marketplaces"
    );
    expect(pathOf(calls[1])).toBe(
      "/subscriptions/sub/providers/Microsoft.Billing/billingPeriods/201702/providers/Microsoft.Consumption/pricesheets/default"
    );
    expect(pathOf(calls[2])).toBe(
      "/subscriptions/sub/providers/Microsoft.Billing/billingPeriods/201702/providers/Microsoft.Consumption/usageDetails"
    );
    const url = new URL(calls[2]?.url ?? "");
    expect(url.searchParams.get("$expand")).toBe("meterDetails");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$skiptoken")).toBe("AQAAAA==");
    expect(url.searchParams.get("$filter")).toBe("properties/usageEnd ge '2018-01-14'");
  });

  test("subscription level marketplaces, price sheet and usage details are wired", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.marketplacesList({ subscriptionId: "sub" });
    await client.priceSheetGet({ subscriptionId: "sub", expand: "meterDetails" });
    await client.usageDetailsList({
      subscriptionId: "sub",
      filter: "properties/resourceGroup eq 'rg'",
    });
    expect(pathOf(calls[0])).toBe("/subscriptions/sub/providers/Microsoft.Consumption/marketplaces");
    expect(pathOf(calls[1])).toBe(
      "/subscriptions/sub/providers/Microsoft.Consumption/pricesheets/default"
    );
    expect(pathOf(calls[2])).toBe("/subscriptions/sub/providers/Microsoft.Consumption/usageDetails");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("$expand")).toBe("meterDetails");
    expect(new URL(calls[2]?.url ?? "").searchParams.get("$filter")).toBe(
      "properties/resourceGroup eq 'rg'"
    );
  });

  test("subscription budget CRUD sends the right verbs and JSON bodies", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) => {
      if (call === 1) return json({ value: [BUDGET] });
      if (call === 3) return new Response(null, { status: 200 });
      return json(BUDGET, call === 4 ? 201 : 200);
    });
    const client = new OrchidClient({ fetch });
    const listed = await client.budgetsList({ subscriptionId: "sub" });
    expect(listed).toEqual({ value: [BUDGET] });
    const budget = await client.budgetsGet({ subscriptionId: "sub", budgetName: "TestBudget" });
    expect(budget.name).toBe("TestBudget");
    const deleted = await client.budgetsDelete({ subscriptionId: "sub", budgetName: "TestBudget" });
    expect(deleted).toBeUndefined();
    const created = await client.budgetsCreateOrUpdate({
      subscriptionId: "sub",
      budgetName: "TestBudget",
      body: BUDGET,
    });
    expect(created.properties?.amount).toBe(100.65);

    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "DELETE", "PUT"]);
    expect(pathOf(calls[0])).toBe("/subscriptions/sub/providers/Microsoft.Consumption/budgets");
    expect(pathOf(calls[1])).toBe(
      "/subscriptions/sub/providers/Microsoft.Consumption/budgets/TestBudget"
    );
    expect(pathOf(calls[2])).toBe(
      "/subscriptions/sub/providers/Microsoft.Consumption/budgets/TestBudget"
    );
    expect(pathOf(calls[3])).toBe(
      "/subscriptions/sub/providers/Microsoft.Consumption/budgets/TestBudget"
    );
    expect(calls[3]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[3]?.body ?? "{}")).toEqual(BUDGET as unknown as Record<string, unknown>);
  });

  test("resource group budget CRUD is wired to the nested scope", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 4 ? new Response(null, { status: 200 }) : json(BUDGET)
    );
    const client = new OrchidClient({ fetch });
    await client.budgetsListByResourceGroupName({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      budgetName: "ignored",
    });
    await client.budgetsGetByResourceGroupName({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      budgetName: "TestBudget",
    });
    await client.budgetsCreateOrUpdateByResourceGroupName({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      budgetName: "TestBudget",
      body: BUDGET,
    });
    await client.budgetsDeleteByResourceGroupName({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      budgetName: "TestBudget",
    });
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "DELETE"]);
    expect(pathOf(calls[0])).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Consumption/budgets"
    );
    expect(pathOf(calls[1])).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Consumption/budgets/TestBudget"
    );
    expect(pathOf(calls[2])).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Consumption/budgets/TestBudget"
    );
    expect(pathOf(calls[3])).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Consumption/budgets/TestBudget"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(BUDGET)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.budgetsGet({ subscriptionId: "sub", budgetName: "TestBudget" })
    ).resolves.toEqual(BUDGET);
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
    const { fetch, calls } = mockFetch(() =>
      json({ error: { code: "400", message: "bad request" } }, 400)
    );
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.operationsList()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const badProtocol = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => badProtocol.buildUrl("/providers/Microsoft.Consumption/operations")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.budgetsGet({ subscriptionId: "", budgetName: "b" })).toThrow(
      "Missing required path parameter"
    );
    expect(() =>
      client.reservationsDetailsListByReservationOrderAndReservation({
        reservationOrderId: "o",
        filter: "f",
      })
    ).toThrow("Missing required path parameter: reservationId");
    expect(() => client.usageDetailsListByBillingPeriod({ subscriptionId: "sub" })).toThrow(
      "Missing required path parameter: billingPeriodName"
    );
    expect(() =>
      client.budgetsListByResourceGroupName({ subscriptionId: "sub", budgetName: "b" })
    ).toThrow("Missing required path parameter: resourceGroupName");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.operationsList({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(19);
    expect(new Set(keys).size).toBe(19);
    expect(keys).toEqual(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const payload = { value: [{ name: "Microsoft.Consumption/budgets/read" }] };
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

  test("budget tools validate input and report HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "401", message: "unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("budgets_get", { subscriptionId: "sub" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("budgets_get", { subscriptionId: "sub", budgetName: "b" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(19);
  });

  test("budget create handler PUTs the parsed body and serializes the response", async () => {
    const { fetch, calls } = mockFetch(() => json(BUDGET, 201));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "budgets_create_or_update");
    if (!tool) {
      throw new Error("budgets_create_or_update tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub",
      budgetName: "TestBudget",
      body: { properties: { amount: 100.65, category: "Cost" } },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(BUDGET));
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { amount: 100.65, category: "Cost" },
    });
  });

  test("reservation summary tool forwards grain and handles an empty delete result", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ value: [] }) : new Response(null, { status: 200 })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const summaries = await server.callTool(
      "reservations_summaries_list_by_reservation_order_and_reservation",
      { reservationOrderId: "order", reservationId: "res", grain: "daily" }
    );
    expect(summaries.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").searchParams.get("grain")).toBe("daily");
    expect(pathOf(calls[0])).toBe(
      "/providers/Microsoft.Capacity/reservationorders/order/reservations/res/providers/Microsoft.Consumption/reservationSummaries"
    );

    const deleted = await server.callTool("budgets_delete_by_resource_group_name", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      budgetName: "TestBudget",
    });
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls[1]?.method).toBe("DELETE");
  });
});

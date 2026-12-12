import { describe, expect, test } from "bun:test";
import { ENDPOINT_ROWS, SDK_ENDPOINTS, createClient, pathParamNames, toolNameOf } from "../src/client.js";
import { MCP_TOOLS, createTools, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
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

describe("endpoint table", () => {
  test("every row has a unique operation id, method name and tool name", () => {
    const operationIds = ENDPOINT_ROWS.map((row) => row[2]);
    const methodNames = ENDPOINT_ROWS.map((row) => row[3]);
    const toolNames = ENDPOINT_ROWS.map((row) => toolNameOf(row[2]));
    expect(new Set(operationIds).size).toBe(ENDPOINT_ROWS.length);
    expect(new Set(methodNames).size).toBe(ENDPOINT_ROWS.length);
    expect(new Set(toolNames).size).toBe(ENDPOINT_ROWS.length);
  });

  test("tool names are derived from the operation ids", () => {
    expect(toolNameOf("Operations_List")).toBe("consumption_operations_list");
    expect(toolNameOf("Budgets_CreateOrUpdate")).toBe("consumption_budgets_create_or_update");
    expect(toolNameOf("UsageDetails_Download")).toBe("consumption_usage_details_download");
  });

  test("SDK_ENDPOINTS is the projection of the rows", () => {
    expect(SDK_ENDPOINTS.length).toBe(ENDPOINT_ROWS.length);
    for (const [index, row] of ENDPOINT_ROWS.entries()) {
      expect(SDK_ENDPOINTS[index]).toEqual({ method: row[0], path: row[1], operationId: row[2] });
    }
  });

  test("pathParamNames lists each placeholder once", () => {
    expect(
      pathParamNames("/{scope}/providers/Microsoft.Consumption/budgets/{budgetName}/{scope}")
    ).toEqual(["scope", "budgetName"]);
    expect(pathParamNames("/providers/Microsoft.Consumption/operations")).toEqual([]);
  });

  test("every MCP tool name is unique and resolvable", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(MCP_TOOLS.length);
    for (const name of names) {
      expect(findTool(name)?.name).toBe(name);
    }
  });
});

describe("required query parameters", () => {
  test("reservation details requires a filter", async () => {
    const mock = makeFetch([jsonResponse({ value: [] })]);
    const client = createClient({ fetch: mock.fetch });
    await expect(
      client.listReservationDetailsByReservationOrder({ reservationOrderId: "o", filter: "" })
    ).rejects.toThrow("filter is required");
    expect(mock.calls.length).toBe(0);
  });

  test("reservation summaries requires a grain", async () => {
    const mock = makeFetch([jsonResponse({ value: [] })]);
    const client = createClient({ fetch: mock.fetch });
    await expect(
      client.listReservationSummariesByReservationOrder({ reservationOrderId: "o", grain: "" as "daily" })
    ).rejects.toThrow("grain is required");
    expect(mock.calls.length).toBe(0);
  });

  test("the MCP schema of a required filter rejects a missing filter", () => {
    const tool = findTool("consumption_reservations_details_list_by_reservation_order");
    expect(tool).toBeDefined();
    if (!tool) return;
    expect(tool.inputSchema.safeParse({ reservationOrderId: "o" }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ reservationOrderId: "o", filter: "f" }).success).toBe(true);
  });
});

describe("operations not covered elsewhere", () => {
  test("getAggregatedCostByManagementGroup forwards $filter", async () => {
    const mock = makeFetch([jsonResponse({ properties: { azureCharges: 12 } })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getAggregatedCostByManagementGroup({
      managementGroupId: "mg-1",
      filter: "properties/usageStart ge '2019-01-01'",
    });
    expect(result?.properties?.azureCharges).toBe(12);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/providers/Microsoft.Management/managementGroups/mg-1/providers/Microsoft.Consumption/aggregatedcost"
    );
    expect(url.searchParams.get("$filter")).toContain("usageStart");
  });

  test("getAggregatedCostForBillingPeriodByManagementGroup uses both path parameters", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });
    await client.getAggregatedCostForBillingPeriodByManagementGroup({
      managementGroupId: "mg-1",
      billingPeriodName: "201903",
    });
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/providers/Microsoft.Management/managementGroups/mg-1/providers/Microsoft.Billing/billingPeriods/201903/Microsoft.Consumption/aggregatedcost"
    );
  });

  test("getPriceSheetByBillingPeriod uses the billing period path", async () => {
    const mock = makeFetch([jsonResponse({ properties: { pricesheets: [] } })]);
    const client = createClient({ fetch: mock.fetch });
    await client.getPriceSheetByBillingPeriod({ subscriptionId: "sub-1", billingPeriodName: "201903", top: 2 });
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.Billing/billingPeriods/201903/providers/Microsoft.Consumption/pricesheets/default"
    );
    expect(url.searchParams.get("$top")).toBe("2");
  });

  test("listReservationRecommendations forwards the filter", async () => {
    const mock = makeFetch([jsonResponse({ value: [] })]);
    const client = createClient({ fetch: mock.fetch });
    await client.listReservationRecommendations({ subscriptionId: "sub-1", filter: "properties/scope eq 'Single'" });
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.Consumption/reservationRecommendations"
    );
    expect(url.searchParams.get("$filter")).toBe("properties/scope eq 'Single'");
  });

  test("listCharges forwards $filter and keeps the scope slashes", async () => {
    const mock = makeFetch([jsonResponse({ properties: { azureCharges: 1 } })]);
    const client = createClient({ fetch: mock.fetch });
    await client.listCharges({
      scope: "providers/Microsoft.Billing/billingAccounts/1234",
      filter: "properties/usageStart ge '2019-01-01'",
    });
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/providers/Microsoft.Billing/billingAccounts/1234/providers/Microsoft.Consumption/charges"
    );
    expect(url.searchParams.get("$filter")).toContain("usageStart");
  });

  test("every MCP tool handler dispatches its own row", async () => {
    const responses = MCP_TOOLS.map(() => jsonResponse({ value: [] }));
    const mock = makeFetch(responses);
    const tools = createTools({ fetch: mock.fetch });
    const pathParams: Record<string, string> = {
      scope: "subscriptions/sub-1",
      subscriptionId: "sub-1",
      billingAccountId: "1234",
      billingPeriodName: "201903",
      reservationOrderId: "order-1",
      reservationId: "res-1",
      managementGroupId: "mg-1",
      budgetName: "budget-1",
    };
    for (const tool of tools) {
      const input: Record<string, unknown> = {};
      for (const name of pathParamNames(tool.path)) input[name] = pathParams[name];
      if (tool.path.includes("reservationDetails")) input.filter = "f";
      if (tool.path.includes("reservationSummaries")) input.grain = "daily";
      if (tool.method === "PUT") {
        input.body = {
          properties: {
            amount: 1,
            category: "Cost",
            timeGrain: "Monthly",
            timePeriod: { startDate: "2017-10-01T00:00:00Z" },
          },
        };
      }
      const parsed = tool.inputSchema.safeParse(input);
      expect(parsed.success).toBe(true);
      if (!parsed.success) continue;
      await tool.handler(parsed.data);
    }
    expect(mock.calls.length).toBe(MCP_TOOLS.length);
    expect(mock.calls.map((call) => call.method)).toEqual(ENDPOINT_ROWS.map((row) => row[0]));
  });
});

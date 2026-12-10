import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ConsumptionClient,
  SDK_ENDPOINTS,
  createClient,
  type Budget,
  type FetchLike,
  type MarketplacesListResult,
  type UsageDetailsListResult,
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

const MARKETPLACES: MarketplacesListResult = {
  value: [
    {
      id: "/subscriptions/subid/providers/Microsoft.Consumption/marketPlaces/marketplaceId1",
      name: "marketplaceId1",
      type: "Microsoft.Consumption/marketPlaces",
      properties: { currency: "USD", pretaxCost: 0.67 },
    },
  ],
};

const USAGE: UsageDetailsListResult = {
  value: [
    {
      id: "/subscriptions/subid/providers/Microsoft.Consumption/usageDetails/usageDetailsId1",
      name: "usageDetailsId1",
      type: "Microsoft.Consumption/usageDetails",
      properties: { currency: "USD", pretaxCost: 0.67, usageQuantity: 0.00328 },
    },
  ],
};

const BUDGET: Budget = {
  eTag: '"1d34d012214157f"',
  id: "subscriptions/{subscription-id}/providers/Microsoft.Consumption/budgets/TestBudget",
  name: "TestBudget",
  type: "Microsoft.Consumption/budgets",
  properties: {
    amount: 100.65,
    category: "Cost",
    timeGrain: "Monthly",
    timePeriod: { startDate: "2017-10-01T00:00:00Z", endDate: "2018-10-31T00:00:00Z" },
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(37);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(37);
    expect(keys).toContain("GET /providers/Microsoft.Consumption/operations");
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Consumption/budgets/{budgetName}"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("ConsumptionClient", () => {
  test("getBalancesByBillingAccountByBillingPeriod builds the nested provider path", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "balanceId1", properties: { utilized: 1 } }));
    const client = new ConsumptionClient({ fetch, accessToken: "token-value" });
    const result = await client.getBalancesByBillingAccountByBillingPeriod({
      billingAccountId: "123456",
      billingPeriodName: "201702",
    });
    expect(result.properties?.utilized).toBe(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/providers/Microsoft.Billing/billingAccounts/123456/providers/Microsoft.Billing/billingPeriods/201702/providers/Microsoft.Consumption/balances"
    );
    expect(url.searchParams.get("api-version")).toBe("2018-03-31");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("marketplaces list serialises $filter, $top and $skiptoken", async () => {
    const { fetch, calls } = mockFetch(() => json(MARKETPLACES));
    const client = createClient({ fetch });
    const result = await client.marketplacesByBillingAccountList({
      billingAccountId: "123456",
      filter: "properties/resourceGroup eq 'TEST'",
      top: 5,
      skiptoken: "cursor",
    });
    expect(result).toEqual(MARKETPLACES);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/providers/Microsoft.Billing/billingAccounts/123456/providers/Microsoft.Consumption/marketplaces"
    );
    expect(url.searchParams.get("$filter")).toBe("properties/resourceGroup eq 'TEST'");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$skiptoken")).toBe("cursor");
  });

  test("usage details serialise $expand, $apply and $filter", async () => {
    const { fetch, calls } = mockFetch(() => json(USAGE));
    const client = new ConsumptionClient({ fetch });
    const result = await client.usageDetailsList({
      subscriptionId: "sub-1",
      expand: "meterDetails",
      filter: "tags eq 'dev:tools'",
      apply: "groupby((tags))",
      top: 1,
    });
    expect(result).toEqual(USAGE);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/sub-1/providers/Microsoft.Consumption/usageDetails");
    expect(url.searchParams.get("$expand")).toBe("meterDetails");
    expect(url.searchParams.get("$apply")).toBe("groupby((tags))");
    expect(url.searchParams.get("$filter")).toBe("tags eq 'dev:tools'");
    expect(url.searchParams.get("$top")).toBe("1");
  });

  test("path parameters are encoded and required ones are enforced", async () => {
    const { fetch, calls } = mockFetch(() => json(MARKETPLACES));
    const client = new ConsumptionClient({ fetch });
    await client.marketplacesByEnrollmentAccountsList({
      enrollmentAccountId: "1234 5678",
      filter: undefined,
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/providers/Microsoft.Billing/enrollmentAccounts/1234%205678/providers/Microsoft.Consumption/marketplaces"
    );
    expect(url.searchParams.has("$filter")).toBe(false);
    await expect(
      client.marketplacesByDepartmentList({ departmentId: "" })
    ).rejects.toThrow("Missing required path parameter");
  });

  test("budget create-or-update issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(BUDGET, 201));
    const client = new ConsumptionClient({ fetch });
    const result = await client.budgetsCreateOrUpdateByResourceGroupName({
      subscriptionId: "sub-1",
      resourceGroupName: "MYDEVTESTRG",
      budgetName: "TestBudget",
      body: BUDGET,
    });
    expect(result.properties?.amount).toBe(100.65);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(BUDGET as never);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/MYDEVTESTRG/providers/Microsoft.Consumption/budgets/TestBudget"
    );
  });

  test("budget delete tolerates an empty 200 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new ConsumptionClient({ fetch });
    await client.budgetsDelete({ subscriptionId: "sub-1", budgetName: "TestBudget" });
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.Consumption/budgets/TestBudget"
    );
  });

  test("cost tag create-or-update sends the payload and reads it back", async () => {
    const payload = {
      eTag: '"1d34d012214157f"',
      name: "costTags1",
      properties: { costTags: [{ key: "Department" }, { key: "CostCenter" }] },
    };
    const { fetch, calls } = mockFetch(() => json(payload, 201));
    const client = new ConsumptionClient({ fetch });
    const result = await client.costTagsCreateOrUpdate({
      billingAccountId: "12345",
      body: payload,
    });
    expect(result.properties?.costTags).toHaveLength(2);
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/providers/Microsoft.Billing/billingAccounts/12345/providers/Microsoft.Consumption/costTags"
    );
  });

  test("reservation summaries pass grain and $filter", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new ConsumptionClient({ fetch });
    await client.reservationsSummariesListByReservationOrderAndReservation({
      reservationOrderId: "order-1",
      reservationId: "res-1",
      grain: "monthly",
      filter: "properties/usageDate ge '2017-10-01'",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/providers/Microsoft.Capacity/reservationorders/order-1/reservations/res-1/providers/Microsoft.Consumption/reservationSummaries"
    );
    expect(url.searchParams.get("grain")).toBe("monthly");
    expect(url.searchParams.get("$filter")).toBe("properties/usageDate ge '2017-10-01'");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ title: "slow down" }, 429, { "Retry-After": "0" }) : json(MARKETPLACES)
    );
    const client = new ConsumptionClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.marketplacesList({ subscriptionId: "sub-1" })
    ).resolves.toEqual(MARKETPLACES);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new ConsumptionClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = new ConsumptionClient({ fetch, maxRetries: 3 });
    await expect(client.tagsGet({ billingAccountId: "12345" })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new ConsumptionClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsupported protocols", () => {
    const client = new ConsumptionClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.Consumption/operations")).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new ConsumptionClient({ fetch, maxRetries: 0 });
    await expect(
      client.operationsList({ apiVersion: "2018-03-31\r\nX-Evil: 1" })
    ).resolves.toEqual({ value: [] });
    const injected = new ConsumptionClient({
      fetch,
      headers: { "X-Trace": "a\r\nX-Evil: 1" },
      maxRetries: 0,
    });
    await expect(injected.operationsList()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new ConsumptionClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.operationsList({ signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(37);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(37);
    expect(keys).toContain("GET /providers/Microsoft.Consumption/operations");
    expect(keys).toContain(
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Consumption/budgets/{budgetName}"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("every tool declares a non-empty name, description and operationId", () => {
    for (const tool of MCP_TOOLS) {
      expect(tool.name.length).toBeGreaterThan(0);
      expect(tool.description.length).toBeGreaterThan(0);
      expect(tool.operationId.length).toBeGreaterThan(0);
    }
  });

  test("marketplaces tool handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(MARKETPLACES));
    const tools = createMcpTools(new ConsumptionClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "marketplaces_list");
    if (!tool) {
      throw new Error("marketplaces_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: "sub-1", top: 2 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(MARKETPLACES));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$top")).toBe("2");
  });

  test("reservation details tool validates required input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new ConsumptionClient({ fetch }));
    const invalid = await server.callTool("reservations_details_list_by_reservation_order", {
      reservationOrderId: "order-1",
    });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("reservations_details_list_by_reservation_order", {
      reservationOrderId: "order-1",
      filter: "properties/usageDate ge '2017-10-01'",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("budget create tool forwards the body and returns the created budget", async () => {
    const { fetch, calls } = mockFetch(() => json(BUDGET, 201));
    const tools = createMcpTools(new ConsumptionClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "budgets_create_or_update");
    if (!tool) {
      throw new Error("budgets_create_or_update tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub-1",
      budgetName: "TestBudget",
      body: BUDGET,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(BUDGET as never);
    expect(calls[0]?.method).toBe("PUT");
  });

  test("budget delete tool serialises the empty result and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new ConsumptionClient({ fetch }));
    const deleted = await server.callTool("budgets_delete_by_resource_group_name", {
      subscriptionId: "sub-1",
      resourceGroupName: "MYDEVTESTRG",
      budgetName: "TestBudget",
    });
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(37);
  });
});

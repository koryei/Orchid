import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ConsumptionClient,
  SDK_ENDPOINTS,
  createClient,
  type Budget,
  type CostTag,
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
const BILLING_ACCOUNT = "123456";
const BILLING_PERIOD = "201702";
const RESOURCE_GROUP = "MYDEVTESTRG";
const BUDGET_NAME = "TestBudget";
const RESERVATION_ORDER = "00000000-0000-0000-0000-000000000000";
const RESERVATION_ID = "11111111-1111-1111-1111-111111111111";

describe("SDK endpoint manifest", () => {
  test("covers all 42 OpenAPI operations exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(42);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(42);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(keys).toContain(`GET /subscriptions/{subscriptionId}/providers/Microsoft.Consumption/usageDetails`);
    expect(keys).toContain(
      `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/balances`
    );
    expect(keys).toContain(
      `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Consumption/budgets/{budgetName}`
    );
  });
});

describe("ConsumptionClient", () => {
  test("getBalanceForBillingPeriodByBillingAccount targets the management host with api-version", async () => {
    const payload = { id: "/providers/balance1", name: "balance1", properties: { currency: "USD" } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new ConsumptionClient({ fetch, token: "secret-token" });
    const result = await client.getBalanceForBillingPeriodByBillingAccount(BILLING_ACCOUNT, BILLING_PERIOD);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/providers/Microsoft.Billing/billingAccounts/${BILLING_ACCOUNT}/providers/Microsoft.Billing/billingPeriods/${BILLING_PERIOD}/providers/Microsoft.Consumption/balances`
    );
    expect(url.searchParams.get("api-version")).toBe("2018-06-30");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("cost tags createOrUpdate sends a JSON body and returns the resource", async () => {
    const body: CostTag = { properties: { costTags: [{ key: "Department" }] } };
    const created: CostTag = { id: "costTags1", name: "costTags1", ...body };
    const { fetch, calls } = mockFetch(() => json(created, 201));
    const client = createClient({ fetch });
    await expect(client.createOrUpdateCostTags(BILLING_ACCOUNT, body)).resolves.toEqual(created);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/providers/Microsoft.Billing/billingAccounts/${BILLING_ACCOUNT}/providers/Microsoft.Consumption/costTags`
    );
  });

  test("budget create, get and delete resolve against the resource group scope", async () => {
    const budget: Budget = {
      eTag: '"1d34d012214157f"',
      name: BUDGET_NAME,
      properties: {
        amount: 100.65,
        category: "Cost",
        timeGrain: "Monthly",
        timePeriod: { startDate: "2017-10-01T00:00:00Z", endDate: "2018-10-31T00:00:00Z" },
      },
    };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(budget, 201) : call === 2 ? json(budget) : new Response(null, { status: 200 })
    );
    const client = createClient({ fetch });
    await expect(
      client.createOrUpdateBudgetByResourceGroupName(SUBSCRIPTION, RESOURCE_GROUP, BUDGET_NAME, budget)
    ).resolves.toEqual(budget);
    await expect(
      client.getBudgetByResourceGroupName(SUBSCRIPTION, RESOURCE_GROUP, BUDGET_NAME)
    ).resolves.toEqual(budget);
    await expect(
      client.deleteBudgetByResourceGroupName(SUBSCRIPTION, RESOURCE_GROUP, BUDGET_NAME)
    ).resolves.toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "GET", "DELETE"]);
    expect(new URL(calls[2]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Consumption/budgets/${BUDGET_NAME}`
    );
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(budget);
  });

  test("reservation summaries forward the required grain and optional filter", async () => {
    const payload = { value: [{ name: "summary1" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    await expect(
      client.listReservationSummariesByReservationOrderAndReservation(
        RESERVATION_ORDER,
        RESERVATION_ID,
        "daily",
        { filter: "properties/usageDate ge '2017-10-01'" }
      )
    ).resolves.toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/providers/Microsoft.Capacity/reservationorders/${RESERVATION_ORDER}/reservations/${RESERVATION_ID}/providers/Microsoft.Consumption/reservationSummaries`
    );
    expect(url.searchParams.get("grain")).toBe("daily");
    expect(url.searchParams.get("$filter")).toBe("properties/usageDate ge '2017-10-01'");
  });

  test("usage details list maps OData query options onto the request", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listUsageDetails(SUBSCRIPTION, {
      apply: "groupby((tags))",
      expand: "meterDetails",
      filter: "tags eq 'dev:tools'",
      skiptoken: "AQAAAA",
      top: 5,
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$apply")).toBe("groupby((tags))");
    expect(url.searchParams.get("$expand")).toBe("meterDetails");
    expect(url.searchParams.get("$filter")).toBe("tags eq 'dev:tools'");
    expect(url.searchParams.get("$skiptoken")).toBe("AQAAAA");
    expect(url.searchParams.get("$top")).toBe("5");
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const operations = { value: [{ name: "Microsoft.Consumption/operations/read" }] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(operations)
    );
    const client = new ConsumptionClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listOperations()).resolves.toEqual(operations);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new ConsumptionClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listBudgets(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new ConsumptionClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getBudget(SUBSCRIPTION, "..")).rejects.toThrow("Path traversal segment rejected");

    const malformed = new ConsumptionClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listOperations()).rejects.toThrow("Malformed JSON response");

    expect(() => new ConsumptionClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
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
    const payload = { value: [{ name: "Microsoft.Consumption/operations/read" }] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new ConsumptionClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("budgets_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new ConsumptionClient({ fetch }));
    const invalid = await server.callTool("budgets_get", { subscriptionId: "", budgetName: BUDGET_NAME });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("budgets_get", {
      subscriptionId: SUBSCRIPTION,
      budgetName: BUDGET_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("reservations summaries tool requires the grain parameter", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const tools = createMcpTools(new ConsumptionClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "reservations_summaries_list_by_reservation_order");
    if (!tool) {
      throw new Error("reservations summaries tool missing");
    }
    const missing = await tool.handler({ reservationOrderId: RESERVATION_ORDER });
    expect(missing.isError).toBe(true);
    const invalidGrain = await tool.handler({ reservationOrderId: RESERVATION_ORDER, grain: "weekly" });
    expect(invalidGrain.isError).toBe(true);
    const ok = await tool.handler({ reservationOrderId: RESERVATION_ORDER, grain: "monthly" });
    expect(ok.isError).toBeUndefined();
  });

  test("budgets_create_or_update tool forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: BUDGET_NAME }, 201));
    const server = createMcpServer(new ConsumptionClient({ fetch }));
    const body = {
      properties: {
        amount: 100.65,
        category: "Cost",
        timeGrain: "Monthly",
        timePeriod: { startDate: "2017-10-01T00:00:00Z" },
      },
    };
    const result = await server.callTool("budgets_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      budgetName: BUDGET_NAME,
      body,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(42);
  });
});

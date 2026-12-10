import { describe, expect, test } from "bun:test";
import {
  ConsumptionClient,
  ApiError,
  SDK_ENDPOINTS,
  createClient,
  type Balance,
  type Budget,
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
const SCOPE = `/subscriptions/${SUBSCRIPTION}`;
const BUDGET_NAME = "TestBudget";
const RESERVATION_ORDER = "00000000-0000-0000-0000-000000000000";
const RESERVATION = "11111111-0000-0000-0000-000000000000";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(21);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("GET /providers/Microsoft.Consumption/operations");
    expect(keys).toContain("DELETE /{scope}/providers/Microsoft.Consumption/budgets/{budgetName}");
    expect(keys).toContain("GET /{scope}/providers/Microsoft.Consumption/usageDetails");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("ConsumptionClient", () => {
  test("listOperations targets the management host with api-version and auth headers", async () => {
    const payload = { value: [{ name: "Microsoft.Consumption/usageDetails/read" }], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new ConsumptionClient({ fetch, token: "secret-token" });
    const result = await client.listOperations();
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Consumption/operations");
    expect(url.searchParams.get("api-version")).toBe("2019-01-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("getBalanceForBillingPeriodByBillingAccount fills both path parameters", async () => {
    const balance: Balance = { id: "balanceId1", name: "balanceId1", properties: { utilized: 10 } };
    const { fetch, calls } = mockFetch(() => json(balance));
    const client = createClient({ fetch });
    const result = await client.getBalanceForBillingPeriodByBillingAccount("123456", "201702");
    expect(result).toEqual(balance);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/providers/Microsoft.Billing/billingAccounts/123456/providers/Microsoft.Billing/billingPeriods/201702/providers/Microsoft.Consumption/balances"
    );
  });

  test("listReservationSummariesByReservationOrder forwards grain and $filter", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new ConsumptionClient({ fetch });
    await client.listReservationSummariesByReservationOrder(
      RESERVATION_ORDER,
      "daily",
      "properties/usageDate ge '2017-10-01'"
    );
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/providers/Microsoft.Capacity/reservationorders/${RESERVATION_ORDER}/providers/Microsoft.Consumption/reservationSummaries`
    );
    expect(url.searchParams.get("grain")).toBe("daily");
    expect(url.searchParams.get("$filter")).toBe("properties/usageDate ge '2017-10-01'");
    expect(url.searchParams.get("api-version")).toBe("2019-01-01");
  });

  test("getPriceSheetByBillingPeriod forwards $expand, $skiptoken and $top", async () => {
    const { fetch, calls } = mockFetch(() => json({ properties: { pricesheets: [] } }));
    const client = new ConsumptionClient({ fetch });
    await client.getPriceSheetByBillingPeriod(SUBSCRIPTION, "201801", {
      expand: "meterDetails",
      skipToken: "AQAAAA==",
      top: 10,
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Billing/billingPeriods/201801/providers/Microsoft.Consumption/pricesheets/default`
    );
    expect(url.searchParams.get("$expand")).toBe("meterDetails");
    expect(url.searchParams.get("$skiptoken")).toBe("AQAAAA==");
    expect(url.searchParams.get("$top")).toBe("10");
  });

  test("createOrUpdateBudget sends a JSON body and deleteBudget resolves on 200", async () => {
    const budget: Budget = {
      name: BUDGET_NAME,
      properties: {
        amount: 100.65,
        category: "Cost",
        timeGrain: "Monthly",
        timePeriod: { startDate: "2017-10-01T00:00:00Z" },
      },
    };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(budget) : new Response("", { status: 200 })
    );
    const client = createClient({ fetch });
    const created = await client.createOrUpdateBudget(SCOPE, BUDGET_NAME, budget);
    expect(created).toEqual(budget);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(budget);

    await expect(client.deleteBudget(SCOPE, BUDGET_NAME)).resolves.toBeUndefined();
    expect(calls[1]?.method).toBe("DELETE");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `${SCOPE}/providers/Microsoft.Consumption/budgets/${BUDGET_NAME}`
    );
  });

  test("listUsageDetails forwards every OData query option", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new ConsumptionClient({ fetch });
    await client.listUsageDetails(SCOPE, {
      expand: "meterDetails",
      filter: "tags eq 'dev:tools'",
      skipToken: "tok",
      top: 5,
      apply: "groupby((tags))",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${SCOPE}/providers/Microsoft.Consumption/usageDetails`);
    expect(url.searchParams.get("$expand")).toBe("meterDetails");
    expect(url.searchParams.get("$filter")).toBe("tags eq 'dev:tools'");
    expect(url.searchParams.get("$skiptoken")).toBe("tok");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$apply")).toBe("groupby((tags))");
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const tags = { properties: { tags: [{ key: "Department" }] } };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(tags)
    );
    const client = new ConsumptionClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getTags(SCOPE)).resolves.toEqual(tags);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new ConsumptionClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listBudgets(SCOPE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, missing params, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new ConsumptionClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.listBudgets("/subscriptions/../secrets")).rejects.toThrow(
      "Path traversal segment rejected"
    );
    await expect(traversal.listBudgets("")).rejects.toThrow("Missing path parameter: scope");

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
    const { fetch } = mockFetch(() => json({ value: [{ name: "op" }] }));
    const tools = createMcpTools(new ConsumptionClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"op\"}]}");
  });

  test("budgets_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new ConsumptionClient({ fetch }));
    const invalid = await server.callTool("budgets_get", { scope: "", budgetName: BUDGET_NAME });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("budgets_get", { scope: SCOPE, budgetName: BUDGET_NAME });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("usage_details_list tool forwards parsed query options and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new ConsumptionClient({ fetch }));
    const result = await server.callTool("usage_details_list", {
      scope: SCOPE,
      filter: "tags eq 'dev:tools'",
      top: 3,
    });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$filter")).toBe("tags eq 'dev:tools'");
    expect(url.searchParams.get("$top")).toBe("3");

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(21);
  });

  test("budgets_create_or_update tool forwards the parsed body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: BUDGET_NAME }));
    const tools = createMcpTools(new ConsumptionClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "budgets_create_or_update");
    if (!tool) {
      throw new Error("budgets_create_or_update tool missing");
    }
    const body = {
      properties: {
        amount: 100.65,
        category: "Cost",
        timeGrain: "Monthly",
        timePeriod: { startDate: "2017-10-01T00:00:00Z" },
      },
    };
    const result = await tool.handler({ scope: SCOPE, budgetName: BUDGET_NAME, body });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);

    const rejected = await tool.handler({ scope: SCOPE, budgetName: BUDGET_NAME, body: { properties: {} } });
    expect(rejected.isError).toBe(true);
  });

  test("reservation summaries tool rejects an unsupported grain before calling the API", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new ConsumptionClient({ fetch }));
    const invalid = await server.callTool("reservations_summaries_list_by_reservation_order", {
      reservationOrderId: RESERVATION_ORDER,
      grain: "yearly",
    });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);

    const valid = await server.callTool("reservations_summaries_list_by_reservation_order", {
      reservationOrderId: RESERVATION_ORDER,
      grain: "monthly",
    });
    expect(valid.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").searchParams.get("grain")).toBe("monthly");
  });

  test("reservations_details tool by reservation encodes both ids in the path", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new ConsumptionClient({ fetch }));
    const result = await server.callTool("reservations_details_list_by_reservation_order_and_reservation", {
      reservationOrderId: RESERVATION_ORDER,
      reservationId: RESERVATION,
      filter: "properties/usageDate ge '2017-10-01'",
    });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/providers/Microsoft.Capacity/reservationorders/${RESERVATION_ORDER}/reservations/${RESERVATION}/providers/Microsoft.Consumption/reservationDetails`
    );
  });
});

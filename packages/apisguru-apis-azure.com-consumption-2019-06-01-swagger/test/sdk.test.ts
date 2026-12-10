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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(25);
    expect(new Set(keys).size).toBe(25);
    expect(keys).toContain("GET /providers/Microsoft.Consumption/operations");
    expect(keys).toContain("PUT /{scope}/providers/Microsoft.Consumption/budgets/{budgetName}");
    expect(keys).toContain("DELETE /{scope}/providers/Microsoft.Consumption/budgets/{budgetName}");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("ConsumptionClient", () => {
  test("operationsList hits the operations path with the pinned api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "Microsoft.Consumption/budgets/read" }] }));
    const client = new ConsumptionClient({ fetch, token: "secret-token" });
    const result = await client.operationsList();
    expect(result).toEqual({ value: [{ name: "Microsoft.Consumption/budgets/read" }] });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Consumption/operations");
    expect(url.searchParams.get("api-version")).toBe("2019-06-01");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("reservationsSummariesListByReservationOrder forwards grain and filter", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.reservationsSummariesListByReservationOrder({
      reservationOrderId: "order-1",
      grain: "daily",
      filter: "properties/usageDate ge '2017-10-01'",
      top: 5,
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/providers/Microsoft.Capacity/reservationorders/order-1/providers/Microsoft.Consumption/reservationSummaries"
    );
    expect(url.searchParams.get("grain")).toBe("daily");
    expect(url.searchParams.get("$filter")).toBe("properties/usageDate ge '2017-10-01'");
    expect(url.searchParams.get("$top")).toBe("5");
  });

  test("budgetsCreateOrUpdate sends a JSON body on PUT", async () => {
    const budget = {
      properties: {
        category: "Cost",
        amount: 100,
        timeGrain: "Monthly",
        timePeriod: { startDate: "2017-10-01T00:00:00Z" },
      },
    };
    const { fetch, calls } = mockFetch(() => json(budget, 201));
    const client = new ConsumptionClient({ fetch });
    const result = await client.budgetsCreateOrUpdate(
      { scope: "subscriptions/sub-1", budgetName: "TestBudget" },
      budget
    );
    expect(result).toEqual(budget);
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.Consumption/budgets/TestBudget"
    );
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual(budget);
  });

  test("budgetsDelete issues DELETE with no body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new ConsumptionClient({ fetch });
    const result = await client.budgetsDelete({ scope: "subscriptions/sub-1", budgetName: "b1" });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.body).toBeNull();
  });

  test("usageDetailsList forwards the metric selector", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new ConsumptionClient({ fetch });
    await client.usageDetailsList({
      scope: "subscriptions/sub-1",
      metric: "amortizedcost",
      expand: "meterDetails",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/sub-1/providers/Microsoft.Consumption/usageDetails");
    expect(url.searchParams.get("metric")).toBe("amortizedcost");
    expect(url.searchParams.get("$expand")).toBe("meterDetails");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new ConsumptionClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.operationsList()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new ConsumptionClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.tagsGet({ scope: "subscriptions/sub-1" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new ConsumptionClient({ fetch, maxRetries: 3 });
    await expect(client.marketplacesList({ scope: "subscriptions/sub-1" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new ConsumptionClient({ fetch, maxRetries: 0 });
    await expect(client.priceSheetGet({ subscriptionId: "sub-1" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new ConsumptionClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.forecastsList({ subscriptionId: "sub-1" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and keeps path input same-origin", () => {
    expect(() => new ConsumptionClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    const url = new ConsumptionClient({ baseUrl: "https://example.test" }).buildUrl("//evil.test/x");
    expect(url.origin).toBe("https://example.test");
    expect(url.hostname).toBe("example.test");
  });

  test("rejects empty scopes and CRLF header injection", async () => {
    const client = new ConsumptionClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.budgetsList({ scope: "/" })).rejects.toThrow("scope must not be empty");
    const evil = new ConsumptionClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Trace": "a\r\nInjected: 1" },
    });
    await expect(evil.operationsList()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(25);
    expect(new Set(keys).size).toBe(25);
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
    expect(result.content[0]?.text).toBe('{"value":[{"name":"op"}]}');
  });

  test("budgets_get validates required input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new ConsumptionClient({ fetch }));
    const invalid = await server.callTool("budgets_get", { scope: "subscriptions/sub-1" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("budgets_get", { scope: "subscriptions/sub-1", budgetName: "b1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("budgets_create_or_update accepts a strict budget payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "b1" }, 201));
    const server = createMcpServer(new ConsumptionClient({ fetch }));
    const rejected = await server.callTool("budgets_create_or_update", {
      scope: "subscriptions/sub-1",
      budgetName: "b1",
      budget: { properties: { category: "Cost", amount: "not-a-number" } },
    });
    expect(rejected.isError).toBe(true);
    const accepted = await server.callTool("budgets_create_or_update", {
      scope: "subscriptions/sub-1",
      budgetName: "b1",
      budget: {
        properties: {
          category: "Cost",
          amount: 100.65,
          timeGrain: "Monthly",
          timePeriod: { startDate: "2017-10-01T00:00:00Z" },
          notifications: {
            Actual_GreaterThan_80_Percent: {
              enabled: true,
              operator: "GreaterThan",
              threshold: 80,
              contactEmails: ["johndoe@contoso.com"],
            },
          },
        },
      },
    });
    expect(accepted.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
  });

  test("reservation detail tools require the mandatory filter", async () => {
    const server = createMcpServer(new ConsumptionClient({ fetch: mockFetch(() => json({ value: [] })).fetch }));
    const missing = await server.callTool("reservations_details_list_by_reservation_order", {
      reservationOrderId: "order-1",
    });
    expect(missing.isError).toBe(true);
    const ok = await server.callTool("reservations_details_list_by_reservation_order", {
      reservationOrderId: "order-1",
      filter: "properties/usageDate ge '2017-10-01'",
    });
    expect(ok.isError).toBeUndefined();
  });

  test("unknown tools return an error result and listTools matches the catalogue", async () => {
    const server = createMcpServer(new ConsumptionClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(25);
  });
});

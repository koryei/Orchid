import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type Balance,
  type Budget,
  type FetchLike,
  type ListResult,
  type UsageDetail,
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

const BALANCE: Balance = {
  id: "/providers/Microsoft.Billing/billingAccounts/123456/providers/Microsoft.Consumption/balances/balanceId1",
  name: "balanceId1",
  type: "Microsoft.Consumption/balances",
  properties: { beginningBalance: 3396469.19, endingBalance: 2922371.02, currency: "USD" },
};

const BUDGET: Budget = {
  id: "subscriptions/sub/providers/Microsoft.Consumption/budgets/TestBudget",
  name: "TestBudget",
  type: "Microsoft.Consumption/budgets",
  properties: {
    amount: 100.65,
    category: "Cost",
    timeGrain: "Monthly",
    timePeriod: { startDate: "2017-10-01T00:00:00Z", endDate: "2018-10-31T00:00:00Z" },
  },
};

const USAGE_DETAILS: ListResult<UsageDetail> = {
  nextLink: "https://management.azure.com/next",
  value: [
    {
      id: "/subscriptions/sub/providers/Microsoft.Consumption/usageDetails/usageDetails_Id1",
      name: "usageDetails_Id1",
      type: "Microsoft.Consumption/usageDetails",
      properties: { cost: 0.000342194841184, consumedService: "Microsoft.Storage", quantity: 0.8234 },
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(24);
    expect(new Set(keys).size).toBe(24);
    for (const key of keys) {
      expect(key.startsWith("GET ") || key.startsWith("PUT ") || key.startsWith("DELETE ")).toBe(true);
    }
    expect(keys).toContain("GET /providers/Microsoft.Consumption/operations");
    expect(keys).toContain("PUT /{scope}/providers/Microsoft.Consumption/budgets/{budgetName}");
    expect(
      SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)
    ).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("balancesGetByBillingAccount builds the URL with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(BALANCE));
    const client = new OrchidClient({ fetch });
    const result = await client.balancesGetByBillingAccount({ billingAccountId: "123456" });
    expect(result).toEqual(BALANCE);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/providers/Microsoft.Billing/billingAccounts/123456/providers/Microsoft.Consumption/balances"
    );
    expect(url.searchParams.get("api-version")).toBe("2019-05-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("reservationsSummariesListByBillingAccountId sends grain and $filter", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.reservationsSummariesListByBillingAccountId({
      billingAccountId: "12345",
      grain: "daily",
      filter: "properties/usageDate ge '2017-10-01'",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("grain")).toBe("daily");
    expect(url.searchParams.get("$filter")).toBe("properties/usageDate ge '2017-10-01'");
    expect(url.searchParams.get("api-version")).toBe("2019-05-01");
  });

  test("scope path parameters keep their slashes and encode each segment", async () => {
    const { fetch, calls } = mockFetch(() => json(USAGE_DETAILS));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.usageDetailsList({
      scope: "/subscriptions/sub id/resourceGroups/rg one",
      metric: "actualcost",
      top: 5,
    });
    expect(result).toEqual(USAGE_DETAILS);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%20one/providers/Microsoft.Consumption/usageDetails"
    );
    expect(url.searchParams.get("metric")).toBe("actualcost");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("budgetsCreateOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(BUDGET, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.budgetsCreateOrUpdate({
      scope: "subscriptions/sub",
      budgetName: "TestBudget",
      body: BUDGET,
    });
    expect(result).toEqual(BUDGET);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(BUDGET);
  });

  test("budgetsDelete tolerates an empty 200 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    const result = await client.budgetsDelete({ scope: "subscriptions/sub", budgetName: "TestBudget" });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(BALANCE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.balancesGetByBillingAccount({ billingAccountId: "123456" })).resolves.toEqual(
      BALANCE
    );
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.tagsGet({ scope: "subscriptions/sub" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsafe path parameters, protocols and CRLF header values", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.Consumption/operations")).toThrow(
      "Unsupported protocol"
    );
    const safe = new OrchidClient();
    expect(() => safe.balancesGetByBillingAccount({ billingAccountId: "" })).toThrow(
      "Missing required path parameter"
    );
    expect(() => safe.tagsGet({ scope: "/" })).toThrow("Missing required path parameter");
    expect(() => safe.tagsGet({ scope: "subscriptions/../secrets" })).toThrow(
      "Invalid path segment"
    );
    expect(() => safe.tagsGet({ scope: "subscriptions/a\r\nX-Injected: 1" })).toThrow("CRLF");
    expect(() => new OrchidClient({ accessToken: "bad\r\ntoken" }).operationsList()).toThrow("CRLF");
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
    expect(MCP_TOOLS).toHaveLength(24);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(24);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const payload = { value: [{ name: "Microsoft.Consumption/operations/read" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/providers/Microsoft.Consumption/operations");
  });

  test("budgets_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "401" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("budgets_get", { scope: "subscriptions/sub" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("budgets_get", {
      scope: "subscriptions/sub",
      budgetName: "TestBudget",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("usage_details_list returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(USAGE_DETAILS)).fetch }));
    const ok = await server.callTool("usage_details_list", { scope: "subscriptions/sub" });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(USAGE_DETAILS));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(24);
  });

  test("budgets_create_or_update forwards the validated body", async () => {
    const { fetch, calls } = mockFetch(() => json(BUDGET));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("budgets_create_or_update", {
      scope: "subscriptions/sub",
      budgetName: "TestBudget",
      body: BUDGET,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(BUDGET);
  });
});

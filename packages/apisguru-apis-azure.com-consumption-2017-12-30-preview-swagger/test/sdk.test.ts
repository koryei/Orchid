import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type Budget,
  type BudgetsListResult,
  type FetchLike,
  type OperationListResult,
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
    const body = typeof init?.body === "string" ? init.body : null;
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

const BUDGET: Budget = {
  id: "subscriptions/sub/providers/Microsoft.Consumption/budgets/TestBudget",
  name: "TestBudget",
  type: "Microsoft.Consumption/budgets",
  eTag: '"1d34d012214157f"',
  properties: {
    amount: 100.65,
    category: "Cost",
    timeGrain: "Monthly",
    timePeriod: { startDate: "2017-10-01T00:00:00Z", endDate: "2018-10-31T00:00:00Z" },
    currentSpend: { amount: 80.89, unit: "USD" },
    notifications: {
      Actual_GreaterThan_80_Percent: {
        enabled: true,
        operator: "GreaterThan",
        threshold: 80,
        contactEmails: ["johndoe@contoso.com"],
        contactRoles: ["Contributor", "Reader"],
      },
    },
  },
};

const BUDGETS_LIST: BudgetsListResult = { value: [BUDGET] };

const OPERATIONS: OperationListResult = {
  value: [
    {
      name: "Microsoft.Consumption/budgets/read",
      display: { provider: "Microsoft Consumption", resource: "budgets", operation: "read" },
    },
  ],
  nextLink: "https://management.azure.com/providers/Microsoft.Consumption/operations?next=1",
};

const BUDGETS_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/budgets";
const BUDGET_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/budgets/{name}";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /providers/Microsoft.Consumption/operations",
      `GET ${BUDGETS_PATH}`,
      `DELETE ${BUDGET_PATH}`,
      `GET ${BUDGET_PATH}`,
      `PUT ${BUDGET_PATH}`,
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the operations path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result).toEqual(OPERATIONS);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Consumption/operations");
    expect(url.searchParams.get("api-version")).toBe("2017-12-30-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("budgetsList interpolates and encodes the subscription id", async () => {
    const { fetch, calls } = mockFetch(() => json(BUDGETS_LIST));
    const client = createClient({ fetch });
    const result = await client.budgetsList({ subscriptionId: "sub id" });
    expect(result).toEqual(BUDGETS_LIST);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/sub%20id/providers/Microsoft.Consumption/budgets");
    expect(url.searchParams.get("api-version")).toBe("2017-12-30-preview");
  });

  test("budgetsGet sends the bearer token and targets the budget path", async () => {
    const { fetch, calls } = mockFetch(() => json(BUDGET));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.budgetsGet({ subscriptionId: "sub", name: "TestBudget" });
    expect(result).toEqual(BUDGET);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/providers/Microsoft.Consumption/budgets/TestBudget"
    );
  });

  test("budgetsCreateOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(BUDGET, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.budgetsCreateOrUpdate({
      subscriptionId: "sub",
      name: "TestBudget",
      body: BUDGET,
    });
    expect(result.properties?.amount).toBe(100.65);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify(BUDGET));
  });

  test("budgetsDelete issues DELETE and tolerates an empty 200 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    const result = await client.budgetsDelete({ subscriptionId: "sub", name: "TestBudget" });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(BUDGET)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.budgetsGet({ subscriptionId: "sub", name: "TestBudget" })).resolves.toEqual(
      BUDGET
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
    const { fetch, calls } = mockFetch(() => json({ error: { code: "400" } }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.budgetsList({ subscriptionId: "sub" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const insecure = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => insecure.buildUrl("/providers/Microsoft.Consumption/operations")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient();
    expect(() => client.budgetsList({ subscriptionId: "" })).toThrow(
      "Missing required path parameter"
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
    await expect(client.operationsList({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(5);
    expect(keys).toContain("GET /providers/Microsoft.Consumption/operations");
    expect(keys).toContain(`GET ${BUDGETS_PATH}`);
    expect(keys).toContain(`PUT ${BUDGET_PATH}`);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(OPERATIONS));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(OPERATIONS));
  });

  test("budgets_list validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "401" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("budgets_list", { name: "x" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("budgets_list", { subscriptionId: "sub" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("budgets_get returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(BUDGET)).fetch }));
    const ok = await server.callTool("budgets_get", { subscriptionId: "sub", name: "TestBudget" });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(BUDGET));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });

  test("budgets_create_or_update sends the body and budgets_delete serializes null", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(BUDGET, 201) : new Response(null, { status: 200 })
    );
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const put = tools.find((entry) => entry.name === "budgets_create_or_update");
    const del = tools.find((entry) => entry.name === "budgets_delete");
    if (!put || !del) {
      throw new Error("budget mutation tools missing");
    }
    const created = await put.handler({
      subscriptionId: "sub",
      name: "TestBudget",
      body: { properties: BUDGET.properties },
    });
    expect(created.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    const removed = await del.handler({ subscriptionId: "sub", name: "TestBudget" });
    expect(removed.isError).toBeUndefined();
    expect(removed.content[0]?.text).toBe("null");
    expect(calls[1]?.method).toBe("DELETE");
  });
});

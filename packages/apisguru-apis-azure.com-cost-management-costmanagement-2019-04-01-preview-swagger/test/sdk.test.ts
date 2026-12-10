import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type BudgetModel,
  type FetchLike,
  type View,
  type ViewListResult,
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

const VIEW: View = {
  eTag: '"1d4ff9fe66f1d10"',
  id: "/providers/Microsoft.CostManagement/views/swaggerExample",
  name: "swaggerExample",
  type: "Microsoft.CostManagement/Views",
  properties: {
    chart: "Table",
    displayName: "swagger Example",
    metric: "ActualCost",
    query: {
      dataset: { granularity: "Daily", grouping: [] },
      timeframe: "MonthToDate",
      type: "Usage",
    },
  },
};

const BUDGET: BudgetModel = {
  eTag: '"1d34d012214157f"',
  id: "subscriptions/sub/providers/Microsoft.Consumption/budgets/TestBudget",
  name: "TestBudget",
  type: "Microsoft.Consumption/budgets",
  properties: {
    amount: 100.65,
    category: "Cost",
    currentSpend: { amount: 80.89, unit: "USD" },
    timeGrain: "Monthly",
    timePeriod: { startDate: "2017-10-01T00:00:00Z", endDate: "2018-10-31T00:00:00Z" },
  },
};

const SCOPE = "subscriptions/00000000-0000-0000-0000-000000000000";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(13);
    expect(keys).toContain("GET /providers/Microsoft.CostManagement/operations");
    expect(keys).toContain("GET /providers/Microsoft.CostManagement/views");
    expect(keys).toContain("DELETE /providers/Microsoft.CostManagement/views/{viewName}");
    expect(keys).toContain("GET /providers/Microsoft.CostManagement/views/{viewName}");
    expect(keys).toContain("PUT /providers/Microsoft.CostManagement/views/{viewName}");
    expect(keys).toContain("GET /{scope}/providers/Microsoft.CostManagement/budgets");
    expect(keys).toContain("DELETE /{scope}/providers/Microsoft.CostManagement/budgets/{budgetName}");
    expect(keys).toContain("GET /{scope}/providers/Microsoft.CostManagement/budgets/{budgetName}");
    expect(keys).toContain("PUT /{scope}/providers/Microsoft.CostManagement/budgets/{budgetName}");
    expect(keys).toContain("GET /{scope}/providers/Microsoft.CostManagement/views");
    expect(keys).toContain("DELETE /{scope}/providers/Microsoft.CostManagement/views/{viewName}");
    expect(keys).toContain("GET /{scope}/providers/Microsoft.CostManagement/views/{viewName}");
    expect(keys).toContain("PUT /{scope}/providers/Microsoft.CostManagement/views/{viewName}");
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the operations path with api-version", async () => {
    const payload = { value: [{ name: "Microsoft.CostManagement/views/read" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.CostManagement/operations");
    expect(url.searchParams.get("api-version")).toBe("2019-04-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("viewsList and viewsGet use tenant paths and encode the view name", async () => {
    const list: ViewListResult = { value: [VIEW] };
    const { fetch, calls } = mockFetch((_url, _init, call) => json(call === 1 ? list : VIEW));
    const client = createClient({ fetch });
    await expect(client.viewsList()).resolves.toEqual(list);
    await expect(client.viewsGet({ viewName: "my view" })).resolves.toEqual(VIEW);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/providers/Microsoft.CostManagement/views");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/providers/Microsoft.CostManagement/views/my%20view");
  });

  test("viewsCreateOrUpdate sends a JSON body and viewsDelete tolerates 204", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(VIEW, 201) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch });
    const created = await client.viewsCreateOrUpdate({ viewName: "swaggerExample", body: VIEW });
    expect(created.name).toBe("swaggerExample");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual(VIEW);
    await expect(client.viewsDelete({ viewName: "swaggerExample" })).resolves.toBeUndefined();
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("budget operations interpolate the raw scope and budget name", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) => {
      if (call === 1) return json({ value: [BUDGET] });
      if (call === 2) return json(BUDGET);
      if (call === 3) return json(BUDGET, 201);
      return new Response(null, { status: 200 });
    });
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    await expect(client.budgetsList({ scope: SCOPE })).resolves.toEqual({ value: [BUDGET] });
    await expect(client.budgetGet({ scope: SCOPE, budgetName: "TestBudget" })).resolves.toEqual(BUDGET);
    await expect(
      client.budgetCreateOrUpdate({ scope: SCOPE, budgetName: "TestBudget", body: BUDGET })
    ).resolves.toEqual(BUDGET);
    await expect(client.budgetDelete({ scope: SCOPE, budgetName: "TestBudget" })).resolves.toBeUndefined();
    const base = `/${SCOPE}/providers/Microsoft.CostManagement/budgets`;
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(base);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${base}/TestBudget`);
    expect(calls[2]?.method).toBe("PUT");
    expect(calls[3]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("scoped view operations encode the scope segments", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ value: [VIEW] }) : call === 2 ? json(VIEW) : call === 3 ? json(VIEW) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch });
    await expect(client.viewsListByScope({ scope: SCOPE })).resolves.toEqual({ value: [VIEW] });
    await expect(client.viewsGetByScope({ scope: SCOPE, viewName: "v1" })).resolves.toEqual(VIEW);
    await expect(
      client.viewsCreateOrUpdateByScope({ scope: SCOPE, viewName: "v1", body: VIEW })
    ).resolves.toEqual(VIEW);
    await expect(client.viewsDeleteByScope({ scope: SCOPE, viewName: "v1" })).resolves.toBeUndefined();
    const base = `/${SCOPE}/providers/Microsoft.CostManagement/views`;
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(base);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${base}/v1`);
    expect(calls[2]?.method).toBe("PUT");
    expect(calls[3]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(VIEW)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.viewsGet({ viewName: "v1" })).resolves.toEqual(VIEW);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "503" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "503" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "400" } }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.viewsList()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters, CRLF headers and unsupported protocols", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.CostManagement/views")).toThrow("Unsupported protocol");
    expect(() => client.budgetsList({ scope: "" })).toThrow("Missing required path parameter");
    const { fetch } = mockFetch(() => json({}));
    const crlf = new OrchidClient({ fetch, headers: { "X-Test": "bad\r\nvalue" } });
    await expect(crlf.operationsList()).rejects.toThrow("Invalid CRLF sequence");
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
    expect(MCP_TOOLS).toHaveLength(13);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(13);
    expect(keys).toContain("GET /providers/Microsoft.CostManagement/operations");
    expect(keys).toContain("PUT /{scope}/providers/Microsoft.CostManagement/views/{viewName}");
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const payload = { value: [{ name: "Microsoft.CostManagement/budgets/read" }] };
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

  test("views_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "401" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("views_get", {});
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("views_get", { viewName: "v1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("budgets_list returns serialized data and unknown tools error", async () => {
    const payload = { value: [BUDGET] };
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(payload)).fetch }));
    const ok = await server.callTool("budgets_list", { scope: SCOPE });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(payload));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(13);
  });

  test("views_delete_by_scope handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "views_delete_by_scope");
    if (!tool) {
      throw new Error("views_delete_by_scope tool missing");
    }
    const result = await tool.handler({ scope: SCOPE, viewName: "v1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("budget_create_or_update forwards the body to the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json(BUDGET, 201));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "budget_create_or_update");
    if (!tool) {
      throw new Error("budget_create_or_update tool missing");
    }
    const result = await tool.handler({ scope: SCOPE, budgetName: "TestBudget", body: BUDGET });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual(BUDGET);
    expect(calls[0]?.method).toBe("PUT");
  });
});

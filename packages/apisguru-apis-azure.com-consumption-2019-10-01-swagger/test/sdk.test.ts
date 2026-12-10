import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

describe("SDK endpoint manifest", () => {
  test("covers all 27 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(27);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).size).toBe(27);
    expect(SDK_ENDPOINTS.filter((e) => e.method === "GET")).toHaveLength(25);
    expect(SDK_ENDPOINTS.map((e) => e.method)).toContain("DELETE");
    expect(SDK_ENDPOINTS.map((e) => e.method)).toContain("PUT");
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the operations path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "Microsoft.Consumption/budgets/read" }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result.value).toHaveLength(1);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(
      "https://management.azure.com/providers/Microsoft.Consumption/operations?api-version=2019-10-01"
    );
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("creditsGet encodes path params and sends bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "credits", name: "balanceSummary1" }));
    const client = createClient({ fetch, accessToken: "token-123" });
    const result = await client.creditsGet({ billingAccountId: "1234:5678", billingProfileId: "2468" });
    expect(result.name).toBe("balanceSummary1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/providers/Microsoft.Billing/billingAccounts/1234%3A5678/billingProfiles/2468/providers/Microsoft.Consumption/credits/balanceSummary"
    );
    expect(url.searchParams.get("api-version")).toBe("2019-10-01");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("eventsList forwards startDate and endDate query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.eventsList({
      billingAccountId: "1",
      billingProfileId: "2",
      startDate: "2019-09-01",
      endDate: "2019-10-31",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("startDate")).toBe("2019-09-01");
    expect(url.searchParams.get("endDate")).toBe("2019-10-31");
  });

  test("budgetsCreateOrUpdate sends a PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "TestBudget" }));
    const client = new OrchidClient({ fetch });
    const budget = { properties: { amount: 100.65, category: "Cost" } };
    await client.budgetsCreateOrUpdate({
      scope: "subscriptions/sub-1",
      budgetName: "TestBudget",
      body: budget,
    });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify(budget));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.Consumption/budgets/TestBudget"
    );
  });

  test("budgetsDelete resolves with no payload", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.budgetsDelete({ scope: "subscriptions/sub-1", budgetName: "TestBudget" })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("usageDetailsList forwards expand, filter, top and metric", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.usageDetailsList({
      scope: "subscriptions/sub-1",
      expand: "meterDetails",
      filter: "tags eq 'dev:tools'",
      top: 5,
      metric: "actualcost",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$expand")).toBe("meterDetails");
    expect(url.searchParams.get("$filter")).toBe("tags eq 'dev:tools'");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("metric")).toBe("actualcost");
  });

  test("reservationsSummariesList requires grain and forwards start/end dates", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.reservationsSummariesList({
      scope: "providers/Microsoft.Billing/billingAccounts/12345",
      grain: "daily",
      startDate: "2019-09-01",
      endDate: "2019-10-31",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("grain")).toBe("daily");
    expect(url.searchParams.get("startDate")).toBe("2019-09-01");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.operationsList()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.tagsGet({ scope: "subscriptions/sub-1" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.Consumption/operations")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(27);
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).size).toBe(27);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "op" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"op\"}]}");
  });

  test("budgets_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("budgets_get", { scope: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("budgets_get", {
      scope: "subscriptions/sub-1",
      budgetName: "missing",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("budgets_delete handler returns OK for an empty response body", async () => {
    const { fetch } = mockFetch(() => new Response("", { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("budgets_delete", {
      scope: "subscriptions/sub-1",
      budgetName: "TestBudget",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("OK");
  });

  test("unknown tools return an error result and listTools covers the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(27);
  });
});

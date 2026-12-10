import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type DimensionsListResult,
  type FetchLike,
  type QueryResult,
  type ReportConfigDefinition,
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

const REPORT_BODY: ReportConfigDefinition = {
  type: "Usage",
  timeframe: "MonthToDate",
  dataset: {
    granularity: "Daily",
    aggregation: { totalCost: { name: "PreTaxCost", function: "Sum" } },
    grouping: [{ type: "Dimension", name: "ResourceGroup" }],
  },
};

const QUERY_RESULT: QueryResult = {
  value: [
    {
      id: "subscriptions/00000000/providers/Microsoft.CostManagement/Query/abc",
      name: "abc",
      type: "microsoft.costmanagement/Query",
      properties: {
        columns: [{ name: "PreTaxCost", type: "Number" }],
        rows: [[19.54]],
      },
    },
  ],
};

const DIMENSIONS_RESULT: DimensionsListResult = {
  value: [
    {
      id: "subscriptions/000/providers/microsoft.consumption/dimensions_ResourceGroup",
      name: "dimensions_ResourceGroup",
      type: "microsoft.consumption/dimensions",
      properties: { category: "ResourceGroup", total: 377, filterEnabled: true },
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique method/path pair", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(19);
    expect(new Set(keys).size).toBe(19);
    expect(keys).toContain("GET /providers/Microsoft.CostManagement/operations");
    expect(keys).toContain(
      "POST /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/departments/{departmentId}/providers/Microsoft.CostManagement/Forecast"
    );
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CostManagement/dimensions"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the operations path with api-version", async () => {
    const payload = { value: [{ name: "Microsoft.CostManagement/operations/read" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.CostManagement/operations");
    expect(url.searchParams.get("api-version")).toBe("2018-12-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("queryUsageBySubscription posts the report body and encodes the subscription id", async () => {
    const { fetch, calls } = mockFetch(() => json(QUERY_RESULT));
    const client = createClient({ fetch, accessToken: "token-value" });
    const result = await client.queryUsageBySubscription({ subscriptionId: "sub id", body: REPORT_BODY });
    expect(result).toEqual(QUERY_RESULT);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.pathname).toBe("/subscriptions/sub%20id/providers/Microsoft.CostManagement/Query");
    expect(url.searchParams.get("api-version")).toBe("2018-12-01-preview");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(REPORT_BODY);
  });

  test("forecastUsageByResourceGroup targets the lowercase resourcegroups path", async () => {
    const { fetch, calls } = mockFetch(() => json(QUERY_RESULT));
    const client = new OrchidClient({ fetch });
    await client.forecastUsageByResourceGroup({
      subscriptionId: "sub",
      resourceGroupName: "rg-name",
      body: REPORT_BODY,
    });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourcegroups/rg-name/providers/Microsoft.CostManagement/Forecast"
    );
  });

  test("dimensionsListByDepartment forwards OData query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(DIMENSIONS_RESULT));
    const client = new OrchidClient({ fetch });
    const result = await client.dimensionsListByDepartment({
      billingAccountId: "100",
      departmentId: "123",
      filter: "properties/category eq 'resourceId'",
      expand: "properties/data",
      skiptoken: "AQAAAA==",
      top: 5,
    });
    expect(result).toEqual(DIMENSIONS_RESULT);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.pathname).toBe(
      "/providers/Microsoft.Billing/billingAccounts/100/departments/123/providers/Microsoft.CostManagement/dimensions"
    );
    expect(url.searchParams.get("$filter")).toBe("properties/category eq 'resourceId'");
    expect(url.searchParams.get("$expand")).toBe("properties/data");
    expect(url.searchParams.get("$skiptoken")).toBe("AQAAAA==");
    expect(url.searchParams.get("$top")).toBe("5");
  });

  test("dimensionsListByResourceGroup omits unset optional query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(DIMENSIONS_RESULT));
    const client = new OrchidClient({ fetch });
    await client.dimensionsListByResourceGroup({ subscriptionId: "s", resourceGroupName: "rg" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/s/resourceGroups/rg/providers/Microsoft.CostManagement/dimensions"
    );
    expect(url.searchParams.has("$filter")).toBe(false);
    expect(url.searchParams.get("api-version")).toBe("2018-12-01-preview");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(QUERY_RESULT)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.queryUsageByManagementGroup({ managementGroupId: "mg", body: REPORT_BODY })
    ).resolves.toEqual(QUERY_RESULT);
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
    const { fetch, calls } = mockFetch(() => json({ error: { code: "400" } }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.operationsList()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters, unsupported protocols and CRLF headers", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.CostManagement/operations")).toThrow(
      "Unsupported protocol"
    );
    const local = new OrchidClient();
    expect(() => local.dimensionsListBySubscription({ subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    const injected = new OrchidClient({
      accessToken: "bad\r\nX-Injected: 1",
      fetch: mockFetch(() => json({})).fetch,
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
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.operationsList({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(19);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(19);
    expect(keys).toContain("GET /providers/Microsoft.CostManagement/operations");
    expect(keys).toContain(
      "POST /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/enrollmentAccounts/{enrollmentAccountId}/providers/Microsoft.CostManagement/Forecast"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const payload = { value: [{ name: "Microsoft.CostManagement/Query/action" }] };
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

  test("query_usage_by_billing_account validates the report body", async () => {
    const { fetch, calls } = mockFetch(() => json(QUERY_RESULT));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("query_usage_by_billing_account", {
      billingAccountId: "100",
      body: { type: "Usage" },
    });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");

    const ok = await server.callTool("query_usage_by_billing_account", {
      billingAccountId: "100",
      body: REPORT_BODY,
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(QUERY_RESULT));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/providers/Microsoft.Billing/billingAccounts/100/providers/Microsoft.CostManagement/Query"
    );
  });

  test("dimensions_list_by_subscription forwards query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(DIMENSIONS_RESULT));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("dimensions_list_by_subscription", {
      subscriptionId: "sub",
      top: 5,
      filter: "properties/category eq 'resourceId'",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(DIMENSIONS_RESULT));
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/sub/providers/Microsoft.CostManagement/dimensions");
    expect(url.searchParams.get("$top")).toBe("5");
  });

  test("dimensions_list_by_resource_group rejects a $top above the OpenAPI maximum", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json(DIMENSIONS_RESULT)).fetch })
    );
    const result = await server.callTool("dimensions_list_by_resource_group", {
      subscriptionId: "s",
      resourceGroupName: "rg",
      top: 5000,
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Invalid input");
  });

  test("forecast_usage_by_department reports HTTP failures with the status code", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "401", message: "unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("forecast_usage_by_department", {
      billingAccountId: "100",
      departmentId: "123",
      body: REPORT_BODY,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools error and listTools reports the full catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(19);
    expect(server.name).toBe(
      "apisguru-apis-azure.com-cost-management-costmanagement-2018-12-01-preview-swagger"
    );
  });
});

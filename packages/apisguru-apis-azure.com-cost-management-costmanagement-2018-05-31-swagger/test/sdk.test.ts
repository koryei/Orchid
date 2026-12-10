import { describe, expect, test } from "bun:test";
import {
  ApiError,
  CostManagementClient,
  SDK_ENDPOINTS,
  buildPath,
  createClient,
  sanitizePathParam,
  type ReportConfig,
  type ReportConfigDefinition,
} from "../src/client.js";
import {
  MCP_TOOLS,
  QueryBillingAccountInput,
  QueryResourceGroupInput,
  ReportConfigCreateOrUpdateInput,
  ReportConfigGetInput,
  createTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

const USAGE_DEFINITION: ReportConfigDefinition = {
  type: "Usage",
  timeframe: "MonthToDate",
  dataset: {
    granularity: "Daily",
    aggregation: { costSum: { name: "PreTaxCost", function: "Sum" } },
    grouping: [{ columnType: "Dimension", name: "SubscriptionName" }],
  },
};

const QUERY_RESULT = {
  value: [
    {
      id: "subscriptions/00000000-0000-0000-0000-000000000000/providers/Microsoft.CostManagement/Query/0000",
      name: "55312978-ba1b-415c-9304-cfd9c43c0481",
      type: "microsoft.costmanagement/Query",
      properties: {
        columns: [
          { name: "PreTaxCost", type: "Number" },
          { name: "ResourceGroup", type: "String" },
          { name: "UsageDate", type: "Number" },
        ],
        rows: [[2.10333307059661, "ScreenSharingTest-peer", 20180417]],
      },
    },
  ],
};

const DIMENSIONS_RESULT = {
  value: [
    {
      id: "subscriptions/00000000/providers/microsoft.consumption/dimensions_ResourceGroup_2018-05-01",
      name: "dimensions_ResourceGroup_2018-05-01_2018-05-31",
      type: "microsoft.consumption/dimensions",
      properties: {
        category: "ResourceGroup",
        data: ["dcrg", "rg"],
        total: 68,
        usageEnd: "2018-05-31T00:00:00-07:00",
        usageStart: "2018-05-01T00:00:00-07:00",
      },
    },
  ],
};

const REPORT_CONFIG: ReportConfig = {
  id: "subscriptions/{subscription-id}/providers/Microsoft.Consumption/reportconfigs/TestReportConfig",
  name: "TestReportConfig",
  type: "Microsoft.Consumption/reportconfigs",
  properties: {
    definition: {
      dataset: {
        aggregation: { usageSum: { function: "Sum", name: "UsageQuantity" } },
        configuration: { columns: ["UsageDate", "MeterId", "InstanceId"] },
        granularity: "Daily",
        grouping: [{ columnType: "Tag", name: "Environment" }],
      },
      timePeriod: { from: "2018-06-01T00:00:00Z", to: "2018-10-31T00:00:00Z" },
      timeframe: "Custom",
      type: "Usage",
    },
    deliveryInfo: {
      destination: {
        container: "reports",
        resourceId:
          "/subscriptions/00000000/resourceGroups/MYDEVTESTRG/providers/Microsoft.Storage/storageAccounts/ccmeastusdiag182",
        rootFolderPath: "ad-hoc",
      },
    },
    format: "Csv",
  },
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function emptyResponse(status: number): Response {
  return new Response(null, { status });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 15 Cost Management operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(15);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(
      keys.has(
        "POST /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.CostManagement/Query"
      )
    ).toBe(true);
    expect(
      keys.has(
        "GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.CostManagement/dimensions"
      )
    ).toBe(true);
    expect(keys.has("GET /providers/Microsoft.CostManagement/operations")).toBe(true);
    expect(keys.has("POST /subscriptions/{subscriptionId}/providers/Microsoft.CostManagement/Query")).toBe(true);
    expect(keys.has("GET /subscriptions/{subscriptionId}/providers/Microsoft.CostManagement/dimensions")).toBe(true);
    expect(keys.has("GET /subscriptions/{subscriptionId}/providers/Microsoft.CostManagement/reportconfigs")).toBe(
      true
    );
    expect(
      keys.has(
        "DELETE /subscriptions/{subscriptionId}/providers/Microsoft.CostManagement/reportconfigs/{reportConfigName}"
      )
    ).toBe(true);
    expect(
      keys.has("GET /subscriptions/{subscriptionId}/providers/Microsoft.CostManagement/reportconfigs/{reportConfigName}")
    ).toBe(true);
    expect(
      keys.has("PUT /subscriptions/{subscriptionId}/providers/Microsoft.CostManagement/reportconfigs/{reportConfigName}")
    ).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CostManagement/dimensions"
      )
    ).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CostManagement/reportconfigs"
      )
    ).toBe(true);
    expect(
      keys.has(
        "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CostManagement/reportconfigs/{reportConfigName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CostManagement/reportconfigs/{reportConfigName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CostManagement/reportconfigs/{reportConfigName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.CostManagement/Query"
      )
    ).toBe(true);
  });

  test("MCP_TOOLS matches SDK_ENDPOINTS one to one", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    expect(findTool("costmanagement_operations_list")?.path).toBe("/providers/Microsoft.CostManagement/operations");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("path handling", () => {
  test("buildPath substitutes every template parameter", () => {
    expect(
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.CostManagement/reportconfigs/{reportConfigName}", {
        subscriptionId: "sub-1",
        reportConfigName: "cfg",
      })
    ).toBe("/subscriptions/sub-1/providers/Microsoft.CostManagement/reportconfigs/cfg");
  });

  test("buildPath throws on a missing parameter", () => {
    expect(() => buildPath("/subscriptions/{subscriptionId}", {})).toThrow("Missing required path parameter");
  });

  test("sanitizePathParam blocks traversal and keeps slashes between segments", () => {
    expect(sanitizePathParam("sub-1")).toBe("sub-1");
    expect(() => sanitizePathParam("../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a%2eb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\r\nb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("")).toThrow("Unsafe path parameter");
  });
});

describe("CostManagementClient", () => {
  test("listOperations calls the operations endpoint with api-version", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ name: "Microsoft.CostManagement/Query/read" }], nextLink: "n" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listOperations();

    expect(result?.value?.[0]?.name).toBe("Microsoft.CostManagement/Query/read");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.CostManagement/operations");
    expect(url.searchParams.get("api-version")).toBe("2018-05-31");
  });

  test("querySubscription POSTs the definition body", async () => {
    const mock = makeFetch([jsonResponse(QUERY_RESULT)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.querySubscription({ subscriptionId: "sub-1", body: USAGE_DEFINITION });

    expect(result?.value?.[0]?.properties?.columns?.[0]?.name).toBe("PreTaxCost");
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.body).toBe(JSON.stringify(USAGE_DEFINITION));
    expect(new URL(call?.url ?? "").pathname).toBe("/subscriptions/sub-1/providers/Microsoft.CostManagement/Query");
  });

  test("queryBillingAccount targets the billing account scope", async () => {
    const mock = makeFetch([jsonResponse(QUERY_RESULT)]);
    const client = createClient({ fetch: mock.fetch });
    await client.queryBillingAccount({ billingAccountId: "70664866", body: USAGE_DEFINITION });

    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/providers/Microsoft.Billing/billingAccounts/70664866/providers/Microsoft.CostManagement/Query"
    );
  });

  test("queryResourceGroup uses the lowercase resourcegroups segment", async () => {
    const mock = makeFetch([jsonResponse(QUERY_RESULT)]);
    const client = createClient({ fetch: mock.fetch });
    await client.queryResourceGroup({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      body: USAGE_DEFINITION,
    });

    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourcegroups/rg-1/providers/Microsoft.CostManagement/Query"
    );
  });

  test("listSubscriptionDimensions forwards $filter, $expand, $skiptoken and $top", async () => {
    const mock = makeFetch([jsonResponse(DIMENSIONS_RESULT)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listSubscriptionDimensions({
      subscriptionId: "sub-1",
      filter: "properties/category eq 'ResourceGroup'",
      expand: "properties/data",
      skipToken: "token-1",
      top: 5,
    });

    expect(result?.value?.[0]?.properties?.total).toBe(68);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("$filter")).toBe("properties/category eq 'ResourceGroup'");
    expect(url.searchParams.get("$expand")).toBe("properties/data");
    expect(url.searchParams.get("$skiptoken")).toBe("token-1");
    expect(url.searchParams.get("$top")).toBe("5");
  });

  test("listBillingAccountDimensions and listResourceGroupDimensions hit their scopes", async () => {
    const mock = makeFetch([jsonResponse(DIMENSIONS_RESULT), jsonResponse(DIMENSIONS_RESULT)]);
    const client = new CostManagementClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    await client.listBillingAccountDimensions({ billingAccountId: "100", top: 5 });
    await client.listResourceGroupDimensions({ subscriptionId: "sub-1", resourceGroupName: "system.orlando" });

    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/providers/Microsoft.Billing/billingAccounts/100/providers/Microsoft.CostManagement/dimensions"
    );
    expect(new URL(mock.calls[1]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/system.orlando/providers/Microsoft.CostManagement/dimensions"
    );
    expect(mock.calls[0]?.url).toStartWith("https://example.test/providers/Microsoft.Billing/");
  });

  test("report config CRUD on the subscription scope", async () => {
    const mock = makeFetch([
      jsonResponse({ value: [REPORT_CONFIG] }),
      jsonResponse(REPORT_CONFIG),
      jsonResponse(REPORT_CONFIG, 201),
      emptyResponse(200),
    ]);
    const client = createClient({ fetch: mock.fetch });

    const list = await client.listReportConfigs({ subscriptionId: "sub-1" });
    expect(list?.value?.[0]?.name).toBe("TestReportConfig");

    const fetched = await client.getReportConfig({ subscriptionId: "sub-1", reportConfigName: "TestReportConfig" });
    expect(fetched?.properties?.format).toBe("Csv");

    const created = await client.createOrUpdateReportConfig({
      subscriptionId: "sub-1",
      reportConfigName: "TestReportConfig",
      body: REPORT_CONFIG,
    });
    expect(created?.name).toBe("TestReportConfig");

    await client.deleteReportConfig({ subscriptionId: "sub-1", reportConfigName: "TestReportConfig" });

    expect(mock.calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "DELETE"]);
    expect(mock.calls[2]?.body).toBe(JSON.stringify(REPORT_CONFIG));
  });

  test("report config CRUD on the resource group scope", async () => {
    const mock = makeFetch([
      jsonResponse({ value: [REPORT_CONFIG] }),
      jsonResponse(REPORT_CONFIG),
      jsonResponse(REPORT_CONFIG),
      emptyResponse(200),
    ]);
    const client = createClient({ fetch: mock.fetch });
    const scope = { subscriptionId: "sub-1", resourceGroupName: "MYDEVTESTRG" };

    await client.listReportConfigsByResourceGroup(scope);
    await client.getReportConfigByResourceGroup({ ...scope, reportConfigName: "cfg" });
    await client.createOrUpdateReportConfigByResourceGroup({
      ...scope,
      reportConfigName: "cfg",
      body: REPORT_CONFIG,
    });
    await client.deleteReportConfigByResourceGroup({ ...scope, reportConfigName: "cfg" });

    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/MYDEVTESTRG/providers/Microsoft.CostManagement/reportconfigs"
    );
    expect(new URL(mock.calls[3]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/MYDEVTESTRG/providers/Microsoft.CostManagement/reportconfigs/cfg"
    );
    expect(mock.calls[3]?.method).toBe("DELETE");
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(DIMENSIONS_RESULT),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listSubscriptionDimensions({ subscriptionId: "sub-1" });

    expect(result?.value?.length).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 twice before giving up and throws ApiError", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(client.listOperations()).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: { code: "NotFound", message: "missing" } }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getReportConfig({ subscriptionId: "s", reportConfigName: "cfg" })).rejects.toBeInstanceOf(
      ApiError
    );
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listOperations()).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an empty subscription id before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.listReportConfigs({ subscriptionId: "" })).rejects.toThrow("subscriptionId is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(client.listOperations()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.listOperations()).rejects.toThrow("Unsupported protocol");
  });
});

describe("MCP tool handlers", () => {
  test("costmanagement_query_subscription handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse(QUERY_RESULT)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "costmanagement_query_subscription");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({ subscriptionId: "sub-1", body: USAGE_DEFINITION });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await entry.handler(parsed.data);
    expect(mock.calls.length).toBe(1);
    expect(mock.calls[0]?.method).toBe("POST");
    expect(mock.calls[0]?.body).toContain("MonthToDate");
  });

  test("costmanagement_report_config_create_or_update handler sends the report config body", async () => {
    const mock = makeFetch([jsonResponse(REPORT_CONFIG)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "costmanagement_report_config_create_or_update");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({
      subscriptionId: "sub-1",
      reportConfigName: "TestReportConfig",
      body: REPORT_CONFIG,
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await entry.handler(parsed.data);
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toContain("ccmeastusdiag182");
  });

  test("costmanagement_report_config_delete handler resolves a 200", async () => {
    const mock = makeFetch([emptyResponse(200)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "costmanagement_report_config_delete");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ subscriptionId: "sub-1", reportConfigName: "cfg" });
    expect(result).toEqual({ deleted: true });
    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("costmanagement_report_config_get handler returns the report config", async () => {
    const mock = makeFetch([jsonResponse(REPORT_CONFIG)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "costmanagement_report_config_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ subscriptionId: "sub-1", reportConfigName: "TestReportConfig" });
    expect(result).toEqual(REPORT_CONFIG);
  });

  test("costmanagement_operations_list handler returns the operation list", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ name: "op" }] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "costmanagement_operations_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({});
    expect(result).toEqual({ value: [{ name: "op" }] });
  });

  test("costmanagement_subscription_dimensions_list handler returns dimensions", async () => {
    const mock = makeFetch([jsonResponse(DIMENSIONS_RESULT)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "costmanagement_subscription_dimensions_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ subscriptionId: "sub-1", top: 5 });
    expect(result).toEqual(DIMENSIONS_RESULT);
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("$top")).toBe("5");
  });
});

describe("Zod schemas", () => {
  test("ReportConfigGetInput rejects unknown properties", () => {
    expect(ReportConfigGetInput.safeParse({ subscriptionId: "s", reportConfigName: "c", extra: true }).success).toBe(
      false
    );
  });

  test("ReportConfigGetInput rejects an empty subscription id", () => {
    expect(ReportConfigGetInput.safeParse({ subscriptionId: "", reportConfigName: "c" }).success).toBe(false);
  });

  test("QueryBillingAccountInput requires a body with type and timeframe", () => {
    expect(QueryBillingAccountInput.safeParse({ billingAccountId: "b" }).success).toBe(false);
    expect(QueryBillingAccountInput.safeParse({ billingAccountId: "b", body: USAGE_DEFINITION }).success).toBe(true);
  });

  test("QueryResourceGroupInput rejects an unsupported timeframe", () => {
    expect(
      QueryResourceGroupInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        body: { type: "Usage", timeframe: "Yesterday" },
      }).success
    ).toBe(false);
  });

  test("ReportConfigCreateOrUpdateInput validates the nested report config", () => {
    expect(
      ReportConfigCreateOrUpdateInput.safeParse({
        subscriptionId: "s",
        reportConfigName: "c",
        body: { properties: { definition: { type: "Usage", timeframe: "MonthToDate" } } },
      }).success
    ).toBe(false);
    expect(
      ReportConfigCreateOrUpdateInput.safeParse({
        subscriptionId: "s",
        reportConfigName: "c",
        body: REPORT_CONFIG,
      }).success
    ).toBe(true);
  });
});

import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type ReportConfigDefinition,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const usageBody: ReportConfigDefinition = {
  type: "Usage",
  timeframe: "MonthToDate",
  dataset: {
    granularity: "Daily",
    aggregation: { totalCost: { name: "PreTaxCost", function: "Sum" } },
    grouping: [{ type: "Dimension", name: "ResourceGroup" }],
  },
};

const dimensionsResult = {
  value: [
    {
      id: "subscriptions/00000000-0000-0000-0000-000000000000/providers/Microsoft.Consumption/dimensions_ResourceGroup",
      name: "dimensions_ResourceGroup",
      type: "microsoft.consumption/dimensions",
      properties: { category: "ResourceGroup", data: ["rg-a", "rg-b"], total: 2, filterEnabled: true },
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers all 13 OpenAPI operations with unique keys", () => {
    expect(SDK_ENDPOINTS).toHaveLength(13);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(13);
    expect(keys).toContain("GET /providers/Microsoft.CostManagement/operations");
    expect(keys).toContain("POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.CostManagement/Query");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listOperations hits the operations path with the default api-version", async () => {
    const payload = { value: [{ name: "Microsoft.CostManagement/Query/read", display: { provider: "Microsoft.CostManagement" } }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listOperations();
    expect(result.value?.[0]?.name).toBe("Microsoft.CostManagement/Query/read");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.CostManagement/operations");
    expect(url.searchParams.get("api-version")).toBe("2018-08-31");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("queryBySubscription posts a JSON body and forwards the api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ properties: { rows: [[1, "rg-a"]] } }] }));
    const client = createClient({ fetch });
    const result = await client.queryBySubscription("sub-1", usageBody, { apiVersion: "2018-08-31" });
    expect(result.value).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/sub-1/providers/Microsoft.CostManagement/Query");
    expect(url.searchParams.get("api-version")).toBe("2018-08-31");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(usageBody);
  });

  test("listDimensionsByResourceGroup encodes path params and query options", async () => {
    const { fetch, calls } = mockFetch(() => json(dimensionsResult));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    const result = await client.listDimensionsByResourceGroup("sub 1", "rg/one", {
      filter: "properties/category eq 'resourceId'",
      expand: "properties/data",
      skiptoken: "AQAAAA==",
      top: 5,
    });
    expect(result.value?.[0]?.properties?.category).toBe("ResourceGroup");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/subscriptions/sub%201/resourceGroups/rg%2Fone/providers/Microsoft.CostManagement/dimensions");
    expect(url.searchParams.get("$filter")).toBe("properties/category eq 'resourceId'");
    expect(url.searchParams.get("$expand")).toBe("properties/data");
    expect(url.searchParams.get("$skiptoken")).toBe("AQAAAA==");
    expect(url.searchParams.get("$top")).toBe("5");
  });

  test("queryByDepartment expands every placeholder of the template", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.queryByDepartment("ba-1", "dept-1", usageBody);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/providers/Microsoft.Billing/billingAccounts/ba-1/departments/dept-1/providers/Microsoft.CostManagement/Query"
    );
    expect(url.searchParams.get("api-version")).toBe("2018-08-31");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { message: "slow down" } }, 429, { "Retry-After": "0" }) : json(dimensionsResult)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listDimensionsBySubscription("sub-1");
    expect(result.value).toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError with the parsed body", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listOperations().catch((err: unknown) => err);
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
    await expect(client.queryByBillingAccount("ba-1", usageBody)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listOperations({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http protocols and missing path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.CostManagement/operations")).toThrow("Unsupported protocol");
    expect(() => OrchidClient.expandPath("/subscriptions/{subscriptionId}", {})).toThrow("Missing path parameter");
  });

  test("sanitizes CRLF sequences in custom headers", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, headers: { "x-ms-correlation": "a\r\nb" } });
    await expect(client.listOperations()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(13);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(13);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_operations handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "Microsoft.CostManagement/Query/read" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_operations");
    if (!tool) {
      throw new Error("list_operations tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("Microsoft.CostManagement/Query/read");
    expect(calls).toHaveLength(1);
  });

  test("query_usage_by_subscription validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("query_usage_by_subscription", { subscriptionId: "sub-1", body: { type: "Usage" } });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("query_usage_by_subscription", { subscriptionId: "sub-1", body: usageBody });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("list_dimensions_by_resource_group forwards filter options to the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json(dimensionsResult));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("list_dimensions_by_resource_group", {
      subscriptionId: "sub-1",
      resourceGroupName: "rg-a",
      top: 5,
      expand: "properties/data",
    });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/sub-1/resourceGroups/rg-a/providers/Microsoft.CostManagement/dimensions");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$expand")).toBe("properties/data");
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(13);
  });
});

import { describe, expect, test } from "bun:test";
import {
  ApiError,
  CostManagementClient,
  SDK_ENDPOINTS,
  createClient,
  type Export,
  type ExportExecutionListResult,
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

const SCOPE = "subscriptions/11111111-2222-3333-4444-555555555555";
const EXPORT_NAME = "TestExport";

const queryBody = {
  type: "Usage",
  timeframe: "MonthToDate",
  dataset: {
    granularity: "Daily",
    aggregation: { totalCost: { name: "PreTaxCost", function: "Sum" } },
  },
} as const;

const exportBody: Export = {
  properties: {
    definition: { type: "Usage", timeframe: "MonthToDate" },
    deliveryInfo: {
      destination: {
        resourceId: "/subscriptions/00000000/resourceGroups/rg/providers/Microsoft.Storage/storageAccounts/st",
        container: "exports",
      },
    },
    format: "Csv",
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /providers/Microsoft.CostManagement/operations",
      "GET /{scope}/providers/Microsoft.CostManagement/dimensions",
      "GET /{scope}/providers/Microsoft.CostManagement/exports",
      "DELETE /{scope}/providers/Microsoft.CostManagement/exports/{exportName}",
      "GET /{scope}/providers/Microsoft.CostManagement/exports/{exportName}",
      "PUT /{scope}/providers/Microsoft.CostManagement/exports/{exportName}",
      "POST /{scope}/providers/Microsoft.CostManagement/exports/{exportName}/run",
      "GET /{scope}/providers/Microsoft.CostManagement/exports/{exportName}/runHistory",
      "POST /{scope}/providers/Microsoft.CostManagement/query",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("CostManagementClient", () => {
  test("listOperations targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [{ name: "Microsoft.CostManagement/exports/read" }], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new CostManagementClient({ fetch, token: "secret-token" });
    const result = await client.listOperations();
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.CostManagement/operations");
    expect(url.searchParams.get("api-version")).toBe("2019-01-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("listDimensions keeps the multi-segment scope and forwards $filter/$expand/$top/$skiptoken", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listDimensions(`${SCOPE}/resourceGroups/rg1`, {
      filter: "properties/category eq 'resourceId'",
      expand: "properties/data",
      top: 5,
      skipToken: "AQAAAA==",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/11111111-2222-3333-4444-555555555555/resourceGroups/rg1/providers/Microsoft.CostManagement/dimensions`
    );
    expect(url.searchParams.get("$filter")).toBe("properties/category eq 'resourceId'");
    expect(url.searchParams.get("$expand")).toBe("properties/data");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$skiptoken")).toBe("AQAAAA==");
    expect(url.searchParams.get("api-version")).toBe("2019-01-01");
  });

  test("export lifecycle uses the right verbs and paths", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 4 ? new Response(null, { status: 204 }) : json(exportBody)
    );
    const client = new CostManagementClient({ fetch });

    await client.listExports(SCOPE);
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/${SCOPE}/providers/Microsoft.CostManagement/exports`);

    const fetched = await client.getExport(SCOPE, EXPORT_NAME);
    expect(fetched).toEqual(exportBody);
    expect(calls[1]?.method).toBe("GET");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/${SCOPE}/providers/Microsoft.CostManagement/exports/${EXPORT_NAME}`
    );

    const written = await client.createOrUpdateExport(SCOPE, EXPORT_NAME, exportBody);
    expect(written).toEqual(exportBody);
    expect(calls[2]?.method).toBe("PUT");
    expect(calls[2]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual(exportBody);

    await client.executeExport(SCOPE, EXPORT_NAME);
    expect(calls[3]?.method).toBe("POST");
    expect(new URL(calls[3]?.url ?? "").pathname).toBe(
      `/${SCOPE}/providers/Microsoft.CostManagement/exports/${EXPORT_NAME}/run`
    );

    await expect(client.deleteExport(SCOPE, EXPORT_NAME)).resolves.toBeUndefined();
    expect(calls[4]?.method).toBe("DELETE");
  });

  test("getExportExecutionHistory returns the execution list", async () => {
    const history: ExportExecutionListResult = {
      value: [{ properties: { executionType: "OnDemand", status: "Completed", submittedBy: "System" } }],
    };
    const { fetch, calls } = mockFetch(() => json(history));
    const client = new CostManagementClient({ fetch });
    await expect(client.getExportExecutionHistory(SCOPE, EXPORT_NAME)).resolves.toEqual(history);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/${SCOPE}/providers/Microsoft.CostManagement/exports/${EXPORT_NAME}/runHistory`
    );
  });

  test("queryUsage posts the query definition and returns the rows", async () => {
    const payload = {
      value: [
        {
          properties: {
            columns: [{ name: "PreTaxCost", type: "Number" }],
            rows: [[19.54]],
          },
        },
      ],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new CostManagementClient({ fetch });
    const result = await client.queryUsage(SCOPE, queryBody);
    expect(result).toEqual(payload);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/${SCOPE}/providers/Microsoft.CostManagement/query`
    );
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(queryBody);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const exports = [{ name: EXPORT_NAME }];
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: exports })
    );
    const client = new CostManagementClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listExports(SCOPE)).resolves.toEqual({ value: exports });
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new CostManagementClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listExports(SCOPE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON, CRLF headers and cross-origin base URLs", async () => {
    const traversal = new CostManagementClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getExport("subscriptions/../secrets", EXPORT_NAME)).rejects.toThrow(
      "Path traversal segment rejected"
    );
    await expect(traversal.getExport(SCOPE, "")).rejects.toThrow("Missing path parameter: exportName");

    const malformed = new CostManagementClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listOperations()).rejects.toThrow("Malformed JSON response");

    const crlf = new CostManagementClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Trace": "value\r\nInjected: 1" },
    });
    await expect(crlf.listOperations()).rejects.toThrow("Invalid CRLF sequence in header value");

    expect(() => new CostManagementClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    const sortedToolKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    const sortedSdkKeys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(sortedToolKeys).toEqual(sortedSdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "op" }] }));
    const tools = createMcpTools(new CostManagementClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"op\"}]}");
  });

  test("query_usage_by_scope validates input and executes the query", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new CostManagementClient({ fetch }));
    const invalid = await server.callTool("query_usage_by_scope", { scope: SCOPE, body: { type: "Usage" } });
    expect(invalid.isError).toBe(true);

    const ok = await server.callTool("query_usage_by_scope", { scope: SCOPE, body: queryBody });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(queryBody);
  });

  test("exports_create_or_update forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json(exportBody));
    const server = createMcpServer(new CostManagementClient({ fetch }));
    const result = await server.callTool("exports_create_or_update", {
      scope: SCOPE,
      exportName: EXPORT_NAME,
      body: exportBody,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(exportBody);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(9);
  });

  test("exports_get reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new CostManagementClient({ fetch }));
    const failure = await server.callTool("exports_get", { scope: SCOPE, exportName: EXPORT_NAME });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });
});

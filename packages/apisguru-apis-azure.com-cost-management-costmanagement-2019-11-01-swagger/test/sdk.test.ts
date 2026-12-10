import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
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

const SUB_SCOPE = "subscriptions/00000000-0000-0000-0000-000000000000";
const EXPORT_SCOPE = `${SUB_SCOPE}/resourceGroups/test-rg`;

const exportBody = {
  properties: {
    definition: { type: "Usage" as const, timeframe: "MonthToDate" as const },
    deliveryInfo: {
      destination: { resourceId: "/subscriptions/x/storageAccounts/y", container: "exports" },
    },
    format: "Csv" as const,
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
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
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listOperations hits the operations path with the api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "Microsoft.CostManagement/dimensions/read" }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.listOperations();
    expect(result.value?.[0]?.name).toBe("Microsoft.CostManagement/dimensions/read");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.CostManagement/operations");
    expect(url.searchParams.get("api-version")).toBe("2019-11-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listDimensions forwards OData query parameters and trims scope slashes", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listDimensions({
      scope: `/${SUB_SCOPE}/`,
      filter: "properties/category eq 'resourceId'",
      expand: "properties/data",
      skiptoken: "AQAAAA==",
      top: 5,
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/${SUB_SCOPE}/providers/Microsoft.CostManagement/dimensions`);
    expect(url.searchParams.get("$filter")).toBe("properties/category eq 'resourceId'");
    expect(url.searchParams.get("$expand")).toBe("properties/data");
    expect(url.searchParams.get("$skiptoken")).toBe("AQAAAA==");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("api-version")).toBe("2019-11-01");
  });

  test("listExports and getExport address the scope and export name", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ value: [] }) : json({ name: "TestExport", type: "Microsoft.CostManagement/exports" })
    );
    const client = new OrchidClient({ fetch });
    await client.listExports({ scope: EXPORT_SCOPE });
    const single = await client.getExport({ scope: EXPORT_SCOPE, exportName: "TestExport" });
    expect(single.name).toBe("TestExport");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/${EXPORT_SCOPE}/providers/Microsoft.CostManagement/exports`
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/${EXPORT_SCOPE}/providers/Microsoft.CostManagement/exports/TestExport`
    );
  });

  test("createOrUpdateExport sends the JSON body with a PUT", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "TestExport" }, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdateExport({
      scope: EXPORT_SCOPE,
      exportName: "TestExport",
      body: exportBody,
    });
    expect(result.name).toBe("TestExport");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify(exportBody));
  });

  test("deleteExport and executeExport resolve on empty 200 responses", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteExport({ scope: EXPORT_SCOPE, exportName: "TestExport" })).resolves.toBeUndefined();
    await expect(client.executeExport({ scope: EXPORT_SCOPE, exportName: "TestExport" })).resolves.toBeUndefined();
    expect(calls.map((c) => c.method)).toEqual(["DELETE", "POST"]);
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith("/exports/TestExport/run")).toBe(true);
  });

  test("getExecutionHistory returns the execution list", async () => {
    const payload = { value: [{ properties: { status: "Completed", executionType: "OnDemand" } }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.getExecutionHistory({ scope: EXPORT_SCOPE, exportName: "TestExport" });
    expect(result.value?.[0]?.properties?.status).toBe("Completed");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/exports/TestExport/runHistory")).toBe(true);
  });

  test("queryUsage posts the query definition and returns rows", async () => {
    const payload = {
      properties: {
        columns: [{ name: "PreTaxCost", type: "Number" }],
        rows: [[19.54]],
      },
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.queryUsage({
      scope: SUB_SCOPE,
      body: { type: "Usage", timeframe: "MonthToDate" },
    });
    expect(result.properties?.rows).toEqual([[19.54]]);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/${SUB_SCOPE}/providers/Microsoft.CostManagement/query`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ type: "Usage", timeframe: "MonthToDate" });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listOperations()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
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
    await expect(client.listExports({ scope: SUB_SCOPE })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listOperations({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and cross-origin traversal", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.CostManagement/operations")).toThrow("Unsupported protocol");
    const httpsClient = new OrchidClient();
    expect(() => httpsClient.buildUrl("//evil.test/steal")).toThrow("Protocol-relative");
  });

  test("rejects hostile scopes before they reach the network", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await expect(client.listDimensions({ scope: "  " })).rejects.toThrow("scope must not be empty");
    await expect(client.listDimensions({ scope: "subscriptions/../../admin" })).rejects.toThrow(
      "parent segments"
    );
    await expect(client.listDimensions({ scope: "subscriptions/x\r\nHost: evil" })).rejects.toThrow(
      "invalid characters"
    );
    await expect(client.getExport({ scope: SUB_SCOPE, exportName: "" })).rejects.toThrow(
      "exportName must not be empty"
    );
    expect(calls).toHaveLength(0);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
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
    expect(result.content[0]?.text).toBe('{"value":[{"name":"op"}]}');
  });

  test("dimensions_list validates input and forwards filters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("dimensions_list", { scope: SUB_SCOPE, top: 0 });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("dimensions_list", { scope: SUB_SCOPE, top: 5, expand: "properties/data" });
    expect(ok.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$top")).toBe("5");
  });

  test("exports_create_or_update rejects malformed bodies and surfaces HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("exports_create_or_update", {
      scope: EXPORT_SCOPE,
      exportName: "TestExport",
      body: { properties: {} },
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("exports_create_or_update", {
      scope: EXPORT_SCOPE,
      exportName: "TestExport",
      body: exportBody,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("query_usage handler returns serialized query results", async () => {
    const { fetch } = mockFetch(() => json({ properties: { rows: [[1]] } }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("query_usage", {
      scope: SUB_SCOPE,
      body: { type: "Usage", timeframe: "WeekToDate" },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"properties":{"rows":[[1]]}}');
  });

  test("exports_execute returns an ok marker and unknown tools error out", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const executed = await server.callTool("exports_execute", {
      scope: EXPORT_SCOPE,
      exportName: "TestExport",
    });
    expect(executed.isError).toBeUndefined();
    expect(executed.content[0]?.text).toBe("ok");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(9);
  });
});

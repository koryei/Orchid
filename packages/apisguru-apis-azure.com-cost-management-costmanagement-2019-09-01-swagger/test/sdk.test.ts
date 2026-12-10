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

const SCOPE = "subscriptions/00000000-0000-0000-0000-000000000000";

describe("SDK endpoint manifest", () => {
  test("covers all 9 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(9);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
      expect(["GET", "PUT", "POST", "DELETE"]).toContain(endpoint.method);
    }
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toContain("POST /{scope}/providers/Microsoft.CostManagement/query");
    expect(keys).toContain("DELETE /{scope}/providers/Microsoft.CostManagement/exports/{exportName}");
    expect(new Set(keys).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("listOperations sends api-version and decodes the payload", async () => {
    const payload = { value: [{ name: "Microsoft.CostManagement/query/action" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    await expect(client.listOperations()).resolves.toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.CostManagement/operations");
    expect(url.searchParams.get("api-version")).toBe("2019-09-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listDimensions forwards $filter, $expand, $skiptoken and $top", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listDimensions({
      scope: SCOPE,
      filter: "properties/category eq 'resourceId'",
      expand: "properties/data",
      skipToken: "AQAAAA==",
      top: 5,
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/${SCOPE}/providers/Microsoft.CostManagement/dimensions`);
    expect(url.searchParams.get("$filter")).toBe("properties/category eq 'resourceId'");
    expect(url.searchParams.get("$expand")).toBe("properties/data");
    expect(url.searchParams.get("$skiptoken")).toBe("AQAAAA==");
    expect(url.searchParams.get("$top")).toBe("5");
  });

  test("export helpers address the export-scoped paths", async () => {
    const { fetch, calls } = mockFetch((url) => {
      const pathname = url.pathname;
      if (pathname.endsWith("/runHistory")) {
        return json({ value: [{ name: "run1" }] });
      }
      if (pathname.endsWith("/run")) {
        return new Response(null, { status: 200 });
      }
      if (pathname.endsWith("/TestExport")) {
        return json({ name: "TestExport", properties: { format: "Csv" } });
      }
      return json({ value: [{ name: "TestExport" }] });
    });
    const client = new OrchidClient({ fetch });
    const listed = await client.listExports({ scope: SCOPE });
    expect(listed.value?.[0]?.name).toBe("TestExport");
    const got = await client.getExport({ scope: SCOPE, exportName: "TestExport" });
    expect(got.name).toBe("TestExport");
    await client.executeExport({ scope: SCOPE, exportName: "TestExport" });
    const history = await client.getExportExecutionHistory({ scope: SCOPE, exportName: "TestExport" });
    expect(history.value).toHaveLength(1);
    expect(calls[3]?.method).toBe("GET");
    expect(new URL(calls[3]?.url ?? "").pathname).toBe(
      `/${SCOPE}/providers/Microsoft.CostManagement/exports/TestExport/runHistory`
    );
  });

  test("createOrUpdateExport PUTs the JSON body and deleteExport accepts 200", async () => {
    const body = {
      properties: {
        definition: { type: "Usage" as const, timeframe: "MonthToDate" as const },
        deliveryInfo: { destination: { resourceId: "/subscriptions/s1", container: "exports" } },
      },
    };
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/TestExport") && url.searchParams.get("api-version")
        ? json({ name: "TestExport" })
        : new Response(null, { status: 200 })
    );
    const client = new OrchidClient({ fetch, scope: SCOPE });
    const created = await client.createOrUpdateExport(body, { exportName: "TestExport" });
    expect(created.name).toBe("TestExport");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
    await expect(client.deleteExport({ exportName: "TestExport" })).resolves.toBeUndefined();
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("queryUsageByScope posts the query definition", async () => {
    const payload = {
      value: [{ properties: { columns: [{ name: "PreTaxCost", type: "Number" }], rows: [[19.5]] } }],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, scope: SCOPE });
    const result = await client.queryUsageByScope({
      type: "Usage",
      timeframe: "MonthToDate",
      dataset: { granularity: "Daily", aggregation: { costSum: { name: "PreTaxCost", function: "Sum" } } },
    });
    expect(result.value?.[0]?.properties?.rows?.[0]?.[0]).toBe(19.5);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.pathname).toBe(`/${SCOPE}/providers/Microsoft.CostManagement/query`);
    expect(JSON.parse(calls[0]?.body ?? "{}").type).toBe("Usage");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listOperations()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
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

  test("does not retry 4xx and rejects malformed JSON", async () => {
    const unauthorized = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch: unauthorized.fetch, maxRetries: 3 });
    const unauthorizedError = await client.listOperations().catch((err: unknown) => err);
    expect(unauthorizedError instanceof ApiError).toBe(true);
    if (unauthorizedError instanceof ApiError) {
      expect(unauthorizedError.status).toBe(401);
      expect(unauthorizedError.message).toBe("HTTP 401 for GET /providers/Microsoft.CostManagement/operations");
    }
    expect(unauthorized.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const broken = new OrchidClient({ fetch: malformed.fetch, maxRetries: 0 });
    const malformedError = await broken.listOperations().catch((err: unknown) => err);
    expect(malformedError instanceof ApiError).toBe(true);
    if (malformedError instanceof ApiError) {
      expect(malformedError.message).toBe("Malformed JSON response");
      expect(malformedError.status).toBe(200);
    }
    expect(malformed.calls).toHaveLength(1);
  });

  test("rejects unsafe base urls, path traversal and missing parameters", async () => {
    const { fetch } = mockFetch(() => json({}));
    expect(() =>
      new OrchidClient({ baseUrl: "ftp://example.test", fetch }).buildUrl("/providers/Microsoft.CostManagement/operations")
    ).toThrow("Unsupported protocol");
    const client = new OrchidClient({ fetch });
    await expect(client.listExports()).rejects.toThrow("scope");
    await expect(client.listExports({ scope: ".." })).rejects.toThrow("Unsafe path parameter");
    await expect(client.getExport({ scope: SCOPE, exportName: ".." })).rejects.toThrow("Unsafe path parameter");
    await expect(client.getExport({ scope: SCOPE, exportName: "a\r\nb" })).rejects.toThrow("CRLF");
    await expect(client.getExport({ scope: SCOPE })).rejects.toThrow("exportName");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(keys).toContain(`${endpoint.method} ${endpoint.path}`);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("exports_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "TestExport" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "exports_get");
    if (!tool) {
      throw new Error("exports_get tool missing");
    }
    const result = await tool.handler({ scope: SCOPE, exportName: "TestExport" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ name: "TestExport" }));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/${SCOPE}/providers/Microsoft.CostManagement/exports/TestExport`
    );
  });

  test("query_usage_by_scope handler validates input and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("query_usage_by_scope", { scope: SCOPE });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("query_usage_by_scope", {
      scope: SCOPE,
      body: { type: "Usage", timeframe: "MonthToDate" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("exports_execute handler returns ok for empty bodies", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("exports_execute", { scope: SCOPE, exportName: "TestExport" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("ok");
    expect(calls[0]?.method).toBe("POST");
  });

  test("unknown tools return an error result and listTools is complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});

import { describe, expect, test } from "bun:test";
import { AnalyticsDataClient, ApiError, SDK_ENDPOINTS, createClient } from "../src/client.js";
import { MCP_TOOLS, RunReportInput, createMcpTools, findTool, type McpTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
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
    return queue.shift() ?? jsonResponse({ error: { message: "unexpected call" } }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

const REPORT_SAMPLE = {
  dimensionHeaders: [{ name: "eventName" }],
  metricHeaders: [{ name: "eventCount", type: "TYPE_INTEGER" }],
  rows: [{ dimensionValues: [{ value: "page_view" }], metricValues: [{ value: "42" }] }],
  rowCount: 1,
  kind: "analyticsData#runReport",
  metadata: { currencyCode: "USD", timeZone: "America/New_York" },
};

type ErasedTool = McpTool<Record<string, unknown>, unknown>;

function erase(tool: unknown): ErasedTool {
  return tool as ErasedTool;
}

function resolvedPath(template: string): string {
  return template
    .replace("{name}", "properties/1/audienceExports/2")
    .replace("{parent}", "properties/1")
    .replace("{property}", "properties/1");
}

function toolInput(template: string, method: string): Record<string, unknown> {
  const input: Record<string, unknown> = {};
  if (method !== "GET") input.body = {};
  if (template.includes("{name}")) input.name = "properties/1/audienceExports/2";
  if (template.includes("{parent}")) input.parent = "properties/1";
  if (template.includes("{property}")) input.property = "properties/1";
  return input;
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 10 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(10);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toContain("GET /v1beta/{name}");
    expect(keys).toContain("POST /v1beta/{name}:query");
    expect(keys).toContain("GET /v1beta/{parent}/audienceExports");
    expect(keys).toContain("POST /v1beta/{parent}/audienceExports");
    expect(keys).toContain("POST /v1beta/{property}:batchRunPivotReports");
    expect(keys).toContain("POST /v1beta/{property}:batchRunReports");
    expect(keys).toContain("POST /v1beta/{property}:checkCompatibility");
    expect(keys).toContain("POST /v1beta/{property}:runPivotReport");
    expect(keys).toContain("POST /v1beta/{property}:runRealtimeReport");
    expect(keys).toContain("POST /v1beta/{property}:runReport");
    for (const entry of SDK_ENDPOINTS) {
      expect(entry.operationId.startsWith("analyticsdata.properties.")).toBe(true);
    }
  });

  test("MCP_TOOLS mirrors SDK_ENDPOINTS with strict schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(10);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(findTool("properties_run_report")?.path).toBe("/v1beta/{property}:runReport");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("AnalyticsDataClient", () => {
  test("runReport posts JSON to the property scoped path with query parameters", async () => {
    const mock = makeFetch([jsonResponse(REPORT_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.runReport(
      "properties/1234",
      {
        dimensions: [{ name: "eventName" }],
        metrics: [{ name: "eventCount" }],
        dateRanges: [{ startDate: "7daysAgo", endDate: "today" }],
      },
      { alt: "json", prettyPrint: true }
    );

    expect(result.kind).toBe("analyticsData#runReport");
    expect(result.rows?.[0]?.metricValues?.[0]?.value).toBe("42");
    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("POST");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://analyticsdata.googleapis.com");
    expect(url.pathname).toBe("/v1beta/properties/1234:runReport");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      dimensions: [{ name: "eventName" }],
      metrics: [{ name: "eventCount" }],
      dateRanges: [{ startDate: "7daysAgo", endDate: "today" }],
    });
  });

  test("listAudienceExports maps pagination to pageSize and pageToken", async () => {
    const mock = makeFetch([
      jsonResponse({ audienceExports: [{ name: "properties/1/audienceExports/2" }], nextPageToken: "n" }),
    ]);
    const client = new AnalyticsDataClient({ fetch: mock.fetch, baseUrl: "https://example.test/root" });
    const result = await client.listAudienceExports("properties/1", { pageSize: 25, pageToken: "tok" });

    expect(result.nextPageToken).toBe("n");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/root/v1beta/properties/1/audienceExports");
    expect(url.searchParams.get("pageSize")).toBe("25");
    expect(url.searchParams.get("pageToken")).toBe("tok");
  });

  test("getAudienceExport issues a GET for the audience export resource", async () => {
    const mock = makeFetch([jsonResponse({ name: "properties/1/audienceExports/2", state: "ACTIVE" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getAudienceExport("properties/1/audienceExports/2");

    expect(result.state).toBe("ACTIVE");
    expect(mock.calls[0]?.method).toBe("GET");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/v1beta/properties/1/audienceExports/2");
  });

  test("retries a 429 response honoring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: { message: "rate limited" } }, 429, { "Retry-After": "0" }),
      jsonResponse(REPORT_SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.runReport("properties/1", {});

    expect(result.rowCount).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: { message: "unavailable" } }, 503),
      jsonResponse({ error: { message: "unavailable" } }, 503),
      jsonResponse(REPORT_SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.runReport("properties/1", {});

    expect(result.dimensionHeaders?.[0]?.name).toBe("eventName");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: { message: "not found" } }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.runReport("properties/1", {})).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response contains malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.runReport("properties/1", {})).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a missing path parameter before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(REPORT_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.runReport("", {})).rejects.toThrow("Missing path parameter: property");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects path traversal segments in path parameters", async () => {
    const mock = makeFetch([jsonResponse(REPORT_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getAudienceExport("properties/../secret")).rejects.toThrow("Path traversal segment rejected");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects CRLF sequences in configured header values", async () => {
    const mock = makeFetch([jsonResponse(REPORT_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, headers: { Authorization: "Bearer a\r\nX-Injected: 1" } });

    await expect(client.runReport("properties/1", {})).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("every MCP tool handler validates input and calls its SDK endpoint", async () => {
    for (const entry of MCP_TOOLS) {
      const mock = makeFetch([jsonResponse({ kind: "ok" })]);
      const live = erase(createMcpTools({ fetch: mock.fetch }).find((candidate) => candidate.name === entry.name));
      const parsed = live.inputSchema.safeParse(toolInput(entry.path, entry.method));
      expect(parsed.success).toBe(true);
      if (!parsed.success) continue;
      await live.handler(parsed.data);
      const call = mock.calls[0];
      expect(call).toBeDefined();
      expect(call?.method).toBe(entry.method);
      expect(new URL(call?.url ?? "").pathname).toBe(resolvedPath(entry.path));
    }
  });

  test("runReport tool maps query parameters and forwards the body", async () => {
    const mock = makeFetch([jsonResponse(REPORT_SAMPLE)]);
    const tool = erase(
      createMcpTools({ fetch: mock.fetch }).find((candidate) => candidate.name === "properties_run_report")
    );
    const parsed = tool.inputSchema.safeParse({
      property: "properties/9",
      body: { dimensions: [{ name: "country" }], limit: "5" },
      quotaUser: "worker-1",
      xgafv: "2",
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = (await tool.handler(parsed.data)) as { kind?: string };
    expect(result.kind).toBe("analyticsData#runReport");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta/properties/9:runReport");
    expect(url.searchParams.get("quotaUser")).toBe("worker-1");
    expect(url.searchParams.get("$.xgafv")).toBe("2");
    expect(url.searchParams.get("alt")).toBeNull();
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({ dimensions: [{ name: "country" }], limit: "5" });
  });

  test("MCP schemas reject unknown properties and empty resource names", () => {
    expect(RunReportInput.safeParse({ property: "", body: {} }).success).toBe(false);
    expect(RunReportInput.safeParse({ property: "properties/1", body: {}, extra: 1 }).success).toBe(false);
    expect(RunReportInput.safeParse({ property: "properties/1", body: { limit: 5 } }).success).toBe(false);
    expect(RunReportInput.safeParse({ property: "properties/1", body: {}, prettyPrint: "yes" }).success).toBe(false);
  });
});

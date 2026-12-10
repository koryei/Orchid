import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { DoubleClickSearchClient, DoubleClickSearchError, SDK_ENDPOINTS, buildUrl } from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

/**
 * Stateful mock HTTP transport: records every call and replays a scripted
 * sequence of responses so retry/backoff behaviour can be asserted.
 */
function mockTransport(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

function jsonResponse(status: number, payload: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeClient(
  fetchImpl: typeof globalThis.fetch,
  extra: { maxRetries?: number; baseDelayMs?: number } = {}
): DoubleClickSearchClient {
  return new DoubleClickSearchClient({
    baseUrl: "https://doubleclicksearch.googleapis.com",
    accessToken: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

/** Parses a recorded call URL into its pathname and sorted query entries. */
function inspect(rawUrl: string): { pathname: string; query: Record<string, string> } {
  const url = new URL(rawUrl);
  const query: Record<string, string> = {};
  for (const [key, value] of [...url.searchParams.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    query[key] = value;
  }
  return { pathname: url.pathname, query };
}

const BASE = "https://doubleclicksearch.googleapis.com";

describe("DoubleClickSearchClient", () => {
  test("getConversions issues a bearer-authenticated GET with path and query parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { kind: "doubleclicksearch#conversionList" }));
    const client = makeClient(fetch);
    const result = await client.getConversions({
      agencyId: "11",
      advertiserId: "22",
      engineAccountId: "33",
      startDate: 20240101,
      endDate: 20240131,
      rowCount: 100,
      startRow: 0,
      campaignId: "camp-1",
    });
    expect(result).toEqual({ kind: "doubleclicksearch#conversionList" });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const sent = inspect(calls[0]?.url ?? "");
    expect(sent.pathname).toBe("/doubleclicksearch/v2/agency/11/advertiser/22/engine/33/conversion");
    expect(sent.query).toEqual({
      campaignId: "camp-1",
      endDate: "20240131",
      rowCount: "100",
      startDate: "20240101",
      startRow: "0",
    });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("getConversionsByCustomerId interpolates only the customerId path segment", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { conversion: [] }));
    const client = makeClient(fetch);
    await client.getConversionsByCustomerId({
      customerId: "cust-9",
      startDate: 20240101,
      endDate: 20240102,
      rowCount: 10,
      startRow: 5,
      agencyId: "11",
    });
    const sent = inspect(calls[0]?.url ?? "");
    expect(sent.pathname).toBe("/doubleclicksearch/v2/customer/cust-9/conversion");
    expect(sent.query).toEqual({
      agencyId: "11",
      endDate: "20240102",
      rowCount: "10",
      startDate: "20240101",
      startRow: "5",
    });
  });

  test("insertConversions posts a JSON body mapped from the ConversionList type", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { conversion: [{ conversionId: "c-1" }] }));
    const client = makeClient(fetch);
    const body = {
      conversion: [{ conversionId: "c-1", conversionTimestamp: "1700000000000", type: "TRANSACTION" }],
    };
    const result = await client.insertConversions(body, { prettyPrint: true, dollarXgafv: "1" });
    expect(result.conversion?.[0]?.conversionId).toBe("c-1");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    const sent = inspect(calls[0]?.url ?? "");
    expect(sent.pathname).toBe("/doubleclicksearch/v2/conversion");
    expect(sent.query).toEqual({ "$.xgafv": "1", prettyPrint: "true" });
    expect(JSON.parse(String(calls[0]?.body))).toEqual(body);
  });

  test("updateConversions uses the PUT verb on the same collection path", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { kind: "doubleclicksearch#conversionList" }));
    const client = makeClient(fetch);
    await client.updateConversions({ conversion: [] });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.url).toBe(`${BASE}/doubleclicksearch/v2/conversion`);
  });

  test("updateAvailability posts to the updateAvailability sub-resource", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { availabilities: [{ segmentationId: "seg-1", segmentationType: "FLOODLIGHT" }] })
    );
    const client = makeClient(fetch);
    const result = await client.updateAvailability({
      availabilities: [{ segmentationId: "seg-1", segmentationType: "FLOODLIGHT" }],
    });
    expect(result.availabilities).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(`${BASE}/doubleclicksearch/v2/conversion/updateAvailability`);
  });

  test("requestReport and generateReport post report requests to distinct paths", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(200, { id: "report-1", isReportReady: false })
        : jsonResponse(200, { id: "report-2", isReportReady: true, rowCount: 3 })
    );
    const client = makeClient(fetch);
    const requested = await client.requestReport({ reportType: "keyword", columns: [{ columnName: "keywordText" }] });
    const generated = await client.generateReport({ reportType: "keyword", rowCount: 10 });
    expect(requested.id).toBe("report-1");
    expect(generated.isReportReady).toBe(true);
    expect(calls[0]?.url).toBe(`${BASE}/doubleclicksearch/v2/reports`);
    expect(calls[1]?.url).toBe(`${BASE}/doubleclicksearch/v2/reports/generate`);
    expect(JSON.parse(String(calls[1]?.body))).toEqual({ reportType: "keyword", rowCount: 10 });
  });

  test("getReport polls a report by id", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { id: "report-7", isReportReady: true }));
    const client = makeClient(fetch);
    const report = await client.getReport("report-7");
    expect(report.isReportReady).toBe(true);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(`${BASE}/doubleclicksearch/v2/reports/report-7`);
  });

  test("getReportFile downloads a fragment as UTF-8 text", async () => {
    const { fetch, calls } = mockTransport(
      () => new Response("keyword,clicks\nshoes,42\n", { status: 200, headers: { "Content-Type": "text/csv" } })
    );
    const client = makeClient(fetch);
    const csv = await client.getReportFile("report-7", 0);
    expect(csv).toBe("keyword,clicks\nshoes,42\n");
    expect(calls[0]?.url).toBe(`${BASE}/doubleclicksearch/v2/reports/report-7/files/0`);
    expect(calls[0]?.headers.get("Accept")).toBe("text/csv");
  });

  test("getIdMappingFile and listSavedColumns hit the advertiser-scoped endpoints", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(200, { legacyId: "1", newId: "2" })
        : jsonResponse(200, { kind: "doubleclicksearch#savedColumnList", items: [{ savedColumnName: "S1" }] })
    );
    const client = makeClient(fetch);
    const mapping = await client.getIdMappingFile("11", "22");
    expect(mapping).toEqual({ legacyId: "1", newId: "2" });
    const saved = await client.listSavedColumns("11", "22");
    expect(saved.items?.[0]?.savedColumnName).toBe("S1");
    expect(calls[0]?.url).toBe(`${BASE}/doubleclicksearch/v2/agency/11/advertiser/22/idmapping`);
    expect(calls[1]?.url).toBe(`${BASE}/doubleclicksearch/v2/agency/11/advertiser/22/savedcolumns`);
  });

  test("retries a 503 response honouring Retry-After and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { message: "unavailable" }, { "Retry-After": "0" }) : jsonResponse(200, { id: "r1" })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const report = await client.getReport("r1");
    expect(report.id).toBe("r1");
    expect(calls).toHaveLength(2);
  });

  test("surfaces a DoubleClickSearchError carrying status and parsed body without retrying 404s", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(404, { error: { code: 404, message: "Report not found" } })
    );
    const client = makeClient(fetch, { maxRetries: 3 });
    const err = await client.getReport("missing").catch((e: unknown) => e);
    expect(err instanceof DoubleClickSearchError).toBe(true);
    const apiError = err as DoubleClickSearchError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { error: { message: string } }).error.message).toBe("Report not found");
    expect(calls).toHaveLength(1);
  });

  test("refreshes the bearer token through getAccessToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new DoubleClickSearchClient({
      fetch,
      maxRetries: 0,
      getAccessToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.getReport("r1");
    await client.getReport("r2");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("falls back to the API key header when no OAuth token is configured", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = new DoubleClickSearchClient({ fetch, apiKey: "key-123", maxRetries: 0 });
    await client.getReport("r1");
    expect(calls[0]?.headers.get("X-Goog-Api-Key")).toBe("key-123");
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and drops undefined query values", () => {
    const url = buildUrl(BASE, "/reports/{reportId}/files/{reportFragment}", { reportId: "r 1", reportFragment: 2 }, {
      alt: "json",
      fields: undefined,
    });
    expect(url).toBe(`${BASE}/reports/r%201/files/2?alt=json`);
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl(BASE, "/reports/{reportId}", { reportId: "../admin" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/reports")).toThrow();
  });

  test("rejects header injection through query values", () => {
    const url = buildUrl(BASE, "/reports", undefined, { fields: "a\r\nX-Injected: 1" });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema, handler and description", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    const sdkKeys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...sdkKeys].sort()).toEqual([...mcpKeys].sort());
  });

  test("conversion_get handler reaches the SDK client with validated arguments", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { conversion: [{ conversionId: "c-1" }] }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "conversion_get",
      {
        agencyId: "11",
        advertiserId: "22",
        engineAccountId: "33",
        startDate: 20240101,
        endDate: 20240131,
        rowCount: 50,
        startRow: 0,
      },
      client
    );
    expect(result).toEqual({ conversion: [{ conversionId: "c-1" }] });
    const sent = inspect(calls[0]?.url ?? "");
    expect(sent.pathname).toBe("/doubleclicksearch/v2/agency/11/advertiser/22/engine/33/conversion");
    expect(sent.query).toEqual({
      endDate: "20240131",
      rowCount: "50",
      startDate: "20240101",
      startRow: "0",
    });
  });

  test("reports_request handler validates and forwards the report body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { id: "report-1" }));
    const client = makeClient(fetch);
    const body = { reportType: "keyword", columns: [{ columnName: "keywordText" }], maxRowsPerFile: 1000000 };
    const result = await callMcpTool("reports_request", { body }, client);
    expect(result).toEqual({ id: "report-1" });
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(String(calls[0]?.body))).toEqual(body);
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("reports_get");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ reportId: "r1", extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ reportId: "r1" }).success).toBe(true);
  });

  test("rejects path traversal inside identifier arguments", () => {
    const tool = MCP_TOOLS_BY_NAME.get("reports_get");
    expect(tool?.inputSchema.safeParse({ reportId: "../etc/passwd" }).success).toBe(false);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });

  test("reports_get_file handler passes both path parameters", async () => {
    const { fetch, calls } = mockTransport(() => new Response("a,b\n", { status: 200 }));
    const client = makeClient(fetch);
    const text = await callMcpTool("reports_get_file", { reportId: "report-1", reportFragment: 3 }, client);
    expect(text).toBe("a,b\n");
    expect(calls[0]?.url).toBe(`${BASE}/doubleclicksearch/v2/reports/report-1/files/3`);
  });
});

describe("package wiring", () => {
  test("SDK_ENDPOINTS is deduplicated and fully formed", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/")).toBe(true);
      expect(["GET", "POST", "PUT", "PATCH", "DELETE"]).toContain(ep.method);
    }
  });

  test("package name resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(here.endsWith(path.join("packages", "apisguru-apis-googleapis.com-doubleclicksearch-v2-openapi", "test"))).toBe(
      true
    );
  });
});

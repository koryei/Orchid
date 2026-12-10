import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type ValueRange,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

/** Decoded path of a recorded call (percent-escapes such as `:` resolved). */
function pathOf(call: Recorded | undefined): string {
  return decodeURIComponent(new URL(call?.url ?? "").pathname);
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(17);
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /v4/spreadsheets",
      "GET /v4/spreadsheets/{spreadsheetId}",
      "GET /v4/spreadsheets/{spreadsheetId}/developerMetadata/{metadataId}",
      "POST /v4/spreadsheets/{spreadsheetId}/developerMetadata:search",
      "POST /v4/spreadsheets/{spreadsheetId}/sheets/{sheetId}:copyTo",
      "GET /v4/spreadsheets/{spreadsheetId}/values/{range}",
      "PUT /v4/spreadsheets/{spreadsheetId}/values/{range}",
      "POST /v4/spreadsheets/{spreadsheetId}/values/{range}:append",
      "POST /v4/spreadsheets/{spreadsheetId}/values/{range}:clear",
      "POST /v4/spreadsheets/{spreadsheetId}/values:batchClear",
      "POST /v4/spreadsheets/{spreadsheetId}/values:batchClearByDataFilter",
      "GET /v4/spreadsheets/{spreadsheetId}/values:batchGet",
      "POST /v4/spreadsheets/{spreadsheetId}/values:batchGetByDataFilter",
      "POST /v4/spreadsheets/{spreadsheetId}/values:batchUpdate",
      "POST /v4/spreadsheets/{spreadsheetId}/values:batchUpdateByDataFilter",
      "POST /v4/spreadsheets/{spreadsheetId}:batchUpdate",
      "POST /v4/spreadsheets/{spreadsheetId}:getByDataFilter",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.startsWith("sheets."))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("createSpreadsheet posts a JSON body to the collection path", async () => {
    const payload = { spreadsheetId: "abc123", properties: { title: "Budget" } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const created = await client.createSpreadsheet({ properties: { title: "Budget" } });
    expect(created).toEqual(payload);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://sheets.googleapis.com/v4/spreadsheets");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { title: "Budget" } });
  });

  test("getSpreadsheet encodes the path id and joins ranges with a comma", async () => {
    const { fetch, calls } = mockFetch(() => json({ spreadsheetId: "a b/c" }));
    const client = createClient({ fetch });
    await client.getSpreadsheet("a b/c", {
      includeGridData: true,
      ranges: ["Sheet1!A1:B2", "Sheet2!A1:C3"],
      prettyPrint: false,
      key: "api-key",
      xgafv: "2",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.pathname).toBe("/v4/spreadsheets/a%20b%2Fc");
    expect(url.searchParams.get("includeGridData")).toBe("true");
    expect(url.searchParams.get("ranges")).toBe("Sheet1!A1:B2,Sheet2!A1:C3");
    expect(url.searchParams.get("prettyPrint")).toBe("false");
    expect(url.searchParams.get("key")).toBe("api-key");
    expect(url.searchParams.get("$.xgafv")).toBe("2");
  });

  test("getDeveloperMetadata interpolates numeric path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ metadataId: 42 }));
    const client = new OrchidClient({ fetch });
    const metadata = await client.getDeveloperMetadata("sheet-1", 42);
    expect(metadata.metadataId).toBe(42);
    expect(pathOf(calls[0])).toBe("/v4/spreadsheets/sheet-1/developerMetadata/42");
  });

  test("searchDeveloperMetadata posts filters to the custom-method path", async () => {
    const { fetch, calls } = mockFetch(() => json({ matchedDeveloperMetadata: [] }));
    const client = new OrchidClient({ fetch });
    await client.searchDeveloperMetadata("sheet-1", { dataFilters: [{ a1Range: "A1:B2" }] });
    expect(calls[0]?.method).toBe("POST");
    expect(pathOf(calls[0])).toBe("/v4/spreadsheets/sheet-1/developerMetadata:search");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ dataFilters: [{ a1Range: "A1:B2" }] });
  });

  test("copySheetTo targets the sheet copy endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json({ sheetId: 7, title: "Copy" }));
    const client = new OrchidClient({ fetch });
    const props = await client.copySheetTo("src-id", 7, { destinationSpreadsheetId: "dst-id" });
    expect(props.title).toBe("Copy");
    expect(pathOf(calls[0])).toBe("/v4/spreadsheets/src-id/sheets/7:copyTo");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ destinationSpreadsheetId: "dst-id" });
  });

  test("getValues forwards render options", async () => {
    const payload: ValueRange = { range: "Sheet1!A1:B2", majorDimension: "ROWS", values: [[1, "two"]] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const values = await client.getValues("id-1", "Sheet1!A1:B2", {
      majorDimension: "ROWS",
      valueRenderOption: "UNFORMATTED_VALUE",
      dateTimeRenderOption: "FORMATTED_STRING",
    });
    expect(values).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(pathOf(calls[0])).toBe("/v4/spreadsheets/id-1/values/Sheet1!A1:B2");
    expect(url.searchParams.get("majorDimension")).toBe("ROWS");
    expect(url.searchParams.get("valueRenderOption")).toBe("UNFORMATTED_VALUE");
    expect(url.searchParams.get("dateTimeRenderOption")).toBe("FORMATTED_STRING");
  });

  test("updateValues uses PUT with a ValueRange body", async () => {
    const { fetch, calls } = mockFetch(() => json({ updatedCells: 2 }));
    const client = new OrchidClient({ fetch });
    const result = await client.updateValues(
      "id-1",
      "Sheet1!A1:B1",
      { range: "Sheet1!A1:B1", values: [["x", "y"]] },
      { valueInputOption: "USER_ENTERED", includeValuesInResponse: true }
    );
    expect(result.updatedCells).toBe(2);
    expect(calls[0]?.method).toBe("PUT");
    const url = new URL(calls[0]?.url ?? "");
    expect(pathOf(calls[0])).toBe("/v4/spreadsheets/id-1/values/Sheet1!A1:B1");
    expect(url.searchParams.get("valueInputOption")).toBe("USER_ENTERED");
    expect(url.searchParams.get("includeValuesInResponse")).toBe("true");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ range: "Sheet1!A1:B1", values: [["x", "y"]] });
  });

  test("appendValues forwards insertDataOption", async () => {
    const { fetch, calls } = mockFetch(() => json({ tableRange: "Sheet1!A1:B2" }));
    const client = new OrchidClient({ fetch });
    await client.appendValues("id-1", "Sheet1!A1", { values: [[1]] }, { insertDataOption: "INSERT_ROWS" });
    const url = new URL(calls[0]?.url ?? "");
    expect(pathOf(calls[0])).toBe("/v4/spreadsheets/id-1/values/Sheet1!A1:append");
    expect(url.searchParams.get("insertDataOption")).toBe("INSERT_ROWS");
  });

  test("clearValues posts to the clear custom method", async () => {
    const { fetch, calls } = mockFetch(() => json({ clearedRange: "Sheet1!A1:B2" }));
    const client = new OrchidClient({ fetch });
    const cleared = await client.clearValues("id-1", "Sheet1!A1:B2", {});
    expect(cleared.clearedRange).toBe("Sheet1!A1:B2");
    expect(pathOf(calls[0])).toBe("/v4/spreadsheets/id-1/values/Sheet1!A1:B2:clear");
  });

  test("batch operations use their custom method paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ spreadsheetId: "id-1" }));
    const client = new OrchidClient({ fetch });
    await client.batchClearValues("id-1", { ranges: ["A1:B2"] });
    await client.batchClearValuesByDataFilter("id-1", { dataFilters: [] });
    await client.batchGetValues("id-1", { ranges: ["A1", "B1"] });
    await client.batchGetValuesByDataFilter("id-1", { dataFilters: [] });
    await client.batchUpdateValues("id-1", { data: [] });
    await client.batchUpdateValuesByDataFilter("id-1", { data: [] });
    await client.batchUpdateSpreadsheet("id-1", { requests: [] });
    await client.getSpreadsheetByDataFilter("id-1", { dataFilters: [] });
    const paths = calls.map((call) => `${call.method} ${pathOf(call)}`);
    expect(paths).toEqual([
      "POST /v4/spreadsheets/id-1/values:batchClear",
      "POST /v4/spreadsheets/id-1/values:batchClearByDataFilter",
      "GET /v4/spreadsheets/id-1/values:batchGet",
      "POST /v4/spreadsheets/id-1/values:batchGetByDataFilter",
      "POST /v4/spreadsheets/id-1/values:batchUpdate",
      "POST /v4/spreadsheets/id-1/values:batchUpdateByDataFilter",
      "POST /v4/spreadsheets/id-1:batchUpdate",
      "POST /v4/spreadsheets/id-1:getByDataFilter",
    ]);
    expect(new URL(calls[2]?.url ?? "").searchParams.get("ranges")).toBe("A1,B1");
  });

  test("omits undefined and empty query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.getValues("id-1", "A1");
    const url = new URL(calls[0]?.url ?? "");
    expect([...url.searchParams.keys()]).toEqual([]);
  });

  test("honours a custom baseUrl with a trailing slash", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.getDeveloperMetadata("id-1", 1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(pathOf(calls[0])).toBe("/api/v4/spreadsheets/id-1/developerMetadata/1");
  });

  test("retries 429 responses honouring Retry-After", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { message: "rate limited" } }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getSpreadsheet("id-1")).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 503, message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getSpreadsheet("id-1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: 503, message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 404, message: "missing" } }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getSpreadsheet("nope")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getSpreadsheet("id-1")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via a caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getSpreadsheet("id-1", {}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v4/spreadsheets")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.getSpreadsheet("id-1")).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_values handler executes the SDK call and forwards parameters", async () => {
    const payload = { range: "Sheet1!A1:B2", values: [[1, 2]] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_values");
    if (!tool) {
      throw new Error("get_values tool missing");
    }
    const result = await tool.handler({ spreadsheetId: "id-1", range: "Sheet1!A1:B2", majorDimension: "ROWS" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
    const url = new URL(calls[0]?.url ?? "");
    expect(pathOf(calls[0])).toBe("/v4/spreadsheets/id-1/values/Sheet1!A1:B2");
    expect(url.searchParams.get("majorDimension")).toBe("ROWS");
  });

  test("update_values handler validates input and sends the body", async () => {
    const { fetch, calls } = mockFetch(() => json({ updatedCells: 1 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("update_values", {
      spreadsheetId: "id-1",
      range: "A1",
      body: { values: "nope" },
    });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("update_values", {
      spreadsheetId: "id-1",
      range: "A1",
      body: { values: [["hello"]] },
      valueInputOption: "RAW",
    });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ values: [["hello"]] });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("valueInputOption")).toBe("RAW");
  });

  test("get_spreadsheet handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: 500, message: "boom" } }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("get_spreadsheet", { spreadsheetId: "id-1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("every tool handler dispatches to its OpenAPI endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const inputs: Record<string, unknown> = {
      create_spreadsheet: {},
      get_spreadsheet: { spreadsheetId: "id-1" },
      get_developer_metadata: { spreadsheetId: "id-1", metadataId: 1 },
      search_developer_metadata: { spreadsheetId: "id-1" },
      copy_sheet_to: { spreadsheetId: "id-1", sheetId: 1 },
      get_values: { spreadsheetId: "id-1", range: "A1" },
      update_values: { spreadsheetId: "id-1", range: "A1" },
      append_values: { spreadsheetId: "id-1", range: "A1" },
      clear_values: { spreadsheetId: "id-1", range: "A1" },
      batch_clear_values: { spreadsheetId: "id-1" },
      batch_clear_values_by_data_filter: { spreadsheetId: "id-1" },
      batch_get_values: { spreadsheetId: "id-1" },
      batch_get_values_by_data_filter: { spreadsheetId: "id-1" },
      batch_update_values: { spreadsheetId: "id-1" },
      batch_update_values_by_data_filter: { spreadsheetId: "id-1" },
      batch_update_spreadsheet: { spreadsheetId: "id-1" },
      get_spreadsheet_by_data_filter: { spreadsheetId: "id-1" },
    };
    for (const tool of server.tools) {
      const result = await server.callTool(tool.name, inputs[tool.name]);
      expect(result.isError).toBeUndefined();
    }
    expect(calls).toHaveLength(17);
    const seen = calls.map(
      (call) => `${call.method} ${pathOf(call).replace(/\/id-1(?=[/:]|$)/g, "/{spreadsheetId}")}`
    );
    expect(seen).toContain("POST /v4/spreadsheets");
    expect(seen).toContain("GET /v4/spreadsheets/{spreadsheetId}");
    expect(seen).toContain("POST /v4/spreadsheets/{spreadsheetId}:batchUpdate");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(17);
  });
});

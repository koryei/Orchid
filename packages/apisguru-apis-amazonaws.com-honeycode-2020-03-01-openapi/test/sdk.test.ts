import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  HoneycodeApiError,
  HoneycodeClient,
  OPERATION_IDS,
  PATHS,
  SDK_ENDPOINTS,
  createClient,
  fillPath,
  resolveSameOrigin,
  type JsonObject,
} from "../src/client";
import { MCP_TOOLS, callTool, findTool, listTools } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (call: RecordedCall) => Response | Promise<Response>;

function mockFetch(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const call: RecordedCall = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(call);
    return responder(call);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function callAt(calls: RecordedCall[], index: number): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}

function jsonResponse(body: JsonObject, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const BASE = "https://honeycode.us-east-1.amazonaws.com";
const WORKBOOK = "11111111-2222-3333-4444-555555555555";
const TABLE = "66666666-7777-8888-9999-aaaaaaaaaaaa";
const APP = "bbbbbbbb-cccc-dddd-eeee-ffffffffffff";
const SCREEN = "12345678-1234-1234-1234-123456789012";
const AUTOMATION = "abcdefab-cdef-cdef-cdef-abcdefabcdef";
const ROW = `row:${TABLE}/${WORKBOOK}`;
const ARN = "arn:aws:honeycode:us-east-1:123456789012:workbook:abc";
const JOB = "import-job-1";

describe("HoneycodeClient", () => {
  test("defaults to the us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl(fillPath(PATHS.listTables, { workbookId: WORKBOOK }))).toBe(
      `${BASE}/workbooks/${WORKBOOK}/tables`
    );
    expect(new HoneycodeClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://honeycode.eu-west-1.amazonaws.com/"
    );
    expect(createClient().operationPath("GetScreenData")).toBe("/screendata");
  });

  test("batchCreateTableRows POSTs rows with path parameters and an idempotency token", async () => {
    const { fetch, calls } = mockFetch(() =>
      jsonResponse({ workbookCursor: 7, createdRows: { a: ROW } })
    );
    const client = new HoneycodeClient({ fetch });

    const res = await client.batchCreateTableRows({
      workbookId: WORKBOOK,
      tableId: TABLE,
      rowsToCreate: [{ batchItemId: "a", cellsToCreate: { col1: { fact: "hello" } } }],
      clientRequestToken: "t".repeat(32),
    });

    expect(res.workbookCursor).toBe(7);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/workbooks/${WORKBOOK}/tables/${TABLE}/rows/batchcreate`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.rowsToCreate).toEqual([
      { batchItemId: "a", cellsToCreate: { col1: { fact: "hello" } } },
    ]);
    expect(sent.clientRequestToken).toBe("t".repeat(32));
  });

  test("batchDeleteTableRows and batchUpdateTableRows send their request bodies", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ workbookCursor: 3 }));
    const client = new HoneycodeClient({ fetch });

    await client.batchDeleteTableRows({ workbookId: WORKBOOK, tableId: TABLE, rowIds: [ROW] });
    await client.batchUpdateTableRows({
      workbookId: WORKBOOK,
      tableId: TABLE,
      rowsToUpdate: [{ rowId: ROW, cellsToUpdate: { col1: { fact: "x" } } }],
    });

    expect(callAt(calls, 0).url).toBe(
      `${BASE}/workbooks/${WORKBOOK}/tables/${TABLE}/rows/batchdelete`
    );
    expect((JSON.parse(callAt(calls, 0).body ?? "{}") as JsonObject).rowIds).toEqual([ROW]);
    expect(callAt(calls, 1).url).toBe(
      `${BASE}/workbooks/${WORKBOOK}/tables/${TABLE}/rows/batchupdate`
    );
    const updated = JSON.parse(callAt(calls, 1).body ?? "{}") as JsonObject;
    expect(updated.rowsToUpdate).toEqual([
      { rowId: ROW, cellsToUpdate: { col1: { fact: "x" } } },
    ]);
  });

  test("batchUpsertTableRows and queryTableRows send filter formulas", async () => {
    const { fetch, calls } = mockFetch(() =>
      jsonResponse({ workbookCursor: 9, rows: {}, columnIds: [] })
    );
    const client = new HoneycodeClient({ fetch });

    await client.batchUpsertTableRows({
      workbookId: WORKBOOK,
      tableId: TABLE,
      rowsToUpsert: [
        { batchItemId: "b", filter: { formula: "=FindRow()" }, cellsToUpdate: { c: { fact: "v" } } },
      ],
    });
    await client.queryTableRows({
      workbookId: WORKBOOK,
      tableId: TABLE,
      filterFormula: { formula: "=Filter(A,\"x\")", contextRowId: ROW },
      maxResults: 10,
    });

    expect(callAt(calls, 0).url).toBe(
      `${BASE}/workbooks/${WORKBOOK}/tables/${TABLE}/rows/batchupsert`
    );
    const queryCall = callAt(calls, 1);
    expect(queryCall.url).toBe(
      `${BASE}/workbooks/${WORKBOOK}/tables/${TABLE}/rows/query?maxResults=10`
    );
    const queryBody = JSON.parse(queryCall.body ?? "{}") as JsonObject;
    expect(queryBody.filterFormula).toEqual({ formula: "=Filter(A,\"x\")", contextRowId: ROW });
    expect(queryBody.maxResults).toBe(10);
  });

  test("describeTableDataImportJob interpolates every path parameter", async () => {
    const { fetch, calls } = mockFetch(() =>
      jsonResponse({ jobStatus: "COMPLETED", message: "done", jobMetadata: {} })
    );
    const client = new HoneycodeClient({ fetch });

    const res = await client.describeTableDataImportJob({
      workbookId: WORKBOOK,
      tableId: TABLE,
      jobId: JOB,
    });

    expect(res.jobStatus).toBe("COMPLETED");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/workbooks/${WORKBOOK}/tables/${TABLE}/import/${JOB}`);
    expect(call.body).toBeUndefined();
  });

  test("getScreenData and invokeScreenAutomation post their payloads", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ workbookCursor: 1, results: {} }));
    const client = new HoneycodeClient({ fetch });

    await client.getScreenData({
      workbookId: WORKBOOK,
      appId: APP,
      screenId: SCREEN,
      variables: { name: { rawValue: "Ada" } },
      maxResults: 5,
    });
    await client.invokeScreenAutomation({
      workbookId: WORKBOOK,
      appId: APP,
      screenId: SCREEN,
      automationId: AUTOMATION,
      rowId: ROW,
    });

    const screenCall = callAt(calls, 0);
    expect(screenCall.url).toBe(`${BASE}/screendata`);
    expect(screenCall.method).toBe("POST");
    const screenBody = JSON.parse(screenCall.body ?? "{}") as JsonObject;
    expect(screenBody.variables).toEqual({ name: { rawValue: "Ada" } });
    expect(screenBody.maxResults).toBe(5);

    const automationCall = callAt(calls, 1);
    expect(automationCall.url).toBe(
      `${BASE}/workbooks/${WORKBOOK}/apps/${APP}/screens/${SCREEN}/automations/${AUTOMATION}`
    );
    expect((JSON.parse(automationCall.body ?? "{}") as JsonObject).rowId).toBe(ROW);
  });

  test("listTableColumns, listTableRows and listTables serialize pagination", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ workbookCursor: 2, tables: [] }));
    const client = new HoneycodeClient({ fetch });

    await client.listTableColumns({ workbookId: WORKBOOK, tableId: TABLE, nextToken: "n1" });
    await client.listTableRows({
      workbookId: WORKBOOK,
      tableId: TABLE,
      rowIds: [ROW],
      maxResults: 4,
      nextToken: "n2",
    });
    await client.listTables({ workbookId: WORKBOOK, maxResults: 6 });

    expect(callAt(calls, 0).url).toBe(
      `${BASE}/workbooks/${WORKBOOK}/tables/${TABLE}/columns?nextToken=n1`
    );
    expect(callAt(calls, 0).method).toBe("GET");
    const rowsCall = callAt(calls, 1);
    expect(rowsCall.url).toBe(
      `${BASE}/workbooks/${WORKBOOK}/tables/${TABLE}/rows/list?maxResults=4&nextToken=n2`
    );
    expect(rowsCall.method).toBe("POST");
    expect((JSON.parse(rowsCall.body ?? "{}") as JsonObject).rowIds).toEqual([ROW]);
    expect(callAt(calls, 2).url).toBe(`${BASE}/workbooks/${WORKBOOK}/tables?maxResults=6`);
  });

  test("tagging operations address the encoded resource ARN", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ tags: { team: "core" } }));
    const client = new HoneycodeClient({ fetch });

    await client.listTagsForResource({ resourceArn: ARN });
    await client.tagResource({ resourceArn: ARN, tags: { team: "core" } });
    await client.untagResource({ resourceArn: ARN, tagKeys: ["team", "owner"] });

    const encoded = encodeURIComponent(ARN);
    expect(callAt(calls, 0).url).toBe(`${BASE}/tags/${encoded}`);
    expect(callAt(calls, 0).method).toBe("GET");
    expect(callAt(calls, 1).url).toBe(`${BASE}/tags/${encoded}`);
    expect(callAt(calls, 1).method).toBe("POST");
    expect((JSON.parse(callAt(calls, 1).body ?? "{}") as JsonObject).tags).toEqual({
      team: "core",
    });
    const untagCall = callAt(calls, 2);
    expect(untagCall.method).toBe("DELETE");
    const untagUrl = new URL(untagCall.url);
    expect(untagUrl.pathname).toBe(`/tags/${encoded}`);
    expect(untagUrl.searchParams.getAll("tagKeys")).toEqual(["team", "owner"]);
    expect(untagUrl.hash).toBe("#tagKeys");
  });

  test("startTableDataImportJob posts the import request", async () => {
    const { fetch, calls } = mockFetch(() =>
      jsonResponse({ jobId: JOB, jobStatus: "SUBMITTED" })
    );
    const client = new HoneycodeClient({ fetch });

    const res = await client.startTableDataImportJob({
      workbookId: WORKBOOK,
      tableId: TABLE,
      dataSource: { dataSourceConfig: { dataSourceUrl: "https://example.com/data.csv" } },
      dataFormat: "DELIMITED_TEXT",
      importOptions: { delimitedTextOptions: { delimiter: "," } },
      clientRequestToken: "c".repeat(32),
    });

    expect(res.jobId).toBe(JOB);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/workbooks/${WORKBOOK}/tables/${TABLE}/import`);
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.dataFormat).toBe("DELIMITED_TEXT");
    expect(sent.clientRequestToken).toBe("c".repeat(32));
  });

  test("retries a 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return jsonResponse({ tables: [] });
    });
    const client = new HoneycodeClient({ fetch, maxRetries: 2 });

    await client.listTables({ workbookId: WORKBOOK });

    expect(calls).toHaveLength(2);
  });

  test("throws HoneycodeApiError with the parsed body on a 480 error response", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ message: "denied" }, 480));
    const client = new HoneycodeClient({ fetch });

    let caught: unknown;
    try {
      await client.listTables({ workbookId: WORKBOOK });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(HoneycodeApiError);
    const apiError = caught as HoneycodeApiError;
    expect(apiError.status).toBe(480);
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new HoneycodeClient({ fetch, maxRetries: 1 });

    await expect(client.listTables({ workbookId: WORKBOOK })).rejects.toBeInstanceOf(
      HoneycodeApiError
    );
    expect(calls).toHaveLength(2);
  });

  test("aborts a request that exceeds the timeout", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new HoneycodeClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.listTables({ workbookId: WORKBOOK })).rejects.toThrow();
  });

  test("refuses CRLF header injection, missing path parameters and foreign origins", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ tables: [] }));
    const client = new HoneycodeClient({ fetch });

    await client.listTables({ workbookId: "a\r\nX-Evil: 1" });
    const injected = new URL(callAt(calls, 0).url);
    expect(injected.pathname).not.toContain("\r");
    expect(injected.pathname).not.toContain("\n");
    expect(calls).toHaveLength(1);

    expect(() =>
      client.listTables({ workbookId: WORKBOOK }, { headers: { "X-Test": "a\r\nb" } })
    ).toThrow(/CRLF/);
    expect(() => fillPath("/workbooks/{workbookId}", {})).toThrow(/Missing required path/);
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/screendata")).toBe(`${BASE}/screendata`);
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    expect(SDK_ENDPOINTS).toHaveLength(OPERATION_IDS.length);
    for (const endpoint of SDK_ENDPOINTS) {
      const filled = endpoint.path.replace(/\{[^}]+\}/g, WORKBOOK);
      const url = new URL(client.buildUrl(filled));
      expect(url.origin).toBe(BASE);
      expect(OPERATION_IDS).toContain(endpoint.operationId as (typeof OPERATION_IDS)[number]);
    }
  });
});

describe("MCP_TOOLS", () => {
  test("covers exactly the SDK endpoint surface with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    const toolKeys = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));
    expect(toolKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
    }
  });

  test("listTools exposes name, description and input schema", () => {
    const listed = listTools();
    expect(listed).toHaveLength(MCP_TOOLS.length);
    for (const entry of listed) {
      expect(entry.name.length).toBeGreaterThan(0);
      expect(entry.description.length).toBeGreaterThan(0);
      expect(typeof entry.inputSchema.safeParse).toBe("function");
    }
  });

  test("input schemas reject invalid payloads", () => {
    const create = findTool("BatchCreateTableRows");
    expect(create).toBeDefined();
    expect(create?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      create?.inputSchema.safeParse({
        workbookId: "not-a-uuid",
        tableId: TABLE,
        rowsToCreate: [],
      }).success
    ).toBe(false);
    expect(
      create?.inputSchema.safeParse({
        workbookId: WORKBOOK,
        tableId: TABLE,
        rowsToCreate: [{ batchItemId: "a", cellsToCreate: { c: { fact: "v" } } }],
      }).success
    ).toBe(true);
    const tag = findTool("TagResource");
    expect(tag?.inputSchema.safeParse({ resourceArn: "nope", tags: {} }).success).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ tables: [{ tableId: TABLE }] }));
    const client = new HoneycodeClient({ fetch });

    const res = await callTool("ListTables", { workbookId: WORKBOOK }, client);

    expect((res as JsonObject).tables).toEqual([{ tableId: TABLE }]);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/workbooks/${WORKBOOK}/tables`);
    expect(call.method).toBe("GET");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const client = new HoneycodeClient({ fetch });

    await expect(callTool("GetScreenData", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});

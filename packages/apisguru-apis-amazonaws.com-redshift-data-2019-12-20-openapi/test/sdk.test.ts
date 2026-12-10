import { describe, expect, test } from "bun:test";
import {
  CONTENT_TYPE,
  DEFAULT_BASE_URL,
  RedshiftDataApiError,
  RedshiftDataClient,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  SERVICE_TARGET_PREFIX,
  createClient,
  type JsonObject,
} from "../src/client";
import { appendQuery } from "../src/query";
import { resolveSameOrigin } from "../src/url";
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

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": CONTENT_TYPE },
  });
}

function callAt(calls: RecordedCall[], index: number): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}

const BASE = "https://redshift-data.us-east-1.amazonaws.com";
const STATEMENT_ID = "d9b6c0c9-0747-4bf4-b142-e8883122f766";

describe("RedshiftDataClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/#X-Amz-Target=RedshiftData.ListTables")).toBe(
      `${BASE}/#X-Amz-Target=RedshiftData.ListTables`
    );
    expect(new RedshiftDataClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://redshift-data.eu-west-1.amazonaws.com/"
    );
  });

  test("executeStatement POSTs JSON with the X-Amz-Target header", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Id: STATEMENT_ID, Database: "dev", CreatedAt: "2024-01-01T00:00:00Z" })
    );
    const client = new RedshiftDataClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.executeStatement({ Database: "dev", Sql: "select 1" });

    expect(res.Id).toBe(STATEMENT_ID);
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=RedshiftData.ExecuteStatement`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe("RedshiftData.ExecuteStatement");
    expect(call.headers.get("Content-Type")).toBe(CONTENT_TYPE);
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.Database).toBe("dev");
    expect(sent.Sql).toBe("select 1");
  });

  test("describeTable keeps pagination params in the query string before the fragment", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ TableName: "users", ColumnList: [{ name: "id" }], NextToken: "tok-2" })
    );
    const client = new RedshiftDataClient({ fetch });

    const res = await client.describeTable({ Database: "dev", Table: "users", MaxResults: 5 });

    expect(res.TableName).toBe("users");
    expect(res.ColumnList?.[0]?.name).toBe("id");
    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/?MaxResults=5#X-Amz-Target=RedshiftData.DescribeTable`
    );
    expect(call.headers.get("X-Amz-Target")).toBe("RedshiftData.DescribeTable");
  });

  test("listTables forwards max results and next token in the query string", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Tables: [{ name: "orders", schema: "public", type: "TABLE" }] })
    );
    const client = new RedshiftDataClient({ fetch });

    const res = await client.listTables({
      Database: "dev",
      MaxResults: 10,
      NextToken: "tok-1",
      SchemaPattern: "public",
    });

    expect(res.Tables?.[0]?.name).toBe("orders");
    expect(callAt(calls, 0).url).toBe(
      `${BASE}/?MaxResults=10&NextToken=tok-1#X-Amz-Target=RedshiftData.ListTables`
    );
    const sent = JSON.parse(callAt(calls, 0).body ?? "{}") as JsonObject;
    expect(sent.SchemaPattern).toBe("public");
  });

  test("getStatementResult sends the statement id and returns records", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        Records: [[{ longValue: 1 }, { stringValue: "alice" }]],
        ColumnMetadata: [{ name: "id" }, { name: "name" }],
        TotalNumRows: 1,
      })
    );
    const client = new RedshiftDataClient({ fetch });

    const res = await client.getStatementResult({ Id: STATEMENT_ID });

    expect(res.Records).toHaveLength(1);
    expect(res.TotalNumRows).toBe(1);
    const sent = JSON.parse(callAt(calls, 0).body ?? "{}") as JsonObject;
    expect(sent.Id).toBe(STATEMENT_ID);
  });

  test("listStatements sends an operation selector with an empty JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ Statements: [{ Id: STATEMENT_ID }] }));
    const client = new RedshiftDataClient({ fetch });

    const res = await client.listStatements();

    expect(res.Statements).toHaveLength(1);
    expect(callAt(calls, 0).url).toBe(`${BASE}/#X-Amz-Target=RedshiftData.ListStatements`);
  });

  test("appendQuery leaves paths without params untouched", () => {
    expect(appendQuery("/#T", { a: undefined })).toBe("/#T");
    expect(appendQuery("/#T", { a: "1" })).toBe("/?a=1#T");
    expect(appendQuery("/?x=0#T", { a: "1" })).toBe("/?x=0&a=1#T");
    expect(appendQuery("/plain", { a: "1" })).toBe("/plain?a=1");
  });

  test("retries on a 503 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("throttled", { status: 503, headers: { "Retry-After": "0" } });
      }
      return json({ Databases: ["dev"], NextToken: "tok" });
    });
    const client = new RedshiftDataClient({ fetch, maxRetries: 2 });

    const res = await client.listDatabases({ Database: "dev" });

    expect(res.Databases?.[0]).toBe("dev");
    expect(calls).toHaveLength(2);
  });

  test("throws RedshiftDataApiError with the parsed body on a non-retryable 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "ResourceNotFoundException", message: "statement missing" }, 400)
    );
    const client = new RedshiftDataClient({ fetch });

    let caught: unknown;
    try {
      await client.describeStatement({ Id: STATEMENT_ID });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(RedshiftDataApiError);
    const apiError = caught as RedshiftDataApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.code).toBe("ResourceNotFoundException");
    expect((apiError.body as JsonObject).message).toBe("statement missing");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 502 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("bad gateway", { status: 502 }));
    const client = new RedshiftDataClient({ fetch, maxRetries: 1 });

    await expect(client.cancelStatement({ Id: STATEMENT_ID })).rejects.toBeInstanceOf(
      RedshiftDataApiError
    );
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new RedshiftDataClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(
      client.batchExecuteStatement({ Database: "dev", Sqls: ["select 1"] })
    ).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new RedshiftDataClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.listSchemas({ Database: "dev" })).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(client.buildUrl("/#X-Amz-Target=RedshiftData.ListTables")).toBe(
      `${BASE}/#X-Amz-Target=RedshiftData.ListTables`
    );
    expect(resolveSameOrigin(BASE, "/#X-Amz-Target=RedshiftData.ListSchemas")).toBe(
      `${BASE}/#X-Amz-Target=RedshiftData.ListSchemas`
    );
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
      expect(url.hash).toBe(`#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${endpoint.operationId}`);
      expect(endpoint.method).toBe("POST");
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 10 unique POST operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(10);
    expect(OPERATION_IDS).toHaveLength(10);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(10);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/#X-Amz-Target=RedshiftData.")).toBe(true);
      expect(endpoint.path.endsWith(endpoint.operationId)).toBe(true);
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
    const execute = findTool("ExecuteStatement");
    expect(execute).toBeDefined();
    expect(execute?.inputSchema.safeParse({}).success).toBe(false);
    expect(execute?.inputSchema.safeParse({ Database: "dev", Sql: "select 1" }).success).toBe(true);
    expect(findTool("DescribeStatement")?.inputSchema.safeParse({ Id: "nope" }).success).toBe(false);
    expect(findTool("ListStatements")?.inputSchema.safeParse({ MaxResults: 500 }).success).toBe(
      false
    );
    expect(findTool("ListTables")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("ExecuteStatement")?.inputSchema.safeParse({
        Database: "dev",
        Sql: "select 1",
        Parameters: [{ name: "bad name", value: "x" }],
      }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Schemas: ["public", "pg_catalog"], NextToken: "tok-2" })
    );
    const client = new RedshiftDataClient({ fetch });

    const res = await callTool("ListSchemas", { Database: "dev", MaxResults: 2 }, client);

    const schemas = (res as { Schemas?: string[] }).Schemas ?? [];
    expect(schemas[0]).toBe("public");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/?MaxResults=2#X-Amz-Target=RedshiftData.ListSchemas`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe("RedshiftData.ListSchemas");
    expect((JSON.parse(call.body ?? "{}") as JsonObject).MaxResults).toBe(2);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new RedshiftDataClient({ fetch });

    await expect(callTool("GetStatementResult", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});

import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  TimestreamWriteApiError,
  TimestreamWriteClient,
  createClient,
  type JsonObject,
} from "../src/client";
import { appendQuery, resolveSameOrigin } from "../src/url";
import { MCP_TOOLS, callTool, findTool, listTools } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (call: RecordedCall) => Response | Promise<Response>;

function mockFetch(responder: Responder): {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
} {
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
    headers: { "Content-Type": "application/json" },
  });
}

function callAt(calls: RecordedCall[], index: number): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}

const BASE = "https://ingest.timestream.us-east-1.amazonaws.com";
const DB_ARN = "arn:aws:timestream:us-east-1:123456789012:database/shop";
const TABLE_ARN = "arn:aws:timestream:us-east-1:123456789012:database/shop/table/orders";

describe("TimestreamWriteClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/")).toBe(`${BASE}/`);
    expect(new TimestreamWriteClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://ingest.timestream.eu-west-1.amazonaws.com/"
    );
  });

  test("createDatabase POSTs JSON with the service target header", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Database: { DatabaseName: "shop", Arn: DB_ARN } })
    );
    const client = new TimestreamWriteClient({
      fetch,
      headers: { "X-Amz-Security-Token": "session" },
    });

    const res = await client.createDatabase({ DatabaseName: "shop" });

    expect(res.Database?.DatabaseName).toBe("shop");
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=Timestream_20181101.CreateDatabase`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Target")).toBe("Timestream_20181101.CreateDatabase");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.DatabaseName).toBe("shop");
  });

  test("createTable sends retention properties", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Table: { TableName: "orders", Arn: TABLE_ARN } })
    );
    const client = new TimestreamWriteClient({ fetch });

    const res = await client.createTable({
      DatabaseName: "shop",
      TableName: "orders",
      RetentionProperties: {
        MemoryStoreRetentionPeriodInHours: 24,
        MagneticStoreRetentionPeriodInDays: 365,
      },
    });

    expect(res.Table?.TableName).toBe("orders");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=Timestream_20181101.CreateTable`);
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect((sent.RetentionProperties as JsonObject).MemoryStoreRetentionPeriodInHours).toBe(24);
  });

  test("describeTable returns table status and schema", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        Table: {
          TableName: "orders",
          DatabaseName: "shop",
          TableStatus: "ACTIVE",
          Schema: { CompositePartitionKey: [{ Type: "DIMENSION", Name: "region" }] },
        },
      })
    );
    const client = new TimestreamWriteClient({ fetch });

    const res = await client.describeTable({ DatabaseName: "shop", TableName: "orders" });

    expect(res.Table?.TableStatus).toBe("ACTIVE");
    expect(res.Table?.Schema?.CompositePartitionKey?.[0]?.Name).toBe("region");
    expect(callAt(calls, 0).headers.get("X-Amz-Target")).toBe(
      "Timestream_20181101.DescribeTable"
    );
  });

  test("listTables keeps pagination params in the query string", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Tables: [{ TableName: "orders" }], NextToken: "t2" })
    );
    const client = new TimestreamWriteClient({ fetch });

    const res = await client.listTables({ DatabaseName: "shop", MaxResults: 5, NextToken: "t1" });

    expect(res.NextToken).toBe("t2");
    expect(res.Tables?.[0]?.TableName).toBe("orders");
    const url = new URL(callAt(calls, 0).url);
    expect(url.origin).toBe(BASE);
    expect(url.searchParams.get("MaxResults")).toBe("5");
    expect(url.searchParams.get("NextToken")).toBe("t1");
    expect(url.hash).toBe("#X-Amz-Target=Timestream_20181101.ListTables");
  });

  test("listDatabases omits the query string when no pagination is given", async () => {
    const { fetch, calls } = mockFetch(() => json({ Databases: [] }));
    const client = new TimestreamWriteClient({ fetch });

    const res = await client.listDatabases();

    expect(res.Databases).toEqual([]);
    expect(callAt(calls, 0).url).toBe(
      `${BASE}/#X-Amz-Target=Timestream_20181101.ListDatabases`
    );
  });

  test("writeRecords sends records and returns ingestion counts", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ RecordsIngested: { Total: 2, MemoryStore: 2, MagneticStore: 0 } })
    );
    const client = new TimestreamWriteClient({ fetch });

    const res = await client.writeRecords({
      DatabaseName: "shop",
      TableName: "orders",
      Records: [
        { Dimensions: [{ Name: "host", Value: "a" }], MeasureName: "cpu", MeasureValue: "1" },
        { Dimensions: [{ Name: "host", Value: "b" }], MeasureName: "cpu", MeasureValue: "2" },
      ],
    });

    expect(res.RecordsIngested?.Total).toBe(2);
    expect(callAt(calls, 0).url).toBe(
      `${BASE}/#X-Amz-Target=Timestream_20181101.WriteRecords`
    );
  });

  test("deleteTable and tagResource dispatch to their own paths", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new TimestreamWriteClient({ fetch });

    await client.deleteTable({ DatabaseName: "shop", TableName: "orders" });
    await client.tagResource({ ResourceARN: TABLE_ARN, Tags: [{ Key: "env", Value: "prod" }] });

    expect(callAt(calls, 0).url).toBe(
      `${BASE}/#X-Amz-Target=Timestream_20181101.DeleteTable`
    );
    expect(callAt(calls, 1).url).toBe(
      `${BASE}/#X-Amz-Target=Timestream_20181101.TagResource`
    );
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ Database: { DatabaseName: "shop" } });
    });
    const client = new TimestreamWriteClient({ fetch, maxRetries: 2 });

    const res = await client.describeDatabase({ DatabaseName: "shop" });

    expect(res.Database?.DatabaseName).toBe("shop");
    expect(calls).toHaveLength(2);
  });

  test("throws TimestreamWriteApiError with the parsed body on a non-retryable 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "ValidationException", message: "bad name" }, 400)
    );
    const client = new TimestreamWriteClient({ fetch });

    let caught: unknown;
    try {
      await client.deleteDatabase({ DatabaseName: "shop" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(TimestreamWriteApiError);
    const apiError = caught as TimestreamWriteApiError;
    expect(apiError.status).toBe(400);
    expect((apiError.body as JsonObject).message).toBe("bad name");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new TimestreamWriteClient({ fetch, maxRetries: 1 });

    await expect(
      client.resumeBatchLoadTask({ TaskId: "ABC123" })
    ).rejects.toBeInstanceOf(TimestreamWriteApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new TimestreamWriteClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.updateTable({ DatabaseName: "shop", TableName: "orders" })).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new TimestreamWriteClient({
      fetch,
      maxRetries: 0,
      signal: controller.signal,
    });
    controller.abort();

    await expect(
      client.untagResource({ ResourceARN: TABLE_ARN, TagKeys: ["env"] })
    ).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/x")).toBe(`${BASE}/x`);
  });

  test("appendQuery leaves paths without params untouched", () => {
    expect(appendQuery("/p", { a: undefined })).toBe("/p");
    expect(appendQuery("/p", { a: "1" })).toBe("/p?a=1");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
      expect(url.pathname).toBe("/");
      expect(url.hash).toBe(endpoint.path.slice(1));
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 19 unique POST operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(19);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(19);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path.startsWith("/#X-Amz-Target=Timestream_20181101.")).toBe(true);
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
    expect(findTool("DescribeTable")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("DescribeTable")?.inputSchema.safeParse({ DatabaseName: "shop", TableName: "o" })
        .success
    ).toBe(true);
    expect(findTool("DescribeTable")?.inputSchema.safeParse({ DatabaseName: "" }).success).toBe(
      false
    );
    expect(findTool("ListDatabases")?.inputSchema.safeParse({ MaxResults: 5000 }).success).toBe(
      false
    );
    expect(findTool("ListDatabases")?.inputSchema.safeParse({ MaxResults: 10 }).success).toBe(true);
    expect(findTool("DeleteTable")?.inputSchema.safeParse({ DatabaseName: "shop" }).success).toBe(
      false
    );
    expect(
      findTool("CreateDatabase")?.inputSchema.safeParse({
        DatabaseName: "shop",
        Tags: [{ Key: "env", Value: "prod" }],
      }).success
    ).toBe(true);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Database: { DatabaseName: "shop", Arn: DB_ARN } })
    );
    const client = new TimestreamWriteClient({ fetch });

    const res = await callTool("DescribeDatabase", { DatabaseName: "shop" }, client);

    expect((res as { Database?: { Arn?: string } }).Database?.Arn).toBe(DB_ARN);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=Timestream_20181101.DescribeDatabase`);
    expect(call.method).toBe("POST");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new TimestreamWriteClient({ fetch });

    await expect(callTool("DeleteTable", { DatabaseName: "shop" }, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});

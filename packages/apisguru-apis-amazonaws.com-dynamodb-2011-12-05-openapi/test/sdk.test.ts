import { describe, expect, test } from "bun:test";
import {
  DynamoDbApiError,
  DynamoDbClient,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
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
    headers: { "Content-Type": "application/x-amz-json-1.0" },
  });
}

function callAt(calls: RecordedCall[], index: number): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}

const BASE = "https://dynamodb.us-east-1.amazonaws.com";
const GET_ITEM_PATH = "/#X-Amz-Target=DynamoDB_20111205.GetItem";

describe("DynamoDbClient", () => {
  test("defaults to the us-east-1 endpoint and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/")).toBe(`${BASE}/`);
    expect(new DynamoDbClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://dynamodb.eu-west-1.amazonaws.com/"
    );
  });

  test("getItem POSTs JSON with the X-Amz-Target header and parses the item", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Item: { id: { S: "42" }, score: { N: "7" } }, ConsumedCapacityUnits: 1 })
    );
    const client = new DynamoDbClient({ fetch, headers: { Authorization: "AWS4-HMAC-SHA256" } });

    const res = await client.getItem({
      TableName: "scores",
      Key: { HashKeyElement: { S: "42" } },
      ConsistentRead: true,
    });

    expect(res.Item?.id?.S).toBe("42");
    expect(res.ConsumedCapacityUnits).toBe(1);
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}${GET_ITEM_PATH}`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe("DynamoDB_20111205.GetItem");
    expect(call.headers.get("Content-Type")).toBe("application/x-amz-json-1.0");
    expect(call.headers.get("Authorization")).toBe("AWS4-HMAC-SHA256");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.TableName).toBe("scores");
    expect(sent.ConsistentRead).toBe(true);
  });

  test("listTables puts pagination params in the query string ahead of the target fragment", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ TableNames: ["users"], LastEvaluatedTableName: "users" })
    );
    const client = new DynamoDbClient({ fetch });

    const res = await client.listTables({ Limit: 5, ExclusiveStartTableName: "events" });

    expect(res.TableNames).toEqual(["users"]);
    expect(res.LastEvaluatedTableName).toBe("users");
    const call = callAt(calls, 0);
    const url = new URL(call.url);
    expect(url.origin).toBe(BASE);
    expect(url.searchParams.get("Limit")).toBe("5");
    expect(url.searchParams.get("ExclusiveStartTableName")).toBe("events");
    expect(url.hash).toBe("#X-Amz-Target=DynamoDB_20111205.ListTables");
  });

  test("appendQuery drops empty values and preserves existing query and fragment", () => {
    expect(appendQuery("/p", { a: undefined })).toBe("/p");
    expect(appendQuery("/p", { a: "1" })).toBe("/p?a=1");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
    expect(appendQuery("/p", { a: "" })).toBe("/p");
  });

  test("retries a 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ Table: { TableName: "scores", TableStatus: "ACTIVE" } });
    });
    const client = new DynamoDbClient({ fetch, maxRetries: 2 });

    const res = await client.describeTable({ TableName: "scores" });

    expect(res.Table?.TableStatus).toBe("ACTIVE");
    expect(calls).toHaveLength(2);
  });

  test("retries a ProvisionedThroughputExceededException body and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return json({ __type: "ProvisionedThroughputExceededException", message: "throttled" }, 400);
      }
      return json({ Count: 2, Items: [{ pk: { S: "a" } }, { pk: { S: "b" } }] });
    });
    const client = new DynamoDbClient({ fetch, maxRetries: 1 });

    const res = await client.scan({ TableName: "scores" });

    expect(res.Count).toBe(2);
    expect(calls).toHaveLength(2);
  });

  test("throws DynamoDbApiError with code and parsed body on a non-retryable 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "com.amazonaws.dynamodb#ValidationException", message: "bad key" }, 400)
    );
    const client = new DynamoDbClient({ fetch });

    let caught: unknown;
    try {
      await client.deleteItem({ TableName: "scores", Key: { HashKeyElement: { S: "1" } } });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(DynamoDbApiError);
    const apiError = caught as DynamoDbApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.code).toBe("ValidationException");
    expect((apiError.body as JsonObject).message).toBe("bad key");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new DynamoDbClient({ fetch, maxRetries: 1 });

    await expect(
      client.createTable({
        TableName: "fresh",
        KeySchema: { HashKeyElement: { AttributeName: "id", AttributeType: "S" } },
        ProvisionedThroughput: { ReadCapacityUnits: 1, WriteCapacityUnits: 1 },
      })
    ).rejects.toBeInstanceOf(DynamoDbApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new DynamoDbClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.deleteTable({ TableName: "scores" })).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new DynamoDbClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(
      client.putItem({ TableName: "scores", Item: { id: { S: "1" } } })
    ).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/#X-Amz-Target=DynamoDB_20111205.Scan")).toBe(
      `${BASE}/#X-Amz-Target=DynamoDB_20111205.Scan`
    );
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
      expect(`${url.pathname}${url.hash}`).toBe(endpoint.path);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 13 unique POST operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(13);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(13);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path.startsWith("/#X-Amz-Target=DynamoDB_20111205.")).toBe(true);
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
    expect(findTool("GetItem")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("GetItem")?.inputSchema.safeParse({
        TableName: "scores",
        Key: { HashKeyElement: { S: "1" } },
      }).success
    ).toBe(true);
    expect(
      findTool("GetItem")?.inputSchema.safeParse({
        TableName: "no",
        Key: { HashKeyElement: { S: "1" } },
      }).success
    ).toBe(false);
    expect(
      findTool("Scan")?.inputSchema.safeParse({
        TableName: "scores",
        ScanFilter: { state: { ComparisonOperator: "NOPE" } },
      }).success
    ).toBe(false);
    expect(
      findTool("CreateTable")?.inputSchema.safeParse({
        TableName: "scores",
        KeySchema: { HashKeyElement: { AttributeName: "id", AttributeType: "Q" } },
        ProvisionedThroughput: { ReadCapacityUnits: 1, WriteCapacityUnits: 1 },
      }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Table: { TableName: "scores", TableStatus: "ACTIVE", ItemCount: 3 } })
    );
    const client = new DynamoDbClient({ fetch });

    const res = await callTool("DescribeTable", { TableName: "scores" }, client);

    const table = (res as { Table?: { TableStatus?: string } }).Table;
    expect(table?.TableStatus).toBe("ACTIVE");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=DynamoDB_20111205.DescribeTable`);
    expect(call.headers.get("X-Amz-Target")).toBe("DynamoDB_20111205.DescribeTable");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new DynamoDbClient({ fetch });

    await expect(callTool("UpdateTable", { TableName: "x" }, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});

import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  KeyspacesApiError,
  KeyspacesClient,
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

const BASE = "https://cassandra.us-east-1.amazonaws.com";
const KEYSPACE_ARN = "arn:aws:cassandra:us-east-1:123456789012:/keyspace/shop";
const TABLE_ARN = "arn:aws:cassandra:us-east-1:123456789012:/keyspace/shop/table/orders";

describe("KeyspacesClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/")).toBe(`${BASE}/`);
    expect(new KeyspacesClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://cassandra.eu-west-1.amazonaws.com/"
    );
  });

  test("createKeyspace POSTs JSON with the service target header", async () => {
    const { fetch, calls } = mockFetch(() => json({ resourceArn: KEYSPACE_ARN }));
    const client = new KeyspacesClient({
      fetch,
      headers: { "X-Amz-Security-Token": "session" },
    });

    const res = await client.createKeyspace({
      keyspaceName: "shop",
      replicationSpecification: { replicationStrategy: "SINGLE_REGION" },
    });

    expect(res.resourceArn).toBe(KEYSPACE_ARN);
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=KeyspacesService.CreateKeyspace`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Target")).toBe("KeyspacesService.CreateKeyspace");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.keyspaceName).toBe("shop");
  });

  test("createTable sends the schema definition", async () => {
    const { fetch, calls } = mockFetch(() => json({ resourceArn: TABLE_ARN }));
    const client = new KeyspacesClient({ fetch });

    const res = await client.createTable({
      keyspaceName: "shop",
      tableName: "orders",
      schemaDefinition: {
        allColumns: [{ name: "id", type: "uuid" }],
        partitionKeys: [{ name: "id" }],
      },
    });

    expect(res.resourceArn).toBe(TABLE_ARN);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=KeyspacesService.CreateTable`);
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.tableName).toBe("orders");
    expect((sent.schemaDefinition as JsonObject).partitionKeys).toEqual([{ name: "id" }]);
  });

  test("getTable returns the table status and settings", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        keyspaceName: "shop",
        tableName: "orders",
        resourceArn: TABLE_ARN,
        status: "ACTIVE",
        capacitySpecification: { throughputMode: "PAY_PER_REQUEST" },
      })
    );
    const client = new KeyspacesClient({ fetch });

    const res = await client.getTable({ keyspaceName: "shop", tableName: "orders" });

    expect(res.status).toBe("ACTIVE");
    expect(res.capacitySpecification?.throughputMode).toBe("PAY_PER_REQUEST");
    expect(callAt(calls, 0).headers.get("X-Amz-Target")).toBe("KeyspacesService.GetTable");
  });

  test("listTables keeps pagination params in the query string", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        tables: [{ keyspaceName: "shop", tableName: "orders", resourceArn: TABLE_ARN }],
        nextToken: "t2",
      })
    );
    const client = new KeyspacesClient({ fetch });

    const res = await client.listTables({ keyspaceName: "shop", maxResults: 5, nextToken: "t1" });

    expect(res.nextToken).toBe("t2");
    expect(res.tables?.[0]?.tableName).toBe("orders");
    const url = new URL(callAt(calls, 0).url);
    expect(url.origin).toBe(BASE);
    expect(url.searchParams.get("maxResults")).toBe("5");
    expect(url.searchParams.get("nextToken")).toBe("t1");
    expect(url.hash).toBe("#X-Amz-Target=KeyspacesService.ListTables");
  });

  test("listKeyspaces omits the query string when no pagination is given", async () => {
    const { fetch, calls } = mockFetch(() => json({ keyspaces: [] }));
    const client = new KeyspacesClient({ fetch });

    const res = await client.listKeyspaces();

    expect(res.keyspaces).toEqual([]);
    expect(callAt(calls, 0).url).toBe(`${BASE}/#X-Amz-Target=KeyspacesService.ListKeyspaces`);
  });

  test("deleteTable and tagResource dispatch to their own paths", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new KeyspacesClient({ fetch });

    await client.deleteTable({ keyspaceName: "shop", tableName: "orders" });
    await client.tagResource({ resourceArn: TABLE_ARN, tags: [{ key: "env", value: "prod" }] });

    expect(callAt(calls, 0).url).toBe(`${BASE}/#X-Amz-Target=KeyspacesService.DeleteTable`);
    expect(callAt(calls, 1).url).toBe(`${BASE}/#X-Amz-Target=KeyspacesService.TagResource`);
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ resourceArn: KEYSPACE_ARN });
    });
    const client = new KeyspacesClient({ fetch, maxRetries: 2 });

    const res = await client.getKeyspace({ keyspaceName: "shop" });

    expect(res.resourceArn).toBe(KEYSPACE_ARN);
    expect(calls).toHaveLength(2);
  });

  test("throws KeyspacesApiError with the parsed body on a non-retryable 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "ValidationException", message: "bad name" }, 400)
    );
    const client = new KeyspacesClient({ fetch });

    let caught: unknown;
    try {
      await client.deleteKeyspace({ keyspaceName: "shop" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(KeyspacesApiError);
    const apiError = caught as KeyspacesApiError;
    expect(apiError.status).toBe(400);
    expect((apiError.body as JsonObject).message).toBe("bad name");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new KeyspacesClient({ fetch, maxRetries: 1 });

    await expect(
      client.restoreTable({
        sourceKeyspaceName: "shop",
        sourceTableName: "orders",
        targetKeyspaceName: "shop",
        targetTableName: "orders_copy",
      })
    ).rejects.toBeInstanceOf(KeyspacesApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new KeyspacesClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(
      client.updateTable({ keyspaceName: "shop", tableName: "orders" })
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
    const client = new KeyspacesClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(
      client.untagResource({ resourceArn: TABLE_ARN, tags: [{ key: "env", value: "prod" }] })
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
  test("declares 13 unique POST operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(13);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(13);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path.startsWith("/#X-Amz-Target=KeyspacesService.")).toBe(true);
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
    expect(findTool("GetTable")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("GetTable")?.inputSchema.safeParse({ keyspaceName: "shop", tableName: "orders" })
        .success
    ).toBe(true);
    expect(
      findTool("GetTable")?.inputSchema.safeParse({ keyspaceName: "-bad", tableName: "orders" })
        .success
    ).toBe(false);
    expect(findTool("ListKeyspaces")?.inputSchema.safeParse({ maxResults: 5000 }).success).toBe(
      false
    );
    expect(
      findTool("CreateKeyspace")?.inputSchema.safeParse({
        keyspaceName: "shop",
        replicationSpecification: { replicationStrategy: "NOT_A_STRATEGY" },
      }).success
    ).toBe(false);
    expect(
      findTool("TagResource")?.inputSchema.safeParse({
        resourceArn: "not-an-arn",
        tags: [{ key: "env", value: "prod" }],
      }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        keyspaceName: "shop",
        resourceArn: KEYSPACE_ARN,
        replicationStrategy: "SINGLE_REGION",
      })
    );
    const client = new KeyspacesClient({ fetch });

    const res = await callTool("GetKeyspace", { keyspaceName: "shop" }, client);

    expect((res as { resourceArn?: string }).resourceArn).toBe(KEYSPACE_ARN);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=KeyspacesService.GetKeyspace`);
    expect(call.method).toBe("POST");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new KeyspacesClient({ fetch });

    await expect(callTool("DeleteTable", { keyspaceName: "shop" }, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});

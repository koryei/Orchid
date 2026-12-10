import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  RdsDataApiError,
  RdsDataClient,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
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

function parseBody(call: RecordedCall): JsonObject {
  return JSON.parse(call.body ?? "{}") as JsonObject;
}

const BASE = "https://rds-data.us-east-1.amazonaws.com";
const CLUSTER_ARN = "arn:aws:rds:us-east-1:123456789012:cluster:db-cluster";
const SECRET_ARN = "arn:aws:secretsmanager:us-east-1:123456789012:secret:db-secret";
const TX_ID = "transaction-0001";

describe("RdsDataClient", () => {
  test("defaults to the documented base URL and honours baseUrl overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/Execute")).toBe(`${BASE}/Execute`);
    expect(
      new RdsDataClient({ baseUrl: "https://rds-data.eu-west-1.amazonaws.com/" }).buildUrl("/")
    ).toBe("https://rds-data.eu-west-1.amazonaws.com/");
  });

  test("executeStatement POSTs JSON to /Execute with the X-Amz-Target header", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        records: [[{ longValue: 1 }, { stringValue: "alpha" }]],
        columnMetadata: [{ name: "id", typeName: "bigint" }],
        numberOfRecordsUpdated: 0,
      })
    );
    const client = new RdsDataClient({ fetch, headers: { Authorization: "AWS4-HMAC-SHA256 sig" } });

    const res = await client.executeStatement({
      resourceArn: CLUSTER_ARN,
      secretArn: SECRET_ARN,
      sql: "select id, name from widgets",
      database: "appdb",
      parameters: [{ name: "id", value: { longValue: 7 } }],
      includeResultMetadata: true,
    });

    expect(res.columnMetadata?.[0]?.name).toBe("id");
    expect(res.records?.[0]?.[1]?.stringValue).toBe("alpha");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/Execute`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("Authorization")).toBe("AWS4-HMAC-SHA256 sig");
    expect(call.headers.get("X-Amz-Target")).toBe("RdsDataService.ExecuteStatement");
    const sent = parseBody(call);
    expect(sent.sql).toBe("select id, name from widgets");
    expect(sent.database).toBe("appdb");
  });

  test("batchExecuteStatement posts parameter sets to /BatchExecute", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ updateResults: [{ generatedFields: [{ longValue: 11 }] }, {}] })
    );
    const client = new RdsDataClient({ fetch });

    const res = await client.batchExecuteStatement({
      resourceArn: CLUSTER_ARN,
      secretArn: SECRET_ARN,
      sql: "insert into widgets (id) values (:id)",
      parameterSets: [[{ name: "id", value: { longValue: 11 } }], []],
    });

    expect(res.updateResults).toHaveLength(2);
    expect(res.updateResults?.[0]?.generatedFields?.[0]?.longValue).toBe(11);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/BatchExecute`);
    expect(call.headers.get("X-Amz-Target")).toBe("RdsDataService.BatchExecuteStatement");
    const sets = parseBody(call).parameterSets as unknown[];
    expect(sets).toHaveLength(2);
  });

  test("beginTransaction, commitTransaction and rollbackTransaction use their own paths", async () => {
    const { fetch, calls } = mockFetch((call) => {
      if (call.url.endsWith("/BeginTransaction")) {
        return json({ transactionId: TX_ID });
      }
      return json({ transactionStatus: "Transaction Committed" });
    });
    const client = new RdsDataClient({ fetch });

    const begun = await client.beginTransaction({
      resourceArn: CLUSTER_ARN,
      secretArn: SECRET_ARN,
      database: "appdb",
    });
    const committed = await client.commitTransaction({
      resourceArn: CLUSTER_ARN,
      secretArn: SECRET_ARN,
      transactionId: TX_ID,
    });
    const rolledBack = await client.rollbackTransaction({
      resourceArn: CLUSTER_ARN,
      secretArn: SECRET_ARN,
      transactionId: TX_ID,
    });

    expect(begun.transactionId).toBe(TX_ID);
    expect(committed.transactionStatus).toBe("Transaction Committed");
    expect(rolledBack.transactionStatus).toBe("Transaction Committed");
    expect(calls.map((c) => new URL(c.url).pathname)).toEqual([
      "/BeginTransaction",
      "/CommitTransaction",
      "/RollbackTransaction",
    ]);
    expect(callAt(calls, 1).headers.get("X-Amz-Target")).toBe(
      "RdsDataService.CommitTransaction"
    );
    expect(parseBody(callAt(calls, 2)).transactionId).toBe(TX_ID);
  });

  test("executeSql uses the deprecated /ExecuteSql route and its own parameter names", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ sqlStatementResults: [{ numberOfRecordsUpdated: 3 }] })
    );
    const client = new RdsDataClient({ fetch });

    const res = await client.executeSql({
      dbClusterOrInstanceArn: CLUSTER_ARN,
      awsSecretStoreArn: SECRET_ARN,
      sqlStatements: "update widgets set name = 'b'; select 1",
    });

    expect(res.sqlStatementResults).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/ExecuteSql`);
    expect(call.headers.get("X-Amz-Target")).toBe("RdsDataService.ExecuteSql");
    expect(parseBody(call).awsSecretStoreArn).toBe(SECRET_ARN);
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ transactionId: TX_ID });
    });
    const client = new RdsDataClient({ fetch, maxRetries: 2 });

    const res = await client.beginTransaction({ resourceArn: CLUSTER_ARN, secretArn: SECRET_ARN });

    expect(res.transactionId).toBe(TX_ID);
    expect(calls).toHaveLength(2);
  });

  test("throws RdsDataApiError with the parsed body on a non-retryable 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ message: "denied", __type: "AccessDeniedException" }, 403)
    );
    const client = new RdsDataClient({ fetch });

    let caught: unknown;
    try {
      await client.commitTransaction({
        resourceArn: CLUSTER_ARN,
        secretArn: SECRET_ARN,
        transactionId: TX_ID,
      });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(RdsDataApiError);
    const apiError = caught as RdsDataApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new RdsDataClient({ fetch, maxRetries: 1 });

    await expect(
      client.executeStatement({
        resourceArn: CLUSTER_ARN,
        secretArn: SECRET_ARN,
        sql: "select 1",
      })
    ).rejects.toBeInstanceOf(RdsDataApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new RdsDataClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(
      client.rollbackTransaction({
        resourceArn: CLUSTER_ARN,
        secretArn: SECRET_ARN,
        transactionId: TX_ID,
      })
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
    const client = new RdsDataClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(
      client.executeSql({
        dbClusterOrInstanceArn: CLUSTER_ARN,
        awsSecretStoreArn: SECRET_ARN,
        sqlStatements: "select 1",
      })
    ).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/Execute")).toBe(`${BASE}/Execute`);
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
      expect(url.pathname).toBe(endpoint.path);
      expect(url.search).toBe("");
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 6 unique POST operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(6);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(6);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
    expect(SDK_ENDPOINTS.map((e) => e.path)).toContain("/Execute");
    expect(SDK_ENDPOINTS.map((e) => e.path)).toContain("/ExecuteSql");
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
    expect(execute?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      execute?.inputSchema.safeParse({ resourceArn: CLUSTER_ARN, secretArn: SECRET_ARN, sql: "select 1" })
        .success
    ).toBe(true);
    expect(
      execute?.inputSchema.safeParse({
        resourceArn: CLUSTER_ARN,
        secretArn: SECRET_ARN,
        sql: "select 1",
        formatRecordsAs: "XML",
      }).success
    ).toBe(false);
    expect(
      execute?.inputSchema.safeParse({
        resourceArn: CLUSTER_ARN,
        secretArn: SECRET_ARN,
        sql: "select 1",
        parameters: [{ name: "p", value: { stringValue: "v" }, typeHint: "NOPE" }],
      }).success
    ).toBe(false);
    expect(
      findTool("CommitTransaction")?.inputSchema.safeParse({ resourceArn: CLUSTER_ARN }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ transactionId: TX_ID }));
    const client = new RdsDataClient({ fetch });

    const res = await callTool(
      "BeginTransaction",
      { resourceArn: CLUSTER_ARN, secretArn: SECRET_ARN },
      client
    );

    expect((res as { transactionId?: string }).transactionId).toBe(TX_ID);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/BeginTransaction`);
    expect(call.method).toBe("POST");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new RdsDataClient({ fetch });

    await expect(callTool("ExecuteStatement", { sql: "select 1" }, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});

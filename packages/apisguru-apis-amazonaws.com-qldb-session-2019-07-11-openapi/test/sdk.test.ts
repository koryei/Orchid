import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  QldbSessionApiError,
  QldbSessionClient,
  SDK_ENDPOINTS,
  createClient,
  endpointForRegion,
  resolveSameOrigin,
  splitTarget,
  type JsonObject,
} from "../src/client";
import {
  MCP_TOOLS,
  callTool,
  findTool,
  listTools,
  sendCommandInputSchema,
} from "../src/mcp";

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

const BASE = "https://session.qldb.us-east-1.amazonaws.com";
const TARGET = "QLDBSession.SendCommand";
const TRANSACTION_ID = "ABCDEFGHIJKLMNOPQRSTUV";
const SESSION_TOKEN = "session-token-abc+/=";
const PAGE_TOKEN = "page-token-abc+/=";
const LEDGER = "vehicle-registration";

describe("QldbSessionClient", () => {
  test("defaults to us-east-1 and honours region and China partition overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/")).toBe(`${BASE}/`);
    expect(endpointForRegion("eu-west-2")).toBe("https://session.qldb.eu-west-2.amazonaws.com");
    expect(endpointForRegion("cn-north-1")).toBe(
      "https://session.qldb.cn-north-1.amazonaws.com.cn"
    );
    expect(new QldbSessionClient({ region: "ap-south-1" }).buildUrl("/")).toBe(
      "https://session.qldb.ap-south-1.amazonaws.com/"
    );
  });

  test("sendCommand POSTs JSON with the QLDBSession.SendCommand target header", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ StartSession: { SessionToken: SESSION_TOKEN } })
    );
    const client = new QldbSessionClient({ fetch, headers: { "X-Amz-Security-Token": "sess" } });

    const res = await client.sendCommand({ StartSession: { LedgerName: LEDGER } });

    expect(res.StartSession?.SessionToken).toBe(SESSION_TOKEN);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Target")).toBe(TARGET);
    expect(call.headers.get("X-Amz-Security-Token")).toBe("sess");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.StartSession).toEqual({ LedgerName: LEDGER });
  });

  test("startSession, startTransaction and endSession wrap their command envelopes", async () => {
    const { fetch, calls } = mockFetch((call) => {
      const sent = JSON.parse(call.body ?? "{}") as JsonObject;
      if (sent.StartSession !== undefined) {
        return json({ StartSession: { SessionToken: SESSION_TOKEN } });
      }
      if (sent.StartTransaction !== undefined) {
        return json({ StartTransaction: { TransactionId: TRANSACTION_ID } });
      }
      return json({ EndSession: { TimingInformation: { ProcessingTimeMilliseconds: 4 } } });
    });
    const client = new QldbSessionClient({ fetch });

    await client.startSession(LEDGER);
    const started = await client.startTransaction(SESSION_TOKEN);
    const ended = await client.endSession(SESSION_TOKEN);

    expect(started.StartTransaction?.TransactionId).toBe(TRANSACTION_ID);
    expect(ended.EndSession?.TimingInformation?.ProcessingTimeMilliseconds).toBe(4);
    expect(calls).toHaveLength(3);
    const txBody = JSON.parse(callAt(calls, 1).body ?? "{}") as JsonObject;
    expect(txBody.SessionToken).toBe(SESSION_TOKEN);
    expect(txBody.StartTransaction).toEqual({});
  });

  test("executeStatement and fetchPage send the documented request fields", async () => {
    const { fetch, calls } = mockFetch((call) => {
      const sent = JSON.parse(call.body ?? "{}") as JsonObject;
      if (sent.FetchPage !== undefined) {
        return json({ FetchPage: { Page: { NextPageToken: PAGE_TOKEN } } });
      }
      return json({ ExecuteStatement: { FirstPage: { NextPageToken: PAGE_TOKEN } } });
    });
    const client = new QldbSessionClient({ fetch });

    const executed = await client.executeStatement(
      SESSION_TOKEN,
      TRANSACTION_ID,
      "SELECT * FROM Vehicles WHERE VIN = ?",
      [{ IonText: "{S:'1HGBH41JXMN109186'}" }]
    );
    const fetched = await client.fetchPage(SESSION_TOKEN, TRANSACTION_ID, PAGE_TOKEN);

    expect(executed.ExecuteStatement?.FirstPage?.NextPageToken).toBe(PAGE_TOKEN);
    expect(fetched.FetchPage?.Page?.NextPageToken).toBe(PAGE_TOKEN);
    const execBody = JSON.parse(callAt(calls, 0).body ?? "{}") as JsonObject;
    const exec = execBody.ExecuteStatement as JsonObject;
    expect(exec.TransactionId).toBe(TRANSACTION_ID);
    expect(exec.Statement).toBe("SELECT * FROM Vehicles WHERE VIN = ?");
    expect(exec.Parameters).toEqual([{ IonText: "{S:'1HGBH41JXMN109186'}" }]);
    const pageBody = JSON.parse(callAt(calls, 1).body ?? "{}") as JsonObject;
    expect(pageBody.FetchPage).toEqual({
      TransactionId: TRANSACTION_ID,
      NextPageToken: PAGE_TOKEN,
    });
  });

  test("executeStatement omits Parameters when none are supplied", async () => {
    const { fetch, calls } = mockFetch(() => json({ ExecuteStatement: {} }));
    const client = new QldbSessionClient({ fetch });

    await client.executeStatement(SESSION_TOKEN, TRANSACTION_ID, "SELECT * FROM Vehicles");

    const sent = JSON.parse(callAt(calls, 0).body ?? "{}") as JsonObject;
    const exec = sent.ExecuteStatement as JsonObject;
    expect("Parameters" in exec).toBe(false);
  });

  test("commitTransaction and abortTransaction hit the same target path", async () => {
    const { fetch, calls } = mockFetch((call) => {
      const sent = JSON.parse(call.body ?? "{}") as JsonObject;
      if (sent.CommitTransaction !== undefined) {
        return json({
          CommitTransaction: {
            TransactionId: TRANSACTION_ID,
            CommitDigest: "digest",
            ConsumedIOs: { ReadIOs: 2, WriteIOs: 1 },
          },
        });
      }
      return json({ AbortTransaction: { TimingInformation: {} } });
    });
    const client = new QldbSessionClient({ fetch });

    const committed = await client.commitTransaction(SESSION_TOKEN, TRANSACTION_ID, "digest");
    await client.abortTransaction(SESSION_TOKEN);

    expect(committed.CommitTransaction?.CommitDigest).toBe("digest");
    expect(committed.CommitTransaction?.ConsumedIOs?.ReadIOs).toBe(2);
    expect(calls).toHaveLength(2);
    expect(callAt(calls, 0).headers.get("X-Amz-Target")).toBe(TARGET);
    expect(callAt(calls, 1).headers.get("X-Amz-Target")).toBe(TARGET);
    expect(callAt(calls, 1).url).toBe(`${BASE}/`);
    const abortBody = JSON.parse(callAt(calls, 1).body ?? "{}") as JsonObject;
    expect(abortBody.AbortTransaction).toEqual({});
  });

  test("splitTarget separates the wire path from the target header value", () => {
    const endpoint = SDK_ENDPOINTS[0];
    expect(splitTarget(endpoint.path)).toEqual({ requestPath: "/", target: TARGET });
    expect(splitTarget("/#Other")).toEqual({ requestPath: "/#Other" });
    expect(splitTarget("/plain")).toEqual({ requestPath: "/plain" });
    expect(createClient().requestUrl(endpoint.path)).toBe(`${BASE}/`);
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/")).toBe(`${BASE}/`);
  });

  test("retries a 429 honouring Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ StartSession: { SessionToken: SESSION_TOKEN } });
    });
    const client = new QldbSessionClient({ fetch, maxRetries: 2 });

    const res = await client.startSession(LEDGER);

    expect(res.StartSession?.SessionToken).toBe(SESSION_TOKEN);
    expect(calls).toHaveLength(2);
  });

  test("stops retrying a 503 after maxRetries and raises QldbSessionApiError", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new QldbSessionClient({ fetch, maxRetries: 1 });

    await expect(client.endSession(SESSION_TOKEN)).rejects.toBeInstanceOf(QldbSessionApiError);
    expect(calls).toHaveLength(2);
  });

  test("surfaces a documented error response with status and parsed body", async () => {
    const { fetch } = mockFetch(() =>
      json({ message: "Session is not valid", __type: "InvalidSessionException" }, 400)
    );
    const client = new QldbSessionClient({ fetch, maxRetries: 0 });

    let caught: unknown;
    try {
      await client.sendCommand({ SessionToken: SESSION_TOKEN, StartTransaction: {} });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(QldbSessionApiError);
    const apiError = caught as QldbSessionApiError;
    expect(apiError.status).toBe(400);
    expect((apiError.body as JsonObject).__type).toBe("InvalidSessionException");
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new QldbSessionClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.startTransaction(SESSION_TOKEN)).rejects.toThrow();
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares the documented POST operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(1);
    const endpoint = SDK_ENDPOINTS[0];
    expect(endpoint.method).toBe("POST");
    expect(endpoint.operationId).toBe("SendCommand");
    expect(endpoint.path).toBe("/#X-Amz-Target=QLDBSession.SendCommand");
    const url = new URL(createClient().requestUrl(endpoint.path));
    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe("/");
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
    expect(listed).toHaveLength(1);
    expect(listed[0]?.name).toBe("SendCommand");
    expect(listed[0]?.description.length).toBeGreaterThan(0);
    expect(typeof listed[0]?.inputSchema.safeParse).toBe("function");
  });

  test("input schemas reject invalid payloads", () => {
    expect(sendCommandInputSchema.safeParse({}).success).toBe(true);
    expect(
      sendCommandInputSchema.safeParse({ StartSession: { LedgerName: LEDGER } }).success
    ).toBe(true);
    expect(sendCommandInputSchema.safeParse({ StartSession: {} }).success).toBe(false);
    expect(
      sendCommandInputSchema.safeParse({ StartSession: { LedgerName: "-bad--ledger" } }).success
    ).toBe(false);
    expect(
      sendCommandInputSchema.safeParse({
        ExecuteStatement: { TransactionId: "short", Statement: "SELECT 1" },
      }).success
    ).toBe(false);
    expect(
      sendCommandInputSchema.safeParse({
        ExecuteStatement: { TransactionId: TRANSACTION_ID, Statement: "" },
      }).success
    ).toBe(false);
    expect(
      sendCommandInputSchema.safeParse({
        CommitTransaction: { TransactionId: TRANSACTION_ID },
      }).success
    ).toBe(false);
    expect(
      sendCommandInputSchema.safeParse({
        FetchPage: { TransactionId: TRANSACTION_ID, NextPageToken: "x" },
      }).success
    ).toBe(false);
    expect(
      sendCommandInputSchema.safeParse({
        FetchPage: { TransactionId: TRANSACTION_ID, NextPageToken: PAGE_TOKEN },
      }).success
    ).toBe(true);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ StartSession: { SessionToken: SESSION_TOKEN } })
    );
    const client = new QldbSessionClient({ fetch });

    const res = await callTool("SendCommand", { StartSession: { LedgerName: LEDGER } }, client);

    expect((res as { StartSession?: { SessionToken?: string } }).StartSession?.SessionToken).toBe(
      SESSION_TOKEN
    );
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/`);
    expect(call.headers.get("X-Amz-Target")).toBe(TARGET);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new QldbSessionClient({ fetch });

    await expect(callTool("SendCommand", { StartSession: {} }, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});

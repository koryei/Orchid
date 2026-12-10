import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  KinesisApiError,
  KinesisClient,
  OPERATION_IDS,
  SDK_ENDPOINTS,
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
    headers: { "Content-Type": "application/x-amz-json-1.1" },
  });
}

function callAt(calls: RecordedCall[], index: number): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}

const BASE = "https://kinesis.us-east-1.amazonaws.com";
const ARN = "arn:aws:kinesis:us-east-1:123456789012:stream/orders";

describe("KinesisClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/#X-Amz-Target=Kinesis_20131202.ListStreams")).toBe(
      `${BASE}/#X-Amz-Target=Kinesis_20131202.ListStreams`
    );
    expect(new KinesisClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://kinesis.eu-west-1.amazonaws.com/"
    );
  });

  test("putRecord POSTs JSON with the X-Amz-Target header", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ ShardId: "shardId-000000000001", SequenceNumber: "4959", EncryptionType: "KMS" })
    );
    const client = new KinesisClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.putRecord({
      StreamName: "orders",
      Data: "aGVsbG8=",
      PartitionKey: "order-1",
    });

    expect(res.ShardId).toBe("shardId-000000000001");
    expect(res.SequenceNumber).toBe("4959");
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=Kinesis_20131202.PutRecord`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe("Kinesis_20131202.PutRecord");
    expect(call.headers.get("Content-Type")).toBe("application/x-amz-json-1.1");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.StreamName).toBe("orders");
    expect(sent.PartitionKey).toBe("order-1");
  });

  test("describeStream keeps pagination params in the query string before the fragment", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ StreamDescription: { StreamName: "orders", HasMoreShards: true } })
    );
    const client = new KinesisClient({ fetch });

    const res = await client.describeStream({ StreamName: "orders", Limit: 5, ExclusiveStartShardId: "shardId-000000000002" });

    expect(res.StreamDescription?.HasMoreShards).toBe(true);
    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/?Limit=5&ExclusiveStartShardId=shardId-000000000002#X-Amz-Target=Kinesis_20131202.DescribeStream`
    );
    expect(call.headers.get("X-Amz-Target")).toBe("Kinesis_20131202.DescribeStream");
  });

  test("listStreams forwards limit and next token in the query string", async () => {
    const { fetch, calls } = mockFetch(() => json({ StreamNames: ["orders"], HasMoreStreams: false }));
    const client = new KinesisClient({ fetch });

    const res = await client.listStreams({ Limit: 10, NextToken: "tok-1" });

    expect(res.StreamNames).toEqual(["orders"]);
    expect(callAt(calls, 0).url).toBe(
      `${BASE}/?Limit=10&NextToken=tok-1#X-Amz-Target=Kinesis_20131202.ListStreams`
    );
  });

  test("getRecords sends the shard iterator and returns records", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        Records: [{ SequenceNumber: "1", Data: "aGVsbG8=", PartitionKey: "pk" }],
        NextShardIterator: "next-iter",
        MillisBehindLatest: 0,
      })
    );
    const client = new KinesisClient({ fetch });

    const res = await client.getRecords({ ShardIterator: "iter-1", Limit: 100 });

    expect(res.Records).toHaveLength(1);
    expect(res.NextShardIterator).toBe("next-iter");
    const sent = JSON.parse(callAt(calls, 0).body ?? "{}") as JsonObject;
    expect(sent.ShardIterator).toBe("iter-1");
    expect(sent.Limit).toBe(100);
  });

  test("describeLimits sends an operation selector with an empty JSON body", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ ShardLimit: 500, OpenShardCount: 12, OnDemandStreamCount: 1, OnDemandStreamCountLimit: 50 })
    );
    const client = new KinesisClient({ fetch });

    const res = await client.describeLimits();

    expect(res.ShardLimit).toBe(500);
    expect(res.OpenShardCount).toBe(12);
    expect(callAt(calls, 0).url).toBe(`${BASE}/#X-Amz-Target=Kinesis_20131202.DescribeLimits`);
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
      return json({ Tags: [{ Key: "team", Value: "platform" }], HasMoreTags: false });
    });
    const client = new KinesisClient({ fetch, maxRetries: 2 });

    const res = await client.listTagsForStream({ StreamName: "orders" });

    expect(res.Tags?.[0]?.Key).toBe("team");
    expect(calls).toHaveLength(2);
  });

  test("throws KinesisApiError with the parsed body on a non-retryable 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "ResourceNotFoundException", message: "stream missing" }, 400)
    );
    const client = new KinesisClient({ fetch });

    let caught: unknown;
    try {
      await client.describeStreamSummary({ StreamName: "missing" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(KinesisApiError);
    const apiError = caught as KinesisApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.code).toBe("ResourceNotFoundException");
    expect((apiError.body as JsonObject).message).toBe("stream missing");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 502 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("bad gateway", { status: 502 }));
    const client = new KinesisClient({ fetch, maxRetries: 1 });

    await expect(client.createStream({ StreamName: "orders" })).rejects.toBeInstanceOf(
      KinesisApiError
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
    const client = new KinesisClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(
      client.putRecords({ StreamName: "orders", Records: [{ Data: "eA==", PartitionKey: "pk" }] })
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
    const client = new KinesisClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.deleteStream({ StreamName: "orders" })).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/#X-Amz-Target=Kinesis_20131202.GetRecords")).toBe(
      `${BASE}/#X-Amz-Target=Kinesis_20131202.GetRecords`
    );
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
      expect(url.hash).toBe(`#X-Amz-Target=Kinesis_20131202.${endpoint.operationId}`);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 28 unique POST operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(28);
    expect(OPERATION_IDS).toHaveLength(28);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(28);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path.startsWith("/#X-Amz-Target=Kinesis_20131202.")).toBe(true);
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
    const putRecord = findTool("PutRecord");
    expect(putRecord).toBeDefined();
    expect(putRecord?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      putRecord?.inputSchema.safeParse({ Data: "eA==", PartitionKey: "pk" }).success
    ).toBe(true);
    expect(findTool("CreateStream")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("CreateStream")?.inputSchema.safeParse({ StreamName: "bad name!" }).success).toBe(
      false
    );
    expect(findTool("GetRecords")?.inputSchema.safeParse({ Limit: 20000 }).success).toBe(false);
    expect(
      findTool("UpdateStreamMode")?.inputSchema.safeParse({ StreamARN: "not-an-arn" }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Shards: [{ ShardId: "shardId-000000000000" }], NextToken: "tok-2" })
    );
    const client = new KinesisClient({ fetch });

    const res = await callTool("ListShards", { StreamName: "orders", MaxResults: 2 }, client);

    const shards = (res as { Shards?: Array<{ ShardId?: string }> }).Shards ?? [];
    expect(shards[0]?.ShardId).toBe("shardId-000000000000");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=Kinesis_20131202.ListShards`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe("Kinesis_20131202.ListShards");
    expect((JSON.parse(call.body ?? "{}") as JsonObject).MaxResults).toBe(2);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new KinesisClient({ fetch });

    await expect(callTool("GetRecords", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});

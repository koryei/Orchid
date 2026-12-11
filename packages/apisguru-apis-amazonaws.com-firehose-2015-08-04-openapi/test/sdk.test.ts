import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  FirehoseApiError,
  FirehoseClient,
  OPERATION_IDS,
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

const BASE = "https://firehose.us-east-1.amazonaws.com";
const STREAM = "orders-stream";
const ROLE = "arn:aws:iam::123456789012:role/firehose-delivery-role";
const BUCKET = "arn:aws:s3:::orders-bucket";

describe("FirehoseClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/#X-Amz-Target=Firehose_20150804.ListDeliveryStreams")).toBe(
      `${BASE}/#X-Amz-Target=Firehose_20150804.ListDeliveryStreams`
    );
    expect(new FirehoseClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://firehose.eu-west-1.amazonaws.com/"
    );
  });

  test("putRecord POSTs JSON with the X-Amz-Target header", async () => {
    const { fetch, calls } = mockFetch(() => json({ RecordId: "rec-1", Encrypted: true }));
    const client = new FirehoseClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.putRecord({
      DeliveryStreamName: STREAM,
      Record: { Data: "aGVsbG8=" },
    });

    expect(res.RecordId).toBe("rec-1");
    expect(res.Encrypted).toBe(true);
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=Firehose_20150804.PutRecord`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe("Firehose_20150804.PutRecord");
    expect(call.headers.get("Content-Type")).toBe("application/x-amz-json-1.1");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.DeliveryStreamName).toBe(STREAM);
    expect((sent.Record as JsonObject).Data).toBe("aGVsbG8=");
  });

  test("createDeliveryStream sends the S3 destination configuration", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ DeliveryStreamARN: "arn:aws:firehose:us-east-1:123456789012:deliverystream/orders" })
    );
    const client = new FirehoseClient({ fetch });

    const res = await client.createDeliveryStream({
      DeliveryStreamName: STREAM,
      DeliveryStreamType: "DirectPut",
      S3DestinationConfiguration: { RoleARN: ROLE, BucketARN: BUCKET },
    });

    expect(res.DeliveryStreamARN).toContain("deliverystream/orders");
    const sent = JSON.parse(callAt(calls, 0).body ?? "{}") as JsonObject;
    const s3 = sent.S3DestinationConfiguration as JsonObject;
    expect(s3.BucketARN).toBe(BUCKET);
    expect(sent.DeliveryStreamType).toBe("DirectPut");
  });

  test("describeDeliveryStream returns the delivery stream description", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        DeliveryStreamDescription: {
          DeliveryStreamName: STREAM,
          DeliveryStreamARN: "arn:aws:firehose:us-east-1:123456789012:deliverystream/orders",
          DeliveryStreamStatus: "ACTIVE",
          DeliveryStreamType: "DirectPut",
          VersionId: "7",
          Destinations: [{ DestinationId: "destinationId-000000000001" }],
          HasMoreDestinations: false,
        },
      })
    );
    const client = new FirehoseClient({ fetch });

    const res = await client.describeDeliveryStream({
      DeliveryStreamName: STREAM,
      Limit: 1,
      ExclusiveStartDestinationId: "destinationId-000000000001",
    });

    expect(res.DeliveryStreamDescription?.DeliveryStreamStatus).toBe("ACTIVE");
    expect(res.DeliveryStreamDescription?.Destinations).toHaveLength(1);
    const sent = JSON.parse(callAt(calls, 0).body ?? "{}") as JsonObject;
    expect(sent.Limit).toBe(1);
    expect(sent.ExclusiveStartDestinationId).toBe("destinationId-000000000001");
  });

  test("listDeliveryStreams forwards pagination fields", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ DeliveryStreamNames: [STREAM], HasMoreDeliveryStreams: true })
    );
    const client = new FirehoseClient({ fetch });

    const res = await client.listDeliveryStreams({
      Limit: 2,
      ExclusiveStartDeliveryStreamName: STREAM,
    });

    expect(res.DeliveryStreamNames).toEqual([STREAM]);
    expect(res.HasMoreDeliveryStreams).toBe(true);
    const sent = JSON.parse(callAt(calls, 0).body ?? "{}") as JsonObject;
    expect(sent.Limit).toBe(2);
    expect(sent.ExclusiveStartDeliveryStreamName).toBe(STREAM);
  });

  test("putRecordBatch reports failed record counts", async () => {
    const { fetch } = mockFetch(() =>
      json({
        FailedPutCount: 1,
        Encrypted: false,
        RequestResponses: [
          { RecordId: "rec-1" },
          { ErrorCode: "ServiceUnavailableException", ErrorMessage: "retry" },
        ],
      })
    );
    const client = new FirehoseClient({ fetch });

    const res = await client.putRecordBatch({
      DeliveryStreamName: STREAM,
      Records: [{ Data: "aA==" }, { Data: "aQ==" }],
    });

    expect(res.FailedPutCount).toBe(1);
    expect(res.RequestResponses?.[1]?.ErrorCode).toBe("ServiceUnavailableException");
  });

  test("listTagsForDeliveryStream returns tags and the has-more flag", async () => {
    const { fetch } = mockFetch(() =>
      json({ Tags: [{ Key: "team", Value: "platform" }], HasMoreTags: false })
    );
    const client = new FirehoseClient({ fetch });

    const res = await client.listTagsForDeliveryStream({ DeliveryStreamName: STREAM });

    expect(res.Tags?.[0]?.Key).toBe("team");
    expect(res.HasMoreTags).toBe(false);
  });

  test("untagDeliveryStream sends the tag keys", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new FirehoseClient({ fetch });

    await client.untagDeliveryStream({ DeliveryStreamName: STREAM, TagKeys: ["team", "env"] });

    const sent = JSON.parse(callAt(calls, 0).body ?? "{}") as JsonObject;
    expect(sent.TagKeys).toEqual(["team", "env"]);
    expect(callAt(calls, 0).headers.get("X-Amz-Target")).toBe(
      "Firehose_20150804.UntagDeliveryStream"
    );
  });

  test("updateDestination is guarded by the current version id", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new FirehoseClient({ fetch });

    await client.updateDestination({
      DeliveryStreamName: STREAM,
      CurrentDeliveryStreamVersionId: "7",
      DestinationId: "destinationId-000000000001",
      ExtendedS3DestinationUpdate: { BucketARN: BUCKET },
    });

    const sent = JSON.parse(callAt(calls, 0).body ?? "{}") as JsonObject;
    expect(sent.CurrentDeliveryStreamVersionId).toBe("7");
    expect(callAt(calls, 0).url).toBe(`${BASE}/#X-Amz-Target=Firehose_20150804.UpdateDestination`);
  });

  test("retries on a 503 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("throttled", { status: 503, headers: { "Retry-After": "0" } });
      }
      return json({});
    });
    const client = new FirehoseClient({ fetch, maxRetries: 2 });

    await client.startDeliveryStreamEncryption({ DeliveryStreamName: STREAM });

    expect(calls).toHaveLength(2);
  });

  test("throws FirehoseApiError with the parsed body on a non-retryable 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "ResourceNotFoundException", message: "stream missing" }, 400)
    );
    const client = new FirehoseClient({ fetch });

    let caught: unknown;
    try {
      await client.deleteDeliveryStream({ DeliveryStreamName: "missing" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(FirehoseApiError);
    const apiError = caught as FirehoseApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.code).toBe("ResourceNotFoundException");
    expect((apiError.body as JsonObject).message).toBe("stream missing");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 502 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("bad gateway", { status: 502 }));
    const client = new FirehoseClient({ fetch, maxRetries: 1 });

    await expect(
      client.tagDeliveryStream({ DeliveryStreamName: STREAM, Tags: [{ Key: "team" }] })
    ).rejects.toBeInstanceOf(FirehoseApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new FirehoseClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(
      client.stopDeliveryStreamEncryption({ DeliveryStreamName: STREAM })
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
    const client = new FirehoseClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(
      client.deleteDeliveryStream({ DeliveryStreamName: STREAM })
    ).rejects.toThrow();
  });

  test("tolerates a malformed JSON error body", async () => {
    const { fetch } = mockFetch(() => new Response("<html>oops</html>", { status: 500 }));
    const client = new FirehoseClient({ fetch, maxRetries: 0 });

    let caught: unknown;
    try {
      await client.listDeliveryStreams({});
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(FirehoseApiError);
    expect((caught as FirehoseApiError).body).toBe("<html>oops</html>");
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/#X-Amz-Target=Firehose_20150804.PutRecord")).toBe(
      `${BASE}/#X-Amz-Target=Firehose_20150804.PutRecord`
    );
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
      expect(url.hash).toBe(`#X-Amz-Target=Firehose_20150804.${endpoint.operationId}`);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 12 unique POST operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(12);
    expect(OPERATION_IDS).toHaveLength(12);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(12);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path.startsWith("/#X-Amz-Target=Firehose_20150804.")).toBe(true);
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
    expect(findTool("PutRecord")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("PutRecord")?.inputSchema.safeParse({
        DeliveryStreamName: STREAM,
        Record: { Data: "eA==" },
      }).success
    ).toBe(true);
    expect(findTool("CreateDeliveryStream")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("CreateDeliveryStream")?.inputSchema.safeParse({
        DeliveryStreamName: "bad name!",
      }).success
    ).toBe(false);
    expect(findTool("CreateDeliveryStream")?.inputSchema.safeParse({ DeliveryStreamName: STREAM }).success).toBe(
      true
    );
    expect(
      findTool("PutRecordBatch")?.inputSchema.safeParse({
        DeliveryStreamName: STREAM,
        Records: [],
      }).success
    ).toBe(false);
    expect(
      findTool("UpdateDestination")?.inputSchema.safeParse({
        DeliveryStreamName: STREAM,
        CurrentDeliveryStreamVersionId: "not-a-version",
        DestinationId: "destinationId-000000000001",
      }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ DeliveryStreamNames: [STREAM], HasMoreDeliveryStreams: false })
    );
    const client = new FirehoseClient({ fetch });

    const res = await callTool("ListDeliveryStreams", { Limit: 5 }, client);

    expect((res as { DeliveryStreamNames?: string[] }).DeliveryStreamNames).toEqual([STREAM]);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=Firehose_20150804.ListDeliveryStreams`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe("Firehose_20150804.ListDeliveryStreams");
    expect((JSON.parse(call.body ?? "{}") as JsonObject).Limit).toBe(5);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new FirehoseClient({ fetch });

    await expect(callTool("PutRecord", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});

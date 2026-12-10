import { describe, expect, test } from "bun:test";
import {
  DynamoDbStreamsApiError,
  DynamoDbStreamsClient,
  SDK_ENDPOINTS,
  appendQuery,
} from "../src/client";
import { MCP_TOOLS, callTool, findTool, listTools } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string;
}

interface MockResponse {
  status: number;
  body: unknown;
  headers?: Record<string, string>;
}

function createMockFetch(queue: MockResponse[]): {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
} {
  const calls: RecordedCall[] = [];
  const fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : "";
    calls.push({ url, method: init?.method ?? "GET", headers, body });
    const next = queue.shift();
    const response: MockResponse = next ?? { status: 200, body: {} };
    return new Response(JSON.stringify(response.body), {
      status: response.status,
      headers: { "Content-Type": "application/x-amz-json-1.0", ...response.headers },
    });
  };
  return { fetch: fetch as typeof globalThis.fetch, calls };
}

function makeClient(
  queue: MockResponse[],
  maxRetries = 0
): { client: DynamoDbStreamsClient; calls: RecordedCall[] } {
  const mock = createMockFetch(queue);
  const client = new DynamoDbStreamsClient({
    region: "us-west-2",
    fetch: mock.fetch,
    maxRetries,
    timeoutMs: 1000,
  });
  return { client, calls: mock.calls };
}

const streamArn = "arn:aws:dynamodb:us-west-2:111122223333:table/Forum/stream/2015-05-20T20:51:10.252";
const shardId = "shardId-00000001414562045508-2bac9cd2";

describe("SDK_ENDPOINTS", () => {
  test("covers every DynamoDB Streams operation with a unique POST target", () => {
    expect(SDK_ENDPOINTS.length).toBe(4);
    expect(SDK_ENDPOINTS.length).toBe(MCP_TOOLS.length);
    const paths = new Set(SDK_ENDPOINTS.map((endpoint) => endpoint.path));
    expect(paths.size).toBe(SDK_ENDPOINTS.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path).toBe(`/#X-Amz-Target=DynamoDBStreams_20120810.${endpoint.operationId}`);
    }
  });
});

describe("DynamoDbStreamsClient", () => {
  test("sends ListStreams as a JSON POST with the X-Amz-Target header", async () => {
    const { client, calls } = makeClient([
      { status: 200, body: { Streams: [{ TableName: "Forum", StreamLabel: "2015" }] } },
    ]);
    const result = await client.listStreams({ TableName: "Forum", Limit: 10 });
    expect(result.Streams?.[0]?.TableName).toBe("Forum");
    expect(calls.length).toBe(1);
    const call = calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.url).toBe(
      "https://streams.dynamodb.us-west-2.amazonaws.com/#X-Amz-Target=DynamoDBStreams_20120810.ListStreams"
    );
    expect(call?.headers.get("X-Amz-Target")).toBe("DynamoDBStreams_20120810.ListStreams");
    expect(call?.headers.get("Content-Type")).toBe("application/x-amz-json-1.0");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ TableName: "Forum", Limit: 10 });
  });

  test("returns the shard iterator for GetShardIterator", async () => {
    const { client, calls } = makeClient([
      { status: 200, body: { ShardIterator: "iterator-1" } },
    ]);
    const result = await client.getShardIterator({
      StreamArn: streamArn,
      ShardId: shardId,
      ShardIteratorType: "TRIM_HORIZON",
    });
    expect(result.ShardIterator).toBe("iterator-1");
    expect(calls[0]?.headers.get("X-Amz-Target")).toBe(
      "DynamoDBStreams_20120810.GetShardIterator"
    );
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      StreamArn: streamArn,
      ShardId: shardId,
      ShardIteratorType: "TRIM_HORIZON",
    });
  });

  test("retries a throttled request and then succeeds", async () => {
    const { client, calls } = makeClient(
      [
        { status: 400, body: { __type: "LimitExceededException" } },
        { status: 200, body: { Records: [], NextShardIterator: "iterator-2" } },
      ],
      2
    );
    const result = await client.getRecords({ ShardIterator: "iterator-1" });
    expect(result.NextShardIterator).toBe("iterator-2");
    expect(calls.length).toBe(2);
  });

  test("throws DynamoDbStreamsApiError with the parsed error code", async () => {
    const { client } = makeClient([
      { status: 400, body: { __type: "com.amazonaws.dynamodb#ResourceNotFoundException" } },
    ]);
    let caught: unknown;
    try {
      await client.describeStream({ StreamArn: streamArn });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(DynamoDbStreamsApiError);
    const apiError = caught as DynamoDbStreamsApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.code).toBe("ResourceNotFoundException");
  });

  test("rejects foreign-origin paths", () => {
    const client = new DynamoDbStreamsClient({ region: "us-east-1" });
    expect(() => client.buildUrl("//evil.example.com/steal")).toThrow();
    expect(() => client.buildUrl("/\\evil.example.com")).toThrow();
  });

  test("appendQuery keeps the fragment and drops empty values", () => {
    expect(appendQuery("/#Target.Foo", { Limit: 5, Next: undefined })).toBe(
      "/?Limit=5#Target.Foo"
    );
    expect(appendQuery("/#Target.Foo", {})).toBe("/#Target.Foo");
  });
});

describe("MCP_TOOLS", () => {
  test("exposes one tool per SDK endpoint with a strict schema and handler", () => {
    const sdkKeys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    expect(listTools().length).toBe(MCP_TOOLS.length);
  });

  test("handlers validate input and call the SDK", async () => {
    const { client, calls } = makeClient([
      { status: 200, body: { StreamDescription: { StreamStatus: "ENABLED" } } },
    ]);
    const tool = findTool("DescribeStream");
    expect(tool).toBeDefined();
    const result = await callTool("DescribeStream", { StreamArn: streamArn }, client);
    expect(result).toEqual({ StreamDescription: { StreamStatus: "ENABLED" } });
    expect(calls[0]?.headers.get("X-Amz-Target")).toBe(
      "DynamoDBStreams_20120810.DescribeStream"
    );
  });

  test("rejects input that does not satisfy the Zod schema", async () => {
    const { client } = makeClient([{ status: 200, body: {} }]);
    const tool = findTool("GetShardIterator");
    expect(tool).toBeDefined();
    expect(
      tool?.inputSchema.safeParse({ StreamArn: streamArn, ShardId: shardId }).success
    ).toBe(false);
    let threw = false;
    try {
      await callTool("GetShardIterator", { StreamArn: streamArn }, client);
    } catch {
      threw = true;
    }
    expect(threw).toBe(true);
  });

  test("forwards the exact ListStreams input to the request body", async () => {
    const { client, calls } = makeClient([{ status: 200, body: { Streams: [] } }]);
    const input = { TableName: "Forum", Limit: 5, ExclusiveStartStreamArn: streamArn };
    await callTool("ListStreams", input, client);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(input);
    expect(calls[0]?.headers.get("X-Amz-Target")).toBe(
      "DynamoDBStreams_20120810.ListStreams"
    );
  });

  test("unknown tool names are rejected", async () => {
    let message = "";
    try {
      await callTool("NotARealOperation", {});
    } catch (error) {
      message = error instanceof Error ? error.message : "";
    }
    expect(message).toContain("Unknown MCP tool");
    expect(findTool("NotARealOperation")).toBeUndefined();
  });
});

import { describe, expect, test } from "bun:test";
import { DynamoDbApiError, DynamoDbClient, SDK_ENDPOINTS } from "../src/client";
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
): { client: DynamoDbClient; calls: RecordedCall[] } {
  const mock = createMockFetch(queue);
  const client = new DynamoDbClient({
    region: "us-west-2",
    fetch: mock.fetch,
    maxRetries,
    timeoutMs: 1000,
  });
  return { client, calls: mock.calls };
}

describe("SDK_ENDPOINTS", () => {
  test("covers every DynamoDB operation with a unique POST target", () => {
    expect(SDK_ENDPOINTS.length).toBe(MCP_TOOLS.length);
    const paths = new Set(SDK_ENDPOINTS.map((endpoint) => endpoint.path));
    expect(paths.size).toBe(SDK_ENDPOINTS.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path).toBe(`/#X-Amz-Target=DynamoDB_20120810.${endpoint.operationId}`);
    }
  });
});

describe("DynamoDbClient", () => {
  test("sends GetItem as a JSON POST with the X-Amz-Target header", async () => {
    const { client, calls } = makeClient([
      { status: 200, body: { Item: { pk: { S: "abc" } } } },
    ]);
    const result = await client.getItem({
      TableName: "Music",
      Key: { Artist: { S: "Acme Band" } },
    });
    expect(result).toEqual({ Item: { pk: { S: "abc" } } });
    expect(calls.length).toBe(1);
    const call = calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.url).toBe(
      "https://dynamodb.us-west-2.amazonaws.com/#X-Amz-Target=DynamoDB_20120810.GetItem"
    );
    expect(call?.headers.get("X-Amz-Target")).toBe("DynamoDB_20120810.GetItem");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      TableName: "Music",
      Key: { Artist: { S: "Acme Band" } },
    });
  });

  test("forwards documented query parameters for ListTables", async () => {
    const { client, calls } = makeClient([{ status: 200, body: { TableNames: ["Forum"] } }]);
    const result = await client.listTables({ Limit: 10, ExclusiveStartTableName: "Forum" });
    expect(result).toEqual({ TableNames: ["Forum"] });
    const url = calls[0]?.url ?? "";
    expect(url).toContain(
      "?Limit=10&ExclusiveStartTableName=Forum#X-Amz-Target=DynamoDB_20120810.ListTables"
    );
  });

  test("retries a throttled request and then succeeds", async () => {
    const { client, calls } = makeClient(
      [
        { status: 400, body: { __type: "RequestLimitExceeded" } },
        { status: 200, body: { Count: 1 } },
      ],
      2
    );
    const result = await client.scan({ TableName: "Music" });
    expect(result).toEqual({ Count: 1 });
    expect(calls.length).toBe(2);
  });

  test("throws DynamoDbApiError with the parsed error code", async () => {
    const { client } = makeClient([
      { status: 400, body: { __type: "com.amazonaws.dynamodb#ResourceNotFoundException" } },
    ]);
    let caught: unknown;
    try {
      await client.describeTable({ TableName: "Missing" });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(DynamoDbApiError);
    const apiError = caught as DynamoDbApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.code).toBe("ResourceNotFoundException");
  });

  test("rejects foreign-origin paths", () => {
    const client = new DynamoDbClient({ region: "us-east-1" });
    expect(() => client.buildUrl("//evil.example.com/steal")).toThrow();
    expect(() => client.buildUrl("/\\evil.example.com")).toThrow();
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
    const { client, calls } = makeClient([{ status: 200, body: { Table: { TableName: "Music" } } }]);
    const tool = findTool("DescribeTable");
    expect(tool).toBeDefined();
    const result = await callTool("DescribeTable", { TableName: "Music" }, client);
    expect(result).toEqual({ Table: { TableName: "Music" } });
    expect(calls[0]?.headers.get("X-Amz-Target")).toBe("DynamoDB_20120810.DescribeTable");
  });

  test("rejects input that does not satisfy the Zod schema", async () => {
    const { client } = makeClient([{ status: 200, body: {} }]);
    const tool = findTool("PutItem");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({ TableName: "Music" }).success).toBe(false);
    let threw = false;
    try {
      await callTool("PutItem", { TableName: "Music" }, client);
    } catch {
      threw = true;
    }
    expect(threw).toBe(true);
  });

  test("forwards the exact Kinesis destination input to the request body", async () => {
    const { client, calls } = makeClient([{ status: 200, body: { DestinationStatus: "ENABLED" } }]);
    const input = {
      TableName: "Music",
      StreamArn: "arn:aws:kinesis:us-east-1:1:stream/updates",
    };
    await callTool("EnableKinesisStreamingDestination", input, client);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(input);
    expect(calls[0]?.headers.get("X-Amz-Target")).toBe(
      "DynamoDB_20120810.EnableKinesisStreamingDestination"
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

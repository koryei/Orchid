import { describe, expect, test } from "bun:test";
import { MemoryDbApiError, MemoryDbClient, SDK_ENDPOINTS } from "../src/client";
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
      headers: { "Content-Type": "application/x-amz-json-1.1", ...response.headers },
    });
  };
  return { fetch: fetch as typeof globalThis.fetch, calls };
}

function makeClient(
  queue: MockResponse[],
  maxRetries = 0
): { client: MemoryDbClient; calls: RecordedCall[] } {
  const mock = createMockFetch(queue);
  const client = new MemoryDbClient({
    region: "us-west-2",
    fetch: mock.fetch,
    maxRetries,
    timeoutMs: 1000,
  });
  return { client, calls: mock.calls };
}

describe("SDK_ENDPOINTS", () => {
  test("covers every MemoryDB operation with a unique POST target", () => {
    expect(SDK_ENDPOINTS.length).toBe(38);
    expect(SDK_ENDPOINTS.length).toBe(MCP_TOOLS.length);
    const paths = new Set(SDK_ENDPOINTS.map((endpoint) => endpoint.path));
    expect(paths.size).toBe(SDK_ENDPOINTS.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path).toBe(`/#X-Amz-Target=AmazonMemoryDB.${endpoint.operationId}`);
    }
  });
});

describe("MemoryDbClient", () => {
  test("sends DescribeClusters as a JSON POST with the X-Amz-Target header", async () => {
    const { client, calls } = makeClient([
      { status: 200, body: { Clusters: [{ Name: "cache-1" }] } },
    ]);
    const result = await client.describeClusters({ ClusterName: "cache-1" });
    expect(result).toEqual({ Clusters: [{ Name: "cache-1" }] });
    expect(calls.length).toBe(1);
    const call = calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.url).toBe(
      "https://memory-db.us-west-2.amazonaws.com/#X-Amz-Target=AmazonMemoryDB.DescribeClusters"
    );
    expect(call?.headers.get("X-Amz-Target")).toBe("AmazonMemoryDB.DescribeClusters");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ ClusterName: "cache-1" });
  });

  test("forwards documented query parameters for DescribeUsers", async () => {
    const { client, calls } = makeClient([{ status: 200, body: { Users: [] } }]);
    const result = await client.describeUsers({ MaxResults: 25, NextToken: "page-2" });
    expect(result).toEqual({ Users: [] });
    const url = calls[0]?.url ?? "";
    expect(url).toContain(
      "?MaxResults=25&NextToken=page-2#X-Amz-Target=AmazonMemoryDB.DescribeUsers"
    );
  });

  test("retries a throttled request and then succeeds", async () => {
    const { client, calls } = makeClient(
      [
        { status: 429, body: { __type: "ThrottlingException" }, headers: { "Retry-After": "0" } },
        { status: 200, body: { ACLs: [] } },
      ],
      2
    );
    const result = await client.describeACLs({});
    expect(result).toEqual({ ACLs: [] });
    expect(calls.length).toBe(2);
  });

  test("throws MemoryDbApiError with the parsed error code", async () => {
    const { client } = makeClient([
      { status: 400, body: { __type: "com.amazonaws.memorydb#ClusterNotFoundFault" } },
    ]);
    let caught: unknown;
    try {
      await client.describeClusters({ ClusterName: "missing" });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(MemoryDbApiError);
    const apiError = caught as MemoryDbApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.code).toBe("ClusterNotFoundFault");
  });

  test("rejects foreign-origin paths", () => {
    const client = new MemoryDbClient({ region: "us-east-1" });
    expect(() => client.buildUrl("//evil.example.com/steal")).toThrow();
    expect(() => client.buildUrl("/\\evil.example.com")).toThrow();
    expect(client.buildUrl("/#X-Amz-Target=AmazonMemoryDB.ListTags")).toBe(
      "https://memory-db.us-east-1.amazonaws.com/#X-Amz-Target=AmazonMemoryDB.ListTags"
    );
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
      { status: 200, body: { SubnetGroups: [{ Name: "sg-1" }] } },
    ]);
    const tool = findTool("DescribeSubnetGroups");
    expect(tool).toBeDefined();
    const result = await callTool("DescribeSubnetGroups", { SubnetGroupName: "sg-1" }, client);
    expect(result).toEqual({ SubnetGroups: [{ Name: "sg-1" }] });
    expect(calls[0]?.headers.get("X-Amz-Target")).toBe("AmazonMemoryDB.DescribeSubnetGroups");
  });

  test("rejects input that does not satisfy the Zod schema", async () => {
    const { client } = makeClient([{ status: 200, body: {} }]);
    const tool = findTool("CreateUser");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({ UserName: "app-user" }).success).toBe(false);
    let threw = false;
    try {
      await callTool("CreateUser", { UserName: "app-user" }, client);
    } catch {
      threw = true;
    }
    expect(threw).toBe(true);
  });

  test("forwards the exact tag input to the request body", async () => {
    const { client, calls } = makeClient([{ status: 200, body: { TagList: [] } }]);
    const input = {
      ResourceArn: "arn:aws:memorydb:us-east-1:1:cluster/cache-1",
      Tags: [{ Key: "env", Value: "prod" }],
    };
    await callTool("TagResource", input, client);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(input);
    expect(calls[0]?.headers.get("X-Amz-Target")).toBe("AmazonMemoryDB.TagResource");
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

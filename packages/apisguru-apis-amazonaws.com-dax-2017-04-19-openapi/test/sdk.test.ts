import { describe, expect, test } from "bun:test";
import { DaxApiError, DaxClient, SDK_ENDPOINTS } from "../src/client";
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
): { client: DaxClient; calls: RecordedCall[] } {
  const mock = createMockFetch(queue);
  const client = new DaxClient({
    region: "us-west-2",
    fetch: mock.fetch,
    maxRetries,
    timeoutMs: 1000,
  });
  return { client, calls: mock.calls };
}

describe("SDK_ENDPOINTS", () => {
  test("covers every DAX operation with a unique POST target", () => {
    expect(SDK_ENDPOINTS.length).toBe(21);
    expect(SDK_ENDPOINTS.length).toBe(MCP_TOOLS.length);
    const paths = new Set(SDK_ENDPOINTS.map((endpoint) => endpoint.path));
    expect(paths.size).toBe(SDK_ENDPOINTS.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path).toBe(`/#X-Amz-Target=AmazonDAXV3.${endpoint.operationId}`);
    }
  });
});

describe("DaxClient", () => {
  test("sends CreateCluster as a JSON POST with the X-Amz-Target header", async () => {
    const { client, calls } = makeClient([
      { status: 200, body: { Cluster: { ClusterName: "demo" } } },
    ]);
    const body = {
      ClusterName: "demo",
      NodeType: "dax.r4.large",
      ReplicationFactor: 3,
      IamRoleArn: "arn:aws:iam::123456789012:role/dax",
    };
    const result = await client.createCluster(body);
    expect(result).toEqual({ Cluster: { ClusterName: "demo" } });
    expect(calls.length).toBe(1);
    const call = calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.url).toBe(
      "https://dax.us-west-2.amazonaws.com/#X-Amz-Target=AmazonDAXV3.CreateCluster"
    );
    expect(call?.headers.get("X-Amz-Target")).toBe("AmazonDAXV3.CreateCluster");
    expect(JSON.parse(call?.body ?? "{}")).toEqual(body);
  });

  test("retries a throttled request and then succeeds", async () => {
    const { client, calls } = makeClient(
      [
        { status: 503, body: { __type: "ThrottlingException" } },
        { status: 200, body: { Clusters: [] } },
      ],
      2
    );
    const result = await client.describeClusters({});
    expect(result).toEqual({ Clusters: [] });
    expect(calls.length).toBe(2);
  });

  test("honours Retry-After on a 429 response", async () => {
    const { client, calls } = makeClient(
      [
        { status: 429, body: {}, headers: { "Retry-After": "0" } },
        { status: 200, body: { SubnetGroups: [] } },
      ],
      1
    );
    const result = await client.describeSubnetGroups({});
    expect(result).toEqual({ SubnetGroups: [] });
    expect(calls.length).toBe(2);
  });

  test("throws DaxApiError with the parsed error code", async () => {
    const { client } = makeClient([
      { status: 400, body: { __type: "com.amazonaws.dax#ClusterNotFoundFault" } },
    ]);
    let caught: unknown;
    try {
      await client.describeClusters({ ClusterNames: ["missing"] });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(DaxApiError);
    const apiError = caught as DaxApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.code).toBe("ClusterNotFoundFault");
  });

  test("rejects foreign-origin paths", () => {
    const client = new DaxClient({ region: "us-east-1" });
    expect(() => client.buildUrl("//evil.example.com/steal")).toThrow();
    expect(() => client.buildUrl("/\\evil.example.com")).toThrow();
  });

  test("aborts a request that exceeds the timeout", async () => {
    const slowFetch = (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = new DaxClient({
      fetch: slowFetch as typeof globalThis.fetch,
      timeoutMs: 5,
      maxRetries: 0,
    });
    let message = "";
    try {
      await client.listTags({ ResourceName: "arn:aws:dax:us-east-1:1:cache/demo" });
    } catch (error) {
      message = error instanceof Error ? error.message : "";
    }
    expect(message).toContain("aborted");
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
      { status: 200, body: { ParameterGroups: [{ ParameterGroupName: "default" }] } },
    ]);
    const tool = findTool("DescribeParameterGroups");
    expect(tool).toBeDefined();
    const result = await callTool("DescribeParameterGroups", {}, client);
    expect(result).toEqual({ ParameterGroups: [{ ParameterGroupName: "default" }] });
    expect(calls[0]?.headers.get("X-Amz-Target")).toBe("AmazonDAXV3.DescribeParameterGroups");
  });

  test("rejects input that does not satisfy the Zod schema", async () => {
    const { client } = makeClient([{ status: 200, body: {} }]);
    const tool = findTool("CreateCluster");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({ ClusterName: "demo" }).success).toBe(false);
    let threw = false;
    try {
      await callTool("CreateCluster", { ClusterName: "demo" }, client);
    } catch {
      threw = true;
    }
    expect(threw).toBe(true);
  });

  test("strips undocumented properties from the request body", async () => {
    const { client, calls } = makeClient([{ status: 200, body: { Tags: [] } }]);
    await callTool(
      "ListTags",
      { ResourceName: "arn:aws:dax:us-east-1:1:cache/demo", Unexpected: "dropped" },
      client
    );
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      ResourceName: "arn:aws:dax:us-east-1:1:cache/demo",
    });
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

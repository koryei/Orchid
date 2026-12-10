import { describe, expect, test } from "bun:test";
import { RdsApiError, RdsClient, SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

interface MockResponse {
  status: number;
  body: string;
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
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    const next = queue.shift() ?? { status: 200, body: "<ok/>" };
    return new Response(next.body, {
      status: next.status,
      headers: { "Content-Type": "text/xml", ...next.headers },
    });
  };
  return { fetch: fetch as typeof globalThis.fetch, calls };
}

function makeClient(
  queue: MockResponse[],
  maxRetries = 0
): { client: RdsClient; calls: RecordedCall[] } {
  const mock = createMockFetch(queue);
  const client = new RdsClient({
    region: "us-west-2",
    fetch: mock.fetch,
    maxRetries,
    timeoutMs: 1000,
    baseDelayMs: 1,
  });
  return { client, calls: mock.calls };
}

const DB_INSTANCE_XML = `<DescribeDBInstancesResponse><DescribeDBInstancesResult>
<DBInstances><DBInstance><DBInstanceIdentifier>db-1</DBInstanceIdentifier></DBInstance></DBInstances>
</DescribeDBInstancesResult></DescribeDBInstancesResponse>`;

describe("SDK_ENDPOINTS", () => {
  test("covers every GET and POST action of the OpenAPI document", () => {
    expect(SDK_ENDPOINTS.length).toBe(108);
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const paths = new Set(SDK_ENDPOINTS.map((endpoint) => endpoint.path));
    expect(paths.size).toBe(54);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(["GET", "POST"]).toContain(endpoint.method);
      expect(endpoint.path.startsWith("/#Action=")).toBe(true);
    }
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.has("GET /#Action=DescribeDBInstances")).toBe(true);
    expect(keys.has("POST /#Action=DescribeDBInstances")).toBe(true);
  });
});

describe("RdsClient", () => {
  test("sends DescribeDBInstances as a GET with Action and Version query parameters", async () => {
    const { client, calls } = makeClient([{ status: 200, body: DB_INSTANCE_XML }]);
    const result = await client.describeDBInstances({ DBInstanceIdentifier: "db-1" });
    expect(result.status).toBe(200);
    expect(result.text).toBe(DB_INSTANCE_XML);
    expect(calls.length).toBe(1);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.url).toBe(
      "https://rds.us-west-2.amazonaws.com/?DBInstanceIdentifier=db-1&Action=DescribeDBInstances&Version=2014-09-01#Action=DescribeDBInstances"
    );
  });

  test("sends a POST with the action in the query string and form-encoded parameters", async () => {
    const { client, calls } = makeClient([{ status: 200, body: "<ok/>" }]);
    await client.invoke(
      "POST",
      "CreateDBSnapshot",
      { DBInstanceIdentifier: "db-1", DBSnapshotIdentifier: "snap-1", Tags: ["env", "prod"] },
      { method: "POST" }
    );
    const call = calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.url).toBe(
      "https://rds.us-west-2.amazonaws.com/?Action=CreateDBSnapshot&Version=2014-09-01#Action=CreateDBSnapshot"
    );
    expect(call?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    const form = new URLSearchParams(call?.body ?? "");
    expect(form.get("DBInstanceIdentifier")).toBe("db-1");
    expect(form.get("DBSnapshotIdentifier")).toBe("snap-1");
    expect(form.getAll("Tags.member.1")).toEqual(["env"]);
  });

  test("rejects missing required parameters before any request is sent", async () => {
    const { client, calls } = makeClient([{ status: 200, body: "<ok/>" }]);
    await expect(client.describeDBParameters({})).rejects.toThrow(/Missing required parameter/);
    await expect(
      client.describeDBInstances({ NotAParameter: "x" })
    ).rejects.toThrow(/Unknown parameter/);
    expect(calls.length).toBe(0);
  });

  test("retries a throttled request and then succeeds", async () => {
    const { client, calls } = makeClient(
      [
        {
          status: 429,
          body: "<ErrorResponse><Error><Code>Throttling</Code><Message>slow down</Message></Error></ErrorResponse>",
          headers: { "Retry-After": "0" },
        },
        { status: 200, body: DB_INSTANCE_XML },
      ],
      2
    );
    const result = await client.describeDBInstances();
    expect(result.status).toBe(200);
    expect(calls.length).toBe(2);
  });

  test("throws RdsApiError carrying the XML error code", async () => {
    const { client } = makeClient([
      {
        status: 404,
        body: "<ErrorResponse><Error><Code>DBInstanceNotFound</Code><Message>gone</Message></Error></ErrorResponse>",
      },
    ]);
    let caught: unknown;
    try {
      await client.describeDBInstances({ DBInstanceIdentifier: "missing" });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(RdsApiError);
    const apiError = caught as RdsApiError;
    expect(apiError.status).toBe(404);
    expect(apiError.code).toBe("DBInstanceNotFound");
    expect(apiError.message).toContain("gone");
  });

  test("rejects foreign-origin paths (SSRF guard)", () => {
    const client = new RdsClient({ region: "us-east-1" });
    expect(() => client.buildUrl("//evil.example.com/steal")).toThrow();
    expect(() => client.buildUrl("/\\evil.example.com")).toThrow();
    expect(client.buildUrl("/#Action=ListTagsForResource")).toBe(
      "https://rds.us-east-1.amazonaws.com/#Action=ListTagsForResource"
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
    const names = new Set(MCP_TOOLS.map((tool) => tool.name));
    expect(names.size).toBe(MCP_TOOLS.length);
  });

  test("handlers validate the input and call the SDK", async () => {
    const { client, calls } = makeClient([{ status: 200, body: DB_INSTANCE_XML }]);
    const tool = MCP_TOOLS.find((entry) => entry.name === "POST_DescribeDBInstances");
    expect(tool).toBeDefined();
    const result = await tool?.handler({ DBInstanceIdentifier: "db-1", MaxRecords: 20 }, client);
    expect((result as { status: number }).status).toBe(200);
    expect(calls[0]?.method).toBe("POST");
    const form = new URLSearchParams(calls[0]?.body ?? "");
    expect(form.get("DBInstanceIdentifier")).toBe("db-1");
    expect(form.get("MaxRecords")).toBe("20");
  });

  test("rejects input that does not satisfy the Zod schema", async () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "GET_DescribeDBInstances");
    expect(tool?.inputSchema.safeParse({ MaxRecords: "twenty" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ Unknown: "field" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ MaxRecords: 20 }).success).toBe(true);
  });

  test("unknown tool names are rejected", async () => {
    const { findTool, callTool } = await import("../src/mcp");
    expect(findTool("GET_NotARealOperation")).toBeUndefined();
    await expect(callTool("GET_NotARealOperation", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});

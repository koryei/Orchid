import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  NeptuneApiError,
  NeptuneClient,
  SDK_ENDPOINTS,
  appendQuery,
  createClient,
  resolveSameOrigin,
  sanitizeHeaderValue,
  serializeParams,
} from "../src/client";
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

function xml(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "text/xml" } });
}

function callAt(calls: RecordedCall[], index: number): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}

const BASE = "https://rds.us-east-1.amazonaws.com";

describe("helpers", () => {
  test("serializeParams flattens nested values into AWS Query member entries", () => {
    const entries = serializeParams({
      Tags: [{ Key: "env", Value: "prod" }],
      SubnetIds: ["subnet-1", "subnet-2"],
      Port: 8182,
      Skipped: undefined,
    });
    expect(entries).toEqual([
      ["Tags.member.1.Key", "env"],
      ["Tags.member.1.Value", "prod"],
      ["SubnetIds.member.1", "subnet-1"],
      ["SubnetIds.member.2", "subnet-2"],
      ["Port", "8182"],
    ]);
  });

  test("serializeParams drops prototype pollution keys", () => {
    const payload = JSON.parse('{"__proto__":{"polluted":true},"Ok":"yes"}') as { Ok: string };
    const entries = serializeParams(payload);
    expect(entries).toEqual([["Ok", "yes"]]);
  });

  test("appendQuery preserves the fragment and existing query", () => {
    expect(appendQuery("/#Action=X", [["Version", "2014-10-31"]])).toBe(
      "/?Version=2014-10-31#Action=X"
    );
    expect(appendQuery("/p?x=0#f", [["a", "1"]])).toBe("/p?x=0&a=1#f");
    expect(appendQuery("/p", [])).toBe("/p");
    expect(appendQuery("/p", { a: "1", b: undefined })).toBe("/p?a=1");
  });

  test("resolveSameOrigin refuses foreign origins", () => {
    expect(resolveSameOrigin(BASE, "/#Action=X")).toBe(`${BASE}/#Action=X`);
    expect(() => resolveSameOrigin(BASE, "//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "/\\evil.example.com/x")).toThrow(/foreign origin/);
  });

  test("sanitizeHeaderValue rejects CRLF injection", () => {
    expect(sanitizeHeaderValue("ok")).toBe("ok");
    expect(() => sanitizeHeaderValue("a\r\nInjected: 1")).toThrow(/CRLF/);
  });
});

describe("NeptuneClient", () => {
  test("defaults to the documented us-east-1 endpoint and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/#Action=X")).toBe(`${BASE}/#Action=X`);
    expect(new NeptuneClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://rds.eu-west-1.amazonaws.com/"
    );
  });

  test("GET keeps parameters in the query string", async () => {
    const { fetch, calls } = mockFetch(() => xml("<DescribeDBClustersResponse/>"));
    const client = new NeptuneClient({ fetch });

    const body = await client.get("DescribeDBClusters", { MaxRecords: 10, Marker: "m1" });

    expect(body).toContain("DescribeDBClustersResponse");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.body).toBeUndefined();
    const url = new URL(call.url);
    expect(url.origin).toBe(BASE);
    expect(url.searchParams.get("Action")).toBe("DescribeDBClusters");
    expect(url.searchParams.get("Version")).toBe("2014-10-31");
    expect(url.searchParams.get("MaxRecords")).toBe("10");
    expect(url.searchParams.get("Marker")).toBe("m1");
  });

  test("POST sends an AWS Query form body", async () => {
    const { fetch, calls } = mockFetch(() => xml("<CreateDBClusterResponse/>"));
    const client = new NeptuneClient({ fetch, headers: { "X-Amz-Security-Token": "tok" } });

    await client.post("CreateDBCluster", {
      DBClusterIdentifier: "my-cluster",
      Engine: "neptune",
      Tags: [{ Key: "env", Value: "prod" }],
    });

    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toContain("application/x-www-form-urlencoded");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("tok");
    const form = new URLSearchParams(call.body ?? "");
    expect(form.get("Action")).toBe("CreateDBCluster");
    expect(form.get("DBClusterIdentifier")).toBe("my-cluster");
    expect(form.get("Engine")).toBe("neptune");
    expect(form.get("Tags.member.1.Key")).toBe("env");
  });

  test("credentials provider headers are applied per request", async () => {
    const { fetch, calls } = mockFetch(() => xml("<ok/>"));
    const client = new NeptuneClient({
      fetch,
      credentials: () => ({ Authorization: "AWS4-HMAC-SHA256 Credential=abc" }),
    });

    await client.get("DescribeDBInstances");

    expect(callAt(calls, 0).headers.get("Authorization")).toContain("AWS4-HMAC-SHA256");
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return xml("<DescribeDBClustersResponse/>");
    });
    const client = new NeptuneClient({ fetch, maxRetries: 2 });

    const body = await client.get("DescribeDBClusters");

    expect(body).toContain("DescribeDBClustersResponse");
    expect(calls).toHaveLength(2);
  });

  test("throws NeptuneApiError with the parsed error code on a 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      xml(
        "<ErrorResponse><Error><Code>DBClusterNotFoundFault</Code><Message>missing</Message></Error></ErrorResponse>",
        400
      )
    );
    const client = new NeptuneClient({ fetch });

    let caught: unknown;
    try {
      await client.get("DescribeDBClusters", { DBClusterIdentifier: "nope" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(NeptuneApiError);
    const apiError = caught as NeptuneApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.code).toBe("DBClusterNotFoundFault");
    expect(apiError.body).toContain("missing");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new NeptuneClient({ fetch, maxRetries: 1 });

    await expect(client.get("DescribeDBClusters")).rejects.toBeInstanceOf(NeptuneApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new NeptuneClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.get("DescribeDBClusters")).rejects.toThrow();
  });

  test("rejects CRLF in caller-supplied headers before any request", async () => {
    const { fetch, calls } = mockFetch(() => xml("<ok/>"));
    const client = new NeptuneClient({ fetch });

    await expect(
      client.get("DescribeDBClusters", {}, { headers: { "X-Test": "a\r\nInjected: 1" } })
    ).rejects.toThrow(/CRLF/);
    expect(calls).toHaveLength(0);
  });

  test("every SDK endpoint path resolves onto the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares both GET and POST for all 69 Neptune actions", () => {
    expect(SDK_ENDPOINTS).toHaveLength(138);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(138);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/#Action=")).toBe(true);
      expect(endpoint.operationId).toBe(`${endpoint.method}_${endpoint.path.slice(9)}`);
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

  test("input schemas are strict and enforce required parameters", () => {
    expect(findTool("POST_DescribeDBClusters")?.inputSchema.safeParse({}).success).toBe(true);
    expect(findTool("POST_DescribeDBClusters")?.inputSchema.safeParse({ MaxRecords: 5 }).success).toBe(
      true
    );
    expect(
      findTool("POST_DescribeDBClusters")?.inputSchema.safeParse({ MaxRecords: "5" }).success
    ).toBe(true);
    expect(
      findTool("POST_DescribeDBClusters")?.inputSchema.safeParse({ MaxRecords: true }).success
    ).toBe(false);
    expect(findTool("POST_DescribeDBClusters")?.inputSchema.safeParse({ Bogus: true }).success).toBe(
      false
    );
    expect(findTool("POST_CreateDBCluster")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("POST_CreateDBCluster")?.inputSchema.safeParse({
        DBClusterIdentifier: "c1",
        Engine: "neptune",
      }).success
    ).toBe(true);
    expect(
      findTool("POST_CreateDBCluster")?.inputSchema.safeParse({
        DBClusterIdentifier: "c1",
        Engine: "neptune",
        GlobalClusterIdentifier: "1bad",
      }).success
    ).toBe(false);
    expect(
      findTool("POST_CreateDBCluster")?.inputSchema.safeParse({
        DBClusterIdentifier: "c1",
        Engine: "neptune",
        ServerlessV2ScalingConfiguration: { MinCapacity: 8, MaxCapacity: 40 },
      }).success
    ).toBe(true);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => xml("<TagListMessage/>"));
    const client = new NeptuneClient({ fetch });

    const res = await callTool(
      "GET_ListTagsForResource",
      { ResourceName: "arn:aws:rds:us-east-1:123456789012:cluster:c1" },
      client
    );

    expect(res).toContain("TagListMessage");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    const url = new URL(call.url);
    expect(url.searchParams.get("Action")).toBe("ListTagsForResource");
    expect(url.searchParams.get("ResourceName")).toBe(
      "arn:aws:rds:us-east-1:123456789012:cluster:c1"
    );
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => xml("<ok/>"));
    const client = new NeptuneClient({ fetch });

    await expect(callTool("POST_CreateDBCluster", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});

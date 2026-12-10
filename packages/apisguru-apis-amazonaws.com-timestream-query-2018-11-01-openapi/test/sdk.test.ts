import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  TimestreamQueryApiError,
  TimestreamQueryClient,
  createClient,
  type JsonObject,
} from "../src/client";
import { appendQuery, resolveSameOrigin, sanitizeHeaderValue, splitTargetTemplate } from "../src/transport";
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

const BASE = "https://query.timestream.us-east-1.amazonaws.com";
const RESOURCE_ARN = "arn:aws:timestream:us-east-1:123456789012:dashboard/db1";

describe("transport helpers", () => {
  test("splitTargetTemplate separates the AWS JSON target header from the path", () => {
    expect(splitTargetTemplate("/#X-Amz-Target=Timestream_20181101.Query")).toEqual({
      path: "/",
      headerName: "X-Amz-Target",
      headerValue: "Timestream_20181101.Query",
    });
    expect(splitTargetTemplate("/plain")).toEqual({
      path: "/plain",
      headerName: null,
      headerValue: null,
    });
  });

  test("appendQuery drops empty values and expands arrays", () => {
    expect(appendQuery("/", { MaxResults: undefined, NextToken: undefined })).toBe("/");
    expect(appendQuery("/", { MaxResults: 5 })).toBe("/?MaxResults=5");
    expect(appendQuery("/x?y=0", { TagKeys: ["a", "b"] })).toBe("/x?y=0&TagKeys=a&TagKeys=b");
  });

  test("resolveSameOrigin refuses foreign origins", () => {
    expect(resolveSameOrigin(BASE, "/")).toBe(`${BASE}/`);
    expect(() => resolveSameOrigin(BASE, "//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "/\\evil.example.com/x")).toThrow(/foreign origin/);
  });

  test("sanitizeHeaderValue rejects CRLF injection", () => {
    expect(sanitizeHeaderValue("X-Test", "ok")).toBe("ok");
    expect(() => sanitizeHeaderValue("X-Test", "a\r\nInjected: 1")).toThrow(/CR or LF/);
  });
});

describe("TimestreamQueryClient", () => {
  test("defaults to the us-east-1 endpoint and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/")).toBe(`${BASE}/`);
    expect(new TimestreamQueryClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://query.timestream.eu-west-1.amazonaws.com/"
    );
  });

  test("query POSTs the body to the service root with the target header", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        QueryId: "Q1",
        Rows: [{ Data: [{ ScalarValue: "1" }] }],
        ColumnInfo: [{ Name: "c", Type: { ScalarType: "BIGINT" } }],
      })
    );
    const client = new TimestreamQueryClient({ fetch });

    const res = await client.query({ QueryString: "select 1", MaxRows: 10 });

    expect(res.QueryId).toBe("Q1");
    expect(res.Rows).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/?MaxRows=10`);
    expect(call.headers.get("X-Amz-Target")).toBe("Timestream_20181101.Query");
    expect(call.headers.get("Content-Type")).toBe("application/x-amz-json-1.0");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.QueryString).toBe("select 1");
    expect(sent.MaxRows).toBeUndefined();
  });

  test("cancelQuery sends the QueryId in the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ CancellationMessage: "canceled" }));
    const client = new TimestreamQueryClient({ fetch });

    const res = await client.cancelQuery({ QueryId: "Q1" });

    expect(res.CancellationMessage).toBe("canceled");
    const call = callAt(calls, 0);
    expect(call.headers.get("X-Amz-Target")).toBe("Timestream_20181101.CancelQuery");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ QueryId: "Q1" });
  });

  test("listTagsForResource keeps pagination in the query and the ARN in the body", async () => {
    const { fetch, calls } = mockFetch(() => json({ Tags: [{ Key: "env", Value: "prod" }] }));
    const client = new TimestreamQueryClient({ fetch });

    const res = await client.listTagsForResource({
      ResourceARN: RESOURCE_ARN,
      MaxResults: 5,
      NextToken: "t1",
    });

    expect(res.Tags[0]?.Key).toBe("env");
    const call = callAt(calls, 0);
    const url = new URL(call.url);
    expect(url.searchParams.get("MaxResults")).toBe("5");
    expect(url.searchParams.get("NextToken")).toBe("t1");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.ResourceARN).toBe(RESOURCE_ARN);
    expect(sent.MaxResults).toBeUndefined();
  });

  test("describeEndpoints posts an empty object", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Endpoints: [{ Address: "query.timestream.us-east-1.amazonaws.com", CachePeriodInMinutes: 60 }] })
    );
    const client = new TimestreamQueryClient({ fetch });

    const res = await client.describeEndpoints();

    expect(res.Endpoints[0]?.CachePeriodInMinutes).toBe(60);
    const call = callAt(calls, 0);
    expect(call.body).toBe("{}");
    expect(call.headers.get("X-Amz-Target")).toBe("Timestream_20181101.DescribeEndpoints");
  });

  test("updateScheduledQuery sends the state in the body", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new TimestreamQueryClient({ fetch });

    await client.updateScheduledQuery({ ScheduledQueryArn: RESOURCE_ARN, State: "DISABLED" });

    const call = callAt(calls, 0);
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      ScheduledQueryArn: RESOURCE_ARN,
      State: "DISABLED",
    });
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ ScheduledQueries: [] });
    });
    const client = new TimestreamQueryClient({ fetch, maxRetries: 2 });

    const res = await client.listScheduledQueries();

    expect(res.ScheduledQueries).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("throws TimestreamQueryApiError with the parsed body on a 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "ValidationException", message: "bad query" }, 400)
    );
    const client = new TimestreamQueryClient({ fetch });

    let caught: unknown;
    try {
      await client.prepareQuery({ QueryString: "select" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(TimestreamQueryApiError);
    const apiError = caught as TimestreamQueryApiError;
    expect(apiError.status).toBe(400);
    expect((apiError.body as JsonObject).message).toBe("bad query");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new TimestreamQueryClient({ fetch, maxRetries: 1 });

    await expect(client.deleteScheduledQuery({ ScheduledQueryArn: RESOURCE_ARN })).rejects.toBeInstanceOf(
      TimestreamQueryApiError
    );
    expect(calls).toHaveLength(2);
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new TimestreamQueryClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.listScheduledQueries()).rejects.toThrow();
  });

  test("every endpoint template resolves onto the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const target = splitTargetTemplate(endpoint.path);
      const url = new URL(client.buildUrl(target.path));
      expect(url.origin).toBe(BASE);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 13 unique operations matching the OpenAPI document", () => {
    expect(SDK_ENDPOINTS).toHaveLength(13);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(13);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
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
    expect(findTool("CancelQuery")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("CancelQuery")?.inputSchema.safeParse({ QueryId: "Q1" }).success).toBe(true);
    expect(findTool("CancelQuery")?.inputSchema.safeParse({ QueryId: "../etc" }).success).toBe(false);
    expect(
      findTool("UpdateScheduledQuery")?.inputSchema.safeParse({
        ScheduledQueryArn: RESOURCE_ARN,
        State: "PAUSED",
      }).success
    ).toBe(false);
    expect(findTool("TagResource")?.inputSchema.safeParse({ ResourceARN: RESOURCE_ARN }).success).toBe(
      false
    );
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ QueryString: "select 1", Columns: [], Parameters: [] })
    );
    const client = new TimestreamQueryClient({ fetch });

    const res = await callTool(
      "PrepareQuery",
      { QueryString: "select 1", ValidateOnly: true },
      client
    );

    expect((res as { QueryString: string }).QueryString).toBe("select 1");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe("Timestream_20181101.PrepareQuery");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ QueryString: "select 1", ValidateOnly: true });
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new TimestreamQueryClient({ fetch });

    await expect(callTool("CancelQuery", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});

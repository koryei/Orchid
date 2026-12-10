import { describe, expect, test } from "bun:test";
import {
  CurApiError,
  CurClient,
  DEFAULT_BASE_URL,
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

const BASE = "https://cur.us-east-1.amazonaws.com";
const REPORT_NAME = "ExampleReport";

const definition = {
  ReportName: REPORT_NAME,
  TimeUnit: "HOURLY" as const,
  Format: "textORcsv" as const,
  Compression: "GZIP" as const,
  AdditionalSchemaElements: ["RESOURCES" as const],
  S3Bucket: "example-s3-bucket",
  S3Prefix: "exampleprefix",
  S3Region: "us-east-1" as const,
};

describe("CurClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/#X-Amz-Target=AWSOrigamiServiceGatewayService.DescribeReportDefinitions")).toBe(
      `${BASE}/#X-Amz-Target=AWSOrigamiServiceGatewayService.DescribeReportDefinitions`
    );
    expect(new CurClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://cur.eu-west-1.amazonaws.com/"
    );
  });

  test("putReportDefinition POSTs JSON with the X-Amz-Target header", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CurClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    await client.putReportDefinition({ ReportDefinition: definition });

    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=AWSOrigamiServiceGatewayService.PutReportDefinition`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe(
      "AWSOrigamiServiceGatewayService.PutReportDefinition"
    );
    expect(call.headers.get("Content-Type")).toBe("application/x-amz-json-1.1");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect((sent.ReportDefinition as JsonObject).ReportName).toBe(REPORT_NAME);
  });

  test("describeReportDefinitions keeps pagination params in the query string before the fragment", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ ReportDefinitions: [definition], NextToken: "tok-2" })
    );
    const client = new CurClient({ fetch });

    const res = await client.describeReportDefinitions({ MaxResults: 5, NextToken: "tok-1" });

    expect(res.NextToken).toBe("tok-2");
    expect(res.ReportDefinitions?.[0]?.S3Bucket).toBe("example-s3-bucket");
    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/?MaxResults=5&NextToken=tok-1#X-Amz-Target=AWSOrigamiServiceGatewayService.DescribeReportDefinitions`
    );
  });

  test("deleteReportDefinition returns the response message", async () => {
    const { fetch, calls } = mockFetch(() => json({ ResponseMessage: "Report deleted" }));
    const client = new CurClient({ fetch });

    const res = await client.deleteReportDefinition({ ReportName: REPORT_NAME });

    expect(res.ResponseMessage).toBe("Report deleted");
    const call = callAt(calls, 0);
    expect(call.headers.get("X-Amz-Target")).toBe(
      "AWSOrigamiServiceGatewayService.DeleteReportDefinition"
    );
  });

  test("modifyReportDefinition sends the report definition body", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CurClient({ fetch });

    await client.modifyReportDefinition({
      ReportName: REPORT_NAME,
      ReportDefinition: { ...definition, TimeUnit: "DAILY" },
    });

    const call = callAt(calls, 0);
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect((sent.ReportDefinition as JsonObject).TimeUnit).toBe("DAILY");
    expect(call.url).toBe(
      `${BASE}/#X-Amz-Target=AWSOrigamiServiceGatewayService.ModifyReportDefinition`
    );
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
      return json({ ResponseMessage: "ok" });
    });
    const client = new CurClient({ fetch, maxRetries: 2 });

    const res = await client.deleteReportDefinition({ ReportName: REPORT_NAME });

    expect(res.ResponseMessage).toBe("ok");
    expect(calls).toHaveLength(2);
  });

  test("throws CurApiError with the parsed body on a non-retryable 481", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "ValidationException", message: "bad report name" }, 481)
    );
    const client = new CurClient({ fetch });

    let caught: unknown;
    try {
      await client.putReportDefinition({ ReportDefinition: definition });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(CurApiError);
    const apiError = caught as CurApiError;
    expect(apiError.status).toBe(481);
    expect(apiError.code).toBe("ValidationException");
    expect((apiError.body as JsonObject).message).toBe("bad report name");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 502 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("bad gateway", { status: 502 }));
    const client = new CurClient({ fetch, maxRetries: 1 });

    await expect(
      client.describeReportDefinitions({})
    ).rejects.toBeInstanceOf(CurApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new CurClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.deleteReportDefinition({ ReportName: REPORT_NAME })).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/#X-Amz-Target=AWSOrigamiServiceGatewayService.PutReportDefinition")).toBe(
      `${BASE}/#X-Amz-Target=AWSOrigamiServiceGatewayService.PutReportDefinition`
    );
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
      expect(url.hash).toBe(`#X-Amz-Target=AWSOrigamiServiceGatewayService.${endpoint.operationId}`);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 4 unique POST operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(4);
    expect(OPERATION_IDS).toHaveLength(4);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(4);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path.startsWith("/#X-Amz-Target=AWSOrigamiServiceGatewayService.")).toBe(true);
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
    const put = findTool("PutReportDefinition");
    expect(put).toBeDefined();
    expect(put?.inputSchema.safeParse({}).success).toBe(false);
    expect(put?.inputSchema.safeParse({ ReportDefinition: definition }).success).toBe(true);
    expect(
      put?.inputSchema.safeParse({ ReportDefinition: { ...definition, TimeUnit: "WEEKLY" } }).success
    ).toBe(false);
    expect(findTool("DeleteReportDefinition")?.inputSchema.safeParse({ ReportName: "bad name" }).success).toBe(
      false
    );
    expect(findTool("DescribeReportDefinitions")?.inputSchema.safeParse({ MaxResults: 50 }).success).toBe(
      false
    );
    expect(findTool("ModifyReportDefinition")?.inputSchema.safeParse({ ReportName: REPORT_NAME }).success).toBe(
      false
    );
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ ReportDefinitions: [definition] }));
    const client = new CurClient({ fetch });

    const res = await callTool("DescribeReportDefinitions", { MaxResults: 5 }, client);

    const definitions =
      (res as { ReportDefinitions?: Array<{ ReportName?: string }> }).ReportDefinitions ?? [];
    expect(definitions[0]?.ReportName).toBe(REPORT_NAME);
    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/?MaxResults=5#X-Amz-Target=AWSOrigamiServiceGatewayService.DescribeReportDefinitions`
    );
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe(
      "AWSOrigamiServiceGatewayService.DescribeReportDefinitions"
    );
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CurClient({ fetch });

    await expect(callTool("PutReportDefinition", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});

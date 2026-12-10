import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  OPERATION_IDS,
  ResourceGroupsTaggingClient,
  SDK_ENDPOINTS,
  TaggingApiError,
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

const BASE = "https://tagging.us-east-1.amazonaws.com";
const ARN = "arn:aws:ec2:us-east-1:123456789012:instance/i-0123456789abcdef0";

describe("ResourceGroupsTaggingClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/#X-Amz-Target=ResourceGroupsTaggingAPI_20170126.GetTagKeys")).toBe(
      `${BASE}/#X-Amz-Target=ResourceGroupsTaggingAPI_20170126.GetTagKeys`
    );
    expect(new ResourceGroupsTaggingClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://tagging.eu-west-1.amazonaws.com/"
    );
  });

  test("getResources POSTs JSON with the X-Amz-Target header", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ ResourceTagMappingList: [{ ResourceARN: ARN, Tags: [{ Key: "team", Value: "platform" }] }] })
    );
    const client = new ResourceGroupsTaggingClient({
      fetch,
      headers: { "X-Amz-Security-Token": "session" },
    });

    const res = await client.getResources({
      TagFilters: [{ Key: "team", Values: ["platform"] }],
      IncludeComplianceDetails: true,
    });

    expect(res.ResourceTagMappingList?.[0]?.ResourceARN).toBe(ARN);
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=ResourceGroupsTaggingAPI_20170126.GetResources`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe(
      "ResourceGroupsTaggingAPI_20170126.GetResources"
    );
    expect(call.headers.get("Content-Type")).toBe("application/x-amz-json-1.1");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.TagFilters).toEqual([{ Key: "team", Values: ["platform"] }]);
    expect(sent.IncludeComplianceDetails).toBe(true);
  });

  test("getResources keeps pagination params in the query string before the fragment", async () => {
    const { fetch, calls } = mockFetch(() => json({ PaginationToken: "tok-2" }));
    const client = new ResourceGroupsTaggingClient({ fetch });

    const res = await client.getResources({ ResourcesPerPage: 5, PaginationToken: "tok-1" });

    expect(res.PaginationToken).toBe("tok-2");
    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/?ResourcesPerPage=5&PaginationToken=tok-1#X-Amz-Target=ResourceGroupsTaggingAPI_20170126.GetResources`
    );
  });

  test("getTagValues sends the required key and pagination token", async () => {
    const { fetch, calls } = mockFetch(() => json({ TagValues: ["a", "b"] }));
    const client = new ResourceGroupsTaggingClient({ fetch });

    const res = await client.getTagValues({ Key: "team", PaginationToken: "p1" });

    expect(res.TagValues).toEqual(["a", "b"]);
    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/?PaginationToken=p1#X-Amz-Target=ResourceGroupsTaggingAPI_20170126.GetTagValues`
    );
    expect((JSON.parse(call.body ?? "{}") as JsonObject).Key).toBe("team");
  });

  test("tagResources and untagResources round-trip resource ARN lists", async () => {
    const { fetch, calls } = mockFetch((call) => {
      if (call.url.includes("TagResources")) {
        return json({ FailedResourcesMap: {} });
      }
      return json({ FailedResourcesMap: { [ARN]: { StatusCode: 400, ErrorCode: "InvalidParameterException" } } });
    });
    const client = new ResourceGroupsTaggingClient({ fetch });

    const tagged = await client.tagResources({ ResourceARNList: [ARN], Tags: { team: "platform" } });
    expect(tagged.FailedResourcesMap).toEqual({});

    const untagged = await client.untagResources({ ResourceARNList: [ARN], TagKeys: ["team"] });
    expect(untagged.FailedResourcesMap?.[ARN]?.StatusCode).toBe(400);

    expect(calls).toHaveLength(2);
    expect((JSON.parse(callAt(calls, 0).body ?? "{}") as JsonObject).Tags).toEqual({
      team: "platform",
    });
    expect((JSON.parse(callAt(calls, 1).body ?? "{}") as JsonObject).TagKeys).toEqual(["team"]);
  });

  test("describeReportCreation and startReportCreation hit their own targets", async () => {
    const { fetch, calls } = mockFetch((call) => {
      if (call.url.includes("StartReportCreation")) {
        return json({});
      }
      return json({ Status: "SUCCEEDED", S3Location: "s3://bucket/report.csv" });
    });
    const client = new ResourceGroupsTaggingClient({ fetch });

    const started = await client.startReportCreation({ S3Bucket: "example-bucket" });
    expect(started).toEqual({});
    const described = await client.describeReportCreation();
    expect(described.Status).toBe("SUCCEEDED");
    expect(described.S3Location).toBe("s3://bucket/report.csv");
    expect(calls.map((c) => c.headers.get("X-Amz-Target"))).toEqual([
      "ResourceGroupsTaggingAPI_20170126.StartReportCreation",
      "ResourceGroupsTaggingAPI_20170126.DescribeReportCreation",
    ]);
  });

  test("getComplianceSummary forwards grouping and pagination", async () => {
    const { fetch, calls } = mockFetch(() => json({ SummaryList: [], PaginationToken: "next" }));
    const client = new ResourceGroupsTaggingClient({ fetch });

    const res = await client.getComplianceSummary({
      GroupBy: ["REGION"],
      MaxResults: 10,
      PaginationToken: "cur",
    });

    expect(res.PaginationToken).toBe("next");
    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/?MaxResults=10&PaginationToken=cur#X-Amz-Target=ResourceGroupsTaggingAPI_20170126.GetComplianceSummary`
    );
    expect((JSON.parse(call.body ?? "{}") as JsonObject).GroupBy).toEqual(["REGION"]);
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
      return json({ TagKeys: ["team"] });
    });
    const client = new ResourceGroupsTaggingClient({ fetch, maxRetries: 2 });

    const res = await client.getTagKeys();

    expect(res.TagKeys).toEqual(["team"]);
    expect(calls).toHaveLength(2);
  });

  test("throws TaggingApiError with the parsed body on a non-retryable 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "InvalidParameterException", message: "bad parameter" }, 400)
    );
    const client = new ResourceGroupsTaggingClient({ fetch });

    let caught: unknown;
    try {
      await client.getTagValues({ Key: "team" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(TaggingApiError);
    const apiError = caught as TaggingApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.code).toBe("InvalidParameterException");
    expect((apiError.body as JsonObject).message).toBe("bad parameter");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 502 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("bad gateway", { status: 502 }));
    const client = new ResourceGroupsTaggingClient({ fetch, maxRetries: 1 });

    await expect(client.getTagKeys()).rejects.toBeInstanceOf(TaggingApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new ResourceGroupsTaggingClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.tagResources({ ResourceARNList: [ARN], Tags: { a: "b" } })).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new ResourceGroupsTaggingClient({
      fetch,
      maxRetries: 0,
      signal: controller.signal,
    });
    controller.abort();

    await expect(
      client.untagResources({ ResourceARNList: [ARN], TagKeys: ["team"] })
    ).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/#X-Amz-Target=ResourceGroupsTaggingAPI_20170126.GetTagKeys")).toBe(
      `${BASE}/#X-Amz-Target=ResourceGroupsTaggingAPI_20170126.GetTagKeys`
    );
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
      expect(url.hash).toBe(`#X-Amz-Target=ResourceGroupsTaggingAPI_20170126.${endpoint.operationId}`);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 8 unique POST operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(8);
    expect(OPERATION_IDS).toHaveLength(8);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(8);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path.startsWith("/#X-Amz-Target=ResourceGroupsTaggingAPI_20170126.")).toBe(true);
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
    const getTagValues = findTool("GetTagValues");
    expect(getTagValues).toBeDefined();
    expect(getTagValues?.inputSchema.safeParse({}).success).toBe(false);
    expect(getTagValues?.inputSchema.safeParse({ Key: "team" }).success).toBe(true);
    expect(findTool("TagResources")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("TagResources")?.inputSchema.safeParse({ ResourceARNList: [ARN], Tags: {} }).success
    ).toBe(true);
    expect(
      findTool("StartReportCreation")?.inputSchema.safeParse({ S3Bucket: "AB" }).success
    ).toBe(false);
    expect(
      findTool("GetResources")?.inputSchema.safeParse({ ResourcesPerPage: 5000 }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ ResourceTagMappingList: [{ ResourceARN: ARN }] })
    );
    const client = new ResourceGroupsTaggingClient({ fetch });

    const res = await callTool(
      "GetResources",
      { ResourcesPerPage: 2, ResourceTypeFilters: ["ec2:instance"] },
      client
    );

    const mappings =
      (res as { ResourceTagMappingList?: Array<{ ResourceARN?: string }> }).ResourceTagMappingList ??
      [];
    expect(mappings[0]?.ResourceARN).toBe(ARN);
    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/?ResourcesPerPage=2#X-Amz-Target=ResourceGroupsTaggingAPI_20170126.GetResources`
    );
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe(
      "ResourceGroupsTaggingAPI_20170126.GetResources"
    );
    expect((JSON.parse(call.body ?? "{}") as JsonObject).ResourceTypeFilters).toEqual([
      "ec2:instance",
    ]);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ResourceGroupsTaggingClient({ fetch });

    await expect(callTool("GetTagValues", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});

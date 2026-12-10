import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  KinesisAnalyticsApiError,
  KinesisAnalyticsClient,
  SDK_ENDPOINTS,
  TARGET_PREFIX,
  createClient,
  operationPath,
  type JsonObject,
} from "../src/client";
import { appendQuery, resolveSameOrigin } from "../src/url";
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

const BASE = "https://kinesisanalytics.us-east-1.amazonaws.com";
const APP = "sample-app";
const ARN = "arn:aws:kinesisanalytics:us-east-1:123456789012:application/sample-app";

describe("KinesisAnalyticsClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/")).toBe(`${BASE}/`);
    expect(new KinesisAnalyticsClient({ region: "eu-west-1" }).origin).toBe(
      "https://kinesisanalytics.eu-west-1.amazonaws.com"
    );
  });

  test("describeApplication POSTs to the JSON target path with the operation header", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ ApplicationDetail: { ApplicationName: APP, ApplicationStatus: "READY" } })
    );
    const client = new KinesisAnalyticsClient({ fetch, headers: { "X-Amz-Security-Token": "s" } });

    const res = await client.describeApplication({ ApplicationName: APP });

    expect(res.ApplicationDetail.ApplicationName).toBe(APP);
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(
      `${BASE}/#X-Amz-Target=KinesisAnalytics_20180523.DescribeApplication`
    );
    expect(call.headers.get("X-Amz-Target")).toBe(
      `${TARGET_PREFIX}.DescribeApplication`
    );
    expect(call.headers.get("Content-Type")).toBe("application/x-amz-json-1.1");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("s");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ ApplicationName: APP });
  });

  test("createApplication sends the full creation payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ ApplicationDetail: { ApplicationName: APP } }));
    const client = new KinesisAnalyticsClient({ fetch });

    await client.createApplication({
      ApplicationName: APP,
      RuntimeEnvironment: "FLINK-1_15",
      ServiceExecutionRole: "arn:aws:iam::123456789012:role/service-role/kda",
      ApplicationMode: "STREAMING",
    });

    const sent = JSON.parse(callAt(calls, 0).body ?? "{}") as JsonObject;
    expect(sent.ApplicationName).toBe(APP);
    expect(sent.RuntimeEnvironment).toBe("FLINK-1_15");
    expect(sent.ApplicationMode).toBe("STREAMING");
    expect(callAt(calls, 0).url).toBe(
      `${BASE}/#X-Amz-Target=KinesisAnalytics_20180523.CreateApplication`
    );
  });

  test("listApplications defaults to an empty body and returns the summaries", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ ApplicationSummaries: [{ ApplicationName: APP }], NextToken: "t2" })
    );
    const client = new KinesisAnalyticsClient({ fetch });

    const res = await client.listApplications();

    expect(res.NextToken).toBe("t2");
    expect(res.ApplicationSummaries[0]?.ApplicationName).toBe(APP);
    expect(callAt(calls, 0).body).toBe("{}");
  });

  test("listApplications forwards pagination parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ ApplicationSummaries: [] }));
    const client = new KinesisAnalyticsClient({ fetch });

    await client.listApplications({ Limit: 10, NextToken: "abc" });

    expect(JSON.parse(callAt(calls, 0).body ?? "{}")).toEqual({ Limit: 10, NextToken: "abc" });
  });

  test("tagResource sends the tag list and tolerates an empty 200 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new KinesisAnalyticsClient({ fetch });

    const res = await client.tagResource({ ResourceARN: ARN, Tags: [{ Key: "team", Value: "obs" }] });

    expect(res).toBeUndefined();
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=KinesisAnalytics_20180523.TagResource`);
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      ResourceARN: ARN,
      Tags: [{ Key: "team", Value: "obs" }],
    });
  });

  test("createApplicationPresignedUrl returns the authorized URL", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ AuthorizedUrl: "https://flink.example.com/dashboard" })
    );
    const client = new KinesisAnalyticsClient({ fetch });

    const res = await client.createApplicationPresignedUrl({
      ApplicationName: APP,
      UrlType: "FLINK_DASHBOARD_URL",
      SessionExpirationDurationInSeconds: 3600,
    });

    expect(res.AuthorizedUrl).toBe("https://flink.example.com/dashboard");
    expect(callAt(calls, 0).url).toBe(
      `${BASE}/#X-Amz-Target=KinesisAnalytics_20180523.CreateApplicationPresignedUrl`
    );
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ ApplicationDetail: { ApplicationName: APP } });
    });
    const client = new KinesisAnalyticsClient({ fetch, maxRetries: 2 });

    const res = await client.describeApplication({ ApplicationName: APP });

    expect(res.ApplicationDetail.ApplicationName).toBe(APP);
    expect(calls).toHaveLength(2);
  });

  test("throws KinesisAnalyticsApiError with the parsed body on a non-retryable 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "InvalidArgumentException", message: "bad" }, 400)
    );
    const client = new KinesisAnalyticsClient({ fetch });

    let caught: unknown;
    try {
      await client.deleteApplication({ ApplicationName: APP, CreateTimestamp: "2024-01-01T00:00:00Z" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(KinesisAnalyticsApiError);
    const apiError = caught as KinesisAnalyticsApiError;
    expect(apiError.status).toBe(400);
    expect((apiError.body as JsonObject).message).toBe("bad");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new KinesisAnalyticsClient({ fetch, maxRetries: 1 });

    await expect(client.startApplication({ ApplicationName: APP })).rejects.toBeInstanceOf(
      KinesisAnalyticsApiError
    );
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new KinesisAnalyticsClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.stopApplication({ ApplicationName: APP })).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new KinesisAnalyticsClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.listApplications({})).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("https://evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/applications")).toBe(`${BASE}/applications`);
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
      expect(url.pathname).toBe("/");
      expect(url.hash).toBe(`#X-Amz-Target=${TARGET_PREFIX}.${endpoint.operationId}`);
      expect(operationPath(endpoint.operationId)).toBe(endpoint.path);
    }
  });

  test("appendQuery leaves paths without params untouched", () => {
    expect(appendQuery("/applications", { a: undefined })).toBe("/applications");
    expect(appendQuery("/applications", { a: "1" })).toBe("/applications?a=1");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
    expect(appendQuery("/p", { keys: ["a", "b"] })).toBe("/p?keys=a&keys=b");
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 31 unique POST operations matching the OpenAPI paths", () => {
    expect(SDK_ENDPOINTS).toHaveLength(31);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(31);
    expect(new Set(SDK_ENDPOINTS.map((e) => e.method))).toEqual(new Set(["POST"]));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/#X-Amz-Target=")).toBe(true);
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

  test("tool names are unique and match their operationId", () => {
    const names = MCP_TOOLS.map((t) => t.name);
    expect(new Set(names).size).toBe(names.length);
    const operationIds = new Set<string>(SDK_ENDPOINTS.map((e) => e.operationId));
    for (const name of names) {
      expect(operationIds.has(name)).toBe(true);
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
    expect(findTool("DescribeApplication")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("DescribeApplication")?.inputSchema.safeParse({ ApplicationName: APP }).success
    ).toBe(true);
    expect(findTool("ListApplications")?.inputSchema.safeParse({ Limit: 5000 }).success).toBe(
      false
    );
    expect(
      findTool("UntagResource")?.inputSchema.safeParse({ ResourceARN: ARN, TagKeys: [] }).success
    ).toBe(false);
    expect(
      findTool("CreateApplication")?.inputSchema.safeParse({ ApplicationName: APP }).success
    ).toBe(false);
    expect(
      findTool("DescribeApplication")?.inputSchema.safeParse({
        ApplicationName: APP,
        unknownField: true,
      }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ Tags: [{ Key: "team", Value: "obs" }] }));
    const client = new KinesisAnalyticsClient({ fetch });

    const res = await callTool("ListTagsForResource", { ResourceARN: ARN }, client);

    expect((res as { Tags?: Array<{ Key: string }> }).Tags?.[0]?.Key).toBe("team");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(
      `${BASE}/#X-Amz-Target=KinesisAnalytics_20180523.ListTagsForResource`
    );
    expect(JSON.parse(call.body ?? "{}")).toEqual({ ResourceARN: ARN });
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new KinesisAnalyticsClient({ fetch });

    await expect(callTool("DescribeApplication", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});

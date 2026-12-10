import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  MediaPipelinesApiError,
  MediaPipelinesClient,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
import { appendQuery, pathOnly, resolveSameOrigin } from "../src/url";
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

function staticPrefix(path: string): string {
  const clean = pathOnly(path);
  const braceAt = clean.indexOf("{");
  return braceAt < 0 ? clean : clean.slice(0, braceAt);
}

const BASE = "https://media-pipelines-chime.us-east-1.amazonaws.com";
const PIPELINE_ID = "8f7b2b1e-4a3c-4c6e-9d2f-1a2b3c4d5e6f";

describe("MediaPipelinesClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/sdk-media-pipelines")).toBe(`${BASE}/sdk-media-pipelines`);
    expect(new MediaPipelinesClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://media-pipelines-chime.eu-west-1.amazonaws.com/"
    );
  });

  test("createMediaCapturePipeline POSTs JSON and returns the parsed pipeline", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ MediaCapturePipeline: { MediaPipelineId: PIPELINE_ID } }, 201)
    );
    const client = new MediaPipelinesClient({ fetch, headers: { "X-Amz-Security-Token": "t" } });

    const res = await client.createMediaCapturePipeline({
      SourceType: "ChimeSdkMeeting",
      SourceArn: "arn:aws:chime:us-east-1:123456789012:meeting/abc",
      SinkType: "S3Bucket",
      SinkArn: "arn:aws:s3:::bucket",
    });

    const pipeline = res.MediaCapturePipeline as JsonObject | undefined;
    expect(pipeline?.MediaPipelineId).toBe(PIPELINE_ID);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/sdk-media-capture-pipelines`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("t");
    expect(call.headers.get("X-Amz-Target")).toBe("CreateMediaCapturePipeline");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.SinkType).toBe("S3Bucket");
  });

  test("listMediaPipelines keeps pagination params in the query string", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ MediaPipelines: [{ MediaPipelineId: PIPELINE_ID }], NextToken: "t2" })
    );
    const client = new MediaPipelinesClient({ fetch });

    const res = await client.listMediaPipelines({ "max-results": 5, NextToken: "t1" });

    expect(res.NextToken).toBe("t2");
    expect(res.MediaPipelines?.[0]?.MediaPipelineId).toBe(PIPELINE_ID);
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/sdk-media-pipelines?max-results=5&NextToken=t1`);
    expect(call.body).toBeUndefined();
  });

  test("getMediaPipeline escapes the path segment and returns the pipeline", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ MediaPipeline: { MediaPipelineId: PIPELINE_ID } })
    );
    const client = new MediaPipelinesClient({ fetch });

    const res = await client.getMediaPipeline(PIPELINE_ID);

    const pipeline = res.MediaPipeline as JsonObject | undefined;
    expect(pipeline?.MediaPipelineId).toBe(PIPELINE_ID);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/sdk-media-pipelines/${PIPELINE_ID}`);
    expect(call.method).toBe("GET");
  });

  test("tagResource posts to the tag-resource operation path with the operation query", async () => {
    const { fetch, calls } = mockFetch(() => json({}, 204));
    const client = new MediaPipelinesClient({ fetch });

    await client.tagResource({
      ResourceARN: "arn:aws:chime:us-east-1:123456789012:media-pipeline/1",
      Tags: [{ Key: "env", Value: "test" }],
    });

    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/tags?operation=tag-resource`);
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(Array.isArray(sent.Tags)).toBe(true);
  });

  test("updateMediaInsightsPipelineStatus PUTs the requested status", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new MediaPipelinesClient({ fetch });

    await client.updateMediaInsightsPipelineStatus("my-config", { UpdateStatus: "Pause" });

    const call = callAt(calls, 0);
    expect(call.method).toBe("PUT");
    expect(call.url).toBe(`${BASE}/media-insights-pipeline-status/my-config`);
    expect(JSON.parse(call.body ?? "{}")).toEqual({ UpdateStatus: "Pause" });
  });

  test("deleteMediaCapturePipeline issues a DELETE with no body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new MediaPipelinesClient({ fetch });

    await client.deleteMediaCapturePipeline(PIPELINE_ID);

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(call.url).toBe(`${BASE}/sdk-media-capture-pipelines/${PIPELINE_ID}`);
    expect(call.body).toBeUndefined();
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ MediaPipeline: { MediaPipelineId: PIPELINE_ID } });
    });
    const client = new MediaPipelinesClient({ fetch, maxRetries: 2 });

    const res = await client.getMediaCapturePipeline(PIPELINE_ID);

    expect((res.MediaPipeline as JsonObject).MediaPipelineId).toBe(PIPELINE_ID);
    expect(calls).toHaveLength(2);
  });

  test("throws MediaPipelinesApiError with the parsed body on a non-retryable 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "ForbiddenException", message: "denied" }, 403)
    );
    const client = new MediaPipelinesClient({ fetch });

    let caught: unknown;
    try {
      await client.listMediaCapturePipelines();
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(MediaPipelinesApiError);
    const apiError = caught as MediaPipelinesApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new MediaPipelinesClient({ fetch, maxRetries: 1 });

    await expect(client.getMediaPipeline(PIPELINE_ID)).rejects.toBeInstanceOf(
      MediaPipelinesApiError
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
    const client = new MediaPipelinesClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(
      client.listTagsForResource("arn:aws:chime:us-east-1:1:media-pipeline/1")
    ).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/sdk-media-pipelines")).toBe(`${BASE}/sdk-media-pipelines`);
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
      expect(url.pathname.startsWith(staticPrefix(endpoint.path))).toBe(true);
    }
  });

  test("appendQuery preserves fragments and drops empty values", () => {
    expect(appendQuery("/tags#arn", { arn: undefined })).toBe("/tags#arn");
    expect(appendQuery("/tags#arn", { arn: "a" })).toBe("/tags?arn=a#arn");
    expect(appendQuery("/p?x=0", { a: 1 })).toBe("/p?x=0&a=1");
    expect(pathOnly("/tags#operation=tag-resource")).toBe("/tags");
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 19 unique operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(19);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(19);
    for (const endpoint of SDK_ENDPOINTS) {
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
    expect(findTool("GetMediaPipeline")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("GetMediaPipeline")?.inputSchema.safeParse({ mediaPipelineId: PIPELINE_ID }).success
    ).toBe(true);
    expect(
      findTool("GetMediaPipeline")?.inputSchema.safeParse({ mediaPipelineId: "short" }).success
    ).toBe(false);
    expect(findTool("ListMediaPipelines")?.inputSchema.safeParse({ "max-results": 500 }).success).toBe(
      false
    );
    expect(
      findTool("UpdateMediaInsightsPipelineStatus")?.inputSchema.safeParse({
        identifier: "cfg",
        UpdateStatus: "Stop",
      }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ Tags: [{ Key: "env", Value: "test" }] }));
    const client = new MediaPipelinesClient({ fetch });

    const res = await callTool(
      "ListTagsForResource",
      { arn: "arn:aws:chime:us-east-1:123456789012:media-pipeline/1" },
      client
    );

    expect((res as { Tags?: Array<{ Key?: string }> }).Tags?.[0]?.Key).toBe("env");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(
      `${BASE}/tags?arn=arn%3Aaws%3Achime%3Aus-east-1%3A123456789012%3Amedia-pipeline%2F1`
    );
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new MediaPipelinesClient({ fetch });

    await expect(callTool("GetMediaPipeline", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});

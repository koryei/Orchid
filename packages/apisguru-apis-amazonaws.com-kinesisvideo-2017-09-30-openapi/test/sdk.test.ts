import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  KinesisVideoApiError,
  KinesisVideoClient,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
import { appendQuery, expandPath, resolveSameOrigin } from "../src/url";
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

const BASE = "https://kinesisvideo.us-east-1.amazonaws.com";

describe("KinesisVideoClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/listStreams")).toBe(`${BASE}/listStreams`);
    expect(new KinesisVideoClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://kinesisvideo.eu-west-1.amazonaws.com/"
    );
    expect(new KinesisVideoClient({ baseUrl: "https://example.test/api/" }).buildUrl("/x")).toBe(
      "https://example.test/x"
    );
  });

  test("createStream POSTs the provided fields only", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ StreamARN: "arn:aws:kinesisvideo:us-east-1:1:stream/s/1" })
    );
    const client = new KinesisVideoClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.createStream({
      StreamName: "cam-1",
      DataRetentionInHours: 24,
      Tags: { env: "test" },
    });

    expect(res.StreamARN).toBe("arn:aws:kinesisvideo:us-east-1:1:stream/s/1");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/createStream`);
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      StreamName: "cam-1",
      DataRetentionInHours: 24,
      Tags: { env: "test" },
    });
  });

  test("describeStream returns stream info", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ StreamInfo: { StreamName: "cam-1", Status: "ACTIVE", Version: "v2" } })
    );
    const client = new KinesisVideoClient({ fetch });

    const res = await client.describeStream({ StreamName: "cam-1" });

    expect(res.StreamInfo?.Status).toBe("ACTIVE");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/describeStream`);
    expect(JSON.parse(call.body ?? "{}")).toEqual({ StreamName: "cam-1" });
  });

  test("listStreams forwards pagination as query parameters and body", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ StreamInfoList: [{ StreamName: "cam-1" }], NextToken: "tok-2" })
    );
    const client = new KinesisVideoClient({ fetch });

    const res = await client.listStreams({ MaxResults: 5, NextToken: "tok-1" });

    expect(res.NextToken).toBe("tok-2");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/listStreams?MaxResults=5&NextToken=tok-1`);
    expect(JSON.parse(call.body ?? "{}")).toEqual({ MaxResults: 5, NextToken: "tok-1" });
  });

  test("getDataEndpoint sends the required APIName", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ DataEndpoint: "https://data.kinesisvideo.us-east-1.amazonaws.com" })
    );
    const client = new KinesisVideoClient({ fetch });

    const res = await client.getDataEndpoint({ StreamName: "cam-1", APIName: "GET_MEDIA" });

    expect(res.DataEndpoint).toBe("https://data.kinesisvideo.us-east-1.amazonaws.com");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/getDataEndpoint`);
    expect(JSON.parse(call.body ?? "{}")).toEqual({ StreamName: "cam-1", APIName: "GET_MEDIA" });
  });

  test("createSignalingChannel describes the created channel", async () => {
    const { fetch, calls } = mockFetch(() => json({ ChannelARN: "arn:aws:kinesisvideo:us-east-1:1:channel/c/1" }));
    const client = new KinesisVideoClient({ fetch });

    const res = await client.createSignalingChannel({
      ChannelName: "chan-1",
      ChannelType: "SINGLE_MASTER",
      Tags: [{ Key: "env", Value: "test" }],
    });

    expect(res.ChannelARN).toBe("arn:aws:kinesisvideo:us-east-1:1:channel/c/1");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/createSignalingChannel`);
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      ChannelName: "chan-1",
      ChannelType: "SINGLE_MASTER",
      Tags: [{ Key: "env", Value: "test" }],
    });
  });

  test("listTagsForResource targets the PascalCase path", async () => {
    const { fetch, calls } = mockFetch(() => json({ Tags: { env: "test" } }));
    const client = new KinesisVideoClient({ fetch });

    const res = await client.listTagsForResource({ ResourceARN: "arn:resource" });

    expect(res.Tags).toEqual({ env: "test" });
    expect(callAt(calls, 0).url).toBe(`${BASE}/ListTagsForResource`);
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ StreamInfo: { StreamName: "cam-1" } });
    });
    const client = new KinesisVideoClient({ fetch, maxRetries: 2 });

    const res = await client.describeStream({ StreamName: "cam-1" });

    expect(res.StreamInfo?.StreamName).toBe("cam-1");
    expect(calls).toHaveLength(2);
  });

  test("throws KinesisVideoApiError with the parsed body on a non-retryable 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "InvalidArgumentException", message: "bad request" }, 400)
    );
    const client = new KinesisVideoClient({ fetch });

    let caught: unknown;
    try {
      await client.describeStream({ StreamName: "cam-1" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(KinesisVideoApiError);
    const apiError = caught as KinesisVideoApiError;
    expect(apiError.status).toBe(400);
    expect((apiError.body as JsonObject).message).toBe("bad request");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new KinesisVideoClient({ fetch, maxRetries: 1 });

    await expect(client.deleteStream({ StreamARN: "arn:stream" })).rejects.toBeInstanceOf(
      KinesisVideoApiError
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
    const client = new KinesisVideoClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.listStreams({})).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new KinesisVideoClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.describeStream({ StreamName: "cam-1" })).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/listStreams")).toBe(`${BASE}/listStreams`);
  });

  test("every SDK endpoint path resolves on the configured origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(expandPath(endpoint.path, {})));
      expect(url.origin).toBe(BASE);
    }
  });
});

describe("url helpers", () => {
  test("expandPath encodes values and rejects traversal", () => {
    expect(expandPath("/things/{thingName}/jobs/{jobId}", { thingName: "a b", jobId: "j-1" })).toBe(
      "/things/a%20b/jobs/j-1"
    );
    expect(() => expandPath("/things/{thingName}/jobs", {})).toThrow(/Missing path parameter/);
    expect(() => expandPath("/things/{thingName}/jobs", { thingName: ".." })).toThrow(
      /Invalid path parameter/
    );
  });

  test("appendQuery drops empty values and preserves fragments", () => {
    expect(appendQuery("/streams", { a: undefined })).toBe("/streams");
    expect(appendQuery("/streams", { a: false })).toBe("/streams?a=false");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares every OpenAPI operation with unique method/path pairs", () => {
    expect(SDK_ENDPOINTS).toHaveLength(30);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(30);
    expect(keys.has("POST /createStream")).toBe(true);
    expect(keys.has("POST /ListTagsForResource")).toBe(true);
    expect(keys.has("POST /updateStream")).toBe(true);
  });

  test("operationIds are unique and non-empty", () => {
    const ids = new Set(SDK_ENDPOINTS.map((e) => e.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
      expect(endpoint.method).toBe("POST");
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
    expect(findTool("CreateStream")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("CreateStream")?.inputSchema.safeParse({ StreamName: "cam-1" }).success).toBe(
      true
    );
    expect(
      findTool("GetDataEndpoint")?.inputSchema.safeParse({ StreamName: "cam-1", APIName: "NOPE" })
        .success
    ).toBe(false);
    expect(
      findTool("UpdateDataRetention")?.inputSchema.safeParse({
        StreamName: "cam-1",
        CurrentVersion: "v1",
        Operation: "INCREASE_DATA_RETENTION",
        DataRetentionChangeInHours: 0,
      }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ StreamInfo: { StreamName: "cam-1", Status: "ACTIVE" } }));
    const client = new KinesisVideoClient({ fetch });

    const res = await callTool("DescribeStream", { StreamName: "cam-1" }, client);

    const info = (res as { StreamInfo?: { Status?: string } }).StreamInfo;
    expect(info?.Status).toBe("ACTIVE");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/describeStream`);
    expect(call.method).toBe("POST");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new KinesisVideoClient({ fetch });

    await expect(callTool("CreateStream", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});

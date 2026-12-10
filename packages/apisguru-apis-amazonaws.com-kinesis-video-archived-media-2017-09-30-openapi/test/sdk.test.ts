import { describe, expect, test } from "bun:test";
import {
  ArchivedMediaApiError,
  ArchivedMediaClient,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  createClient,
  regionBaseUrl,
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

describe("ArchivedMediaClient", () => {
  test("defaults to the us-east-1 endpoint and honours region and China partition overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/listFragments")).toBe(`${BASE}/listFragments`);
    expect(regionBaseUrl("eu-west-1")).toBe("https://kinesisvideo.eu-west-1.amazonaws.com");
    expect(regionBaseUrl("cn-north-1")).toBe("https://kinesisvideo.cn-north-1.amazonaws.com.cn");
    expect(new ArchivedMediaClient({ region: "ap-south-1" }).buildUrl("/getClip")).toBe(
      "https://kinesisvideo.ap-south-1.amazonaws.com/getClip"
    );
  });

  test("getClip POSTs the stream address and clip selector", async () => {
    const { fetch, calls } = mockFetch(() => json({ Payload: "bXA0" }));
    const client = new ArchivedMediaClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.getClip({
      StreamName: "cam-1",
      ClipFragmentSelector: {
        FragmentSelectorType: "SERVER_TIMESTAMP",
        TimestampRange: {
          StartTimestamp: "2024-01-01T00:00:00.000Z",
          EndTimestamp: "2024-01-01T00:01:00.000Z",
        },
      },
    });

    expect(res.Payload).toBe("bXA0");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/getClip`);
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call.body ?? "{}") as JsonObject).toEqual({
      StreamName: "cam-1",
      ClipFragmentSelector: {
        FragmentSelectorType: "SERVER_TIMESTAMP",
        TimestampRange: {
          StartTimestamp: "2024-01-01T00:00:00.000Z",
          EndTimestamp: "2024-01-01T00:01:00.000Z",
        },
      },
    });
  });

  test("getDASHStreamingSessionURL only sends supplied optional fields", async () => {
    const { fetch, calls } = mockFetch(() => json({ DASHStreamingSessionURL: "https://dash" }));
    const client = new ArchivedMediaClient({ fetch });

    const res = await client.getDASHStreamingSessionURL({
      StreamARN: "arn:aws:kinesisvideo:us-east-1:1:stream/cam/1",
      PlaybackMode: "ON_DEMAND",
      Expires: 300,
    });

    expect(res.DASHStreamingSessionURL).toBe("https://dash");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/getDASHStreamingSessionURL`);
    expect(JSON.parse(call.body ?? "{}") as JsonObject).toEqual({
      StreamARN: "arn:aws:kinesisvideo:us-east-1:1:stream/cam/1",
      PlaybackMode: "ON_DEMAND",
      Expires: 300,
    });
  });

  test("getHLSStreamingSessionURL forwards container, discontinuity and expiry options", async () => {
    const { fetch, calls } = mockFetch(() => json({ HLSStreamingSessionURL: "https://hls" }));
    const client = new ArchivedMediaClient({ fetch });

    const res = await client.getHLSStreamingSessionURL({
      StreamName: "cam-1",
      PlaybackMode: "LIVE_REPLAY",
      ContainerFormat: "MPEG_TS",
      DiscontinuityMode: "ON_DISCONTINUITY",
      MaxMediaPlaylistFragmentResults: 10,
    });

    expect(res.HLSStreamingSessionURL).toBe("https://hls");
    expect(JSON.parse(callAt(calls, 0).body ?? "{}") as JsonObject).toEqual({
      StreamName: "cam-1",
      PlaybackMode: "LIVE_REPLAY",
      ContainerFormat: "MPEG_TS",
      DiscontinuityMode: "ON_DISCONTINUITY",
      MaxMediaPlaylistFragmentResults: 10,
    });
  });

  test("getImages sends pagination both as query and body fields", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Images: [{ TimeStamp: "2024-01-01T00:00:00.000Z", ImageContent: "aGk=" }] })
    );
    const client = new ArchivedMediaClient({ fetch });

    const res = await client.getImages(
      {
        StreamName: "cam-1",
        ImageSelectorType: "PRODUCER_TIMESTAMP",
        StartTimestamp: "2024-01-01T00:00:00.000Z",
        EndTimestamp: "2024-01-01T00:00:10.000Z",
        Format: "JPEG",
        FormatConfig: { JPEGQuality: "80" },
        MaxResults: 5,
        NextToken: "tok-1",
      },
      { MaxResults: 5, NextToken: "tok-1" }
    );

    expect(res.Images?.[0]?.ImageContent).toBe("aGk=");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/getImages?MaxResults=5&NextToken=tok-1`);
    expect(JSON.parse(call.body ?? "{}") as JsonObject).toEqual({
      StreamName: "cam-1",
      ImageSelectorType: "PRODUCER_TIMESTAMP",
      StartTimestamp: "2024-01-01T00:00:00.000Z",
      EndTimestamp: "2024-01-01T00:00:10.000Z",
      Format: "JPEG",
      FormatConfig: { JPEGQuality: "80" },
      MaxResults: 5,
      NextToken: "tok-1",
    });
  });

  test("getMediaForFragmentList posts the fragment list", async () => {
    const { fetch, calls } = mockFetch(() => json({ Payload: "bWVkaWE=" }));
    const client = new ArchivedMediaClient({ fetch });

    const res = await client.getMediaForFragmentList({
      StreamName: "cam-1",
      Fragments: ["91343852333181432387730302044767688728495783933"],
    });

    expect(res.Payload).toBe("bWVkaWE=");
    expect(JSON.parse(callAt(calls, 0).body ?? "{}") as JsonObject).toEqual({
      StreamName: "cam-1",
      Fragments: ["91343852333181432387730302044767688728495783933"],
    });
  });

  test("listFragments returns fragment metadata and honours query pagination", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        Fragments: [
          {
            FragmentNumber: "91343852333181432387730302044767688728495783933",
            FragmentSizeInBytes: 1024,
            ProducerTimestamp: "2024-01-01T00:00:00.000Z",
            ServerTimestamp: "2024-01-01T00:00:01.000Z",
            FragmentLengthInMilliseconds: 2000,
          },
        ],
        NextToken: "next",
      })
    );
    const client = new ArchivedMediaClient({ fetch });

    const res = await client.listFragments(
      {
        StreamName: "cam-1",
        MaxResults: 20,
        FragmentSelector: {
          FragmentSelectorType: "SERVER_TIMESTAMP",
          TimestampRange: {
            StartTimestamp: "2024-01-01T00:00:00.000Z",
            EndTimestamp: "2024-01-01T01:00:00.000Z",
          },
        },
      },
      { MaxResults: 20 }
    );

    expect(res.Fragments?.[0]?.FragmentLengthInMilliseconds).toBe(2000);
    expect(res.NextToken).toBe("next");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/listFragments?MaxResults=20`);
    expect(JSON.parse(call.body ?? "{}") as JsonObject).toEqual({
      StreamName: "cam-1",
      MaxResults: 20,
      FragmentSelector: {
        FragmentSelectorType: "SERVER_TIMESTAMP",
        TimestampRange: {
          StartTimestamp: "2024-01-01T00:00:00.000Z",
          EndTimestamp: "2024-01-01T01:00:00.000Z",
        },
      },
    });
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ Fragments: [] });
    });
    const client = new ArchivedMediaClient({ fetch, maxRetries: 2 });

    const res = await client.listFragments({ StreamName: "cam-1" });

    expect(res.Fragments).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("retries a 503 and gives up after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new ArchivedMediaClient({ fetch, maxRetries: 1 });

    await expect(client.getClip({ ClipFragmentSelector: {} })).rejects.toBeInstanceOf(
      ArchivedMediaApiError
    );
    expect(calls).toHaveLength(2);
  });

  test("throws ArchivedMediaApiError with the parsed body on a non-retryable 480", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "ResourceNotFoundException", message: "missing" }, 480)
    );
    const client = new ArchivedMediaClient({ fetch });

    let caught: unknown;
    try {
      await client.listFragments({ StreamName: "cam-1" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(ArchivedMediaApiError);
    const apiError = caught as ArchivedMediaApiError;
    expect(apiError.status).toBe(480);
    expect((apiError.body as JsonObject).message).toBe("missing");
    expect(calls).toHaveLength(1);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new ArchivedMediaClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.listFragments({})).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new ArchivedMediaClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.getClip({ ClipFragmentSelector: {} })).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/getClip")).toBe(`${BASE}/getClip`);
  });
});

describe("url helpers", () => {
  test("appendQuery drops empty values and preserves fragments", () => {
    expect(appendQuery("/listFragments", { MaxResults: undefined })).toBe("/listFragments");
    expect(appendQuery("/listFragments", { MaxResults: 0 })).toBe("/listFragments?MaxResults=0");
    expect(appendQuery("/p?x=0#f", { NextToken: "a b" })).toBe("/p?x=0&NextToken=a+b#f");
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares the six OpenAPI operations with unique method/path pairs", () => {
    expect(SDK_ENDPOINTS).toHaveLength(6);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(6);
    for (const expected of [
      "POST /getClip",
      "POST /getDASHStreamingSessionURL",
      "POST /getHLSStreamingSessionURL",
      "POST /getImages",
      "POST /getMediaForFragmentList",
      "POST /listFragments",
    ]) {
      expect(keys.has(expected)).toBe(true);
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
    expect(findTool("GetClip")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("GetClip")?.inputSchema.safeParse({
        StreamName: "cam-1",
        ClipFragmentSelector: {
          TimestampRange: {
            StartTimestamp: "2024-01-01T00:00:00.000Z",
            EndTimestamp: "2024-01-01T00:01:00.000Z",
          },
        },
      }).success
    ).toBe(true);
    expect(
      findTool("GetImages")?.inputSchema.safeParse({
        ImageSelectorType: "SERVER_TIMESTAMP",
        StartTimestamp: "2024-01-01T00:00:00.000Z",
        EndTimestamp: "2024-01-01T00:00:10.000Z",
        Format: "GIF",
      }).success
    ).toBe(false);
    expect(
      findTool("GetMediaForFragmentList")?.inputSchema.safeParse({ Fragments: [] }).success
    ).toBe(false);
    expect(
      findTool("GetDASHStreamingSessionURL")?.inputSchema.safeParse({ Expires: 10 }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ HLSStreamingSessionURL: "https://hls/session" })
    );
    const client = new ArchivedMediaClient({ fetch });

    const res = await callTool("GetHLSStreamingSessionURL", { StreamName: "cam-1" }, client);

    expect((res as { HLSStreamingSessionURL?: string }).HLSStreamingSessionURL).toBe(
      "https://hls/session"
    );
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/getHLSStreamingSessionURL`);
    expect(call.method).toBe("POST");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ArchivedMediaClient({ fetch });

    await expect(callTool("GetClip", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});

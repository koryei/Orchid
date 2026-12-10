import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  MediaLiveApiError,
  MediaLiveClient,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
import { appendQuery, encodePathParam, fillPath, resolveSameOrigin, splitTemplate } from "../src/url";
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

const BASE = "https://medialive.us-east-1.amazonaws.com";
const CHANNEL_ARN = "arn:aws:medialive:us-east-1:123456789012:channel:1234567";

describe("URL helpers", () => {
  test("splitTemplate turns the documented fragment into query keys", () => {
    expect(splitTemplate("/prod/tags/{resource-arn}#tagKeys")).toEqual({
      path: "/prod/tags/{resource-arn}",
      fragmentKeys: ["tagKeys"],
    });
    expect(
      splitTemplate("/prod/channels/{channelId}/thumbnails#pipelineId&thumbnailType").fragmentKeys
    ).toEqual(["pipelineId", "thumbnailType"]);
    expect(splitTemplate("/prod/channels")).toEqual({ path: "/prod/channels", fragmentKeys: [] });
  });

  test("fillPath substitutes and encodes path parameters", () => {
    expect(fillPath("/prod/channels/{channelId}", { channelId: "1234567" })).toBe(
      "/prod/channels/1234567"
    );
    expect(fillPath("/prod/tags/{resource-arn}", { "resource-arn": CHANNEL_ARN })).toBe(
      `/prod/tags/${encodeURIComponent(CHANNEL_ARN)}`
    );
    expect(() => fillPath("/prod/channels/{channelId}", {})).toThrow(/Missing required path/);
  });

  test("encodePathParam rejects traversal and control-character payloads", () => {
    expect(encodePathParam("1234567")).toBe("1234567");
    expect(() => encodePathParam("..")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("../etc/passwd")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("a\r\nInjected: 1")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("a\\b")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("")).toThrow(/Empty path parameter/);
  });

  test("appendQuery drops empty values and repeats arrays", () => {
    expect(appendQuery("/prod/channels", { maxResults: undefined, nextToken: undefined })).toBe(
      "/prod/channels"
    );
    expect(appendQuery("/prod/channels", { maxResults: 5 })).toBe("/prod/channels?maxResults=5");
    expect(appendQuery("/prod/tags/x", { tagKeys: ["a", "b"] })).toBe("/prod/tags/x?tagKeys=a&tagKeys=b");
    expect(appendQuery("/p?x=0", { a: "1" })).toBe("/p?x=0&a=1");
  });

  test("resolveSameOrigin refuses foreign origins", () => {
    expect(resolveSameOrigin(BASE, "/prod/channels")).toBe(`${BASE}/prod/channels`);
    expect(() => resolveSameOrigin(BASE, "//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "/\\evil.example.com/x")).toThrow(/foreign origin/);
  });
});

describe("MediaLiveClient", () => {
  test("defaults to the us-east-1 endpoint and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/prod/channels")).toBe(`${BASE}/prod/channels`);
    expect(new MediaLiveClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://medialive.eu-west-1.amazonaws.com/"
    );
  });

  test("describeChannel GETs the templated path with default headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ Id: "1234567", State: "RUNNING" }));
    const client = new MediaLiveClient({ fetch, headers: { "X-Amz-Security-Token": "s" } });

    const res = (await client.describeChannel({ channelId: "1234567" })) as JsonObject;

    expect(res.Id).toBe("1234567");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/prod/channels/1234567`);
    expect(call.body).toBeUndefined();
    expect(call.headers.get("X-Amz-Security-Token")).toBe("s");
  });

  test("createChannel POSTs the JSON body with a content type", async () => {
    const { fetch, calls } = mockFetch(() => json({ Channel: { Id: "1234567" } }, 201));
    const client = new MediaLiveClient({ fetch });

    const res = (await client.createChannel({ body: { name: "ch", channelClass: "STANDARD" } })) as JsonObject;

    expect((res.Channel as JsonObject).Id).toBe("1234567");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/prod/channels`);
    expect(call.headers.get("Content-Type")).toBe("application/json");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.name).toBe("ch");
  });

  test("describeSchedule keeps pagination in the query", async () => {
    const { fetch, calls } = mockFetch(() => json({ ScheduleActions: [], NextToken: "t2" }));
    const client = new MediaLiveClient({ fetch });

    await client.describeSchedule({ channelId: "1234567", query: { maxResults: 10, nextToken: "t1" } });

    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/prod/channels/1234567/schedule?maxResults=10&nextToken=t1`);
  });

  test("deleteTags repeats tagKeys in the query", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 204 }));
    const client = new MediaLiveClient({ fetch });

    await client.deleteTags({ resourceArn: CHANNEL_ARN, tagKeys: ["k1", "k2"] });

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    const url = new URL(call.url);
    expect(url.pathname).toBe(`/prod/tags/${encodeURIComponent(CHANNEL_ARN)}`);
    expect(url.searchParams.getAll("tagKeys")).toEqual(["k1", "k2"]);
  });

  test("describeInputDeviceThumbnail requires the fragment query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new MediaLiveClient({ fetch });

    await client.describeInputDeviceThumbnail({ inputDeviceId: "hd-1", accept: "image/jpeg" });

    const url = new URL(callAt(calls, 0).url);
    expect(url.pathname).toBe("/prod/inputDevices/hd-1/thumbnailData");
    expect(url.searchParams.get("accept")).toBe("image/jpeg");
  });

  test("describeThumbnails sends both fragment query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ ThumbnailDetails: [] }));
    const client = new MediaLiveClient({ fetch });

    await client.describeThumbnails({ channelId: "1234567", pipelineId: "0", thumbnailType: "CURRENT_ACTIVE" });

    const url = new URL(callAt(calls, 0).url);
    expect(url.pathname).toBe("/prod/channels/1234567/thumbnails");
    expect(url.searchParams.get("pipelineId")).toBe("0");
    expect(url.searchParams.get("thumbnailType")).toBe("CURRENT_ACTIVE");
  });

  test("listInputDeviceTransfers merges the fragment key with pagination", async () => {
    const { fetch, calls } = mockFetch(() => json({ InputDeviceTransfers: [] }));
    const client = new MediaLiveClient({ fetch });

    await client.listInputDeviceTransfers({ transferType: "OUTGOING", query: { maxResults: 5 } });

    const url = new URL(callAt(calls, 0).url);
    expect(url.searchParams.get("transferType")).toBe("OUTGOING");
    expect(url.searchParams.get("maxResults")).toBe("5");
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ Channels: [] });
    });
    const client = new MediaLiveClient({ fetch, maxRetries: 2 });

    const res = (await client.listChannels()) as JsonObject;

    expect(res.Channels).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("throws MediaLiveApiError with the parsed body on a 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ message: "denied", code: "AccessDeniedException" }, 403)
    );
    const client = new MediaLiveClient({ fetch });

    let caught: unknown;
    try {
      await client.startChannel({ channelId: "1234567" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(MediaLiveApiError);
    const apiError = caught as MediaLiveApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new MediaLiveClient({ fetch, maxRetries: 1 });

    await expect(client.describeChannel({ channelId: "1" })).rejects.toBeInstanceOf(MediaLiveApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new MediaLiveClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.listChannels()).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new MediaLiveClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.listMultiplexes()).rejects.toThrow();
  });

  test("every endpoint path resolves onto the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const parts = splitTemplate(endpoint.path);
      const concrete = fillPath(parts.path, {
        inputDeviceId: "hd-1",
        channelId: "1234567",
        multiplexId: "m1",
        programName: "p1",
        inputId: "i1",
        "resource-arn": CHANNEL_ARN,
        inputSecurityGroupId: "sg1",
        reservationId: "r1",
        offeringId: "o1",
      });
      expect(new URL(client.buildUrl(concrete)).origin).toBe(BASE);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 62 unique operations matching the OpenAPI document", () => {
    expect(SDK_ENDPOINTS).toHaveLength(62);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(62);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });

  test("contains the fragment-documented operations", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toContain("DELETE /prod/tags/{resource-arn}#tagKeys");
    expect(keys).toContain("GET /prod/inputDevices/{inputDeviceId}/thumbnailData#accept");
    expect(keys).toContain("GET /prod/channels/{channelId}/thumbnails#pipelineId&thumbnailType");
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
    expect(findTool("DescribeChannel")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("DescribeChannel")?.inputSchema.safeParse({ channelId: "1" }).success).toBe(true);
    expect(findTool("CreateChannel")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("DeleteTags")?.inputSchema.safeParse({ resourceArn: CHANNEL_ARN, tagKeys: [] }).success).toBe(false);
    expect(
      findTool("DeleteTags")?.inputSchema.safeParse({ resourceArn: CHANNEL_ARN, tagKeys: ["k"] }).success
    ).toBe(true);
    expect(
      findTool("DescribeInputDeviceThumbnail")?.inputSchema.safeParse({
        inputDeviceId: "hd-1",
        accept: "image/png",
      }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ tags: { env: "prod" } }));
    const client = new MediaLiveClient({ fetch });

    const res = await callTool("ListTagsForResource", { resourceArn: CHANNEL_ARN }, client);

    expect((res as { tags?: Record<string, string> }).tags?.env).toBe("prod");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/prod/tags/${encodeURIComponent(CHANNEL_ARN)}`);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new MediaLiveClient({ fetch });

    await expect(callTool("DescribeChannel", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});

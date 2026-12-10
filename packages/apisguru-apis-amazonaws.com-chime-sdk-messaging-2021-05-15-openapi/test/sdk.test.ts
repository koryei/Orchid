import { describe, expect, test } from "bun:test";
import {
  ChimeMessagingApiError,
  ChimeMessagingClient,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  buildRequestPath,
  createClient,
  type JsonObject,
} from "../src/client";
import { appendQuery, resolveSameOrigin } from "../src/url";
import { MCP_TOOLS, MCP_TOOL_NAMES, callTool, findTool, listTools } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (call: RecordedCall) => Response | Promise<Response>;

function mockFetch(responder: Responder): {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
} {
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

const BASE = "https://messaging-chime.us-east-1.amazonaws.com";
const CHANNEL_ARN = "arn:aws:chime:us-east-1:123456789012:app-instance/abc/channel/xyz";
const MEMBER_ARN = "arn:aws:chime:us-east-1:123456789012:app-instance/abc/user/u1";
const MESSAGE_ID = "msg-12345";

describe("ChimeMessagingClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/channels")).toBe(`${BASE}/channels`);
    expect(new ChimeMessagingClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://messaging-chime.eu-west-1.amazonaws.com/"
    );
  });

  test("createChannel POSTs JSON to /channels and forwards the bearer header", async () => {
    const { fetch, calls } = mockFetch(() => json({ ChannelArn: CHANNEL_ARN }, 201));
    const client = new ChimeMessagingClient({ fetch, headers: { "X-Amz-Security-Token": "s" } });

    const res = await client.createChannel(
      {
        AppInstanceArn: "arn:aws:chime:us-east-1:123456789012:app-instance/abc",
        Name: "general",
        ClientRequestToken: "token-1",
        Privacy: "PRIVATE",
      },
      { chimeBearer: MEMBER_ARN }
    );

    expect(res.ChannelArn).toBe(CHANNEL_ARN);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/channels`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("s");
    expect(call.headers.get("x-amz-chime-bearer")).toBe(MEMBER_ARN);
    expect((JSON.parse(call.body ?? "{}") as JsonObject).Privacy).toBe("PRIVATE");
  });

  test("path parameters are filled, encoded and locked to the service origin", async () => {
    const { fetch, calls } = mockFetch(() => json({ ChannelMessage: { MessageId: MESSAGE_ID } }));
    const client = new ChimeMessagingClient({ fetch });

    const res = await client.getChannelMessage(CHANNEL_ARN, MESSAGE_ID);

    expect((res.ChannelMessage as JsonObject).MessageId).toBe(MESSAGE_ID);
    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/channels/${encodeURIComponent(CHANNEL_ARN)}/messages/${MESSAGE_ID}`
    );
    expect(call.method).toBe("GET");
    expect(call.body).toBeUndefined();
  });

  test("query parameters are appended after path expansion", async () => {
    const { fetch, calls } = mockFetch(() => json({ Channels: [] }));
    const client = new ChimeMessagingClient({ fetch });

    await client.listChannels({
      chimeBearer: MEMBER_ARN,
      query: { "app-instance-arn": "arn:aws:chime:us-east-1:1:app-instance/abc", "max-results": 5 },
    });

    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/channels?app-instance-arn=${encodeURIComponent(
        "arn:aws:chime:us-east-1:1:app-instance/abc"
      )}&max-results=5`
    );
    expect(call.method).toBe("GET");
    expect(call.headers.get("x-amz-chime-bearer")).toBe(MEMBER_ARN);
  });

  test("fixed fragment values such as operation=redact are always sent", async () => {
    const { fetch, calls } = mockFetch(() => json({ ChannelArn: CHANNEL_ARN }));
    const client = new ChimeMessagingClient({ fetch });

    await client.redactChannelMessage(CHANNEL_ARN, MESSAGE_ID, {});

    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/channels/${encodeURIComponent(CHANNEL_ARN)}/messages/${MESSAGE_ID}?operation=redact`
    );
    expect(call.method).toBe("POST");
  });

  test("sendChannelMessage POSTs the payload to the channel messages path", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ ChannelArn: CHANNEL_ARN, MessageId: MESSAGE_ID, Status: { Value: "SENT" } }, 201)
    );
    const client = new ChimeMessagingClient({ fetch });

    const res = await client.sendChannelMessage(
      CHANNEL_ARN,
      {
        Content: "hello",
        Type: "STANDARD",
        Persistence: "PERSISTENT",
        ClientRequestToken: "token-2",
      },
      { chimeBearer: MEMBER_ARN }
    );

    expect(res.MessageId).toBe(MESSAGE_ID);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/channels/${encodeURIComponent(CHANNEL_ARN)}/messages`);
    expect(call.method).toBe("POST");
    expect((JSON.parse(call.body ?? "{}") as JsonObject).Content).toBe("hello");
    expect(call.headers.get("x-amz-chime-bearer")).toBe(MEMBER_ARN);
  });

  test("deleteChannel returns undefined for a 204 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new ChimeMessagingClient({ fetch });

    const res = await client.deleteChannel(CHANNEL_ARN);

    expect(res).toBeUndefined();
    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(call.url).toBe(`${BASE}/channels/${encodeURIComponent(CHANNEL_ARN)}`);
  });

  test("listTagsForResource passes the arn query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ Tags: [{ Key: "env", Value: "prod" }] }));
    const client = new ChimeMessagingClient({ fetch });

    const res = await client.listTagsForResource(CHANNEL_ARN);

    expect((res.Tags as JsonObject[])[0]?.Key).toBe("env");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/tags?arn=${encodeURIComponent(CHANNEL_ARN)}`);
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ Channel: { ChannelArn: CHANNEL_ARN } });
    });
    const client = new ChimeMessagingClient({ fetch, maxRetries: 2 });

    const res = await client.describeChannel(CHANNEL_ARN);

    expect((res.Channel as JsonObject).ChannelArn).toBe(CHANNEL_ARN);
    expect(calls).toHaveLength(2);
  });

  test("throws ChimeMessagingApiError with the parsed body on a 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Code: "ForbiddenException", Message: "denied" }, 403)
    );
    const client = new ChimeMessagingClient({ fetch });

    let caught: unknown;
    try {
      await client.deleteChannel(CHANNEL_ARN);
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(ChimeMessagingApiError);
    const apiError = caught as ChimeMessagingApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).Message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new ChimeMessagingClient({ fetch, maxRetries: 1 });

    await expect(client.getMessagingSessionEndpoint()).rejects.toBeInstanceOf(
      ChimeMessagingApiError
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
    const client = new ChimeMessagingClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.describeChannel(CHANNEL_ARN)).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new ChimeMessagingClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.describeChannel(CHANNEL_ARN)).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/channels")).toBe(`${BASE}/channels`);
  });

  test("buildRequestPath rejects missing path parameters", () => {
    expect(() => buildRequestPath("/channels/{channelArn}")).toThrow(/channelArn/);
    expect(buildRequestPath("/channels/{channelArn}", { channelArn: CHANNEL_ARN })).toBe(
      `/channels/${encodeURIComponent(CHANNEL_ARN)}`
    );
    expect(
      buildRequestPath("/channels/{channelArn}/messages/{messageId}#operation=redact", {
        channelArn: CHANNEL_ARN,
        messageId: MESSAGE_ID,
      })
    ).toBe(`/channels/${encodeURIComponent(CHANNEL_ARN)}/messages/${MESSAGE_ID}?operation=redact`);
  });

  test("appendQuery leaves paths without params untouched", () => {
    expect(appendQuery("/tags", { a: undefined })).toBe("/tags");
    expect(appendQuery("/tags", { a: "1" })).toBe("/tags?a=1");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    const params: Record<string, string> = {
      channelArn: CHANNEL_ARN,
      memberArn: MEMBER_ARN,
      messageId: MESSAGE_ID,
      channelFlowArn: CHANNEL_ARN,
      channelModeratorArn: MEMBER_ARN,
      appInstanceArn: CHANNEL_ARN,
    };
    for (const endpoint of SDK_ENDPOINTS) {
      const path = buildRequestPath(endpoint.path, params);
      const url = new URL(client.buildUrl(path));
      expect(url.origin).toBe(BASE);
      expect(url.pathname.startsWith("/")).toBe(true);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 51 unique operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(51);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(51);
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
    expect(MCP_TOOL_NAMES).toHaveLength(MCP_TOOLS.length);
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
    expect(findTool("DescribeChannel")?.inputSchema.safeParse({ channelArn: "nope" }).success).toBe(
      false
    );
    expect(
      findTool("DescribeChannel")?.inputSchema.safeParse({ channelArn: CHANNEL_ARN }).success
    ).toBe(true);
    expect(
      findTool("CreateChannelMembership")?.inputSchema.safeParse({
        channelArn: CHANNEL_ARN,
        MemberArn: MEMBER_ARN,
      }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ ChannelMessage: { MessageId: MESSAGE_ID } }));
    const client = new ChimeMessagingClient({ fetch });

    const res = await callTool(
      "GetChannelMessage",
      { channelArn: CHANNEL_ARN, messageId: MESSAGE_ID },
      client
    );

    expect((res as { ChannelMessage?: { MessageId?: string } }).ChannelMessage?.MessageId).toBe(
      MESSAGE_ID
    );
    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/channels/${encodeURIComponent(CHANNEL_ARN)}/messages/${MESSAGE_ID}`
    );
    expect(call.method).toBe("GET");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ChimeMessagingClient({ fetch });

    await expect(callTool("DescribeChannel", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});

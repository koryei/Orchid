import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  KinesisVideoSignalingApiError,
  KinesisVideoSignalingClient,
  SDK_ENDPOINTS,
  createClient,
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
const CHANNEL_ARN = "arn:aws:kinesisvideo:us-east-1:123456789012:channel/demo/1234567890123";

describe("KinesisVideoSignalingClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/")).toBe(`${BASE}/`);
    expect(new KinesisVideoSignalingClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://kinesisvideo.eu-west-1.amazonaws.com/"
    );
  });

  test("getIceServerConfig POSTs JSON to the documented path and returns ICE servers", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        IceServerList: [{ Uris: ["turn:1.2.3.4:443?transport=udp"], Username: "u", Password: "p", Ttl: 300 }],
      })
    );
    const client = new KinesisVideoSignalingClient({ fetch, headers: { Authorization: "AWS4 sig" } });

    const res = await client.getIceServerConfig({
      ChannelARN: CHANNEL_ARN,
      ClientId: "viewer-1",
      Service: "TURN",
    });

    expect(res.IceServerList?.[0]?.Ttl).toBe(300);
    expect(res.IceServerList?.[0]?.Username).toBe("u");
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/v1/get-ice-server-config`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("Authorization")).toBe("AWS4 sig");
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      ChannelARN: CHANNEL_ARN,
      ClientId: "viewer-1",
      Service: "TURN",
    });
  });

  test("sendAlexaOfferToMaster forwards the base64 SDP offer and reads the answer", async () => {
    const { fetch, calls } = mockFetch(() => json({ Answer: "dj0wDQo=" }));
    const client = new KinesisVideoSignalingClient({ fetch });

    const res = await client.sendAlexaOfferToMaster({
      ChannelARN: CHANNEL_ARN,
      SenderClientId: "sender-1",
      MessagePayload: "dj0wDQo=",
    });

    expect(res.Answer).toBe("dj0wDQo=");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/v1/send-alexa-offer-to-master`);
    expect(call.method).toBe("POST");
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      ChannelARN: CHANNEL_ARN,
      SenderClientId: "sender-1",
      MessagePayload: "dj0wDQo=",
    });
  });

  test("merges per-request headers over the client defaults", async () => {
    const { fetch, calls } = mockFetch(() => json({ IceServerList: [] }));
    const client = new KinesisVideoSignalingClient({
      fetch,
      headers: { "X-Amz-Date": "20240101T000000Z", "X-Trace": "default" },
    });

    await client.getIceServerConfig({ ChannelARN: CHANNEL_ARN }, { headers: { "X-Trace": "call" } });

    const headers = callAt(calls, 0).headers;
    expect(headers.get("X-Amz-Date")).toBe("20240101T000000Z");
    expect(headers.get("X-Trace")).toBe("call");
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ Answer: "a" });
    });
    const client = new KinesisVideoSignalingClient({ fetch, maxRetries: 2 });

    const res = await client.sendAlexaOfferToMaster({
      ChannelARN: CHANNEL_ARN,
      SenderClientId: "s",
      MessagePayload: "b2ZmZXI=",
    });

    expect(res.Answer).toBe("a");
    expect(calls).toHaveLength(2);
  });

  test("throws KinesisVideoSignalingApiError with the parsed body on a 480 invalid client", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "InvalidClientException", message: "bad client" }, 480)
    );
    const client = new KinesisVideoSignalingClient({ fetch });

    let caught: unknown;
    try {
      await client.getIceServerConfig({ ChannelARN: CHANNEL_ARN });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(KinesisVideoSignalingApiError);
    const apiError = caught as KinesisVideoSignalingApiError;
    expect(apiError.status).toBe(480);
    expect((apiError.body as JsonObject).message).toBe("bad client");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new KinesisVideoSignalingClient({ fetch, maxRetries: 1 });

    await expect(client.getIceServerConfig({ ChannelARN: CHANNEL_ARN })).rejects.toBeInstanceOf(
      KinesisVideoSignalingApiError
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
    const client = new KinesisVideoSignalingClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(
      client.sendAlexaOfferToMaster({
        ChannelARN: CHANNEL_ARN,
        SenderClientId: "s",
        MessagePayload: "b2ZmZXI=",
      })
    ).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/v1/get-ice-server-config")).toBe(
      `${BASE}/v1/get-ice-server-config`
    );
  });

  test("appendQuery keeps fragments at the end and drops empty values", () => {
    expect(appendQuery("/v1/x", { a: undefined })).toBe("/v1/x");
    expect(appendQuery("/v1/x", { a: "1" })).toBe("/v1/x?a=1");
    expect(appendQuery("/v1/x?y=0#frag", { a: "1", b: "" })).toBe("/v1/x?y=0&a=1#frag");
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 2 unique POST operations matching the spec paths", () => {
    expect(SDK_ENDPOINTS).toHaveLength(2);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(2);
    expect(keys).toEqual(new Set(["POST /v1/get-ice-server-config", "POST /v1/send-alexa-offer-to-master"]));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
    }
  });

  test("every endpoint path resolves onto the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
      expect(url.pathname).toBe(endpoint.path);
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
    expect(findTool("GetIceServerConfig")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("GetIceServerConfig")?.inputSchema.safeParse({ ChannelARN: CHANNEL_ARN }).success
    ).toBe(true);
    expect(
      findTool("GetIceServerConfig")?.inputSchema.safeParse({ ChannelARN: "not-an-arn" }).success
    ).toBe(false);
    expect(
      findTool("GetIceServerConfig")?.inputSchema.safeParse({
        ChannelARN: CHANNEL_ARN,
        Service: "STUN",
      }).success
    ).toBe(false);
    expect(
      findTool("SendAlexaOfferToMaster")?.inputSchema.safeParse({ ChannelARN: CHANNEL_ARN }).success
    ).toBe(false);
    expect(
      findTool("SendAlexaOfferToMaster")?.inputSchema.safeParse({
        ChannelARN: CHANNEL_ARN,
        SenderClientId: "s",
        MessagePayload: "not base64!",
      }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ IceServerList: [{ Uris: ["turn:host:443"], Ttl: 60 }] })
    );
    const client = new KinesisVideoSignalingClient({ fetch });

    const res = await callTool("GetIceServerConfig", { ChannelARN: CHANNEL_ARN }, client);

    const list = (res as { IceServerList?: Array<{ Ttl?: number }> }).IceServerList;
    expect(list?.[0]?.Ttl).toBe(60);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/v1/get-ice-server-config`);
    expect(call.method).toBe("POST");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new KinesisVideoSignalingClient({ fetch });

    await expect(callTool("SendAlexaOfferToMaster", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});

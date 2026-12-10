import { describe, expect, test } from "bun:test";
import {
  CHANNEL_ARN_PATTERN,
  DEFAULT_BASE_URL,
  KinesisVideoWebRtcStorageApiError,
  KinesisVideoWebRtcStorageClient,
  SDK_ENDPOINTS,
  createClient,
  resolveSameOrigin,
  signingHeadersToRecord,
  type JsonObject,
} from "../src/client";
import { MCP_TOOLS, callTool, findTool, listTools } from "../src/mcp";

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

const BASE = "https://kinesisvideo.us-east-1.amazonaws.com";
const ARN = "arn:aws:kinesisvideo:us-east-1:123456789012:channel/demo/1234567890123";

describe("KinesisVideoWebRtcStorageClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/joinStorageSession")).toBe(`${BASE}/joinStorageSession`);
    expect(new KinesisVideoWebRtcStorageClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://kinesisvideo.eu-west-1.amazonaws.com/"
    );
  });

  test("joinStorageSession POSTs the channel ARN as JSON", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new KinesisVideoWebRtcStorageClient({ fetch });

    const res = await client.joinStorageSession({ channelArn: ARN });

    expect(res).toBeUndefined();
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/joinStorageSession`);
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("Accept")).toBe("application/json");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ channelArn: ARN });
  });

  test("forwards configured and per-call headers", async () => {
    const { fetch, calls } = mockFetch(() => json({}, 200));
    const client = new KinesisVideoWebRtcStorageClient({
      fetch,
      headers: { "X-Amz-Security-Token": "session" },
    });

    await client.joinStorageSession(
      { channelArn: ARN },
      { headers: { "X-Amz-Signature": "sig" } }
    );

    const call = callAt(calls, 0);
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    expect(call.headers.get("X-Amz-Signature")).toBe("sig");
  });

  test("maps signing inputs onto X-Amz-* headers", async () => {
    const { fetch, calls } = mockFetch(() => json({}, 200));
    const client = new KinesisVideoWebRtcStorageClient({
      fetch,
      signing: {
        authorization: "AWS4-HMAC-SHA256 Credential=abc",
        date: "20240101T000000Z",
        signature: "deadbeef",
        signedHeaders: "host;x-amz-date",
      },
    });

    await client.joinStorageSession({ channelArn: ARN });

    const call = callAt(calls, 0);
    expect(call.headers.get("Authorization")).toBe("AWS4-HMAC-SHA256 Credential=abc");
    expect(call.headers.get("X-Amz-Date")).toBe("20240101T000000Z");
    expect(call.headers.get("X-Amz-Signature")).toBe("deadbeef");
    expect(call.headers.get("X-Amz-SignedHeaders")).toBe("host;x-amz-date");
    expect(call.headers.get("X-Amz-Algorithm")).toBeNull();
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return new Response("", { status: 200 });
    });
    const client = new KinesisVideoWebRtcStorageClient({ fetch, maxRetries: 2 });

    await client.joinStorageSession({ channelArn: ARN });

    expect(calls).toHaveLength(2);
  });

  test("retries a 503 then surfaces the API error after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new KinesisVideoWebRtcStorageClient({ fetch, maxRetries: 1 });

    await expect(client.joinStorageSession({ channelArn: ARN })).rejects.toBeInstanceOf(
      KinesisVideoWebRtcStorageApiError
    );
    expect(calls).toHaveLength(2);
  });

  test("throws the parsed error body on a non-retryable 482", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "AccessDeniedException", message: "denied" }, 482)
    );
    const client = new KinesisVideoWebRtcStorageClient({ fetch });

    let caught: unknown;
    try {
      await client.joinStorageSession({ channelArn: ARN });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(KinesisVideoWebRtcStorageApiError);
    const apiError = caught as KinesisVideoWebRtcStorageApiError;
    expect(apiError.status).toBe(482);
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new KinesisVideoWebRtcStorageClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.joinStorageSession({ channelArn: ARN })).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new KinesisVideoWebRtcStorageClient({
      fetch,
      maxRetries: 0,
      signal: controller.signal,
    });
    controller.abort();

    await expect(client.joinStorageSession({ channelArn: ARN })).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/joinStorageSession")).toBe(`${BASE}/joinStorageSession`);
  });

  test("signingHeadersToRecord drops empty values", () => {
    expect(signingHeadersToRecord({ date: "20240101T000000Z", signature: "" })).toEqual({
      "X-Amz-Date": "20240101T000000Z",
    });
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares the single OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(1);
    expect(SDK_ENDPOINTS[0]?.method).toBe("POST");
    expect(SDK_ENDPOINTS[0]?.path).toBe("/joinStorageSession");
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("JoinStorageSession");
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

  test("input schema enforces the channel ARN pattern", () => {
    const schema = findTool("JoinStorageSession")?.inputSchema;
    expect(schema?.safeParse({ channelArn: ARN }).success).toBe(true);
    expect(schema?.safeParse({}).success).toBe(false);
    expect(schema?.safeParse({ channelArn: "" }).success).toBe(false);
    expect(schema?.safeParse({ channelArn: "not-an-arn" }).success).toBe(false);
    expect(new RegExp(CHANNEL_ARN_PATTERN).test(ARN)).toBe(true);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new KinesisVideoWebRtcStorageClient({ fetch });

    await callTool("JoinStorageSession", { channelArn: ARN }, client);

    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/joinStorageSession`);
    expect(JSON.parse(call.body ?? "{}")).toEqual({ channelArn: ARN });
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new KinesisVideoWebRtcStorageClient({ fetch });

    await expect(callTool("JoinStorageSession", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});

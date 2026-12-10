import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  KinesisVideoMediaApiError,
  KinesisVideoMediaClient,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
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

describe("KinesisVideoMediaClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/getMedia")).toBe(`${BASE}/getMedia`);
    expect(new KinesisVideoMediaClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://kinesisvideo.eu-west-1.amazonaws.com/"
    );
  });

  test("getMedia POSTs the start selector and stream name as JSON", async () => {
    const { fetch, calls } = mockFetch(() => json({ Payload: "chunk-1" }));
    const client = new KinesisVideoMediaClient({ fetch, headers: { "X-Amz-Security-Token": "s" } });

    const res = await client.getMedia({
      StreamName: "camera-1",
      StartSelector: { StartSelectorType: "NOW" },
    });

    expect(res.Payload).toBe("chunk-1");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/getMedia`);
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("s");
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      StartSelector: { StartSelectorType: "NOW" },
      StreamName: "camera-1",
    });
  });

  test("getMedia sends a stream ARN and fragment selector without a stream name", async () => {
    const { fetch, calls } = mockFetch(() => json({ Payload: "chunk-2" }));
    const client = new KinesisVideoMediaClient({ fetch });

    await client.getMedia({
      StreamARN: "arn:aws:kinesisvideo:us-east-1:123456789012:stream/camera-1/1690000000000",
      StartSelector: { StartSelectorType: "FRAGMENT_NUMBER", AfterFragmentNumber: "9134" },
    });

    const sent = JSON.parse(callAt(calls, 0).body ?? "{}") as JsonObject;
    expect(sent.StreamName).toBeUndefined();
    expect(sent.StreamARN).toBe(
      "arn:aws:kinesisvideo:us-east-1:123456789012:stream/camera-1/1690000000000"
    );
    expect(sent.StartSelector).toEqual({
      StartSelectorType: "FRAGMENT_NUMBER",
      AfterFragmentNumber: "9134",
    });
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ Payload: "chunk-3" });
    });
    const client = new KinesisVideoMediaClient({ fetch, maxRetries: 2 });

    const res = await client.getMedia({ StartSelector: { StartSelectorType: "EARLIEST" } });

    expect(res.Payload).toBe("chunk-3");
    expect(calls).toHaveLength(2);
  });

  test("throws KinesisVideoMediaApiError with the parsed body on a non-retryable 480", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "ResourceNotFoundException", message: "no such stream" }, 480)
    );
    const client = new KinesisVideoMediaClient({ fetch });

    let caught: unknown;
    try {
      await client.getMedia({ StartSelector: { StartSelectorType: "NOW" } });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(KinesisVideoMediaApiError);
    const apiError = caught as KinesisVideoMediaApiError;
    expect(apiError.status).toBe(480);
    expect((apiError.body as JsonObject).message).toBe("no such stream");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new KinesisVideoMediaClient({ fetch, maxRetries: 1 });

    await expect(
      client.getMedia({ StartSelector: { StartSelectorType: "NOW" } })
    ).rejects.toBeInstanceOf(KinesisVideoMediaApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new KinesisVideoMediaClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(
      client.getMedia({ StartSelector: { StartSelectorType: "NOW" } })
    ).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new KinesisVideoMediaClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(
      client.getMedia({ StartSelector: { StartSelectorType: "NOW" } })
    ).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/getMedia")).toBe(`${BASE}/getMedia`);
  });

  test("every SDK endpoint is dispatchable on the configured origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
      expect(url.pathname).toBe("/getMedia");
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares the single OpenAPI operation with a unique method/path pair", () => {
    expect(SDK_ENDPOINTS).toHaveLength(1);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(1);
    expect(keys.has("POST /getMedia")).toBe(true);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("GetMedia");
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

  test("input schema rejects invalid payloads", () => {
    expect(findTool("GetMedia")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("GetMedia")?.inputSchema.safeParse({ StartSelector: { StartSelectorType: "NOPE" } })
        .success
    ).toBe(false);
    expect(
      findTool("GetMedia")?.inputSchema.safeParse({
        StartSelector: { StartSelectorType: "CONTINUATION_TOKEN" },
      }).success
    ).toBe(true);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ Payload: "mcp-chunk" }));
    const client = new KinesisVideoMediaClient({ fetch });

    const res = await callTool(
      "GetMedia",
      { StreamName: "camera-1", StartSelector: { StartSelectorType: "NOW" } },
      client
    );

    expect((res as { Payload?: string }).Payload).toBe("mcp-chunk");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/getMedia`);
    expect(call.method).toBe("POST");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new KinesisVideoMediaClient({ fetch });

    await expect(callTool("GetMedia", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});

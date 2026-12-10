import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  VoiceClient,
  VoiceError,
} from "../src/client.js";
import { MCP_TOOLS, callTool, getTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  responder: (call: RecordedCall, index: number) => Response
): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const firstCall = (calls: RecordedCall[]): RecordedCall => {
  const call = calls[0];
  if (!call) throw new Error("no call recorded");
  return call;
};

const UUID = "63f61863-4a51-4f6b-86e1-46edebcf9356";

describe("SDK_ENDPOINTS", () => {
  test("covers every Voice OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys.length).toBe(9);
    expect(keys).toContain("GET /");
    expect(keys).toContain("POST /");
    expect(keys).toContain("PUT /{uuid}/dtmf");
    expect(keys).toContain("DELETE /{uuid}/stream");
    expect(keys).toContain("DELETE /{uuid}/talk");
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });
});

describe("VoiceClient transport", () => {
  test("lists calls with query filters and the bearer token header", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ count: 1, page_size: 10, record_index: 0 }));
    const client = new VoiceClient({ token: "jwt-token", fetch });
    const result = await client.getCalls({ status: "started", page_size: 10, order: "asc" });

    expect(result.count).toBe(1);
    const call = firstCall(calls);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(
      `${DEFAULT_BASE_URL}?status=started&page_size=10&order=asc`
    );
    expect(call.headers.get("Authorization")).toBe("Bearer jwt-token");
  });

  test("creates a call by posting the NCCO body as JSON", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ uuid: UUID, status: "started" }, 201));
    const client = new VoiceClient({ fetch });
    const request = {
      to: [{ type: "phone", number: "447700900000" }],
      from: { type: "phone", number: "447700900001" },
      ncco: [{ action: "talk", text: "Hello World" }],
    };
    const result = await client.createCall(request);

    expect(result.uuid).toBe(UUID);
    const call = firstCall(calls);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(DEFAULT_BASE_URL);
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call.body ?? "{}")).toEqual(request);
  });

  test("gets a single call and encodes the UUID path parameter", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ uuid: UUID, status: "completed" }));
    const client = new VoiceClient({ fetch });
    const result = await client.getCall("abc/123");
    expect(result.status).toBe("completed");
    expect(firstCall(calls).method).toBe("GET");
    expect(firstCall(calls).url).toBe(`${DEFAULT_BASE_URL}/abc%2F123`);
  });

  test("updates a call and tolerates a 204 no-content response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new VoiceClient({ fetch });
    await client.updateCall(UUID, { action: "hangup" });
    const call = firstCall(calls);
    expect(call.method).toBe("PUT");
    expect(call.url).toBe(`${DEFAULT_BASE_URL}/${UUID}`);
    expect(JSON.parse(call.body ?? "{}")).toEqual({ action: "hangup" });
  });

  test("sends DTMF digits and starts a stream", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ uuid: UUID, message: "ok" }));
    const client = new VoiceClient({ fetch });
    await client.startDTMF(UUID, { digits: "1713" });
    await client.startStream(UUID, { stream_url: ["https://example.com/waiting.mp3"], loop: 2 });

    expect(firstCall(calls).method).toBe("PUT");
    expect(firstCall(calls).url).toBe(`${DEFAULT_BASE_URL}/${UUID}/dtmf`);
    expect(JSON.parse(firstCall(calls).body ?? "{}")).toEqual({ digits: "1713" });
    const streamCall = calls[1];
    if (!streamCall) throw new Error("stream call not recorded");
    expect(streamCall.url).toBe(`${DEFAULT_BASE_URL}/${UUID}/stream`);
    expect(JSON.parse(streamCall.body ?? "{}")).toEqual({
      stream_url: ["https://example.com/waiting.mp3"],
      loop: 2,
    });
  });

  test("stops a stream and stops TTS with bodyless DELETE requests", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ uuid: UUID, message: "stopped" }));
    const client = new VoiceClient({ fetch });
    await client.stopStream(UUID);
    await client.stopTalk(UUID);

    expect(firstCall(calls).method).toBe("DELETE");
    expect(firstCall(calls).body).toBeUndefined();
    expect(firstCall(calls).url).toBe(`${DEFAULT_BASE_URL}/${UUID}/stream`);
    const talkCall = calls[1];
    if (!talkCall) throw new Error("talk call not recorded");
    expect(talkCall.method).toBe("DELETE");
    expect(talkCall.url).toBe(`${DEFAULT_BASE_URL}/${UUID}/talk`);
  });

  test("starts TTS with the talk payload", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ uuid: UUID, message: "Talk started" }));
    const client = new VoiceClient({ fetch });
    const result = await client.startTalk(UUID, { text: "Hello", language: "en-US", loop: 1 });
    expect(result.message).toBe("Talk started");
    expect(firstCall(calls).method).toBe("PUT");
    expect(JSON.parse(firstCall(calls).body ?? "{}")).toEqual({ text: "Hello", language: "en-US", loop: 1 });
  });
});

describe("VoiceClient errors", () => {
  test("throws VoiceError carrying the response body for client errors", async () => {
    const payload = { title: "Unauthorized", type: "https://developer.vonage.com/errors/401" };
    const { fetch, calls } = mockFetch(() => jsonResponse(payload, 401));
    const client = new VoiceClient({ fetch, maxRetries: 0 });
    const failure = client.getCall(UUID);
    await expect(failure).rejects.toBeInstanceOf(VoiceError);
    await failure.catch((error: unknown) => {
      const err = error as VoiceError;
      expect(err.status).toBe(401);
      expect(err.body).toEqual(payload);
    });
    expect(calls).toHaveLength(1);
  });

  test("retries 503 responses and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_call, index) =>
      index === 0 ? jsonResponse({ message: "unavailable" }, 503) : jsonResponse({ uuid: UUID })
    );
    const client = new VoiceClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const result = await client.getCall(UUID);
    expect(result.uuid).toBe(UUID);
    expect(calls).toHaveLength(2);
  });

  test("retries 429 responses honouring Retry-After", async () => {
    const { fetch, calls } = mockFetch((_call, index) =>
      index === 0 ? jsonResponse({ message: "slow down" }, 429, { "Retry-After": "0" }) : jsonResponse({ ok: true })
    );
    const client = new VoiceClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    await client.getCalls();
    expect(calls).toHaveLength(2);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new VoiceClient({ fetch, maxRetries: 0 });
    await expect(client.getCalls()).rejects.toBeInstanceOf(VoiceError);
  });

  test("blocks header values containing CRLF sequences", async () => {
    const { fetch } = mockFetch(() => jsonResponse({}));
    const client = new VoiceClient({ fetch, token: "bad\r\nInjected: 1" });
    await expect(client.getCalls()).rejects.toBeInstanceOf(VoiceError);
  });

  test("rejects missing path parameters and non-http base URLs", async () => {
    const { fetch } = mockFetch(() => jsonResponse({}));
    const client = new VoiceClient({ fetch });
    await expect(client.getCall(undefined as unknown as string)).rejects.toBeInstanceOf(VoiceError);
    const badClient = new VoiceClient({ fetch, baseUrl: "file:///etc/passwd" });
    await expect(badClient.getCalls()).rejects.toBeInstanceOf(VoiceError);
  });
});

describe("MCP tools", () => {
  test("exposes one tool per endpoint with a strict Zod schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const toolKeys = MCP_TOOLS.map((t) => `${t.method} ${t.path}`).sort();
    const sdkKeys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`).sort();
    expect(toolKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpectedField: true }).success).toBe(false);
    }
  });

  test("createCall handler is wired to the SDK client", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ uuid: UUID, status: "started" }, 201));
    const client = new VoiceClient({ fetch });
    expect(getTool("voice_createCall")).toBeDefined();
    const result = await callTool(
      "voice_createCall",
      { body: { to: [{ type: "phone", number: "447700900000" }], from: { type: "phone", number: "1" } } },
      client
    );
    expect(result).toEqual({ uuid: UUID, status: "started" });
    expect(firstCall(calls).method).toBe("POST");
    expect(firstCall(calls).url).toBe(DEFAULT_BASE_URL);
  });

  test("getCalls handler forwards query filters", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ count: 0 }));
    const client = new VoiceClient({ fetch });
    await callTool("voice_getCalls", { status: "completed", page_size: 5 }, client);
    expect(firstCall(calls).url).toBe(`${DEFAULT_BASE_URL}?status=completed&page_size=5`);
  });

  test("callTool rejects inputs that violate the strict schema", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const client = new VoiceClient({ fetch });
    await expect(callTool("voice_startDTMF", { uuid: UUID }, client)).rejects.toThrow(/Invalid input/);
    await expect(callTool("voice_getCalls", { status: "unknown-status" }, client)).rejects.toThrow(/Invalid input/);
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("voice_unknown", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});

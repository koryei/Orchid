import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type MediaProcessor,
  type MediaProcessorList,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const PROCESSOR_SID = `ZX${"a".repeat(32)}`;
const RECORDING_SID = `KV${"b".repeat(32)}`;
const STREAMER_SID = `VJ${"c".repeat(32)}`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /v1/MediaProcessors",
      "POST /v1/MediaProcessors",
      "GET /v1/MediaProcessors/{Sid}",
      "POST /v1/MediaProcessors/{Sid}",
      "GET /v1/MediaRecordings",
      "GET /v1/MediaRecordings/{Sid}",
      "DELETE /v1/MediaRecordings/{Sid}",
      "GET /v1/PlayerStreamers",
      "POST /v1/PlayerStreamers",
      "GET /v1/PlayerStreamers/{Sid}",
      "POST /v1/PlayerStreamers/{Sid}",
      "GET /v1/PlayerStreamers/{Sid}/PlaybackGrant",
      "POST /v1/PlayerStreamers/{Sid}/PlaybackGrant",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listMediaProcessor forwards filters as query params and decodes the envelope", async () => {
    const payload: MediaProcessorList = {
      media_processors: [{ sid: PROCESSOR_SID, status: "started" }],
      meta: { page: 0, page_size: 50, key: "media_processors" },
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listMediaProcessor({ status: "started", order: "asc", pageSize: 50 });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/MediaProcessors");
    expect(url.searchParams.get("Status")).toBe("started");
    expect(url.searchParams.get("Order")).toBe("asc");
    expect(url.searchParams.get("PageSize")).toBe("50");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createMediaProcessor posts a urlencoded body with the required fields", async () => {
    const created: MediaProcessor = { sid: PROCESSOR_SID, status: "started", extension: "video-composer-v2" };
    const { fetch, calls } = mockFetch(() => json(created, 201));
    const client = createClient({ fetch, accountSid: "AC123", authToken: "secret" });
    const result = await client.createMediaProcessor({
      extension: "video-composer-v2",
      extensionContext: '{"a":1}',
      maxDuration: 300,
      statusCallback: "https://example.test/hook",
    });
    expect(result).toEqual(created);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    expect(calls[0]?.headers.get("Authorization")).toBe(`Basic ${btoa("AC123:secret")}`);
    const body = new URLSearchParams(calls[0]?.body ?? "");
    expect(body.get("Extension")).toBe("video-composer-v2");
    expect(body.get("ExtensionContext")).toBe('{"a":1}');
    expect(body.get("MaxDuration")).toBe("300");
    expect(body.get("StatusCallback")).toBe("https://example.test/hook");
  });

  test("fetchMediaProcessor encodes the SID into the path", async () => {
    const { fetch, calls } = mockFetch(() => json({ sid: PROCESSOR_SID }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/" });
    await client.fetchMediaProcessor(PROCESSOR_SID);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(`/v1/MediaProcessors/${PROCESSOR_SID}`);
    expect(calls[0]?.method).toBe("GET");
  });

  test("updateMediaProcessor posts the status field", async () => {
    const { fetch, calls } = mockFetch(() => json({ sid: PROCESSOR_SID, status: "ended" }));
    const client = new OrchidClient({ fetch });
    const result = await client.updateMediaProcessor(PROCESSOR_SID, { status: "ended" });
    expect(result.status).toBe("ended");
    expect(calls[0]?.method).toBe("POST");
    expect(new URLSearchParams(calls[0]?.body ?? "").get("Status")).toBe("ended");
  });

  test("listMediaRecording and fetchMediaRecording hit the recording routes", async () => {
    const { fetch, calls } = mockFetch(() => json({ media_recordings: [], meta: { page: 0 } }));
    const client = new OrchidClient({ fetch });
    await client.listMediaRecording({ status: "completed", processorSid: PROCESSOR_SID });
    await client.fetchMediaRecording(RECORDING_SID);
    const listUrl = new URL(calls[0]?.url ?? "");
    expect(listUrl.pathname).toBe("/v1/MediaRecordings");
    expect(listUrl.searchParams.get("Status")).toBe("completed");
    expect(listUrl.searchParams.get("ProcessorSid")).toBe(PROCESSOR_SID);
    const fetchUrl = new URL(calls[1]?.url ?? "");
    expect(fetchUrl.pathname).toBe(`/v1/MediaRecordings/${RECORDING_SID}`);
  });

  test("deleteMediaRecording sends DELETE and tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteMediaRecording(RECORDING_SID)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/v1/MediaRecordings/${RECORDING_SID}`);
  });

  test("player streamer lifecycle methods target the streamer routes", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/PlaybackGrant") ? json({ grant: { token: "t" } }, 201) : json({ sid: STREAMER_SID })
    );
    const client = new OrchidClient({ fetch });
    await client.listPlayerStreamer({ status: "started" });
    await client.createPlayerStreamer({ video: false, maxDuration: 60 });
    await client.fetchPlayerStreamer(STREAMER_SID);
    await client.updatePlayerStreamer(STREAMER_SID, { status: "ended" });
    await client.fetchPlayerStreamerPlaybackGrant(STREAMER_SID);
    const grant = await client.createPlayerStreamerPlaybackGrant(STREAMER_SID, {
      accessControlAllowOrigin: "https://example.test",
      ttl: 15,
    });

    expect(grant).toEqual({ grant: { token: "t" } });
    expect(calls).toHaveLength(6);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/v1/PlayerStreamers");
    expect(new URLSearchParams(calls[1]?.body ?? "").get("Video")).toBe("false");
    expect(new URL(calls[4]?.url ?? "").pathname).toBe(`/v1/PlayerStreamers/${STREAMER_SID}/PlaybackGrant`);
    const grantBody = new URLSearchParams(calls[5]?.body ?? "");
    expect(grantBody.get("Ttl")).toBe("15");
    expect(grantBody.get("AccessControlAllowOrigin")).toBe("https://example.test");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ player_streamers: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listPlayerStreamer()).resolves.toEqual({ player_streamers: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.fetchPlayerStreamer(STREAMER_SID).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listMediaRecording()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.fetchMediaRecording(RECORDING_SID)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects header values containing CRLF injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "ok\r\nX-Evil: 1" }, maxRetries: 0 });
    await expect(client.listPlayerStreamer()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listMediaProcessor({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and cross-origin paths", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/MediaProcessors")).toThrow("Unsupported protocol");
    const guarded = new OrchidClient({ baseUrl: "https://media.twilio.com" });
    expect(() => guarded.buildUrl("https://evil.test/steal")).toThrow("URL origin mismatch (SSRF blocked)");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_player_streamer handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ player_streamers: [{ sid: STREAMER_SID }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_player_streamer");
    if (!tool) {
      throw new Error("list_player_streamer tool missing");
    }
    const result = await tool.handler({ status: "started" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(`{"player_streamers":[{"sid":"${STREAMER_SID}"}]}`);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("Status")).toBe("started");
  });

  test("delete_media_recording handler reports deletion results", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("delete_media_recording", { sid: RECORDING_SID });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ deleted: true, sid: RECORDING_SID });
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("fetch_media_processor", { sid: "not-a-sid" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("fetch_media_processor", { sid: PROCESSOR_SID });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});

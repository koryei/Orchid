import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  TwilioVideoClient,
  buildUrl,
  createClient,
  encodeForm,
  type FetchLike,
} from "../src/client.js";
import { MCP_TOOLS, callTool, createToolContext, listTools } from "../src/mcp.js";

interface CapturedRequest {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

interface MockResponse {
  readonly status?: number;
  readonly body?: string;
  readonly headers?: Record<string, string>;
}

function mockFetch(responses: MockResponse[]): { fetch: FetchLike; calls: CapturedRequest[] } {
  const calls: CapturedRequest[] = [];
  let index = 0;
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: input,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    const next = responses[Math.min(index, responses.length - 1)] ?? {};
    index += 1;
    return new Response(next.body ?? "", {
      status: next.status ?? 200,
      headers: next.headers ?? { "content-type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

const BASE = "https://video.sandbox.test";

describe("SDK endpoint manifest", () => {
  test("declares 35 unique operations with operation ids", () => {
    expect(SDK_ENDPOINTS.length).toBe(35);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(35);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
    expect(SDK_ENDPOINTS.filter((endpoint) => endpoint.method === "DELETE").length).toBe(4);
    expect(SDK_ENDPOINTS.filter((endpoint) => endpoint.method === "POST").length).toBe(11);
  });
});

describe("TwilioVideoClient", () => {
  test("lists composition hooks with query parameters", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify({ composition_hooks: [{ sid: "HK1" }], meta: { page: 0, page_size: 50 } }) },
    ]);
    const client = createClient({ baseUrl: BASE, fetch });
    const page = await client.listCompositionHooks({ Enabled: true, FriendlyName: "hook", PageSize: 10 });
    expect(page.composition_hooks).toEqual([{ sid: "HK1" }]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/CompositionHooks");
    expect(url.searchParams.get("Enabled")).toBe("true");
    expect(url.searchParams.get("FriendlyName")).toBe("hook");
    expect(url.searchParams.get("PageSize")).toBe("10");
  });

  test("creates a room with a form encoded body", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ sid: "RM1", status: "in-progress" }) }]);
    const client = new TwilioVideoClient({ baseUrl: BASE, fetch });
    const room = await client.createRoom({ UniqueName: "daily", Type: "group", VideoCodecs: ["VP8", "H264"] });
    expect(room.sid).toBe("RM1");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("content-type")).toBe("application/x-www-form-urlencoded");
    const body = new URLSearchParams(calls[0]?.body ?? "");
    expect(body.get("UniqueName")).toBe("daily");
    expect(body.getAll("VideoCodecs")).toEqual(["VP8", "H264"]);
  });

  test("serializes nested JSON values into the form body", () => {
    const encoded = encodeForm({ Rules: [{ kind: "audio" }], Trim: true, Skipped: undefined, Label: "x" });
    const parsed = new URLSearchParams(encoded);
    expect(parsed.get("Rules")).toBe('[{"kind":"audio"}]');
    expect(parsed.get("Trim")).toBe("true");
    expect(parsed.has("Skipped")).toBe(false);
    expect(parsed.get("Label")).toBe("x");
    expect(new URLSearchParams(encodeForm({ Rules: [] })).get("Rules")).toBe("[]");
  });

  test("encodes path parameters and rejects traversal attempts", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ sid: "PA1" }) }]);
    const client = createClient({ baseUrl: BASE, fetch });
    await client.fetchRoomParticipant("RM1", "a b");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/Rooms/RM1/Participants/a%20b");
    expect(() => buildUrl(BASE, "/v1/Rooms/{Sid}", { Sid: "../admin" })).toThrow();
    expect(() => buildUrl(BASE, "/v1/Rooms/{Sid}", { Sid: "a/b" })).toThrow();
    expect(() => buildUrl(BASE, "/v1/Rooms/{Sid}", { Sid: "" })).toThrow();
    expect(() => buildUrl(BASE, "/v1/Rooms/{Sid}", {})).toThrow("Missing path parameter");
    expect(() => buildUrl("ftp://video.test", "/v1/Rooms")).toThrow();
  });

  test("retries 429 responses honouring Retry-After then succeeds", async () => {
    const { fetch, calls } = mockFetch([
      { status: 429, body: "slow down", headers: { "retry-after": "0" } },
      { body: JSON.stringify({ sid: "RM9", status: "completed" }) },
    ]);
    const client = createClient({ baseUrl: BASE, fetch, baseDelayMs: 1 });
    const room = await client.fetchRoom("RM9");
    expect(room.status).toBe("completed");
    expect(calls.length).toBe(2);
  });

  test("retries 503 responses and surfaces ApiError for 404", async () => {
    const retrying = mockFetch([{ status: 503, body: "unavailable" }, { body: JSON.stringify({ ok: true }) }]);
    const client = createClient({ baseUrl: BASE, fetch: retrying.fetch, baseDelayMs: 1 });
    const payload = await client.fetchCompositionSettings();
    expect(payload).toEqual({ ok: true });
    expect(retrying.calls.length).toBe(2);

    const failing = mockFetch([{ status: 404, body: JSON.stringify({ code: 20404, message: "not found" }) }]);
    const failingClient = createClient({ baseUrl: BASE, fetch: failing.fetch, baseDelayMs: 1 });
    const pending = failingClient.fetchComposition("CJ1");
    await expect(pending).rejects.toBeInstanceOf(ApiError);
    try {
      await pending;
    } catch (error) {
      expect((error as ApiError).status).toBe(404);
    }
  });

  test("sends basic auth derived from the account SID and token", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ sid: "RM1" }) }]);
    const client = createClient({ baseUrl: BASE, fetch, accountSid: "AC123", authToken: "secret" });
    await client.fetchRoom("RM1");
    expect(calls[0]?.headers.get("authorization")).toBe(`Basic ${btoa("AC123:secret")}`);
  });

  test("rejects CRLF header injection", () => {
    expect(() => createClient({ authorization: "abc\r\nX-Evil: 1" })).toThrow();
    expect(() => createClient({ headers: { "X-Test": "a\nb" } })).toThrow();
  });

  test("aborts the request when the timeout elapses", async () => {
    const hanging: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = createClient({ baseUrl: BASE, fetch: hanging, timeoutMs: 5, maxRetries: 0 });
    await expect(client.listRooms()).rejects.toThrow();
  });

  test("covers the nested participant, rules and recording verbs", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify({ participants: [{ sid: "PA1" }] }) },
      { body: JSON.stringify({ sid: "PA1", status: "disconnected" }) },
      { body: JSON.stringify({ sid: "PA1", identity: "pii" }) },
      { body: JSON.stringify({ room_sid: "RM1", rules: [] }) },
      { body: JSON.stringify({ room_sid: "RM1", rules: [{ kind: "audio" }] }) },
      { body: JSON.stringify({ published_tracks: [{ sid: "MT1" }] }) },
      { body: JSON.stringify({ sid: "MT1" }) },
      { body: JSON.stringify({ participant_sid: "PA1", rules: [] }) },
      { body: JSON.stringify({ subscribed_tracks: [{ sid: "MT1" }] }) },
      { body: JSON.stringify({ sid: "MT1" }) },
      { body: JSON.stringify({ recordings: [{ sid: "RT1" }] }) },
      { body: JSON.stringify({ sid: "RT1" }) },
      { body: "" },
    ]);
    const client = createClient({ baseUrl: BASE, fetch });

    expect(await client.listRoomParticipants("RM1", { Status: "connected" })).toEqual({ participants: [{ sid: "PA1" }] });
    expect((await client.updateRoomParticipant("RM1", "PA1", { Status: "disconnected" })).status).toBe("disconnected");
    expect((await client.updateRoomParticipantAnonymize("RM1", "PA1")).identity).toBe("pii");
    expect((await client.fetchRoomRecordingRules("RM1")).room_sid).toBe("RM1");
    expect((await client.updateRoomRecordingRules("RM1", { Rules: [{ kind: "audio" }] })).rules).toEqual([{ kind: "audio" }]);
    expect((await client.listRoomParticipantPublishedTracks("RM1", "PA1")).published_tracks).toEqual([{ sid: "MT1" }]);
    expect((await client.fetchRoomParticipantPublishedTrack("RM1", "PA1", "MT1")).sid).toBe("MT1");
    expect((await client.fetchRoomParticipantSubscribeRules("RM1", "PA1")).participant_sid).toBe("PA1");
    expect((await client.listRoomParticipantSubscribedTracks("RM1", "PA1")).subscribed_tracks).toEqual([{ sid: "MT1" }]);
    expect((await client.fetchRoomParticipantSubscribedTrack("RM1", "PA1", "MT1")).sid).toBe("MT1");
    expect((await client.listRoomRecordings("RM1")).recordings).toEqual([{ sid: "RT1" }]);
    expect((await client.fetchRoomRecording("RM1", "RT1")).sid).toBe("RT1");
    expect(await client.deleteRoomRecording("RM1", "RT1")).toBeUndefined();

    expect(calls.map((call) => call.method)).toEqual([
      "GET",
      "POST",
      "POST",
      "GET",
      "POST",
      "GET",
      "GET",
      "GET",
      "GET",
      "GET",
      "GET",
      "GET",
      "DELETE",
    ]);
    expect(new URL(calls[12]?.url ?? "").pathname).toBe("/v1/Rooms/RM1/Recordings/RT1");
  });
});

describe("MCP server tools", () => {
  test("exposes one tool per endpoint with strict schemas and executable handlers", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const covered = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(covered.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    expect(listTools().length).toBe(MCP_TOOLS.length);
  });

  test("invokes the SDK client through a tool handler", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ sid: "RM1", unique_name: "daily" }) }]);
    const context = createToolContext({ baseUrl: BASE, fetch });
    const result = await callTool("twilio_video_fetch_room", { Sid: "RM1" }, context);
    expect(result).toEqual({ sid: "RM1", unique_name: "daily" });
    expect(calls[0]?.url.endsWith("/v1/Rooms/RM1")).toBe(true);
  });

  test("passes path and form parameters through tool handlers", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify({ sid: "HK1" }) },
      { body: JSON.stringify({ room_sid: "RM1" }) },
    ]);
    const context = createToolContext({ baseUrl: BASE, fetch });
    await callTool(
      "twilio_video_update_composition_hook",
      { Sid: "HK1", FriendlyName: "hook", Format: "mp4", Trim: false },
      context
    );
    await callTool("twilio_video_update_room_recording_rules", { RoomSid: "RM1", Rules: [] }, context);
    expect(calls[0]?.url.endsWith("/v1/CompositionHooks/HK1")).toBe(true);
    const firstBody = new URLSearchParams(calls[0]?.body ?? "");
    expect(firstBody.get("FriendlyName")).toBe("hook");
    expect(firstBody.get("Format")).toBe("mp4");
    expect(firstBody.get("Trim")).toBe("false");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/v1/Rooms/RM1/RecordingRules");
    expect(new URLSearchParams(calls[1]?.body ?? "").get("Rules")).toBe("[]");
  });

  test("rejects unknown tools and invalid input", async () => {
    const context = createToolContext({ baseUrl: BASE, fetch: mockFetch([{ body: "{}" }]).fetch });
    await expect(callTool("twilio_video_missing", {}, context)).rejects.toThrow("Unknown MCP tool");
    await expect(callTool("twilio_video_fetch_room", { Sid: "" }, context)).rejects.toThrow();
    await expect(callTool("twilio_video_fetch_composition_settings", { extra: 1 }, context)).rejects.toThrow();
    await expect(callTool("twilio_video_create_room", { Type: "invalid-room-type" }, context)).rejects.toThrow();
  });
});

import { describe, expect, test } from "bun:test";
import {
  ChimeMeetingsApiError,
  ChimeMeetingsClient,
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

const BASE = "https://meetings-chime.us-east-1.amazonaws.com";
const MEETING_ID = "3c9e0e6a-1f2b-4a3c-9d5e-7f8a9b0c1d2e";
const ATTENDEE_ID = "8a1b2c3d-4e5f-6a7b-8c9d-0e1f2a3b4c5d";
const ARN = "arn:aws:chime:us-east-1:123456789012:meeting/3c9e0e6a";

describe("ChimeMeetingsClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/meetings")).toBe(`${BASE}/meetings`);
    expect(new ChimeMeetingsClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://meetings-chime.eu-west-1.amazonaws.com/"
    );
  });

  test("createMeeting POSTs JSON to /meetings", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Meeting: { MeetingId: MEETING_ID, MediaRegion: "us-east-1" } })
    );
    const client = new ChimeMeetingsClient({ fetch, headers: { "X-Amz-Security-Token": "s" } });

    const res = await client.createMeeting({
      ClientRequestToken: "token-1",
      MediaRegion: "us-east-1",
      ExternalMeetingId: "external-1",
    });

    expect(res.Meeting?.MeetingId).toBe(MEETING_ID);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/meetings`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("s");
    expect((JSON.parse(call.body ?? "{}") as JsonObject).MediaRegion).toBe("us-east-1");
  });

  test("createMeetingWithAttendees sends the operation query parameter", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Meeting: { MeetingId: MEETING_ID }, Attendees: [{ ExternalUserId: "u1" }] })
    );
    const client = new ChimeMeetingsClient({ fetch });

    const res = await client.createMeetingWithAttendees({
      ClientRequestToken: "token-2",
      MediaRegion: "us-west-2",
      ExternalMeetingId: "external-2",
      Attendees: [{ ExternalUserId: "u1" }],
    });

    expect(res.Attendees?.[0]?.ExternalUserId).toBe("u1");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/meetings?operation=create-attendees`);
    expect(call.method).toBe("POST");
  });

  test("path parameters are filled and encoded", async () => {
    const { fetch, calls } = mockFetch(() => json({ Attendee: { AttendeeId: ATTENDEE_ID } }));
    const client = new ChimeMeetingsClient({ fetch });

    const res = await client.getAttendee(MEETING_ID, ATTENDEE_ID);

    expect(res.Attendee?.AttendeeId).toBe(ATTENDEE_ID);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/meetings/${MEETING_ID}/attendees/${ATTENDEE_ID}`);
    expect(call.method).toBe("GET");
    expect(call.body).toBeUndefined();
  });

  test("listAttendees forwards pagination params as query parameters", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Attendees: [{ AttendeeId: ATTENDEE_ID }], NextToken: "t2" })
    );
    const client = new ChimeMeetingsClient({ fetch });

    const res = await client.listAttendees(MEETING_ID, {
      query: { "max-results": 5, "next-token": "t1" },
    });

    expect(res.NextToken).toBe("t2");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/meetings/${MEETING_ID}/attendees?max-results=5&next-token=t1`);
  });

  test("deleteMeeting returns undefined for a 204 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new ChimeMeetingsClient({ fetch });

    const res = await client.deleteMeeting(MEETING_ID);

    expect(res).toBeUndefined();
    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(call.url).toBe(`${BASE}/meetings/${MEETING_ID}`);
  });

  test("listTagsForResource passes the arn query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ Tags: [{ Key: "env", Value: "prod" }] }));
    const client = new ChimeMeetingsClient({ fetch });

    const res = await client.listTagsForResource(ARN);

    expect(res.Tags?.[0]?.Key).toBe("env");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/tags?arn=${encodeURIComponent(ARN)}`);
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ Meeting: { MeetingId: MEETING_ID } });
    });
    const client = new ChimeMeetingsClient({ fetch, maxRetries: 2 });

    const res = await client.getMeeting(MEETING_ID);

    expect(res.Meeting?.MeetingId).toBe(MEETING_ID);
    expect(calls).toHaveLength(2);
  });

  test("throws ChimeMeetingsApiError with the parsed body on a 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Code: "ForbiddenException", Message: "denied" }, 403)
    );
    const client = new ChimeMeetingsClient({ fetch });

    let caught: unknown;
    try {
      await client.deleteAttendee(MEETING_ID, ATTENDEE_ID);
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(ChimeMeetingsApiError);
    const apiError = caught as ChimeMeetingsApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).Message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new ChimeMeetingsClient({ fetch, maxRetries: 1 });

    await expect(client.stopMeetingTranscription(MEETING_ID)).rejects.toBeInstanceOf(
      ChimeMeetingsApiError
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
    const client = new ChimeMeetingsClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.getMeeting(MEETING_ID)).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new ChimeMeetingsClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(
      client.createAttendee(MEETING_ID, { ExternalUserId: "u1" })
    ).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/meetings")).toBe(`${BASE}/meetings`);
  });

  test("buildRequestPath rejects missing path parameters", () => {
    expect(() => buildRequestPath("/meetings/{MeetingId}")).toThrow(/MeetingId/);
    expect(buildRequestPath("/meetings/{MeetingId}", { MeetingId: MEETING_ID })).toBe(
      `/meetings/${MEETING_ID}`
    );
    expect(
      buildRequestPath("/meetings/{MeetingId}/transcription#operation=start", {
        MeetingId: MEETING_ID,
      })
    ).toBe(`/meetings/${MEETING_ID}/transcription?operation=start`);
  });

  test("appendQuery leaves paths without params untouched", () => {
    expect(appendQuery("/tags", { a: undefined })).toBe("/tags");
    expect(appendQuery("/tags", { a: "1" })).toBe("/tags?a=1");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    const params: Record<string, string> = { MeetingId: MEETING_ID, AttendeeId: ATTENDEE_ID };
    for (const endpoint of SDK_ENDPOINTS) {
      const path = buildRequestPath(endpoint.path, params, { arn: ARN });
      const url = new URL(client.buildUrl(path));
      expect(url.origin).toBe(BASE);
      expect(url.pathname.startsWith("/")).toBe(true);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 16 unique operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(16);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(16);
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
    expect(findTool("GetMeeting")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("GetMeeting")?.inputSchema.safeParse({ MeetingId: "nope" }).success).toBe(false);
    expect(findTool("GetMeeting")?.inputSchema.safeParse({ MeetingId: MEETING_ID }).success).toBe(
      true
    );
    expect(
      findTool("CreateAttendee")?.inputSchema.safeParse({
        MeetingId: MEETING_ID,
        ExternalUserId: "u",
      }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ Attendee: { AttendeeId: ATTENDEE_ID } }));
    const client = new ChimeMeetingsClient({ fetch });

    const res = await callTool("GetAttendee", { MeetingId: MEETING_ID, AttendeeId: ATTENDEE_ID }, client);

    expect((res as { Attendee?: { AttendeeId?: string } }).Attendee?.AttendeeId).toBe(ATTENDEE_ID);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/meetings/${MEETING_ID}/attendees/${ATTENDEE_ID}`);
    expect(call.method).toBe("GET");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ChimeMeetingsClient({ fetch });

    await expect(callTool("GetMeeting", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});

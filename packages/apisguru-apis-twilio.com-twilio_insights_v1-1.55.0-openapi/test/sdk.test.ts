import { describe, expect, test } from "bun:test";
import { ApiError, InsightsClient, SDK_ENDPOINTS, createClient } from "../src/client.js";
import {
  FetchConferenceInput,
  ListCallSummariesInput,
  MCP_TOOLS,
  UpdateAnnotationInput,
  createFetchConferenceTool,
  createListConferenceTool,
  createUpdateAccountSettingsTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
  authorization: string | null;
  contentType: string | null;
}

const CONFERENCE_SID = `CF${"a".repeat(32)}`;
const CALL_SID = `CA${"b".repeat(32)}`;
const ACCOUNT_SID = `AC${"c".repeat(32)}`;

const CONFERENCE = {
  conference_sid: CONFERENCE_SID,
  account_sid: ACCOUNT_SID,
  friendly_name: "Support Bridge",
  status: "completed",
  mixer_region: "us1",
  duration_seconds: 312,
  unique_participants: 3,
  tags: ["high_packet_loss"],
  processing_state: "complete",
  url: `https://insights.twilio.com/v1/Conferences/${CONFERENCE_SID}`,
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headers = new Headers(init?.headers);
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
      authorization: headers.get("Authorization"),
      contentType: headers.get("Content-Type"),
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 17 Twilio Insights operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(17);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toContain("GET /v1/Conferences");
    expect(keys).toContain("GET /v1/Conferences/{ConferenceSid}");
    expect(keys).toContain("GET /v1/Conferences/{ConferenceSid}/Participants");
    expect(keys).toContain("GET /v1/Conferences/{ConferenceSid}/Participants/{ParticipantSid}");
    expect(keys).toContain("GET /v1/Video/Rooms");
    expect(keys).toContain("GET /v1/Video/Rooms/{RoomSid}");
    expect(keys).toContain("GET /v1/Video/Rooms/{RoomSid}/Participants");
    expect(keys).toContain("GET /v1/Video/Rooms/{RoomSid}/Participants/{ParticipantSid}");
    expect(keys).toContain("GET /v1/Voice/Settings");
    expect(keys).toContain("POST /v1/Voice/Settings");
    expect(keys).toContain("GET /v1/Voice/Summaries");
    expect(keys).toContain("GET /v1/Voice/{CallSid}/Annotation");
    expect(keys).toContain("POST /v1/Voice/{CallSid}/Annotation");
    expect(keys).toContain("GET /v1/Voice/{CallSid}/Events");
    expect(keys).toContain("GET /v1/Voice/{CallSid}/Metrics");
    expect(keys).toContain("GET /v1/Voice/{CallSid}/Summary");
    expect(keys).toContain("GET /v1/Voice/{Sid}");
    expect(new Set(keys).size).toBe(17);
    for (const entry of SDK_ENDPOINTS) {
      expect(entry.operationId.length).toBeGreaterThan(0);
    }
  });

  test("MCP_TOOLS exposes a strict schema and handler for every endpoint", () => {
    expect(MCP_TOOLS.length).toBe(17);
    const endpointKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(endpointKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
    }
    expect(findTool("fetch_call")?.path).toBe("/v1/Voice/{Sid}");
    expect(findTool("does_not_exist")).toBeUndefined();
  });
});

describe("InsightsClient", () => {
  test("fetches a conference by path parameter without query string", async () => {
    const mock = makeFetch([jsonResponse(CONFERENCE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.fetchConference(CONFERENCE_SID);

    expect(result.conference_sid).toBe(CONFERENCE_SID);
    expect(result.mixer_region).toBe("us1");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://insights.twilio.com");
    expect(url.pathname).toBe(`/v1/Conferences/${CONFERENCE_SID}`);
    expect(url.search).toBe("");
  });

  test("lists conferences with query parameters including arrays", async () => {
    const mock = makeFetch([
      jsonResponse({ conferences: [CONFERENCE], meta: { page: 0, page_size: 50, key: "conferences" } }),
    ]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listConference({
      conferenceSid: CONFERENCE_SID,
      status: "completed",
      subaccount: ACCOUNT_SID,
      pageSize: 20,
      page: 1,
    });

    expect(result.conferences?.[0]?.conference_sid).toBe(CONFERENCE_SID);
    expect(result.meta?.page_size).toBe(50);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/Conferences");
    expect(url.searchParams.get("ConferenceSid")).toBe(CONFERENCE_SID);
    expect(url.searchParams.get("Status")).toBe("completed");
    expect(url.searchParams.get("Subaccount")).toBe(ACCOUNT_SID);
    expect(url.searchParams.get("PageSize")).toBe("20");
    expect(url.searchParams.get("Page")).toBe("1");
    expect(url.searchParams.has("FriendlyName")).toBe(false);
  });

  test("encodes path parameters to block traversal attempts", async () => {
    const mock = makeFetch([jsonResponse(CONFERENCE)]);
    const client = createClient({ fetch: mock.fetch });
    await client.fetchConference("../../etc/passwd");

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/Conferences/..%2F..%2Fetc%2Fpasswd");
  });

  test("sends form encoded POST bodies with content type", async () => {
    const mock = makeFetch([jsonResponse({ account_sid: ACCOUNT_SID, advanced_features: true, voice_trace: false })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.updateAccountSettings({ advancedFeatures: true, voiceTrace: false });

    expect(result.advanced_features).toBe(true);
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.contentType).toBe("application/x-www-form-urlencoded");
    const form = new URLSearchParams(call?.body ?? "");
    expect(form.get("AdvancedFeatures")).toBe("true");
    expect(form.get("VoiceTrace")).toBe("false");
  });

  test("applies basic auth when account credentials are configured", async () => {
    const mock = makeFetch([jsonResponse({ sid: CALL_SID })]);
    const client = new InsightsClient({ fetch: mock.fetch, accountSid: ACCOUNT_SID, authToken: "token" });
    await client.fetchCall(CALL_SID);

    const call = mock.calls[0];
    expect(call?.authorization).toBe(`Basic ${btoa(`${ACCOUNT_SID}:token`)}`);
  });

  test("retries a 429 response honouring Retry-After then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ message: "slow down" }, 429, { "Retry-After": "0" }),
      jsonResponse(CONFERENCE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.fetchConference(CONFERENCE_SID);

    expect(result.status).toBe("completed");
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 responses up to maxRetries", async () => {
    const mock = makeFetch([
      jsonResponse({ message: "unavailable" }, 503),
      jsonResponse({ message: "unavailable" }, 503),
      jsonResponse(CONFERENCE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.fetchConference(CONFERENCE_SID);

    expect(result.conference_sid).toBe(CONFERENCE_SID);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ message: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.fetchConference(CONFERENCE_SID)).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.fetchConference(CONFERENCE_SID)).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse(CONFERENCE)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });

    await expect(client.fetchConference(CONFERENCE_SID)).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects non-http base URL protocols", async () => {
    const mock = makeFetch([jsonResponse(CONFERENCE)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.fetchConference(CONFERENCE_SID)).rejects.toThrow("Unsupported protocol");
  });
});

describe("MCP tool handlers", () => {
  test("list_conference validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse({ conferences: [CONFERENCE], meta: {} })]);
    const tool = createListConferenceTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ Status: "completed", PageSize: 10 });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.conferences?.length).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("Status")).toBe("completed");
    expect(url.searchParams.get("PageSize")).toBe("10");
  });

  test("fetch_conference handler resolves the SID into the request path", async () => {
    const mock = makeFetch([jsonResponse(CONFERENCE)]);
    const tool = createFetchConferenceTool({ fetch: mock.fetch });
    const result = await tool.handler({ ConferenceSid: CONFERENCE_SID });

    expect(result.friendly_name).toBe("Support Bridge");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(`/v1/Conferences/${CONFERENCE_SID}`);
  });

  test("update_account_settings handler posts the toggles", async () => {
    const mock = makeFetch([jsonResponse({ advanced_features: false, voice_trace: true })]);
    const tool = createUpdateAccountSettingsTool({ fetch: mock.fetch });
    const result = await tool.handler({ AdvancedFeatures: false, VoiceTrace: true });

    expect(result.voice_trace).toBe(true);
    const form = new URLSearchParams(mock.calls[0]?.body ?? "");
    expect(form.get("AdvancedFeatures")).toBe("false");
    expect(form.get("VoiceTrace")).toBe("true");
  });

  test("schemas reject invalid SIDs and unknown properties", () => {
    expect(FetchConferenceInput.safeParse({ ConferenceSid: "" }).success).toBe(false);
    expect(FetchConferenceInput.safeParse({ ConferenceSid: CONFERENCE_SID, extra: 1 }).success).toBe(false);
    expect(ListCallSummariesInput.safeParse({ PageSize: 5000 }).success).toBe(false);
    expect(ListCallSummariesInput.safeParse({ Branded: "yes" }).success).toBe(false);
    expect(UpdateAnnotationInput.safeParse({ CallSid: CALL_SID, CallScore: 9 }).success).toBe(false);
    expect(UpdateAnnotationInput.safeParse({ CallSid: CALL_SID, CallScore: 4, Spam: true }).success).toBe(true);
  });

  test("update_annotation handler encodes the feedback fields", async () => {
    const mock = makeFetch([jsonResponse({ call_sid: CALL_SID, call_score: 4, spam: true })]);
    const tool = findTool("update_annotation");
    expect(tool).toBeDefined();
    const parsed = UpdateAnnotationInput.parse({ CallSid: CALL_SID, CallScore: 4, Spam: true, Comment: "clear" });
    const result = await createClient({ fetch: mock.fetch }).updateAnnotation(CALL_SID, {
      callScore: parsed.CallScore,
      spam: parsed.Spam,
      comment: parsed.Comment,
    });

    expect(result.call_score).toBe(4);
    const form = new URLSearchParams(mock.calls[0]?.body ?? "");
    expect(form.get("CallScore")).toBe("4");
    expect(form.get("Spam")).toBe("true");
    expect(form.get("Comment")).toBe("clear");
  });
});

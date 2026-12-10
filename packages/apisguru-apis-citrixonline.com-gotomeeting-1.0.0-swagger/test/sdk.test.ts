import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Group,
  type MeetingReqCreate,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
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

const groups: Group[] = [
  { groupkey: 1, groupName: "Support", parentKey: 1, status: "active", numOrganizers: 3 },
];

const meetingBody: MeetingReqCreate = {
  subject: "Weekly sync",
  starttime: "2015-07-01T22:00:00Z",
  endtime: "2015-07-01T23:00:00Z",
  passwordrequired: false,
  conferencecallinfo: "PSTN",
  timezonekey: "",
  meetingtype: "scheduled",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(26);
    expect(new Set(keys).size).toBe(26);
    expect(keys).toContain("GET /groups");
    expect(keys).toContain("POST /groups/{groupKey}/organizers");
    expect(keys).toContain("DELETE /meetings/{meetingId}");
    expect(keys).toContain("PUT /organizers/{organizerKey}");
    expect(keys).toContain("GET /upcomingMeetings");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getGroups sends the access token header and decodes a JSON array", async () => {
    const { fetch, calls } = mockFetch(() => json(groups));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    await expect(client.getGroups()).resolves.toEqual(groups);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.citrixonline.com/G2M/rest/groups");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("token-123");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("path and query parameters are interpolated and encoded", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = createClient({ fetch });
    await client.getOrganizerAttendees({
      organizerKey: 42,
      startDate: "2015-07-01T22:00:00Z",
      endDate: "2015-07-01T23:00:00Z",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/G2M/rest/organizers/42/attendees");
    expect(url.searchParams.get("startDate")).toBe("2015-07-01T22:00:00Z");
    expect(url.searchParams.get("endDate")).toBe("2015-07-01T23:00:00Z");
  });

  test("createMeeting posts a JSON body with content type", async () => {
    const created = [
      {
        joinURL: "https://global.gotomeeting.com/join/1",
        meetingid: 1,
        maxParticipants: 26,
        uniqueMeetingId: 1,
        conferenceCallInfo: "PSTN",
      },
    ];
    const { fetch, calls } = mockFetch(() => json(created, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.createMeeting({ body: meetingBody });
    expect(result).toEqual(created);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(meetingBody);
  });

  test("204 No Content resolves to undefined for deleteMeeting", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteMeeting({ meetingId: 7 })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toContain("/meetings/7");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getUpcomingMeetings()).resolves.toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getGroups().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "forbidden" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getGroups()).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getGroups()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getGroups({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/groups")).toThrow("Unsupported protocol");
    const injected = new OrchidClient({
      fetch: mockFetch(() => json([])).fetch,
      headers: { "X-Evil": "value\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(injected.getGroups()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("keeps requests on the configured origin and encodes query values", () => {
    const local = new OrchidClient({ baseUrl: "https://example.test/G2M/rest" });
    const url = local.buildUrl("/groups", { email: "a@b.test", empty: "", missing: undefined });
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/G2M/rest/groups");
    expect(url.searchParams.get("email")).toBe("a@b.test");
    expect(url.searchParams.has("empty")).toBe(false);
    expect(url.searchParams.has("missing")).toBe(false);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(26);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(26);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_groups handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json([]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_groups");
    if (!tool) {
      throw new Error("get_groups tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("[]");
  });

  test("get_meeting handler forwards the meetingId path parameter", async () => {
    const meeting = [{ meetingId: 9, subject: "Sync", status: "ACTIVE" }];
    const { fetch, calls } = mockFetch(() => json(meeting));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("get_meeting", { meetingId: 9 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "null")).toEqual(meeting);
    expect(calls[0]?.url).toContain("/meetings/9");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("create_meeting", { body: { subject: "" } });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("create_meeting", { body: meetingBody });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(26);
  });
});

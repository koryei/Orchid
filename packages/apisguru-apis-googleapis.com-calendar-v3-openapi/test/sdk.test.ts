import { describe, expect, test } from "bun:test";
import {
  ApiError,
  CalendarClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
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
      body: typeof init?.body === "string" ? init.body : null,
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

const SPEC_ENDPOINTS = [
  "POST /calendars",
  "DELETE /calendars/{calendarId}",
  "GET /calendars/{calendarId}",
  "PATCH /calendars/{calendarId}",
  "PUT /calendars/{calendarId}",
  "GET /calendars/{calendarId}/acl",
  "POST /calendars/{calendarId}/acl",
  "POST /calendars/{calendarId}/acl/watch",
  "DELETE /calendars/{calendarId}/acl/{ruleId}",
  "GET /calendars/{calendarId}/acl/{ruleId}",
  "PATCH /calendars/{calendarId}/acl/{ruleId}",
  "PUT /calendars/{calendarId}/acl/{ruleId}",
  "POST /calendars/{calendarId}/clear",
  "GET /calendars/{calendarId}/events",
  "POST /calendars/{calendarId}/events",
  "POST /calendars/{calendarId}/events/import",
  "POST /calendars/{calendarId}/events/quickAdd",
  "POST /calendars/{calendarId}/events/watch",
  "DELETE /calendars/{calendarId}/events/{eventId}",
  "GET /calendars/{calendarId}/events/{eventId}",
  "PATCH /calendars/{calendarId}/events/{eventId}",
  "PUT /calendars/{calendarId}/events/{eventId}",
  "GET /calendars/{calendarId}/events/{eventId}/instances",
  "POST /calendars/{calendarId}/events/{eventId}/move",
  "POST /channels/stop",
  "GET /colors",
  "POST /freeBusy",
  "GET /users/me/calendarList",
  "POST /users/me/calendarList",
  "POST /users/me/calendarList/watch",
  "DELETE /users/me/calendarList/{calendarId}",
  "GET /users/me/calendarList/{calendarId}",
  "PATCH /users/me/calendarList/{calendarId}",
  "PUT /users/me/calendarList/{calendarId}",
  "GET /users/me/settings",
  "POST /users/me/settings/watch",
  "GET /users/me/settings/{setting}",
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual(SPEC_ENDPOINTS);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(SPEC_ENDPOINTS.length);
  });
});

describe("CalendarClient", () => {
  test("calendarsGet builds the documented URL and decodes the calendar", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "primary", summary: "Me" }));
    const client = new CalendarClient({ fetch });
    const calendar = await client.calendarsGet("primary", { prettyPrint: true });
    expect(calendar.summary).toBe("Me");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://www.googleapis.com");
    expect(url.pathname).toBe("/calendar/v3/calendars/primary");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
  });

  test("eventsList forwards repeated array parameters", async () => {
    const payload = { kind: "calendar#events", items: [{ id: "e1" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const events = await client.eventsList("team@example.com", {
      eventTypes: ["default", "focusTime"],
      privateExtendedProperty: ["a=1", "b=2"],
      maxResults: 5,
      singleEvents: true,
      orderBy: "startTime",
    });
    expect(events.items?.[0]?.id).toBe("e1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/calendar/v3/calendars/team%40example.com/events");
    expect(url.searchParams.getAll("eventTypes")).toEqual(["default", "focusTime"]);
    expect(url.searchParams.getAll("privateExtendedProperty")).toEqual(["a=1", "b=2"]);
    expect(url.searchParams.get("maxResults")).toBe("5");
    expect(url.searchParams.get("singleEvents")).toBe("true");
    expect(url.searchParams.get("orderBy")).toBe("startTime");
  });

  test("eventsInsert sends a JSON body and content type", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "evt-1", summary: "Lunch" }));
    const client = new CalendarClient({ fetch });
    const created = await client.eventsInsert(
      "primary",
      { summary: "Lunch", start: { dateTime: "2024-01-01T10:00:00Z" }, end: { dateTime: "2024-01-01T11:00:00Z" } },
      { sendUpdates: "all", conferenceDataVersion: 1 }
    );
    expect(created.id).toBe("evt-1");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}").summary).toBe("Lunch");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("sendUpdates")).toBe("all");
    expect(url.searchParams.get("conferenceDataVersion")).toBe("1");
  });

  test("eventsMove requires the destination query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "evt-2" }));
    const client = new CalendarClient({ fetch });
    await client.eventsMove("primary", "evt-2", { destination: "other@example.com" });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.pathname).toBe("/calendar/v3/calendars/primary/events/evt-2/move");
    expect(url.searchParams.get("destination")).toBe("other@example.com");
  });

  test("delete operations resolve to undefined on an empty response", async () => {
    const { fetch } = mockFetch(() => new Response("", { status: 204 }));
    const client = new CalendarClient({ fetch });
    await expect(client.calendarsDelete("secondary")).resolves.toBeUndefined();
  });

  test("omits undefined and empty query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CalendarClient({ fetch });
    await client.colorsGet({ key: "", quotaUser: undefined, fields: "kind" });
    const url = new URL(calls[0]?.url ?? "");
    expect([...url.searchParams.keys()]).toEqual(["fields"]);
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "rate" }, 429, { "Retry-After": "0" }) : json({ kind: "calendar#colors" })
    );
    const client = new CalendarClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.colorsGet()).resolves.toEqual({ kind: "calendar#colors" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 503 } }, 503));
    const client = new CalendarClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.settingsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: 503 } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 404 } }, 404));
    const client = new CalendarClient({ fetch, maxRetries: 3 });
    await expect(client.eventsGet("primary", "missing")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new CalendarClient({ fetch, maxRetries: 0 });
    await expect(client.colorsGet()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts through the caller owned signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new CalendarClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.colorsGet({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new CalendarClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/colors")).toThrow("Unsupported protocol");
  });

  test("rejects missing path parameters", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new CalendarClient({ fetch });
    await expect(client.call("GET", "/calendars/{calendarId}")).rejects.toThrow("Missing path parameter: calendarId");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new CalendarClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.colorsGet()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const toolKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    expect(toolKeys).toEqual([...SPEC_ENDPOINTS].sort());
    expect(MCP_TOOLS).toHaveLength(SPEC_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("settings_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "timezone", value: "UTC" }));
    const tools = createMcpTools(new CalendarClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "settings_get");
    if (!tool) {
      throw new Error("settings_get tool missing");
    }
    const result = await tool.handler({ setting: "timezone" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"id\":\"timezone\",\"value\":\"UTC\"}");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/calendar/v3/users/me/settings/timezone");
  });

  test("events_list handler validates input and forwards query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ items: [] }));
    const server = createMcpServer(new CalendarClient({ fetch }));
    const invalid = await server.callTool("events_list", { maxResults: "many" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("events_list", { calendarId: "primary", maxResults: 3, q: "standup" });
    expect(ok.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("maxResults")).toBe("3");
    expect(url.searchParams.get("q")).toBe("standup");
  });

  test("events_insert handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: 500 } }, 500));
    const server = createMcpServer(new CalendarClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("events_insert", { calendarId: "primary" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result and listTools is complete", async () => {
    const server = createMcpServer(new CalendarClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SPEC_ENDPOINTS.length);
  });
});

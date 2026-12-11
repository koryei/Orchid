import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import { OrchidClient } from "../src/client";
import { createMcpServer, type McpServer } from "../src/mcp";
import { startMockServer, type MockServer } from "./support/mock-server";

const server: MockServer = startMockServer();

afterAll(() => {
  server.stop();
});

beforeEach(() => {
  server.reset();
});

function mcp(tuning: { maxRetries?: number; baseDelayMs?: number } = {}): McpServer {
  return createMcpServer(
    new OrchidClient({
      baseUrl: `${server.origin}/G2M/rest`,
      maxRetries: tuning.maxRetries ?? 0,
      baseDelayMs: tuning.baseDelayMs ?? 1,
      timeoutMs: 2000,
    })
  );
}

describe("chaos: MCP tool dispatch", () => {
  test("every tool handler runs against the mock without a schema error", async () => {
    const sdk = mcp();
    const inputs: Record<string, unknown> = {
      get_groups: {},
      get_group_attendees: { groupKey: 1 },
      get_group_historical_meetings: { groupKey: 1, startDate: "2015-07-01T00:00:00Z", endDate: "2015-07-02T00:00:00Z" },
      get_group_meetings: { groupKey: 1, history: true, startDate: "2015-07-01T00:00:00Z", endDate: "2015-07-02T00:00:00Z" },
      get_group_organizers: { groupKey: 1 },
      create_group_organizer: {
        groupKey: 1,
        body: { organizerEmail: "a@b.test", firstName: "A", lastName: "B", productType: "G2M" },
      },
      get_group_upcoming_meetings: { groupKey: 1 },
      get_historical_meetings: { startDate: "2015-07-01T00:00:00Z", endDate: "2015-07-02T00:00:00Z" },
      get_meetings: {},
      create_meeting: {
        body: {
          subject: "Chaos sync",
          starttime: "2015-07-01T22:00:00Z",
          endtime: "2015-07-01T23:00:00Z",
          passwordrequired: false,
          conferencecallinfo: "PSTN",
          timezonekey: "",
          meetingtype: "scheduled",
        },
      },
      delete_meeting: { meetingId: 1 },
      get_meeting: { meetingId: 1 },
      update_meeting: {
        meetingId: 1,
        body: {
          subject: "Chaos sync",
          starttime: "2015-07-01T22:00:00Z",
          endtime: "2015-07-01T23:00:00Z",
          passwordrequired: false,
          conferencecallinfo: "PSTN",
          timezonekey: "",
          meetingtype: "scheduled",
        },
      },
      get_meeting_attendees: { meetingId: 1 },
      start_meeting: { meetingId: 1 },
      delete_organizer_by_email: { email: "a@b.test" },
      get_organizers: {},
      create_organizer: { body: { organizerEmail: "a@b.test", firstName: "A", lastName: "B", productType: "G2M" } },
      delete_organizer: { organizerKey: 1 },
      get_organizer: { organizerKey: 1 },
      update_organizer: { organizerKey: 1, body: { productType: "G2M" } },
      get_organizer_attendees: { organizerKey: 1, startDate: "2015-07-01T00:00:00Z", endDate: "2015-07-02T00:00:00Z" },
      get_organizer_historical_meetings: {
        organizerKey: 1,
        startDate: "2015-07-01T00:00:00Z",
        endDate: "2015-07-02T00:00:00Z",
      },
      get_organizer_meetings: { organizerKey: 1 },
      get_organizer_upcoming_meetings: { organizerKey: 1 },
      get_upcoming_meetings: {},
    };
    server.setHandler(() => ({ status: 200, body: "[]" }));
    expect(sdk.listTools()).toHaveLength(26);
    for (const tool of sdk.listTools()) {
      expect(Object.prototype.hasOwnProperty.call(inputs, tool.name)).toBe(true);
      const result = await sdk.callTool(tool.name, inputs[tool.name]);
      expect(result.isError).toBeUndefined();
    }
    expect(server.requests).toHaveLength(26);
  });

  test("a 429 inside a tool call is retried and reported as success", async () => {
    server.enqueue({ status: 429, body: '{"message":"slow"}', headers: { "Retry-After": "0.01" } }, { status: 200, body: "[]" });
    const result = await mcp({ maxRetries: 1 }).callTool("get_groups", {});
    expect(result.isError).toBeUndefined();
    expect(server.requests).toHaveLength(2);
  });

  test("an exhausted outage becomes an isError result prefixed with the status", async () => {
    server.setHandler(() => ({ status: 503, body: '{"message":"down"}' }));
    const result = await mcp({ maxRetries: 1 }).callTool("get_groups", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("503:")).toBe(true);
  });

  test("malformed JSON inside a tool call is reported as an error result", async () => {
    server.enqueue({ status: 200, body: "{broken" });
    const result = await mcp().callTool("get_groups", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON response");
  });

  test("a 204 delete returns the empty object text", async () => {
    server.enqueue({ status: 204 });
    const result = await mcp().callTool("delete_meeting", { meetingId: 3 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{}");
  });

  test("strict schemas reject unknown keys and missing path params", async () => {
    const sdk = mcp();
    expect((await sdk.callTool("get_meeting", { meetingId: 1, extra: true })).isError).toBe(true);
    expect((await sdk.callTool("get_meeting", {})).isError).toBe(true);
    expect((await sdk.callTool("get_organizer", { organizerKey: "1" })).isError).toBe(true);
    expect(server.requests).toHaveLength(0);
  });

  test("concurrent tool calls stay isolated", async () => {
    server.setHandler((request) => ({ status: 200, body: JSON.stringify([{ path: request.path }]) }));
    const sdk = mcp();
    const results = await Promise.all([
      sdk.callTool("get_groups", {}),
      sdk.callTool("get_meeting", { meetingId: 5 }),
      sdk.callTool("get_organizer", { organizerKey: 6 }),
      sdk.callTool("get_upcoming_meetings", {}),
    ]);
    const texts = results.map((result) => result.content[0]?.text ?? "");
    expect(texts[1]).toContain("/meetings/5");
    expect(texts[2]).toContain("/organizers/6");
    expect(texts[3]).toContain("/upcomingMeetings");
  });
});

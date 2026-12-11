import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, CalendarClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { asError, jsonResponse, serveMock, settled, type ServedMock } from "./harness";

let running: ServedMock | null = null;

afterEach(() => {
  running?.stop();
  running = null;
});

function start(handler: Parameters<typeof serveMock>[0]): ServedMock {
  running = serveMock(handler);
  return running;
}

describe("chaos: real HTTP mock server", () => {
  test("recovers from a 429 then a 503 served over the wire", async () => {
    const server = start((_request, count) => {
      if (count === 1) {
        return jsonResponse({ error: { code: 429 } }, 429, { "Retry-After": "0" });
      }
      if (count === 2) {
        return jsonResponse({ error: { code: 503 } }, 503);
      }
      return jsonResponse({ kind: "calendar#colors" });
    });
    const client = new CalendarClient({
      fetch: globalThis.fetch as FetchLike,
      baseUrl: server.baseUrl,
      baseDelayMs: 1,
      maxRetries: 2,
    });
    await expect(client.colorsGet()).resolves.toEqual({ kind: "calendar#colors" });
    expect(server.requestCount()).toBe(3);
  });

  test("retries a 502 gateway error and then reads the calendar", async () => {
    const server = start((_request, count) =>
      count === 1 ? jsonResponse({ error: { code: 502 } }, 502) : jsonResponse({ id: "primary", summary: "Me" })
    );
    const client = new CalendarClient({
      fetch: globalThis.fetch as FetchLike,
      baseUrl: server.baseUrl,
      baseDelayMs: 1,
      maxRetries: 1,
    });
    const calendar = await client.calendarsGet("primary");
    expect(calendar.summary).toBe("Me");
    expect(server.requestCount()).toBe(2);
  });

  test("surfaces a 500 from the server as an ApiError without retrying", async () => {
    const server = start(() => jsonResponse({ error: { code: 500, message: "Backend Error" } }, 500));
    const client = new CalendarClient({ fetch: globalThis.fetch as FetchLike, baseUrl: server.baseUrl, maxRetries: 3 });
    const error = asError(await settled(client.settingsGet("timezone")));
    expect(error).toBeInstanceOf(ApiError);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
    }
    expect(server.requestCount()).toBe(1);
  });

  test("rejects malformed JSON coming from the server", async () => {
    const server = start(() => new Response('{"kind": "calendar#colors"', { status: 200 }));
    const client = new CalendarClient({ fetch: globalThis.fetch as FetchLike, baseUrl: server.baseUrl, maxRetries: 0 });
    await expect(client.colorsGet()).rejects.toThrow("Malformed JSON response");
  });

  test("an empty 204 from the server resolves to undefined", async () => {
    const server = start(() => new Response(null, { status: 204 }));
    const client = new CalendarClient({ fetch: globalThis.fetch as FetchLike, baseUrl: server.baseUrl });
    await expect(client.eventsDelete("primary", "evt-9")).resolves.toBeUndefined();
    expect(server.requestCount()).toBe(1);
  });

  test("encodes path parameters and repeated query values on the wire", async () => {
    const server = start((request) => jsonResponse({ href: request.url }));
    const client = new CalendarClient({ fetch: globalThis.fetch as FetchLike, baseUrl: server.baseUrl });
    const result = await client.call<{ href: string }>(
      "GET",
      "/calendars/{calendarId}/events",
      ["team@example.com"],
      { eventTypes: ["default", "focusTime"], maxResults: 2 }
    );
    const url = new URL(result.href);
    expect(url.pathname).toBe("/calendars/team%40example.com/events");
    expect(url.searchParams.getAll("eventTypes")).toEqual(["default", "focusTime"]);
    expect(url.searchParams.get("maxResults")).toBe("2");
  });

  test("sends the JSON body through the real server and keeps MCP dispatch working", async () => {
    const server = start(async (request) => {
      const body = await request.text();
      return jsonResponse({ id: "evt-live", received: JSON.parse(body) });
    });
    const client = new CalendarClient({ fetch: globalThis.fetch as FetchLike, baseUrl: server.baseUrl });
    const mcp = createMcpServer(client);
    const result = await mcp.callTool("events_insert", { calendarId: "primary", event: { summary: "Live" } });
    expect(result.isError).toBeUndefined();
    const payload = JSON.parse(result.content[0]?.text ?? "{}");
    expect(payload.id).toBe("evt-live");
    expect(payload.received.summary).toBe("Live");
  });

  test("ten concurrent calls against the live mock all succeed", async () => {
    const server = start((request) => jsonResponse({ path: new URL(request.url).pathname }));
    const client = new CalendarClient({ fetch: globalThis.fetch as FetchLike, baseUrl: server.baseUrl });
    const results = await Promise.all(
      Array.from({ length: 10 }, (_value, index) =>
        client.call<{ path: string }>("GET", "/calendars/{calendarId}", [`cal-${index}`])
      )
    );
    expect(results.map((entry) => entry.path)).toEqual(
      Array.from({ length: 10 }, (_value, index) => `/calendars/cal-${index}`)
    );
    expect(server.requestCount()).toBe(10);
  });
});

import { describe, expect, test } from "bun:test";
import { CalendarClient, createClient } from "../src/client";
import { MOCK_ORIGIN, emptyResponse, jsonResponse, statefulFetch } from "./harness";

describe("chaos: malformed and empty payloads", () => {
  test("a 204 with an unexpected body is still parsed", async () => {
    const mock = statefulFetch({}, () => new Response('{"deleted":true}', { status: 204 }));
    const client = new CalendarClient({ fetch: mock.fetch, baseUrl: MOCK_ORIGIN });
    const result = await client.call<{ deleted: boolean }>("DELETE", "/calendars/{calendarId}", ["secondary"]);
    expect(result.deleted).toBe(true);
  });

  test("a JSON null body is preserved as null", async () => {
    const mock = statefulFetch({}, () => new Response("null", { status: 200 }));
    const client = new CalendarClient({ fetch: mock.fetch, baseUrl: MOCK_ORIGIN });
    await expect(client.colorsGet()).resolves.toBeNull();
  });

  test("a whitespace-only body is treated as empty", async () => {
    const mock = statefulFetch({}, () => new Response("   ", { status: 200 }));
    const client = new CalendarClient({ fetch: mock.fetch, baseUrl: MOCK_ORIGIN });
    await expect(client.colorsGet()).rejects.toThrow("Malformed JSON response");
  });

  test("createClient and CalendarClient share the same behaviour", async () => {
    const mock = statefulFetch({}, () => jsonResponse({ kind: "calendar#colors" }));
    const first = createClient({ fetch: mock.fetch, baseUrl: MOCK_ORIGIN });
    const second = new CalendarClient({ fetch: mock.fetch, baseUrl: MOCK_ORIGIN });
    await expect(first.colorsGet()).resolves.toEqual(await second.colorsGet());
    expect(mock.calls).toHaveLength(2);
  });

  test("a 204 on a watch operation resolves to undefined", async () => {
    const mock = statefulFetch({}, () => emptyResponse());
    const client = new CalendarClient({ fetch: mock.fetch, baseUrl: MOCK_ORIGIN });
    await expect(client.settingsWatch({ id: "channel-2" })).resolves.toBeUndefined();
    expect(mock.calls[0]?.method).toBe("POST");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}").id).toBe("channel-2");
  });
});

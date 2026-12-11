import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike, type Group } from "../src/client";
import { startMockServer, type MockServer } from "./support/mock-server";

const server: MockServer = startMockServer();

afterAll(() => {
  server.stop();
});

beforeEach(() => {
  server.reset();
});

function group(groupkey: number): Group {
  return { groupkey, groupName: "Support", parentKey: 1, status: "active", numOrganizers: 1 };
}

function client(tuning: { maxRetries?: number; baseDelayMs?: number; timeoutMs?: number } = {}): OrchidClient {
  return new OrchidClient({
    baseUrl: `${server.origin}/G2M/rest`,
    maxRetries: tuning.maxRetries ?? 0,
    baseDelayMs: tuning.baseDelayMs ?? 1,
    timeoutMs: tuning.timeoutMs ?? 2000,
  });
}

describe("chaos: AbortController timeouts", () => {
  test("a hanging response is aborted once the per-attempt timeout elapses", async () => {
    server.enqueue({ status: 200, body: "[]", hang: true });
    const started = performance.now();
    await expect(client({ timeoutMs: 60 }).getGroups()).rejects.toBeDefined();
    expect(performance.now() - started).toBeGreaterThanOrEqual(40);
    expect(server.requests).toHaveLength(1);
  });

  test("a slow but in-budget response still resolves", async () => {
    server.enqueue({ status: 200, body: JSON.stringify([group(2)]), delayMs: 30 });
    await expect(client({ timeoutMs: 2000 }).getGroups()).resolves.toEqual([group(2)]);
  });

  test("a caller signal aborts an in-flight request", async () => {
    server.enqueue({ status: 200, body: "[]", hang: true });
    const controller = new AbortController();
    const pending = client({ timeoutMs: 5000 }).getGroups({ signal: controller.signal });
    setTimeout(() => controller.abort(), 20);
    await expect(pending).rejects.toBeDefined();
  });

  test("an already-aborted caller signal fails fast without a request", async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(client({ timeoutMs: 5000 }).getGroups({ signal: controller.signal })).rejects.toBeDefined();
    expect(server.requests).toHaveLength(0);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("truncated JSON on a 200 is rejected as malformed", async () => {
    server.enqueue({ status: 200, body: '{"groupkey":1,"groupNa' });
    await expect(client().getGroups()).rejects.toThrow("Malformed JSON response");
  });

  test("a JSON error body on a 200 is still a valid payload", async () => {
    server.enqueue({ status: 200, body: '{"message":"unexpected envelope"}' });
    const result: unknown = await client().getGroups();
    expect(result).toEqual({ message: "unexpected envelope" });
  });

  test("an empty 204 body resolves to undefined for DELETE", async () => {
    server.enqueue({ status: 204 });
    await expect(client().deleteMeeting({ meetingId: 11 })).resolves.toBeUndefined();
    expect(server.requests[0]?.method).toBe("DELETE");
    expect(server.requests[0]?.path).toBe("/G2M/rest/meetings/11");
  });

  test("an empty 200 body resolves to undefined", async () => {
    server.enqueue({ status: 200, body: "" });
    await expect(client().getUpcomingMeetings()).resolves.toBeUndefined();
  });

  test("non-JSON text on an error status is kept as the ApiError body", async () => {
    server.enqueue({ status: 400, body: "plain text failure" });
    const error: unknown = await client().getGroups().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error && "body" in error) {
      expect((error as { body: unknown }).body).toBe("plain text failure");
    }
  });

  test("a 200 with an HTML error page is rejected as malformed", async () => {
    server.enqueue({ status: 200, body: "<html>gateway</html>" });
    await expect(client().getGroups()).rejects.toThrow("Malformed JSON response");
  });
});

describe("chaos: request shaping under load", () => {
  test("concurrent requests each get their own response", async () => {
    server.setHandler((_request, index) => ({ status: 200, body: JSON.stringify([group(index)]) }));
    const sdk = client();
    const results = await Promise.all([
      sdk.getGroups(),
      sdk.getGroups(),
      sdk.getGroups(),
      sdk.getGroups(),
      sdk.getGroups(),
      sdk.getGroups(),
      sdk.getGroups(),
      sdk.getGroups(),
    ]);
    expect(results).toHaveLength(8);
    expect(server.requests).toHaveLength(8);
    expect(results[3]).toEqual([group(3)]);
  });

  test("query and body survive a retry unchanged", async () => {
    server.enqueue({ status: 503, body: "unavailable" }, { status: 201, body: "[]" });
    await client({ maxRetries: 1 }).createMeeting({
      body: {
        subject: "Retry sync",
        starttime: "2015-07-01T22:00:00Z",
        endtime: "2015-07-01T23:00:00Z",
        passwordrequired: false,
        conferencecallinfo: "PSTN",
        timezonekey: "",
        meetingtype: "scheduled",
      },
    });
    expect(server.requests).toHaveLength(2);
    expect(server.requests[1]?.body).toBe(server.requests[0]?.body ?? "");
    expect(JSON.parse(server.requests[1]?.body ?? "{}").subject).toBe("Retry sync");
  });

  test("a custom fetch override is honoured for every attempt", async () => {
    let calls = 0;
    const counting: FetchLike = async (input, init) => {
      calls += 1;
      return fetch(input, init);
    };
    server.enqueue({ status: 502, body: "bad gateway" }, { status: 200, body: "[]" });
    await new OrchidClient({
      baseUrl: `${server.origin}/G2M/rest`,
      maxRetries: 1,
      baseDelayMs: 1,
      fetch: counting,
    }).getGroups();
    expect(calls).toBe(2);
  });
});

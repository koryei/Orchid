import { describe, expect, test } from "bun:test";
import { ApiError, CalendarClient, type FetchLike } from "../src/client";
import {
  MOCK_ORIGIN,
  asError,
  emptyResponse,
  hangingResponse,
  jsonResponse,
  settled,
  statefulFetch,
  withDeadline,
} from "./harness";

interface Outage {
  remaining: number;
  status: number;
  retryAfter: string | null;
}

describe("chaos: rate limiting and transient outages", () => {
  test("429 with Retry-After backs off before the successful retry", async () => {
    const mock = statefulFetch({ statuses: [429, 429] as number[] }, (state) => {
      const status = state.statuses.shift() ?? 200;
      if (status === 429) {
        return jsonResponse({ error: { code: 429, message: "Rate Limit Exceeded" } }, 429, { "Retry-After": "1" });
      }
      return jsonResponse({ kind: "calendar#colors" });
    });
    const client = new CalendarClient({ fetch: mock.fetch, baseUrl: MOCK_ORIGIN, baseDelayMs: 1, maxRetries: 2 });
    const started = performance.now();
    await expect(client.colorsGet()).resolves.toEqual({ kind: "calendar#colors" });
    const elapsed = performance.now() - started;
    expect(mock.calls).toHaveLength(3);
    expect(elapsed).toBeGreaterThanOrEqual(950);
    expect(elapsed).toBeLessThan(4_000);
  });

  test("Retry-After is capped so a hostile header cannot stall the client", async () => {
    const mock = statefulFetch<Outage>({ remaining: 1, status: 429, retryAfter: "86400" }, (state) => {
      if (state.remaining > 0) {
        state.remaining -= 1;
        return jsonResponse({}, state.status, { "Retry-After": state.retryAfter ?? "0" });
      }
      return jsonResponse({ kind: "calendar#colors" });
    });
    const client = new CalendarClient({ fetch: mock.fetch, baseUrl: MOCK_ORIGIN, baseDelayMs: 1, maxRetries: 1 });
    const started = performance.now();
    await withDeadline(client.colorsGet(), 5_000);
    expect(performance.now() - started).toBeLessThan(4_500);
    expect(mock.calls).toHaveLength(2);
  });

  test("a non numeric Retry-After falls back to exponential backoff", async () => {
    const mock = statefulFetch({ failures: 2 }, (state) => {
      if (state.failures > 0) {
        state.failures -= 1;
        return jsonResponse({}, 429, { "Retry-After": "Wed, 21 Oct 2015 07:28:00 GMT" });
      }
      return jsonResponse({ kind: "calendar#colors" });
    });
    const client = new CalendarClient({ fetch: mock.fetch, baseUrl: MOCK_ORIGIN, baseDelayMs: 2, maxRetries: 2 });
    await expect(withDeadline(client.colorsGet(), 5_000)).resolves.toEqual({ kind: "calendar#colors" });
    expect(mock.calls).toHaveLength(3);
  });

  test("502, 503 and 504 transient outages are retried until the service heals", async () => {
    const statuses = [502, 503, 504];
    const mock = statefulFetch({ index: 0 }, (state) => {
      const status = statuses[state.index];
      state.index += 1;
      if (status === undefined) {
        return jsonResponse({ items: [{ id: "e1" }] });
      }
      return jsonResponse({ error: { code: status } }, status);
    });
    const client = new CalendarClient({ fetch: mock.fetch, baseUrl: MOCK_ORIGIN, baseDelayMs: 1, maxRetries: 3 });
    const events = await withDeadline(client.eventsList("primary"), 5_000);
    expect(events.items?.[0]?.id).toBe("e1");
    expect(mock.calls).toHaveLength(4);
  });

  test("exhausted 503 retries surface a typed ApiError with the parsed body", async () => {
    const mock = statefulFetch({ attempts: 0 }, (state) => {
      state.attempts += 1;
      return jsonResponse({ error: { code: 503, message: "Backend Error" } }, 503);
    });
    const client = new CalendarClient({ fetch: mock.fetch, baseUrl: MOCK_ORIGIN, baseDelayMs: 1, maxRetries: 2 });
    const error = asError(await settled(client.settingsList()));
    expect(error).toBeInstanceOf(ApiError);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: 503, message: "Backend Error" } });
    }
    expect(mock.calls).toHaveLength(3);
  });

  test("a network failure mid-flight is retried and then succeeds", async () => {
    let attempts = 0;
    const fetchImpl: FetchLike = async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new TypeError("fetch failed: ECONNRESET");
      }
      return jsonResponse({ id: "calendar-1" });
    };
    const client = new CalendarClient({ fetch: fetchImpl, baseUrl: MOCK_ORIGIN, baseDelayMs: 1, maxRetries: 2 });
    const calendar = await withDeadline(client.calendarsGet("primary"), 5_000);
    expect(calendar.id).toBe("calendar-1");
    expect(attempts).toBe(2);
  });

  test("permanent network failures are reported once retries are exhausted", async () => {
    let attempts = 0;
    const fetchImpl: FetchLike = async () => {
      attempts += 1;
      throw new Error("getaddrinfo ENOTFOUND mock.orchid.test");
    };
    const client = new CalendarClient({ fetch: fetchImpl, baseUrl: MOCK_ORIGIN, baseDelayMs: 1, maxRetries: 1 });
    const error = asError(await settled(client.colorsGet()));
    expect(error.message).toContain("ENOTFOUND");
    expect(attempts).toBe(2);
  });

  test("404 and 410 are never retried", async () => {
    const mock = statefulFetch({ status: 404 }, (state) => jsonResponse({ error: { code: state.status } }, state.status));
    const client = new CalendarClient({ fetch: mock.fetch, baseUrl: MOCK_ORIGIN, maxRetries: 4 });
    await expect(client.eventsGet("primary", "gone")).rejects.toThrow("HTTP 404");
    expect(mock.calls).toHaveLength(1);
    mock.state.status = 410;
    await expect(client.eventsGet("primary", "gone")).rejects.toThrow("HTTP 410");
    expect(mock.calls).toHaveLength(2);
  });

  test("maxRetries: 0 sends exactly one request", async () => {
    const mock = statefulFetch({}, () => jsonResponse({}, 503));
    const client = new CalendarClient({ fetch: mock.fetch, baseUrl: MOCK_ORIGIN, maxRetries: 0 });
    await expect(client.colorsGet()).rejects.toThrow("HTTP 503");
    expect(mock.calls).toHaveLength(1);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("a hanging response is aborted by the per-attempt timeout", async () => {
    const fetchImpl: FetchLike = (_input, init) => hangingResponse(init?.signal);
    const client = new CalendarClient({ fetch: fetchImpl, baseUrl: MOCK_ORIGIN, timeoutMs: 25, maxRetries: 0 });
    const started = performance.now();
    const error = asError(await settled(withDeadline(client.colorsGet(), 3_000)));
    expect(performance.now() - started).toBeLessThan(2_500);
    expect(error.message.length).toBeGreaterThan(0);
  });

  test("a caller owned signal aborts an in-flight request", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted by caller")), { once: true });
        setTimeout(() => controller.abort(), 10);
      });
    const client = new CalendarClient({ fetch: fetchImpl, baseUrl: MOCK_ORIGIN, timeoutMs: 5_000, maxRetries: 0 });
    const error = asError(await settled(withDeadline(client.colorsGet({}, { signal: controller.signal }), 3_000)));
    expect(error.message).toContain("aborted");
  });

  test("an already aborted signal fails without waiting for the timeout", async () => {
    const controller = new AbortController();
    controller.abort();
    let seen = 0;
    const fetchImpl: FetchLike = (_input, init) => {
      seen += 1;
      return hangingResponse(init?.signal);
    };
    const client = new CalendarClient({ fetch: fetchImpl, baseUrl: MOCK_ORIGIN, timeoutMs: 5_000, maxRetries: 0 });
    const error = asError(await settled(withDeadline(client.colorsGet({}, { signal: controller.signal }), 3_000)));
    expect(error.message).toContain("aborted");
    expect(seen).toBe(1);
  });

  test("a slow streamed body is cut off by the timeout", async () => {
    const fetchImpl: FetchLike = (_input, init) => {
      const stream = new ReadableStream<Uint8Array>({
        async start(controller) {
          controller.enqueue(new TextEncoder().encode('{"kind":"calendar#colors"'));
          await new Promise<void>((resolve) => {
            init?.signal?.addEventListener("abort", () => resolve(), { once: true });
          });
          controller.close();
        },
      });
      return Promise.resolve(new Response(stream, { status: 200 }));
    };
    const client = new CalendarClient({ fetch: fetchImpl, baseUrl: MOCK_ORIGIN, timeoutMs: 20, maxRetries: 0 });
    const error = asError(await settled(withDeadline(client.colorsGet(), 3_000)));
    expect(error.message.length).toBeGreaterThan(0);
  });

  test("retries a timed out attempt and then succeeds", async () => {
    let attempts = 0;
    const fetchImpl: FetchLike = (_input, init) => {
      attempts += 1;
      if (attempts === 1) {
        return hangingResponse(init?.signal);
      }
      return Promise.resolve(jsonResponse({ kind: "calendar#colors" }));
    };
    const client = new CalendarClient({
      fetch: fetchImpl,
      baseUrl: MOCK_ORIGIN,
      timeoutMs: 20,
      maxRetries: 1,
      baseDelayMs: 1,
    });
    await expect(withDeadline(client.colorsGet(), 3_000)).resolves.toEqual({ kind: "calendar#colors" });
    expect(attempts).toBe(2);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("malformed JSON on a 200 response is rejected", async () => {
    const mock = statefulFetch({}, () => new Response('{"kind": "calendar#colors",', { status: 200 }));
    const client = new CalendarClient({ fetch: mock.fetch, baseUrl: MOCK_ORIGIN, maxRetries: 0 });
    await expect(client.colorsGet()).rejects.toThrow("Malformed JSON response");
  });

  test("a truncated streaming body is rejected as malformed", async () => {
    const mock = statefulFetch({}, () => new Response('{"items": [{"id": "e1"', { status: 200 }));
    const client = new CalendarClient({ fetch: mock.fetch, baseUrl: MOCK_ORIGIN, maxRetries: 0 });
    await expect(client.eventsList("primary")).rejects.toThrow("Malformed JSON response");
  });

  test("malformed JSON on an error status keeps the raw text as the body", async () => {
    const mock = statefulFetch({}, () => new Response("<html>502 Bad Gateway</html>", { status: 502 }));
    const client = new CalendarClient({ fetch: mock.fetch, baseUrl: MOCK_ORIGIN, maxRetries: 0 });
    const error = asError(await settled(client.colorsGet()));
    expect(error).toBeInstanceOf(ApiError);
    if (error instanceof ApiError) {
      expect(error.status).toBe(502);
      expect(error.body).toBe("<html>502 Bad Gateway</html>");
    }
  });

  test("an empty 204 resolves to undefined for delete operations", async () => {
    const mock = statefulFetch({}, () => emptyResponse());
    const client = new CalendarClient({ fetch: mock.fetch, baseUrl: MOCK_ORIGIN });
    await expect(client.eventsDelete("primary", "evt-1")).resolves.toBeUndefined();
    await expect(client.aclDelete("primary", "user:a@example.com")).resolves.toBeUndefined();
    await expect(client.calendarListDelete("holidays")).resolves.toBeUndefined();
    expect(mock.calls.map((call) => call.method)).toEqual(["DELETE", "DELETE", "DELETE"]);
  });

  test("an empty 204 on a body-less POST resolves to undefined", async () => {
    const mock = statefulFetch({}, () => emptyResponse());
    const client = new CalendarClient({ fetch: mock.fetch, baseUrl: MOCK_ORIGIN });
    await expect(client.calendarsClear("primary")).resolves.toBeUndefined();
    await expect(client.channelsStop({ id: "channel-1" })).resolves.toBeUndefined();
  });

  test("a 200 with an empty body resolves to undefined", async () => {
    const mock = statefulFetch({}, () => emptyResponse(200));
    const client = new CalendarClient({ fetch: mock.fetch, baseUrl: MOCK_ORIGIN });
    await expect(client.colorsGet()).resolves.toBeUndefined();
  });
});

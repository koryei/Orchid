import { afterEach, describe, expect, test } from "bun:test";
import { ApiError } from "../src/client";
import { jsonBody, liveClient, startMock, type MockServer } from "./chaos-helpers";

let running: MockServer | undefined;

afterEach(async () => {
  if (running !== undefined) {
    await running.close();
    running = undefined;
  }
});

describe("chaos: rate limiting and transient outages", () => {
  test("429 honours Retry-After over the base backoff and then succeeds", async () => {
    running = await startMock([
      { status: 429, body: jsonBody({ code: 429, message: "slow down" }), headers: { "Retry-After": "0.05" } },
      { status: 429, body: jsonBody({ code: 429, message: "slow down" }), headers: { "Retry-After": "0.05" } },
      { status: 200, body: jsonBody({ id: 5, title: "recovered" }) },
    ]);
    const client = liveClient(running.url, { baseDelayMs: 400, maxRetries: 2 });
    const started = Date.now();
    const track = await client.getTrack(5);
    const elapsed = Date.now() - started;
    expect(track.title).toBe("recovered");
    expect(running.requests).toBe(3);
    expect(elapsed).toBeLessThan(700);
  });

  test("429 without Retry-After exhausts retries and surfaces ApiError", async () => {
    running = await startMock([{ status: 429, body: jsonBody({ code: 429, message: "nope" }) }]);
    const client = liveClient(running.url, { baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getMe().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ code: 429, message: "nope" });
    }
    expect(running.requests).toBe(2);
  });

  test("502 is retried and recovers", async () => {
    running = await startMock([
      { status: 502, body: "<html>bad gateway</html>" },
      { status: 200, body: jsonBody({ id: 1, username: "u" }) },
    ]);
    const client = liveClient(running.url, { baseDelayMs: 1, maxRetries: 2 });
    const me = await client.getMe();
    expect(me.username).toBe("u");
    expect(running.requests).toBe(2);
  });

  test("503 outage is retried until maxRetries then throws", async () => {
    running = await startMock([{ status: 503, body: jsonBody({ code: 503, message: "maintenance" }) }]);
    const client = liveClient(running.url, { baseDelayMs: 1, maxRetries: 3 });
    const error = await client.getTrack(1).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
    }
    expect(running.requests).toBe(4);
  });

  test("504 recovers on the final allowed attempt", async () => {
    running = await startMock([
      { status: 504, body: "" },
      { status: 504, body: "" },
      { status: 200, body: jsonBody({ collection: [], next_href: null }) },
    ]);
    const client = liveClient(running.url, { baseDelayMs: 1, maxRetries: 2 });
    const page = await client.searchTracks({ q: "ambient" });
    expect(page.collection).toEqual([]);
    expect(running.requests).toBe(3);
  });

  test("500 is not retried", async () => {
    running = await startMock([{ status: 500, body: jsonBody({ code: 500, message: "boom" }) }]);
    const client = liveClient(running.url, { baseDelayMs: 1, maxRetries: 3 });
    await expect(client.getMe()).rejects.toThrow("HTTP 500");
    expect(running.requests).toBe(1);
  });
});

describe("chaos: timeouts, aborts and malformed payloads", () => {
  test("AbortController timeout rejects a hanging response", async () => {
    running = await startMock([{ status: 200, body: jsonBody({ id: 1 }), delayMs: 400 }]);
    const client = liveClient(running.url, { timeoutMs: 40, maxRetries: 0 });
    const error = await client.getMe().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(error instanceof ApiError).toBe(false);
  });

  test("caller signal aborts an in-flight request", async () => {
    running = await startMock([{ status: 200, body: jsonBody({ id: 1 }), delayMs: 400 }]);
    const client = liveClient(running.url, { timeoutMs: 5_000, maxRetries: 0 });
    const controller = new AbortController();
    const pending = client.getMe({ signal: controller.signal });
    controller.abort();
    const error = await pending.catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
  });

  test("malformed JSON on a 200 response is rejected", async () => {
    running = await startMock([{ status: 200, body: "{not-json", headers: { "Content-Type": "application/json" } }]);
    const client = liveClient(running.url, { maxRetries: 0 });
    const error = await client.getTrack(3).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
      expect(error.body).toBe("{not-json");
    }
  });

  test("malformed JSON on an error response keeps the raw text body", async () => {
    running = await startMock([{ status: 400, body: "<error>bad</error>" }]);
    const client = liveClient(running.url, { maxRetries: 0 });
    const error = await client.getMe().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toBe("<error>bad</error>");
    }
  });

  test("empty 204 responses decode to undefined", async () => {
    running = await startMock([{ status: 204 }]);
    const client = liveClient(running.url, { maxRetries: 0 });
    const result = await client.deleteTrack(9);
    expect(result).toBeUndefined();
    expect(running.seen[0]).toBe("DELETE /tracks/9");
  });

  test("network failures are retried and then rethrown", async () => {
    running = await startMock([{ status: 200, body: jsonBody({ id: 1 }) }]);
    const url = running.url;
    await running.close();
    running = undefined;
    const client = liveClient(url, { baseDelayMs: 1, maxRetries: 2 });
    const error = await client.getMe().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
  });
});

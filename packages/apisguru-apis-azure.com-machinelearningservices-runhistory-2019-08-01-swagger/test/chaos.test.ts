import { afterAll, describe, expect, test } from "bun:test";
import { ApiError, RunHistoryClient, parseRetryAfter } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { EXPERIMENT, RUN, SCOPE, delay, empty, json, startMock, type MockServer } from "./chaos-mock";

const servers: MockServer[] = [];
function mock(handler: Parameters<typeof startMock>[0]): MockServer {
  const server = startMock(handler);
  servers.push(server);
  return server;
}

afterAll(() => {
  for (const server of servers) {
    server.stop();
  }
});

function clientFor(server: MockServer, options: Record<string, unknown> = {}): RunHistoryClient {
  return new RunHistoryClient({
    baseUrl: server.baseUrl,
    token: "chaos-token",
    baseDelayMs: 1,
    maxRetries: 2,
    ...options,
  });
}

describe("chaos: 429 rate limiting with Retry-After", () => {
  test("retries after a 429 and succeeds on the next attempt", async () => {
    const server = mock((_url, _request, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ name: EXPERIMENT })
    );
    const result = await clientFor(server).getExperiment(SCOPE, EXPERIMENT);
    expect(result).toEqual({ name: EXPERIMENT });
    expect(server.hitCount()).toBe(2);
  });

  test("honours a numeric Retry-After by waiting before the retry", async () => {
    const stamps: number[] = [];
    const server = mock(() => {
      stamps.push(Date.now());
      return stamps.length === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "1" }) : json({ runId: RUN });
    });
    await clientFor(server).getRun(SCOPE, EXPERIMENT, RUN);
    const first = stamps[0] ?? 0;
    const second = stamps[1] ?? 0;
    expect(second - first).toBeGreaterThanOrEqual(900);
  });

  test("caps a hostile Retry-After so a retry storm cannot stall the caller", async () => {
    let calls = 0;
    const server = mock(() => {
      calls += 1;
      return calls === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "86400" }) : json({ runId: RUN });
    });
    const started = Date.now();
    await clientFor(server, { maxDelayMs: 20 }).getRun(SCOPE, EXPERIMENT, RUN);
    expect(Date.now() - started).toBeLessThan(2_000);
    expect(server.hitCount()).toBe(2);
  });

  test("exhausts retries and surfaces a retryable ApiError with status 429", async () => {
    const server = mock(() => json({ message: "slow down" }, 429, { "Retry-After": "0" }));
    const error = await clientFor(server, { maxRetries: 1 })
      .getRun(SCOPE, EXPERIMENT, RUN)
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.retryable).toBe(true);
      expect(error.body).toEqual({ message: "slow down" });
    }
    expect(server.hitCount()).toBe(2);
  });

  test("parseRetryAfter accepts seconds, HTTP dates and rejects junk", () => {
    expect(parseRetryAfter("2")).toBe(2_000);
    expect(parseRetryAfter("0")).toBe(0);
    expect(parseRetryAfter(null)).toBe(0);
    expect(parseRetryAfter("soon")).toBe(0);
    expect(parseRetryAfter("999999")).toBe(2_000);
    const future = new Date(Date.now() + 3_000).toUTCString();
    expect(parseRetryAfter(future)).toBeGreaterThan(0);
    expect(parseRetryAfter(future)).toBeLessThanOrEqual(2_000);
    expect(parseRetryAfter(new Date(Date.now() - 10_000).toUTCString())).toBe(0);
  });
});

describe("chaos: transient 502/503/504 outages", () => {
  test("recovers from a 502 then a 503", async () => {
    const server = mock((_url, _request, call) => {
      if (call === 1) {
        return json({ message: "bad gateway" }, 502);
      }
      if (call === 2) {
        return json({ message: "unavailable" }, 503);
      }
      return json({ runId: RUN, status: "Completed" });
    });
    const result = await clientFor(server, { maxRetries: 3 }).getRun(SCOPE, EXPERIMENT, RUN);
    expect(result.runId).toBe(RUN);
    expect(server.hitCount()).toBe(3);
  });

  test("retries a 504 gateway timeout", async () => {
    const server = mock((_url, _request, call) =>
      call < 3 ? json({ message: "gateway timeout" }, 504) : json({ runId: RUN })
    );
    const result = await clientFor(server).getRun(SCOPE, EXPERIMENT, RUN);
    expect(result.runId).toBe(RUN);
    expect(server.hitCount()).toBe(3);
  });

  test("does not retry a permanent 404 and keeps the body", async () => {
    const server = mock(() => json({ error: { code: "NotFound" } }, 404));
    const error = await clientFor(server)
      .getRun(SCOPE, EXPERIMENT, RUN)
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.retryable).toBe(false);
      expect(error.body).toEqual({ error: { code: "NotFound" } });
    }
    expect(server.hitCount()).toBe(1);
  });

  test("backs off exponentially between outage retries", async () => {
    const stamps: number[] = [];
    const server = mock(() => {
      stamps.push(Date.now());
      return stamps.length < 3 ? json({ message: "down" }, 503) : json({ runId: RUN });
    });
    await clientFor(server, { baseDelayMs: 5 }).getRun(SCOPE, EXPERIMENT, RUN);
    const gaps = stamps.slice(1).map((stamp, index) => stamp - (stamps[index] ?? 0));
    expect(gaps).toHaveLength(2);
    expect((gaps[1] ?? 0)).toBeGreaterThanOrEqual(gaps[0] ?? 0);
  });
});

describe("chaos: AbortController timeouts", () => {
  test("aborts a hanging request and reports a retryable timeout", async () => {
    const server = mock(() => "hang");
    const started = Date.now();
    const error = await clientFor(server, { timeoutMs: 25, maxRetries: 0 })
      .getRun(SCOPE, EXPERIMENT, RUN)
      .catch((err: unknown) => err);
    expect(Date.now() - started).toBeLessThan(3_000);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(408);
      expect(error.retryable).toBe(true);
      expect(error.message).toContain("Request timed out");
    }
  });

  test("retries after a timeout and succeeds once the mock recovers", async () => {
    const server = mock((_url, _request, call) => (call === 1 ? "hang" : json({ runId: RUN })));
    const result = await clientFor(server, { timeoutMs: 25, maxRetries: 1 }).getRun(SCOPE, EXPERIMENT, RUN);
    expect(result.runId).toBe(RUN);
    expect(server.hitCount()).toBe(2);
  });

  test("honours a caller AbortSignal without retrying", async () => {
    const server = mock(() => "hang");
    const controller = new AbortController();
    setTimeout(() => controller.abort(), 10);
    const error = await clientFor(server, { timeoutMs: 5_000 })
      .getRun(SCOPE, EXPERIMENT, RUN, { signal: controller.signal })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(499);
      expect(error.retryable).toBe(false);
    }
    expect(server.hitCount()).toBe(1);
  });

  test("does not leak timers: a fast request resolves well before the timeout", async () => {
    const server = mock(() => json({ runId: RUN }));
    const started = Date.now();
    await clientFor(server, { timeoutMs: 5_000 }).getRun(SCOPE, EXPERIMENT, RUN);
    expect(Date.now() - started).toBeLessThan(1_000);
    await delay(0);
  });
});

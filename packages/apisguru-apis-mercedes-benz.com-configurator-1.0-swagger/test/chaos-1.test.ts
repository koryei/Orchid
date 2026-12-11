/**
 * Chaos part 1: a stateful mock HTTP server whose behaviour changes per
 * request, driven by rate limiting, transient outages and Retry-After.
 *
 * The script is a queue of responses consumed one per request. Once the
 * queue is exhausted its last entry keeps repeating, which models an outage
 * that outlives the client's retry budget.
 */
import { afterAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient } from "../src/client";

export interface ScriptStep {
  readonly status: number;
  readonly body?: unknown;
  readonly headers?: Record<string, string>;
  readonly raw?: string;
  readonly malformed?: boolean;
  readonly hangMs?: number;
}

export interface MockRequest {
  readonly method: string;
  readonly path: string;
  readonly query: Record<string, string>;
  readonly retryAfter: string | null;
}

export interface StatefulMock {
  readonly baseUrl: string;
  readonly requests: MockRequest[];
  script(steps: readonly ScriptStep[]): void;
  stop(): void;
}

const steps: ScriptStep[] = [];
let cursor = 0;
const requests: MockRequest[] = [];

function nextStep(): ScriptStep {
  const index = Math.min(cursor, Math.max(steps.length - 1, 0));
  cursor += 1;
  return steps[index] ?? { status: 200, body: { ok: true } };
}

const server = Bun.serve({
  port: 0,
  hostname: "127.0.0.1",
  async fetch(req: Request): Promise<Response> {
    const url = new URL(req.url);
    const query: Record<string, string> = {};
    for (const [key, value] of url.searchParams.entries()) {
      query[key] = value;
    }
    const step = nextStep();
    requests.push({
      method: req.method,
      path: url.pathname,
      query,
      retryAfter: step.headers?.["Retry-After"] ?? null,
    });
    if (step.hangMs !== undefined) {
      await new Promise((resolve) => setTimeout(resolve, step.hangMs));
    }
    const headers: Record<string, string> = { "Content-Type": "application/json", ...step.headers };
    if (step.status === 204) {
      return new Response(null, { status: 204, headers });
    }
    const text =
      step.raw ?? (step.malformed === true ? '{"broken":' : JSON.stringify(step.body ?? { ok: true }));
    return new Response(text, { status: step.status, headers });
  },
});

const mock: StatefulMock = {
  baseUrl: `http://127.0.0.1:${server.port}`,
  requests,
  script(next: readonly ScriptStep[]): void {
    steps.length = 0;
    steps.push(...next);
    cursor = 0;
    requests.length = 0;
  },
  stop(): void {
    void server.stop(true);
  },
};

afterAll(() => {
  mock.stop();
});

function client(maxRetries = 2, timeoutMs = 1_000): OrchidClient {
  return new OrchidClient({ baseUrl: mock.baseUrl, maxRetries, baseDelayMs: 1, timeoutMs });
}

describe("chaos: 429 rate limiting", () => {
  test("backs off on 429 with Retry-After then succeeds", async () => {
    mock.script([
      { status: 429, body: { message: "slow down" }, headers: { "Retry-After": "0" } },
      { status: 429, body: { message: "slow down" }, headers: { "Retry-After": "0" } },
      { status: 200, body: [{ marketId: "de_DE" }] },
    ]);
    const markets = await client(3).marketsGet();
    expect(markets).toEqual([{ marketId: "de_DE" }]);
    expect(mock.requests).toHaveLength(3);
  });

  test("honours a numeric Retry-After as a real delay budget", async () => {
    mock.script([
      { status: 429, headers: { "Retry-After": "1" } },
      { status: 200, body: { marketId: "de_DE" } },
    ]);
    const started = Date.now();
    await client(1).marketGet({ marketId: "de_DE" });
    expect(Date.now() - started).toBeGreaterThanOrEqual(900);
  });

  test("caps an absurd Retry-After instead of sleeping for hours", async () => {
    mock.script([{ status: 429, headers: { "Retry-After": "86400" } }, { status: 200, body: { marketId: "de_DE" } }]);
    const started = Date.now();
    await client(1).marketGet({ marketId: "de_DE" });
    expect(Date.now() - started).toBeLessThan(5_000);
  });

  test("accepts an HTTP-date Retry-After header", async () => {
    const at = new Date(Date.now() - 60_000).toUTCString();
    mock.script([{ status: 429, headers: { "Retry-After": at } }, { status: 200, body: { marketId: "de_DE" } }]);
    const result = await client(1).marketGet({ marketId: "de_DE" });
    expect(result.marketId).toBe("de_DE");
    expect(mock.requests).toHaveLength(2);
  });

  test("surfaces a 429 ApiError once the retry budget is exhausted", async () => {
    mock.script([{ status: 429, body: { message: "quota" }, headers: { "Retry-After": "0" } }]);
    const error = await client(1).marketsGet().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ message: "quota" });
    }
    expect(mock.requests).toHaveLength(2);
  });
});

describe("chaos: transient 502/503/504 outages", () => {
  test("retries a 502 gateway blip", async () => {
    mock.script([{ status: 502 }, { status: 200, body: { classId: "176" } }]);
    const result = await client(1).classGet({ marketId: "de_DE", classId: "176" });
    expect(result.classId).toBe("176");
    expect(mock.requests).toHaveLength(2);
  });

  test("retries a 503 maintenance window", async () => {
    mock.script([{ status: 503 }, { status: 503 }, { status: 200, body: { classId: "176" } }]);
    const result = await client(2).classGet({ marketId: "de_DE", classId: "176" });
    expect(result.classId).toBe("176");
    expect(mock.requests).toHaveLength(3);
  });

  test("retries a 504 timeout from the gateway", async () => {
    mock.script([{ status: 504 }, { status: 200, body: { bodyId: "1" } }]);
    const result = await client(1).bodyGet({ marketId: "de_DE", bodyId: "1" });
    expect(result.bodyId).toBe("1");
    expect(mock.requests).toHaveLength(2);
  });

  test("gives up after the retry budget on a permanent outage", async () => {
    mock.script([{ status: 503, body: { message: "down" } }]);
    const error = await client(2).productGroupsGet({ marketId: "de_DE" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
    }
    expect(mock.requests).toHaveLength(3);
  });

  test("does not retry a hard 404", async () => {
    mock.script([{ status: 404, body: { message: "missing" } }]);
    await expect(client(3).marketGet({ marketId: "de_DE" })).rejects.toThrow("HTTP 404");
    expect(mock.requests).toHaveLength(1);
  });
});

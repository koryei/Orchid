import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike } from "../src/client";

interface RecordedCall {
  readonly method: string;
  readonly url: string;
  readonly headers: Headers;
}

interface MockServer {
  readonly origin: string;
  readonly calls: RecordedCall[];
  stop(): void;
}

interface BehaviorContext {
  readonly call: number;
  readonly method: string;
  readonly url: string;
}

type Behavior = (ctx: BehaviorContext) => Response | Promise<Response>;

function startServer(behavior: Behavior): MockServer {
  const calls: RecordedCall[] = [];
  const server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    async fetch(req) {
      calls.push({ method: req.method, url: req.url, headers: req.headers });
      return behavior({ call: calls.length, method: req.method, url: req.url });
    },
  });
  return {
    origin: `http://127.0.0.1:${server.port}`,
    calls,
    stop: () => {
      server.stop(true);
    },
  };
}

async function withServer(behavior: Behavior, run: (server: MockServer) => Promise<void>): Promise<void> {
  const server = startServer(behavior);
  try {
    await run(server);
  } finally {
    server.stop();
  }
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

function delayed(ms: number, response: Response): Promise<Response> {
  return new Promise((resolve) => {
    setTimeout(() => resolve(response), ms);
  });
}

function recordingFetch(signals: AbortSignal[]): FetchLike {
  const inner = globalThis.fetch;
  return async (input, init) => {
    const signal = init?.signal;
    if (signal !== undefined && signal !== null) {
      signals.push(signal);
    }
    return inner(input, init);
  };
}

describe("chaos: AbortController timeouts", () => {
  test("aborts a slow response once the per-attempt timeout elapses", async () => {
    await withServer(
      () => delayed(400, json({ late: true })),
      async (server) => {
        const client = new OrchidClient({ baseUrl: server.origin, timeoutMs: 25, maxRetries: 0 });
        const started = performance.now();
        const error = await client.androidenterpriseEnterprisesList().catch((err: unknown) => err);
        expect(error instanceof Error).toBe(true);
        expect(performance.now() - started).toBeLessThan(300);
      }
    );
  });

  test("retries after a timeout and succeeds on a healthy attempt", async () => {
    await withServer(
      ({ call }) => (call === 1 ? delayed(400, json({ late: true })) : json({ ok: true })),
      async (server) => {
        const client = new OrchidClient({ baseUrl: server.origin, timeoutMs: 25, baseDelayMs: 1, maxRetries: 1 });
        await expect(client.androidenterpriseEnterprisesList()).resolves.toEqual({ ok: true });
        expect(server.calls).toHaveLength(2);
      }
    );
  });

  test("every attempt gets a fresh AbortSignal", async () => {
    const signals: AbortSignal[] = [];
    await withServer(
      ({ call }) => (call === 1 ? json({}, 503) : json({ ok: true })),
      async (server) => {
        const client = new OrchidClient({
          baseUrl: server.origin,
          fetch: recordingFetch(signals),
          baseDelayMs: 1,
          maxRetries: 1,
        });
        await expect(client.androidenterpriseEnterprisesList()).resolves.toEqual({ ok: true });
        expect(signals).toHaveLength(2);
        expect(signals[0]).not.toBe(signals[1]);
        expect(signals.every((signal) => signal.aborted === false)).toBe(true);
      }
    );
  });

  test("honours a caller abort signal while the request is in flight", async () => {
    const controller = new AbortController();
    await withServer(
      () => delayed(400, json({ late: true })),
      async (server) => {
        const client = new OrchidClient({ baseUrl: server.origin, timeoutMs: 5_000, maxRetries: 0 });
        setTimeout(() => controller.abort(), 10);
        const started = performance.now();
        await expect(
          client.androidenterpriseEnterprisesList({}, { signal: controller.signal })
        ).rejects.toThrow();
        expect(performance.now() - started).toBeLessThan(300);
      }
    );
  });

  test("rejects immediately when the caller signal is already aborted", async () => {
    const controller = new AbortController();
    controller.abort();
    await withServer(
      () => json({}),
      async (server) => {
        const client = new OrchidClient({ baseUrl: server.origin, maxRetries: 0 });
        await expect(
          client.androidenterpriseEnterprisesList({}, { signal: controller.signal })
        ).rejects.toThrow("Request aborted");
        expect(server.calls).toHaveLength(0);
      }
    );
  });

  test("does not retry a caller abort even when retries are configured", async () => {
    const controller = new AbortController();
    await withServer(
      () => delayed(400, json({ late: true })),
      async (server) => {
        const client = new OrchidClient({ baseUrl: server.origin, timeoutMs: 5_000, baseDelayMs: 1, maxRetries: 3 });
        setTimeout(() => controller.abort(), 10);
        await expect(
          client.androidenterpriseEnterprisesList({}, { signal: controller.signal })
        ).rejects.toThrow();
        expect(server.calls).toHaveLength(1);
      }
    );
  });

  test("a hanging server never blocks past the timeout", async () => {
    await withServer(
      () =>
        new Promise<Response>(() => {
          // The handler stays pending forever; the client abort must end the request.
        }),
      async (server) => {
        const client = new OrchidClient({ baseUrl: server.origin, timeoutMs: 20, maxRetries: 0 });
        const started = performance.now();
        await expect(client.androidenterpriseEnterprisesList()).rejects.toThrow();
        expect(performance.now() - started).toBeLessThan(300);
      }
    );
  });
});

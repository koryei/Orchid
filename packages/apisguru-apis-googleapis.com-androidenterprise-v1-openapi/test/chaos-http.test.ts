import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike } from "../src/client";

interface RecordedCall {
  readonly method: string;
  readonly url: string;
  readonly headers: Headers;
  readonly body: string;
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
  readonly body: string;
}

type Behavior = (ctx: BehaviorContext) => Response | Promise<Response>;

function startServer(behavior: Behavior): MockServer {
  const calls: RecordedCall[] = [];
  const server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    async fetch(req) {
      const body = await req.text();
      calls.push({ method: req.method, url: req.url, headers: req.headers, body });
      return behavior({ call: calls.length, method: req.method, url: req.url, body });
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

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

describe("chaos: 429 rate limiting", () => {
  test("waits for the numeric Retry-After before retrying", async () => {
    await withServer(
      ({ call }) =>
        call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0.05" }) : json({ enterprise: [] }),
      async (server) => {
        const client = new OrchidClient({ baseUrl: server.origin, baseDelayMs: 1, maxRetries: 2 });
        const started = performance.now();
        await expect(client.androidenterpriseEnterprisesList()).resolves.toEqual({ enterprise: [] });
        expect(performance.now() - started).toBeGreaterThanOrEqual(40);
        expect(server.calls).toHaveLength(2);
      }
    );
  });

  test("treats an HTTP-date Retry-After as a delay without hanging", async () => {
    const when = new Date(Date.now() + 60_000).toUTCString();
    await withServer(
      ({ call }) => (call === 1 ? json({}, 429, { "Retry-After": when }) : json({ ok: true })),
      async (server) => {
        const client = new OrchidClient({ baseUrl: server.origin, baseDelayMs: 1, maxRetries: 1 });
        await expect(client.androidenterpriseEnterprisesList()).resolves.toEqual({ ok: true });
        expect(server.calls).toHaveLength(2);
      }
    );
  });

  test("retries repeatedly without Retry-After until the mock recovers", async () => {
    await withServer(
      ({ call }) => (call < 3 ? json({}, 429) : json({ recovered: true })),
      async (server) => {
        const client = new OrchidClient({ baseUrl: server.origin, baseDelayMs: 2, maxRetries: 3 });
        await expect(client.androidenterpriseEnterprisesList()).resolves.toEqual({ recovered: true });
        expect(server.calls).toHaveLength(3);
      }
    );
  });

  test("surfaces the final 429 as an ApiError with the parsed body", async () => {
    await withServer(
      () => json({ message: "quota exceeded" }, 429, { "Retry-After": "0" }),
      async (server) => {
        const client = new OrchidClient({ baseUrl: server.origin, baseDelayMs: 1, maxRetries: 1 });
        const error = await client.androidenterpriseEnterprisesList().catch((err: unknown) => err);
        expect(error instanceof ApiError).toBe(true);
        if (error instanceof ApiError) {
          expect(error.status).toBe(429);
          expect(error.body).toEqual({ message: "quota exceeded" });
        }
        expect(server.calls).toHaveLength(2);
      }
    );
  });

  test("replays the method and JSON body on a retry", async () => {
    await withServer(
      ({ call, body }) => (call === 1 ? json({}, 429) : json({ echoed: JSON.parse(body) as unknown })),
      async (server) => {
        const client = new OrchidClient({ baseUrl: server.origin, baseDelayMs: 1, maxRetries: 2 });
        const payload = { accountType: "user", primaryEmail: "a@example.test" };
        const result = await client.androidenterpriseUsersInsert("ent-1", payload);
        expect(result).toEqual({ echoed: payload });
        expect(server.calls[1]?.method).toBe("POST");
        expect(JSON.parse(server.calls[1]?.body ?? "{}")).toEqual(payload);
      }
    );
  });
});

async function expectTransientRecovery(status: number): Promise<void> {
  await withServer(
    ({ call }) => (call === 1 ? json({ message: "outage" }, status) : json({ device: [] })),
    async (server) => {
      const client = new OrchidClient({ baseUrl: server.origin, baseDelayMs: 1, maxRetries: 2 });
      await expect(client.androidenterpriseDevicesList("ent-1", "user-1")).resolves.toEqual({ device: [] });
      expect(server.calls).toHaveLength(2);
    }
  );
}

describe("chaos: transient upstream outages", () => {
  test("recovers from a 502 bad gateway", async () => {
    await expectTransientRecovery(502);
  });

  test("recovers from a 503 service unavailable", async () => {
    await expectTransientRecovery(503);
  });

  test("recovers from a 504 gateway timeout", async () => {
    await expectTransientRecovery(504);
  });

  test("survives a 502, 503, 504 streak before succeeding", async () => {
    const statuses = [502, 503, 504];
    await withServer(
      ({ call }) => {
        const status = statuses[call - 1];
        return status === undefined ? json({ ok: true }) : json({ message: "outage" }, status);
      },
      async (server) => {
        const client = new OrchidClient({ baseUrl: server.origin, baseDelayMs: 1, maxRetries: 4 });
        await expect(client.androidenterpriseEnterprisesGet("ent-1")).resolves.toEqual({ ok: true });
        expect(server.calls).toHaveLength(4);
      }
    );
  });

  test("gives up after maxRetries transient failures", async () => {
    await withServer(
      () => json({ message: "still down" }, 503),
      async (server) => {
        const client = new OrchidClient({ baseUrl: server.origin, baseDelayMs: 1, maxRetries: 2 });
        const error = await client.androidenterpriseEnterprisesList().catch((err: unknown) => err);
        expect(error instanceof ApiError).toBe(true);
        if (error instanceof ApiError) {
          expect(error.status).toBe(503);
        }
        expect(server.calls).toHaveLength(3);
      }
    );
  });

  test("does not retry a 500 server error", async () => {
    await withServer(
      () => json({ message: "boom" }, 500),
      async (server) => {
        const client = new OrchidClient({ baseUrl: server.origin, baseDelayMs: 1, maxRetries: 3 });
        await expect(client.androidenterpriseEnterprisesList()).rejects.toThrow("HTTP 500");
        expect(server.calls).toHaveLength(1);
      }
    );
  });

  test("retries transport failures with a real socket refusing the connection", async () => {
    const server = startServer(() => json({}));
    const origin = server.origin;
    server.stop();
    const fetchImpl: FetchLike = globalThis.fetch;
    const client = new OrchidClient({ baseUrl: origin, fetch: fetchImpl, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.androidenterpriseEnterprisesList()).rejects.toThrow();
  });
});

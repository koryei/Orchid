import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient } from "../src/client";

interface MockServer {
  readonly origin: string;
  readonly calls: string[];
  stop(): void;
}

interface BehaviorContext {
  readonly call: number;
  readonly method: string;
  readonly url: string;
}

type Behavior = (ctx: BehaviorContext) => Response | Promise<Response>;

function startServer(behavior: Behavior): MockServer {
  const calls: string[] = [];
  const server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    async fetch(req) {
      calls.push(`${req.method} ${new URL(req.url).pathname}`);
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

describe("chaos: malformed and empty payloads", () => {
  test("rejects a malformed JSON 200 body", async () => {
    await withServer(
      () => new Response('{"enterprise": [', { status: 200 }),
      async (server) => {
        const client = new OrchidClient({ baseUrl: server.origin, maxRetries: 0 });
        const error = await client.androidenterpriseEnterprisesList().catch((err: unknown) => err);
        expect(error instanceof ApiError).toBe(true);
        if (error instanceof ApiError) {
          expect(error.message).toBe("Malformed JSON response");
        }
      }
    );
  });

  test("keeps a malformed error body as raw text on the ApiError", async () => {
    await withServer(
      () => new Response("<html>gateway</html>", { status: 400 }),
      async (server) => {
        const client = new OrchidClient({ baseUrl: server.origin, maxRetries: 0 });
        const error = await client.androidenterpriseEnterprisesList().catch((err: unknown) => err);
        expect(error instanceof ApiError).toBe(true);
        if (error instanceof ApiError) {
          expect(error.status).toBe(400);
          expect(error.body).toBe("<html>gateway</html>");
        }
      }
    );
  });

  test("returns undefined for an empty 204 response", async () => {
    await withServer(
      () => new Response(null, { status: 204 }),
      async (server) => {
        const client = new OrchidClient({ baseUrl: server.origin, maxRetries: 0 });
        const result = await client.androidenterpriseWebappsDelete("ent-1", "web-1");
        expect(result).toBeUndefined();
        expect(server.calls[0]).toBe("DELETE /androidenterprise/v1/enterprises/ent-1/webApps/web-1");
      }
    );
  });

  test("returns undefined for an empty 200 body", async () => {
    await withServer(
      () => new Response("", { status: 200 }),
      async (server) => {
        const client = new OrchidClient({ baseUrl: server.origin, maxRetries: 0 });
        await expect(client.androidenterpriseEnterprisesList()).resolves.toBeUndefined();
      }
    );
  });

  test("rejects a truncated streaming body", async () => {
    await withServer(
      () =>
        new Response(
          new ReadableStream<Uint8Array>({
            start(controller) {
              controller.enqueue(new TextEncoder().encode('{"enterprise": [{"id": "e1"'));
              controller.close();
            },
          }),
          { status: 200 }
        ),
      async (server) => {
        const client = new OrchidClient({ baseUrl: server.origin, maxRetries: 0 });
        await expect(client.androidenterpriseEnterprisesList()).rejects.toThrow("Malformed JSON response");
      }
    );
  });

  test("never resolves a request whose body errors mid-stream", async () => {
    await withServer(
      () =>
        new Response(
          new ReadableStream<Uint8Array>({
            start(controller) {
              controller.enqueue(new TextEncoder().encode('{"enterprise":'));
              controller.error(new Error("connection reset"));
            },
          }),
          { status: 200 }
        ),
      async (server) => {
        const client = new OrchidClient({ baseUrl: server.origin, maxRetries: 0 });
        const outcome = await client
          .androidenterpriseEnterprisesList()
          .then((value: unknown) => ({ failed: false, value }))
          .catch((err: unknown) => ({ failed: true, value: err }));
        expect(outcome.failed).toBe(true);
        expect(outcome.value instanceof Error).toBe(true);
        if (outcome.value instanceof Error) {
          expect(outcome.value.message.length).toBeGreaterThan(0);
        }
      }
    );
  });

  test("accepts a JSON null and a JSON array payload", async () => {
    await withServer(
      ({ call }) => (call === 1 ? json(null) : json([1, 2, 3])),
      async (server) => {
        const client = new OrchidClient({ baseUrl: server.origin, maxRetries: 0 });
        const first: unknown = await client.androidenterpriseEnterprisesList();
        const second: unknown = await client.androidenterpriseEnterprisesList();
        expect(first).toBeNull();
        expect(second).toEqual([1, 2, 3]);
      }
    );
  });

  test("a 204 is not retried even though the body is empty", async () => {
    await withServer(
      () => new Response(null, { status: 204 }),
      async (server) => {
        const client = new OrchidClient({ baseUrl: server.origin, baseDelayMs: 1, maxRetries: 3 });
        await client.androidenterpriseEnterprisesUnenroll("ent-1");
        expect(server.calls).toHaveLength(1);
      }
    );
  });
});

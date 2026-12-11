import { describe, expect, test } from "bun:test";
import { ApiError } from "../src/client";
import { reply, withServer } from "./mock-server";

describe("chaos: rate limits and transient outages", () => {
  test("429 with Retry-After is retried and the call succeeds", async () => {
    await withServer(
      (_request, index) => (index === 0 ? reply(429, { Message: "slow down" }, { "Retry-After": "0" }) : reply(200, { ID: 1 })),
      async (server) => {
        const client = server.client({ maxRetries: 2 });
        await expect(client.getCurrentServerConfiguration()).resolves.toEqual({ ID: 1 });
        expect(server.count).toBe(2);
      }
    );
  });

  test("429 Retry-After seconds are converted to a bounded delay", async () => {
    await withServer(
      (_request, index) => (index === 0 ? reply(429, {}, { "Retry-After": "1" }) : reply(200, { ok: true })),
      async (server) => {
        const client = server.client({ maxRetries: 1 });
        const started = Date.now();
        await client.getDeliveryStats();
        expect(server.count).toBe(2);
        expect(Date.now() - started).toBeGreaterThanOrEqual(900);
      }
    );
  });

  test("429 without Retry-After falls back to exponential backoff", async () => {
    await withServer(
      (_request, index) => (index < 2 ? reply(429, {}) : reply(200, { ID: 2 })),
      async (server) => {
        const client = server.client({ maxRetries: 3, baseDelayMs: 1 });
        await expect(client.getCurrentServerConfiguration()).resolves.toEqual({ ID: 2 });
        expect(server.count).toBe(3);
      }
    );
  });

  test("exhausted 429 retries surface ApiError with status 429", async () => {
    await withServer(
      () => reply(429, { Message: "too many" }, { "Retry-After": "0" }),
      async (server) => {
        const client = server.client({ maxRetries: 2 });
        const error = await client.getDeliveryStats().catch((err: unknown) => err);
        expect(error instanceof ApiError).toBe(true);
        if (error instanceof ApiError) {
          expect(error.status).toBe(429);
          expect(error.body).toEqual({ Message: "too many" });
        }
        expect(server.count).toBe(3);
      }
    );
  });

  test("502 transient outage is retried", async () => {
    await withServer(
      (_request, index) => (index === 0 ? reply(502, { Message: "bad gateway" }) : reply(200, { Name: "orchid" })),
      async (server) => {
        const client = server.client({ maxRetries: 1 });
        await expect(client.getCurrentServerConfiguration()).resolves.toEqual({ Name: "orchid" });
        expect(server.count).toBe(2);
      }
    );
  });

  test("503 transient outage is retried", async () => {
    await withServer(
      (_request, index) => (index === 0 ? reply(503, {}) : reply(200, { TotalCount: 0 })),
      async (server) => {
        const client = server.client({ maxRetries: 1 });
        await expect(client.listTemplates({ count: 1, offset: 0 })).resolves.toEqual({ TotalCount: 0 });
        expect(server.count).toBe(2);
      }
    );
  });

  test("504 gateway timeout is retried", async () => {
    await withServer(
      (_request, index) => (index === 0 ? reply(504, {}) : reply(200, { InactiveMails: 0 })),
      async (server) => {
        const client = server.client({ maxRetries: 1 });
        await expect(client.getDeliveryStats()).resolves.toEqual({ InactiveMails: 0 });
        expect(server.count).toBe(2);
      }
    );
  });

  test("mixed 502/503/504 sequence exhausts retries and reports the last status", async () => {
    const statuses = [502, 503, 504];
    await withServer(
      (_request, index) => reply(statuses[index] ?? 504, {}),
      async (server) => {
        const client = server.client({ maxRetries: 2 });
        const error = await client.getDeliveryStats().catch((err: unknown) => err);
        expect(error instanceof ApiError).toBe(true);
        if (error instanceof ApiError) {
          expect(error.status).toBe(504);
        }
        expect(server.count).toBe(3);
      }
    );
  });

  test("500 is not retried because it is not a transient status", async () => {
    await withServer(
      () => reply(500, { Message: "boom" }),
      async (server) => {
        const client = server.client({ maxRetries: 3 });
        await expect(client.getDeliveryStats()).rejects.toThrow("HTTP 500");
        expect(server.count).toBe(1);
      }
    );
  });

  test("400 client error is never retried", async () => {
    await withServer(
      () => reply(400, { ErrorCode: 300, Message: "invalid" }),
      async (server) => {
        const client = server.client({ maxRetries: 3 });
        await expect(client.getDeliveryStats()).rejects.toThrow("HTTP 400");
        expect(server.count).toBe(1);
      }
    );
  });
});

describe("chaos: timeouts, malformed payloads and empty responses", () => {
  test("hanging response is aborted by the per-attempt timeout", async () => {
    await withServer(
      () => ({ delayMs: 300, status: 200, body: { late: true } }),
      async (server) => {
        const client = server.client({ maxRetries: 0, timeoutMs: 20 });
        const started = Date.now();
        await expect(client.getDeliveryStats()).rejects.toBeDefined();
        expect(Date.now() - started).toBeLessThan(250);
      }
    );
  });

  test("caller AbortSignal cancels an in-flight request", async () => {
    await withServer(
      () => ({ delayMs: 300, status: 200, body: {} }),
      async (server) => {
        const controller = new AbortController();
        const client = server.client({ maxRetries: 0, timeoutMs: 5_000 });
        const pending = client.getDeliveryStats({ signal: controller.signal });
        setTimeout(() => controller.abort(), 20);
        await expect(pending).rejects.toBeDefined();
      }
    );
  });

  test("malformed JSON on a 2xx response raises ApiError", async () => {
    await withServer(
      () => ({ status: 200, raw: "{broken-json" }),
      async (server) => {
        const client = server.client({ maxRetries: 0 });
        const error = await client.getDeliveryStats().catch((err: unknown) => err);
        expect(error instanceof ApiError).toBe(true);
        if (error instanceof ApiError) {
          expect(error.message).toBe("Malformed JSON response");
          expect(error.body).toBe("{broken-json");
        }
      }
    );
  });

  test("malformed JSON on an error response keeps the raw text body", async () => {
    await withServer(
      () => ({ status: 400, raw: "<html>bad request</html>" }),
      async (server) => {
        const client = server.client({ maxRetries: 0 });
        const error = await client.getDeliveryStats().catch((err: unknown) => err);
        expect(error instanceof ApiError).toBe(true);
        if (error instanceof ApiError) {
          expect(error.status).toBe(400);
          expect(error.body).toBe("<html>bad request</html>");
        }
      }
    );
  });

  test("empty 204 response resolves to undefined", async () => {
    await withServer(
      () => ({ status: 204 }),
      async (server) => {
        const client = server.client({ maxRetries: 0 });
        await expect(client.deleteInboundRule(7)).resolves.toBeUndefined();
        expect(server.requests[0]?.method).toBe("DELETE");
        expect(server.requests[0]?.path).toBe("/triggers/inboundrules/7");
      }
    );
  });

  test("empty 200 body resolves to undefined", async () => {
    await withServer(
      () => ({ status: 200, raw: "" }),
      async (server) => {
        const client = server.client({ maxRetries: 0 });
        await expect(client.getDeliveryStats()).resolves.toBeUndefined();
      }
    );
  });

  test("truncated JSON chunk from the mock is rejected as malformed", async () => {
    await withServer(
      () => ({ status: 200, raw: '{"TotalCount": 1, "Bounces": [{' }),
      async (server) => {
        const client = server.client({ maxRetries: 0 });
        await expect(client.getBounces({ count: 10, offset: 0 })).rejects.toThrow("Malformed JSON response");
      }
    );
  });
});

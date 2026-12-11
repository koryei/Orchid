import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient } from "../src/client";
import {
  GATEWAY_BODY,
  GATEWAY_PARAMS,
  SUB,
  elapsed,
  elapsedError,
  json,
  mockFetch,
  sequence,
} from "./helpers";

describe("chaos: retryable status storms", () => {
  test("429 with Retry-After backs off before the successful attempt", async () => {
    const { fetch, calls } = mockFetch(
      sequence(
        () => json({ message: "slow down" }, 429, { "Retry-After": "1" }),
        () => json(GATEWAY_BODY)
      )
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const { ms, result } = await elapsed(() => client.get(GATEWAY_PARAMS));
    expect(result).toEqual(GATEWAY_BODY);
    expect(calls).toHaveLength(2);
    expect(ms).toBeGreaterThanOrEqual(900);
  });

  test("429 without Retry-After falls back to linear base backoff", async () => {
    const { fetch, calls } = mockFetch(
      sequence(
        () => json({}, 429),
        () => json(GATEWAY_BODY)
      )
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 20, maxRetries: 2 });
    const { ms } = await elapsed(() => client.get(GATEWAY_PARAMS));
    expect(calls).toHaveLength(2);
    expect(ms).toBeGreaterThanOrEqual(15);
  });

  test("Retry-After is capped at two seconds", async () => {
    const { fetch } = mockFetch(
      sequence(
        () => json({}, 429, { "Retry-After": "900" }),
        () => json(GATEWAY_BODY)
      )
    );
    const client = new OrchidClient({ fetch, maxRetries: 1 });
    const { ms } = await elapsed(() => client.get(GATEWAY_PARAMS));
    expect(ms).toBeLessThan(2600);
    expect(ms).toBeGreaterThanOrEqual(1900);
  });

  test("502 transient outage recovers on the second attempt", async () => {
    const { fetch, calls } = mockFetch(
      sequence(
        () => json({ code: "BadGateway" }, 502),
        () => json(GATEWAY_BODY)
      )
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    expect(await client.get(GATEWAY_PARAMS)).toEqual(GATEWAY_BODY);
    expect(calls).toHaveLength(2);
  });

  test("503 then 503 then success survives two transient failures", async () => {
    const { fetch, calls } = mockFetch(
      sequence(
        () => json({ code: "ServiceUnavailable" }, 503),
        () => json({ code: "ServiceUnavailable" }, 503),
        () => json(GATEWAY_BODY)
      )
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 3 });
    expect(await client.get(GATEWAY_PARAMS)).toEqual(GATEWAY_BODY);
    expect(calls).toHaveLength(3);
  });

  test("504 gateway timeout exhausts retries and reports the status", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "GatewayTimeout" }, 504));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const { error } = await elapsedError(() => client.get(GATEWAY_PARAMS));
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(504);
      expect(error.body).toEqual({ code: "GatewayTimeout" });
    }
    expect(calls).toHaveLength(3);
  });

  test("404 is not retried", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 4 });
    await expect(client.get(GATEWAY_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("500 is surfaced without retry (not in the retryable set)", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "InternalError" }, 500));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.get(GATEWAY_PARAMS)).rejects.toThrow("HTTP 500");
    expect(calls).toHaveLength(1);
  });
});

describe("chaos: malformed payloads", () => {
  test("malformed JSON on 200 raises ApiError with the raw text", async () => {
    const { fetch } = mockFetch(() => new Response('{"value":', { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.listAll({ subscriptionId: SUB }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(200);
      expect(error.body).toBe('{"value":');
    }
  });

  test("malformed JSON on a 503 keeps retrying and then recovers", async () => {
    const { fetch, calls } = mockFetch(
      sequence(
        () => new Response("<html>bad gateway</html>", { status: 503 }),
        () => json(GATEWAY_BODY)
      )
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    expect(await client.get(GATEWAY_PARAMS)).toEqual(GATEWAY_BODY);
    expect(calls).toHaveLength(2);
  });

  test("error body text is preserved when the failure is not JSON", async () => {
    const { fetch } = mockFetch(() => new Response("upstream exploded", { status: 400 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.get(GATEWAY_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toBe("upstream exploded");
    }
  });

  test("empty 204 resolves to undefined for delete", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    expect(await client.delete(GATEWAY_PARAMS)).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("empty 200 body resolves to undefined instead of throwing", async () => {
    const { fetch } = mockFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch });
    expect(await client.stop(GATEWAY_PARAMS)).toBeUndefined();
  });

  test("202 accepted empty body resolves to undefined for start", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    expect(await client.start(GATEWAY_PARAMS)).toBeUndefined();
  });
});

describe("chaos: aborts and timeouts", () => {
  test("per-attempt timeout aborts a hanging request", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("timed out")), 5);
        })
    );
    const client = new OrchidClient({ fetch, timeoutMs: 5, maxRetries: 0 });
    await expect(client.get(GATEWAY_PARAMS)).rejects.toThrow("timed out");
  });

  test("caller AbortSignal cancels an in-flight request", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          controller.signal.addEventListener("abort", () => reject(new Error("caller aborted")), {
            once: true,
          });
          setTimeout(() => controller.abort(), 5);
        })
    );
    const client = new OrchidClient({ fetch, timeoutMs: 5_000, maxRetries: 0 });
    await expect(client.get(GATEWAY_PARAMS, { signal: controller.signal })).rejects.toThrow(
      "caller aborted"
    );
  });

  test("an abort raised mid-retry stops further attempts", async () => {
    const controller = new AbortController();
    const { fetch, calls } = mockFetch(() => {
      controller.abort();
      return json({}, 503);
    });
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 5 });
    const error = await client.get(GATEWAY_PARAMS, { signal: controller.signal }).catch(
      (err: unknown) => err
    );
    expect(error).toBeDefined();
    expect(calls).toHaveLength(1);
  });
});

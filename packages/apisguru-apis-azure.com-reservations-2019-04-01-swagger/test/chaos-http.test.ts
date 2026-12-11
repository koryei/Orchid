import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, backoffDelay, parseRetryAfter } from "../src/client";
import { ORDER, ORDER_ID, chaosFetch, hanging, json, text } from "./chaos-harness";

describe("chaos: rate limiting and transient outages", () => {
  test("429 with Retry-After seconds is honoured before the retry", async () => {
    const { fetch, calls } = chaosFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "UnauthenticatedRequestsThrottled" } }, 429, { "Retry-After": "0" }) : json(ORDER)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.reservationOrderGet({ reservationOrderId: ORDER_ID })).resolves.toEqual(ORDER);
    expect(calls).toHaveLength(2);
  });

  test("429 with an HTTP-date Retry-After is clamped and retried", async () => {
    const future = new Date(Date.now() + 60_000).toUTCString();
    const { fetch, calls } = chaosFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "UnauthenticatedRequestsThrottled" } }, 429, { "Retry-After": future }) : json(ORDER)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.reservationOrderGet({ reservationOrderId: ORDER_ID })).resolves.toEqual(ORDER);
    expect(calls).toHaveLength(2);
  });

  test("429 with an unparseable Retry-After falls back to linear backoff", async () => {
    const { fetch, calls } = chaosFetch((_url, _init, call) =>
      call === 1 ? json({ error: {} }, 429, { "Retry-After": "soon-ish" }) : json(ORDER)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.reservationOrderGet({ reservationOrderId: ORDER_ID })).resolves.toEqual(ORDER);
    expect(calls).toHaveLength(2);
  });

  test("502 gateway error is retried until success", async () => {
    const { fetch, calls } = chaosFetch((_url, _init, call) =>
      call < 3 ? json({ error: { code: "InternalServerError" } }, 502) : json(ORDER)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 3 });
    await expect(client.reservationOrderGet({ reservationOrderId: ORDER_ID })).resolves.toEqual(ORDER);
    expect(calls).toHaveLength(3);
  });

  test("503 service unavailable exhausts retries and throws ApiError", async () => {
    const { fetch, calls } = chaosFetch(() => json({ error: { code: "ServerTimeout" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const error = await client.operationList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
    }
    expect(calls).toHaveLength(3);
  });

  test("504 gateway timeout is retried then surfaces", async () => {
    const { fetch, calls } = chaosFetch(() => json({ error: { code: "ServerTimeout" } }, 504));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.operationList()).rejects.toThrow("HTTP 504");
    expect(calls).toHaveLength(2);
  });

  test("network failure is retried and then rethrown", async () => {
    let attempts = 0;
    const fetchImpl = async (): Promise<Response> => {
      attempts += 1;
      if (attempts < 2) {
        throw new TypeError("fetch failed");
      }
      return json(ORDER);
    };
    const client = new OrchidClient({ fetch: fetchImpl, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.reservationOrderGet({ reservationOrderId: ORDER_ID })).resolves.toEqual(ORDER);
    expect(attempts).toBe(2);
  });

  test("maxRetries zero disables retrying", async () => {
    const { fetch, calls } = chaosFetch(() => json({ error: {} }, 429));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationList()).rejects.toThrow("HTTP 429");
    expect(calls).toHaveLength(1);
  });

  test("backoffDelay grows exponentially and saturates", () => {
    expect(backoffDelay(1, 50)).toBe(50);
    expect(backoffDelay(2, 50)).toBe(100);
    expect(backoffDelay(3, 50)).toBe(200);
    expect(backoffDelay(20, 50)).toBe(2_000);
  });

  test("parseRetryAfter understands seconds, dates and garbage", () => {
    expect(parseRetryAfter("2")).toBe(2_000);
    expect(parseRetryAfter(null)).toBeNull();
    expect(parseRetryAfter("")).toBeNull();
    expect(parseRetryAfter("nonsense")).toBeNull();
    const now = Date.parse("2024-01-01T00:00:00Z");
    expect(parseRetryAfter("Mon, 01 Jan 2024 00:00:05 GMT", now)).toBe(5_000);
    expect(parseRetryAfter("Mon, 01 Jan 2020 00:00:00 GMT", now)).toBe(0);
  });
});

describe("chaos: payload corruption", () => {
  test("malformed JSON on a 200 raises ApiError with the raw text", async () => {
    const { fetch } = chaosFetch(() => text("{not-json", 200));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.operationList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
      expect(error.body).toBe("{not-json");
    }
  });

  test("malformed JSON on an error status keeps the raw body", async () => {
    const { fetch } = chaosFetch(() => text("<html>bad gateway</html>", 502));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.operationList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(502);
      expect(error.body).toBe("<html>bad gateway</html>");
    }
  });

  test("empty 204 body resolves to undefined", async () => {
    const { fetch } = chaosFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.getAppliedReservationList({ subscriptionId: "sub" })).resolves.toBeUndefined();
  });

  test("empty 200 body resolves to undefined instead of throwing", async () => {
    const { fetch } = chaosFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(client.operationList()).resolves.toBeUndefined();
  });

  test("truncated JSON stream body is rejected", async () => {
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode('{"value":[{"name":"a"'));
        controller.close();
      },
    });
    const { fetch } = chaosFetch(() => new Response(stream, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(client.operationList()).rejects.toThrow("Malformed JSON response");
  });

  test("deeply nested JSON does not break parsing", async () => {
    let nested: Record<string, unknown> = { leaf: true };
    for (let depth = 0; depth < 50; depth += 1) {
      nested = { child: nested };
    }
    const { fetch } = chaosFetch(() => json(nested));
    const client = new OrchidClient({ fetch });
    await expect(client.operationList()).resolves.toEqual(nested);
  });
});

describe("chaos: aborts and timeouts", () => {
  test("per-attempt timeout aborts a hanging request", async () => {
    const { fetch, calls } = chaosFetch((_url, init) => hanging(init));
    const client = new OrchidClient({ fetch, timeoutMs: 5, maxRetries: 0 });
    await expect(client.operationList()).rejects.toThrow();
    expect(calls).toHaveLength(1);
  });

  test("timeout is retried and eventually succeeds", async () => {
    const { fetch, calls } = chaosFetch((_url, init, call) =>
      call === 1 ? hanging(init) : json(ORDER)
    );
    const client = new OrchidClient({ fetch, timeoutMs: 5, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.reservationOrderGet({ reservationOrderId: ORDER_ID })).resolves.toEqual(ORDER);
    expect(calls).toHaveLength(2);
  });

  test("caller abort signal short-circuits the request", async () => {
    const controller = new AbortController();
    const { fetch } = chaosFetch((_url, init) => hanging(init));
    const client = new OrchidClient({ fetch, timeoutMs: 1_000, maxRetries: 0 });
    const pending = client.operationList({}, { signal: controller.signal });
    controller.abort();
    await expect(pending).rejects.toThrow();
  });

  test("already aborted signal fails fast", async () => {
    const controller = new AbortController();
    controller.abort();
    const { fetch } = chaosFetch((_url, init) => hanging(init));
    const client = new OrchidClient({ fetch, timeoutMs: 1_000, maxRetries: 0 });
    await expect(client.operationList({}, { signal: controller.signal })).rejects.toThrow();
  });

  test("slow but in-budget response is not aborted", async () => {
    const { fetch } = chaosFetch(async () => {
      await new Promise((resolve) => setTimeout(resolve, 5));
      return json(ORDER);
    });
    const client = new OrchidClient({ fetch, timeoutMs: 1_000 });
    await expect(client.reservationOrderGet({ reservationOrderId: ORDER_ID })).resolves.toEqual(ORDER);
  });
});

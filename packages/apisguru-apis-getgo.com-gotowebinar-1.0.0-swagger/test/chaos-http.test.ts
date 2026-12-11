import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient } from "../src/client";
import { hang, json, startMock, text, type MockServer } from "./chaos-mock";

let mock: MockServer | null = null;

function serve(handler: Parameters<typeof startMock>[0]): MockServer {
  mock = startMock(handler);
  return mock;
}

afterEach(() => {
  mock?.stop();
  mock = null;
});

const WEBINAR = { organizerKey: 7, webinarKey: 555 };

function client(baseUrl: string, extra: Partial<ConstructorParameters<typeof OrchidClient>[0]> = {}): OrchidClient {
  return new OrchidClient({ baseUrl, baseDelayMs: 1, maxRetries: 2, ...extra });
}

describe("429 rate limiting with Retry-After backoff", () => {
  test("honours Retry-After seconds and succeeds on the third attempt", async () => {
    const server = serve((_req, hit) =>
      hit < 3 ? json({ errorCode: "rate_limited" }, 429, { "Retry-After": "1" }) : json([{ panelistId: 1 }])
    );
    const started = Date.now();
    const result = await client(server.baseUrl).getPanelists(WEBINAR);
    expect(result).toEqual([{ panelistId: 1 }]);
    expect(server.hits).toHaveLength(3);
    expect(Date.now() - started).toBeGreaterThanOrEqual(1000);
  });

  test("falls back to linear backoff when Retry-After is missing", async () => {
    const server = serve((_req, hit) => (hit === 1 ? json({ errorCode: "rate" }, 429) : json([])));
    await expect(client(server.baseUrl).getUpcomingWebinars({ organizerKey: 7 })).resolves.toEqual([]);
    expect(server.hits).toHaveLength(2);
  });

  test("caps an absurd Retry-After instead of sleeping for hours", async () => {
    const server = serve((_req, hit) => (hit === 1 ? json({}, 429, { "Retry-After": "86400" }) : json([])));
    const started = Date.now();
    await expect(client(server.baseUrl).getUpcomingWebinars({ organizerKey: 7 })).resolves.toEqual([]);
    expect(Date.now() - started).toBeLessThan(5000);
  });

  test("surfaces ApiError with status 429 once retries are exhausted", async () => {
    const server = serve(() => json({ errorCode: "rate" }, 429, { "Retry-After": "0" }));
    const error = await client(server.baseUrl, { maxRetries: 1 })
      .getUpcomingWebinars({ organizerKey: 7 })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ errorCode: "rate" });
    }
    expect(server.hits).toHaveLength(2);
  });
});

describe("5xx transient outages", () => {
  for (const status of [502, 503, 504]) {
    test(`retries ${status} and then succeeds`, async () => {
      const server = serve((_req, hit) => (hit === 1 ? json({ errorCode: "outage" }, status) : json({ webinarKey: 1 })));
      await expect(client(server.baseUrl).getWebinar(WEBINAR)).resolves.toEqual({ webinarKey: 1 });
      expect(server.hits).toHaveLength(2);
    });
  }

  test("gives up after maxRetries 504s and keeps the last body", async () => {
    const server = serve(() => text("gateway timeout", 504));
    const error = await client(server.baseUrl, { maxRetries: 1 })
      .getWebinar(WEBINAR)
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(504);
      expect(error.body).toBe("gateway timeout");
    }
    expect(server.hits).toHaveLength(2);
  });

  test("does not retry a 500 server error", async () => {
    const server = serve(() => json({ errorCode: "boom" }, 500));
    await expect(client(server.baseUrl).getWebinar(WEBINAR)).rejects.toThrow("HTTP 500");
    expect(server.hits).toHaveLength(1);
  });

  test("retries a thrown network failure then succeeds", async () => {
    let calls = 0;
    const baseUrl = serve(() => json([])).baseUrl;
    const flaky = new OrchidClient({
      baseUrl,
      baseDelayMs: 1,
      maxRetries: 2,
      fetch: async (input, init) => {
        calls += 1;
        if (calls === 1) {
          throw new Error("socket hang up");
        }
        return fetch(input, init);
      },
    });
    await expect(flaky.getUpcomingWebinars({ organizerKey: 7 })).resolves.toEqual([]);
    expect(calls).toBe(2);
  });
});

describe("AbortController timeouts and cancellation", () => {
  test("aborts a hanging request after timeoutMs", async () => {
    const server = serve(() => hang());
    const error = await client(server.baseUrl, { timeoutMs: 20, maxRetries: 0 })
      .getUpcomingWebinars({ organizerKey: 7 })
      .catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(error instanceof ApiError).toBe(false);
  });

  test("a caller abort cancels a hanging request", async () => {
    const server = serve(() => hang());
    const controller = new AbortController();
    const pending = client(server.baseUrl, { timeoutMs: 5000, maxRetries: 0 }).getUpcomingWebinars(
      { organizerKey: 7 },
      { signal: controller.signal }
    );
    setTimeout(() => controller.abort(), 10);
    const error = await pending.catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
  });

  test("an already-aborted signal stops the request before fetch resolves normally", async () => {
    const server = serve(() => hang());
    const controller = new AbortController();
    controller.abort();
    const error = await client(server.baseUrl, { timeoutMs: 5000, maxRetries: 0 })
      .getUpcomingWebinars({ organizerKey: 7 }, { signal: controller.signal })
      .catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
  });

  test("a timeout on one attempt can still succeed on a retry", async () => {
    const server = serve((_req, hit) => (hit === 1 ? hang() : json([])));
    await expect(client(server.baseUrl, { timeoutMs: 25, maxRetries: 1 }).getUpcomingWebinars({ organizerKey: 7 })).resolves.toEqual([]);
    expect(server.hits).toHaveLength(2);
  });
});

describe("Malformed and empty payloads", () => {
  test("rejects truncated JSON on a 200", async () => {
    const server = serve(() => text('{"webinarKey": 1, "subject": "half'));
    await expect(client(server.baseUrl).getWebinar(WEBINAR)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects an HTML error page served with status 200", async () => {
    const server = serve(() => text("<html>oops</html>"));
    await expect(client(server.baseUrl).getWebinar(WEBINAR)).rejects.toThrow("Malformed JSON response");
  });

  test("keeps a non-JSON error body verbatim", async () => {
    const server = serve(() => text("upstream exploded", 400));
    const error = await client(server.baseUrl).getWebinar(WEBINAR).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toBe("upstream exploded");
    }
  });

  test("returns undefined for an empty 204", async () => {
    const server = serve(() => new Response(null, { status: 204 }));
    await expect(client(server.baseUrl).deleteRegistrant({ ...WEBINAR, registrantKey: 9 })).resolves.toBeUndefined();
  });

  test("returns undefined for an empty 200 body", async () => {
    const server = serve(() => new Response("", { status: 200 }));
    await expect(client(server.baseUrl).updateWebinar({ ...WEBINAR, body: { subject: "x" } })).resolves.toBeUndefined();
  });
});

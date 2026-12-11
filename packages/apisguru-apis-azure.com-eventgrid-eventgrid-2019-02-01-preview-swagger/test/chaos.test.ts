import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, parseRetryAfter } from "../src/client";
import { jsonResponse, startMock } from "./mock-server";

const SUB = "5b4b650e-28b9-4790-b3ab-ddbd88d727c4";
const RG = "examplerg";
const TOPIC = "exampletopic1";
const HANG_MS = 400;

const TOPIC_PAYLOAD = { name: TOPIC, location: "westus2", type: "Microsoft.EventGrid/topics" };
const topicParams = { subscriptionId: SUB, resourceGroupName: RG, topicName: TOPIC };

function chaosClient(mock: { baseUrl: string }, overrides: Record<string, unknown> = {}): OrchidClient {
  return new OrchidClient({
    baseUrl: mock.baseUrl,
    baseDelayMs: 1,
    maxDelayMs: 20,
    maxRetries: 2,
    ...overrides,
  });
}

describe("chaos: 429 rate limiting with Retry-After", () => {
  test("retries 429 with a numeric Retry-After then succeeds", async () => {
    const mock = startMock((_hit, index) =>
      index === 1 ? jsonResponse({ message: "throttled" }, 429, { "Retry-After": "0" }) : jsonResponse(TOPIC_PAYLOAD)
    );
    try {
      const client = chaosClient(mock);
      await expect(client.topicsGet(topicParams)).resolves.toEqual(TOPIC_PAYLOAD);
      expect(mock.hits).toHaveLength(2);
    } finally {
      mock.stop();
    }
  });

  test("retries 429 with an HTTP-date Retry-After", async () => {
    const mock = startMock((_hit, index) =>
      index === 1
        ? jsonResponse({ message: "throttled" }, 429, { "Retry-After": new Date(Date.now() + 5).toUTCString() })
        : jsonResponse(TOPIC_PAYLOAD)
    );
    try {
      const client = chaosClient(mock);
      await expect(client.topicsGet(topicParams)).resolves.toEqual(TOPIC_PAYLOAD);
      expect(mock.hits).toHaveLength(2);
    } finally {
      mock.stop();
    }
  });

  test("exhausts retries on permanent 429 and surfaces ApiError with the body", async () => {
    const mock = startMock(() => jsonResponse({ code: "TooManyRequests" }, 429, { "Retry-After": "0" }));
    try {
      const client = chaosClient(mock, { maxRetries: 1 });
      const error = await client.topicsGet(topicParams).catch((err: unknown) => err);
      expect(error instanceof ApiError).toBe(true);
      if (error instanceof ApiError) {
        expect(error.status).toBe(429);
        expect(error.body).toEqual({ code: "TooManyRequests" });
      }
      expect(mock.hits).toHaveLength(2);
    } finally {
      mock.stop();
    }
  });

  test("a hostile Retry-After value is clamped to the configured ceiling", async () => {
    const started = Date.now();
    const mock = startMock((_hit, index) =>
      index === 1 ? jsonResponse({}, 429, { "Retry-After": "99999" }) : jsonResponse(TOPIC_PAYLOAD)
    );
    try {
      const client = chaosClient(mock, { maxDelayMs: 15, maxRetries: 2 });
      await expect(client.topicsGet(topicParams)).resolves.toEqual(TOPIC_PAYLOAD);
      expect(Date.now() - started).toBeLessThan(1_000);
    } finally {
      mock.stop();
    }
  });

  test("parseRetryAfter understands seconds, dates, garbage and absence", () => {
    const now = Date.parse("2024-01-01T00:00:00Z");
    expect(parseRetryAfter("2", now)).toBe(2_000);
    expect(parseRetryAfter("0", now)).toBe(0);
    expect(parseRetryAfter("1.5", now)).toBe(1_500);
    expect(parseRetryAfter("Mon, 01 Jan 2024 00:00:10 GMT", now)).toBe(10_000);
    expect(parseRetryAfter("Mon, 01 Jan 2020 00:00:10 GMT", now)).toBe(0);
    expect(parseRetryAfter("not-a-date", now)).toBeUndefined();
    expect(parseRetryAfter("", now)).toBeUndefined();
    expect(parseRetryAfter(null, now)).toBeUndefined();
  });
});

describe("chaos: transient 5xx outages", () => {
  test("retries 502 then 503 then 504 before succeeding", async () => {
    const statuses = [502, 503, 504];
    const mock = startMock((_hit, index) => {
      const status = statuses[index - 1];
      return status === undefined ? jsonResponse(TOPIC_PAYLOAD) : jsonResponse({ message: "outage" }, status);
    });
    try {
      const client = chaosClient(mock, { maxRetries: 3 });
      await expect(client.topicsGet(topicParams)).resolves.toEqual(TOPIC_PAYLOAD);
      expect(mock.hits).toHaveLength(4);
    } finally {
      mock.stop();
    }
  });

  test("surfaces the final 503 body once retries are exhausted", async () => {
    const mock = startMock(() => jsonResponse({ code: "ServiceUnavailable" }, 503));
    try {
      const client = chaosClient(mock, { maxRetries: 2 });
      const error = await client.topicsGet(topicParams).catch((err: unknown) => err);
      expect(error instanceof ApiError).toBe(true);
      if (error instanceof ApiError) {
        expect(error.status).toBe(503);
      }
      expect(mock.hits).toHaveLength(3);
    } finally {
      mock.stop();
    }
  });

  test("retries a body-less 504", async () => {
    const mock = startMock((_hit, index) =>
      index === 1 ? new Response(null, { status: 504 }) : jsonResponse(TOPIC_PAYLOAD)
    );
    try {
      const client = chaosClient(mock);
      await expect(client.topicsGet(topicParams)).resolves.toEqual(TOPIC_PAYLOAD);
      expect(mock.hits).toHaveLength(2);
    } finally {
      mock.stop();
    }
  });

  test("does not retry a 500 or a 404", async () => {
    const mock = startMock((_hit, index) =>
      index === 1 ? jsonResponse({ message: "boom" }, 500) : jsonResponse({ message: "missing" }, 404)
    );
    try {
      const client = chaosClient(mock, { maxRetries: 3 });
      await expect(client.topicsGet(topicParams)).rejects.toThrow("HTTP 500");
      await expect(client.topicsGet(topicParams)).rejects.toThrow("HTTP 404");
      expect(mock.hits).toHaveLength(2);
    } finally {
      mock.stop();
    }
  });

  test("retries a network failure and then succeeds", async () => {
    let attempts = 0;
    const client = new OrchidClient({
      baseUrl: "http://127.0.0.1:1",
      baseDelayMs: 1,
      maxRetries: 1,
      fetch: async (): Promise<Response> => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("ECONNRESET");
        }
        return jsonResponse(TOPIC_PAYLOAD);
      },
    });
    await expect(client.topicsGet(topicParams)).resolves.toEqual(TOPIC_PAYLOAD);
    expect(attempts).toBe(2);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("AbortController timeout rejects a hanging server", async () => {
    const mock = startMock(async () => {
      await new Promise((resolve) => setTimeout(resolve, HANG_MS));
      return jsonResponse(TOPIC_PAYLOAD);
    });
    try {
      const client = chaosClient(mock, { timeoutMs: 20, maxRetries: 0 });
      const error = await client.topicsGet(topicParams).catch((err: unknown) => err);
      expect(error instanceof Error).toBe(true);
      expect(error instanceof ApiError).toBe(false);
    } finally {
      mock.stop();
    }
  });

  test("a timeout is retried when retries remain", async () => {
    let calls = 0;
    const client = new OrchidClient({
      baseUrl: "http://127.0.0.1:1",
      baseDelayMs: 1,
      maxRetries: 1,
      timeoutMs: 10,
      fetch: (_input, init) =>
        new Promise<Response>((resolve, reject) => {
          calls += 1;
          if (calls > 1) {
            resolve(jsonResponse(TOPIC_PAYLOAD));
            return;
          }
          init?.signal?.addEventListener("abort", () => reject(new Error("The operation was aborted")));
        }),
    });
    await expect(client.topicsGet(topicParams)).resolves.toEqual(TOPIC_PAYLOAD);
    expect(calls).toBe(2);
  });

  test("an already-aborted caller signal dispatches no request", async () => {
    const mock = startMock(() => jsonResponse(TOPIC_PAYLOAD));
    try {
      const client = chaosClient(mock, { maxRetries: 0 });
      const controller = new AbortController();
      controller.abort();
      await expect(client.topicsGet(topicParams, { signal: controller.signal })).rejects.toThrow();
      expect(mock.hits).toHaveLength(0);
    } finally {
      mock.stop();
    }
  });

  test("the caller signal aborts an in-flight request", async () => {
    const mock = startMock(async () => {
      await new Promise((resolve) => setTimeout(resolve, HANG_MS));
      return jsonResponse(TOPIC_PAYLOAD);
    });
    try {
      const client = chaosClient(mock, { maxRetries: 0, timeoutMs: 5_000 });
      const controller = new AbortController();
      const pending = client.topicsGet(topicParams, { signal: controller.signal });
      setTimeout(() => controller.abort(), 10);
      const error = await pending.catch((err: unknown) => err);
      expect(error instanceof Error).toBe(true);
    } finally {
      mock.stop();
    }
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("malformed JSON on a 200 rejects with a parse error", async () => {
    const mock = startMock(() => new Response("{not-json", { status: 200 }));
    try {
      const client = chaosClient(mock, { maxRetries: 0 });
      await expect(client.topicsGet(topicParams)).rejects.toThrow("Malformed JSON");
    } finally {
      mock.stop();
    }
  });

  test("malformed JSON on an error status is kept as raw text", async () => {
    const mock = startMock(() => new Response("<html>bad gateway</html>", { status: 400 }));
    try {
      const client = chaosClient(mock, { maxRetries: 0 });
      const error = await client.topicsGet(topicParams).catch((err: unknown) => err);
      expect(error instanceof ApiError).toBe(true);
      if (error instanceof ApiError) {
        expect(error.body).toBe("<html>bad gateway</html>");
      }
    } finally {
      mock.stop();
    }
  });

  test("empty 204 responses resolve to undefined for DELETE", async () => {
    const mock = startMock(() => new Response(null, { status: 204 }));
    try {
      const client = chaosClient(mock);
      await expect(client.topicsDelete(topicParams)).resolves.toBeUndefined();
      expect(mock.hits[0]?.method).toBe("DELETE");
    } finally {
      mock.stop();
    }
  });

  test("empty 200 body resolves to undefined instead of throwing", async () => {
    const mock = startMock(() => new Response("", { status: 200 }));
    try {
      const client = chaosClient(mock);
      await expect(client.topicsGet(topicParams)).resolves.toBeUndefined();
    } finally {
      mock.stop();
    }
  });

  test("prototype-polluting JSON is rejected before it reaches the caller", async () => {
    const mock = startMock(() => new Response('{"__proto__":{"polluted":true}}', { status: 200 }));
    try {
      const client = chaosClient(mock, { maxRetries: 0 });
      await expect(client.topicsGet(topicParams)).rejects.toThrow("Prototype pollution");
      expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    } finally {
      mock.stop();
    }
  });
});

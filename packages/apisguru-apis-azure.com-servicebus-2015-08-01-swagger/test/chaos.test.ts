import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike } from "../src/client";
import { NAMESPACE, NAMESPACE_NAME, QUEUE, RESOURCE_GROUP, SUB_ID } from "./fixtures";
import {
  elapsed,
  emptyStep,
  jsonStep,
  rawStep,
  rejectionOf,
  scripted,
  toResponse,
} from "./chaos-helpers";

const NS_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  namespaceName: NAMESPACE_NAME,
} as const;

const QUEUE_PARAMS = { ...NS_PARAMS, queueName: QUEUE } as const;

describe("chaos: rate limiting and Retry-After", () => {
  test("429 with a fractional Retry-After is waited out before the retry", async () => {
    const mock = scripted([jsonStep({ code: "TooManyRequests" }, 429, { "Retry-After": "0.05" }), jsonStep(NAMESPACE)]);
    const client = new OrchidClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const { value, ms } = await elapsed(() => client.getNamespace(NS_PARAMS));
    expect(value.name).toBe(NAMESPACE_NAME);
    expect(mock.calls).toHaveLength(2);
    expect(ms).toBeGreaterThanOrEqual(45);
  });

  test("429 retries stop at maxRetries and surface the last body", async () => {
    const mock = scripted([jsonStep({ code: "TooManyRequests", message: "slow down" }, 429, { "Retry-After": "0" })]);
    const client = new OrchidClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await rejectionOf(client.listQueues(NS_PARAMS));
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ code: "TooManyRequests", message: "slow down" });
    }
    expect(mock.calls).toHaveLength(2);
  });

  test("an invalid Retry-After value falls back to the exponential base delay", async () => {
    const mock = scripted((call) =>
      call === 1
        ? jsonStep({ code: "TooManyRequests" }, 429, { "Retry-After": "Wed, 21 Oct 2015 07:28:00 GMT" })
        : jsonStep(NAMESPACE)
    );
    const client = new OrchidClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 1 });
    const { ms } = await elapsed(() => client.getNamespace(NS_PARAMS));
    expect(mock.calls).toHaveLength(2);
    expect(ms).toBeLessThan(500);
  });
});

describe("chaos: transient outages", () => {
  test("502 Bad Gateway is retried and then succeeds", async () => {
    const mock = scripted([jsonStep({ code: "BadGateway" }, 502), jsonStep(NAMESPACE)]);
    const client = new OrchidClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const value = await client.getNamespace(NS_PARAMS);
    expect(value.name).toBe(NAMESPACE_NAME);
    expect(mock.calls).toHaveLength(2);
  });

  test("503 then 504 are both retried before success", async () => {
    const mock = scripted([
      jsonStep({ code: "ServiceUnavailable" }, 503),
      jsonStep({ code: "GatewayTimeout" }, 504),
      jsonStep(NAMESPACE),
    ]);
    const client = new OrchidClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    await client.getNamespace(NS_PARAMS);
    expect(mock.calls).toHaveLength(3);
  });

  test("504 surfaces an ApiError once retries are exhausted", async () => {
    const mock = scripted([jsonStep({ code: "GatewayTimeout" }, 504)]);
    const client = new OrchidClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await rejectionOf(client.listTopics(NS_PARAMS));
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(504);
    }
    expect(mock.calls).toHaveLength(2);
  });

  test("500 is not treated as transient", async () => {
    const mock = scripted([jsonStep({ code: "InternalError" }, 500)]);
    const client = new OrchidClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 3 });
    const error = await rejectionOf(client.getQueue(QUEUE_PARAMS));
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
    }
    expect(mock.calls).toHaveLength(1);
  });

  test("a network failure is retried and then resolved", async () => {
    let attempts = 0;
    const fetchImpl: FetchLike = async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("ECONNRESET");
      }
      return toResponse(jsonStep(NAMESPACE));
    };
    const client = new OrchidClient({ fetch: fetchImpl, baseDelayMs: 1, maxRetries: 1 });
    const value = await client.getNamespace(NS_PARAMS);
    expect(value.name).toBe(NAMESPACE_NAME);
    expect(attempts).toBe(2);
  });

  test("a persistent network failure rejects with the original error", async () => {
    let attempts = 0;
    const fetchImpl: FetchLike = async () => {
      attempts += 1;
      throw new Error("ECONNRESET");
    };
    const client = new OrchidClient({ fetch: fetchImpl, baseDelayMs: 1, maxRetries: 1 });
    const error = await rejectionOf(client.listOperations());
    expect(error.message).toBe("ECONNRESET");
    expect(attempts).toBe(2);
  });

  test("retries reuse the identical URL, method and body", async () => {
    const mock = scripted((call) => (call < 3 ? jsonStep({ code: "ServiceUnavailable" }, 503) : jsonStep(NAMESPACE)));
    const client = new OrchidClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    await client.createOrUpdateNamespace(NS_PARAMS, { location: "West US", sku: { tier: "Standard" } });
    const urls = mock.calls.map((call) => call.url.href);
    expect(new Set(urls).size).toBe(1);
    expect(mock.calls.map((call) => call.method)).toEqual(["PUT", "PUT", "PUT"]);
    expect(new Set(mock.calls.map((call) => call.body)).size).toBe(1);
    expect(mock.calls[0]?.url.searchParams.get("api-version")).toBe("2015-08-01");
  });
});

describe("chaos: timeouts and aborts", () => {
  test("a hanging server is aborted by the per-attempt timeout", async () => {
    const mock = scripted([{ status: 200, hang: true }]);
    const client = new OrchidClient({ fetch: mock.fetch, timeoutMs: 25, maxRetries: 0 });
    const error = await rejectionOf(client.listOperations());
    expect(error.message).toContain("aborted");
    expect(mock.calls).toHaveLength(1);
  });

  test("a timed-out attempt is retried and can recover", async () => {
    const mock = scripted((call) => (call === 1 ? { status: 200, hang: true } : jsonStep(NAMESPACE)));
    const client = new OrchidClient({ fetch: mock.fetch, timeoutMs: 25, maxRetries: 2, baseDelayMs: 1 });
    const value = await client.getNamespace(NS_PARAMS);
    expect(value.name).toBe(NAMESPACE_NAME);
    expect(mock.calls).toHaveLength(2);
  });

  test("a caller abort is never retried", async () => {
    const mock = scripted([{ status: 200, hang: true }]);
    const controller = new AbortController();
    const client = new OrchidClient({ fetch: mock.fetch, maxRetries: 3, baseDelayMs: 1 });
    setTimeout(() => controller.abort(), 10);
    const error = await rejectionOf(client.listOperations({ signal: controller.signal }));
    expect(error.message).toContain("aborted");
    expect(mock.calls).toHaveLength(1);
  });

  test("an abort during the retry backoff stops immediately", async () => {
    const mock = scripted([jsonStep({ code: "ServiceUnavailable" }, 503)]);
    const controller = new AbortController();
    const client = new OrchidClient({ fetch: mock.fetch, maxRetries: 3, baseDelayMs: 5_000 });
    setTimeout(() => controller.abort(), 10);
    const { ms } = await elapsed(async () => {
      await rejectionOf(client.getNamespace(NS_PARAMS, { signal: controller.signal }));
      return 0;
    });
    expect(ms).toBeLessThan(1_000);
    expect(mock.calls).toHaveLength(1);
  });

  test("an already-aborted signal short-circuits before any request", async () => {
    const mock = scripted([jsonStep(NAMESPACE)]);
    const controller = new AbortController();
    controller.abort();
    const client = new OrchidClient({ fetch: mock.fetch, maxRetries: 3 });
    const error = await rejectionOf(client.getNamespace(NS_PARAMS, { signal: controller.signal }));
    expect(error.message).toContain("aborted");
    expect(mock.calls).toHaveLength(0);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("malformed JSON on a 200 becomes an ApiError carrying the raw text", async () => {
    const mock = scripted([rawStep("{not-json")]);
    const client = new OrchidClient({ fetch: mock.fetch, maxRetries: 0 });
    const error = await rejectionOf(client.listTopics(NS_PARAMS));
    expect(error.message).toBe("Malformed JSON response");
    if (error instanceof ApiError) {
      expect(error.status).toBe(200);
      expect(error.body).toBe("{not-json");
    } else {
      throw new Error("expected an ApiError");
    }
  });

  test("malformed JSON on a 503 keeps the text body and the status", async () => {
    const mock = scripted([rawStep("<html>gateway</html>", 503)]);
    const client = new OrchidClient({ fetch: mock.fetch, maxRetries: 0 });
    const error = await rejectionOf(client.getQueue(QUEUE_PARAMS));
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toBe("<html>gateway</html>");
    } else {
      throw new Error("expected an ApiError");
    }
  });

  test("an empty 204 delete resolves to undefined", async () => {
    const mock = scripted([emptyStep(204)]);
    const client = new OrchidClient({ fetch: mock.fetch });
    await expect(client.deleteQueue(QUEUE_PARAMS)).resolves.toBeUndefined();
    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("a 204 on a read resolves to undefined without throwing", async () => {
    const mock = scripted([emptyStep(204)]);
    const client = new OrchidClient({ fetch: mock.fetch });
    const value = await client.getQueue(QUEUE_PARAMS);
    expect(value).toBeUndefined();
  });

  test("a 200 with an empty body resolves to undefined", async () => {
    const mock = scripted([{ status: 200, body: "" }]);
    const client = new OrchidClient({ fetch: mock.fetch });
    await expect(client.listQueues(NS_PARAMS)).resolves.toBeUndefined();
  });

  test("a JSON null body round-trips as null", async () => {
    const mock = scripted([{ status: 200, body: "null" }]);
    const client = new OrchidClient({ fetch: mock.fetch });
    expect(await client.listQueues(NS_PARAMS)).toBeNull();
  });
});

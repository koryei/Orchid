import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient } from "../src/client";
import { SecurityError } from "../src/security";
import { behave, startMock, type ScriptedMock } from "./support/mock-server";

const PARAMS = { subscriptionId: "sub-1", resourceGroupName: "rg1" };
const LB = { ...PARAMS, loadBalancerName: "lb1" };
const LIST = { value: [{ id: "lb1", name: "lb1" }] };

let mock: ScriptedMock;

beforeEach(() => {
  mock = startMock();
});

afterEach(() => {
  mock.stop();
});

function client(options: { timeoutMs?: number; maxRetries?: number; baseDelayMs?: number } = {}): OrchidClient {
  return new OrchidClient({
    fetch: mock.fetch,
    baseUrl: mock.baseUrl,
    baseDelayMs: 1,
    maxRetries: 2,
    timeoutMs: 2_000,
    ...options,
  });
}

async function failure(promise: Promise<unknown>): Promise<unknown> {
  return promise.then(
    () => new Error("expected the request to fail"),
    (error: unknown) => error
  );
}

describe("chaos: 429 rate limiting with Retry-After", () => {
  test("retries the 429 and succeeds on the next attempt", async () => {
    mock.script(
      behave.json(429, { message: "slow down" }, { "Retry-After": "0" }),
      behave.json(200, LIST)
    );
    const result = await client().loadBalancersList(PARAMS);
    expect(result).toEqual(LIST);
    expect(mock.hits).toHaveLength(2);
  });

  test("honours a fractional Retry-After header as a real delay", async () => {
    mock.script(
      behave.json(429, { message: "slow down" }, { "Retry-After": "0.05" }),
      behave.json(200, LIST)
    );
    const started = performance.now();
    await client().loadBalancersList(PARAMS);
    const elapsed = performance.now() - started;
    expect(mock.hits).toHaveLength(2);
    expect(elapsed).toBeGreaterThanOrEqual(30);
  });

  test("falls back to the exponential base delay for an unparsable Retry-After", async () => {
    mock.script(
      behave.json(429, { message: "slow down" }, { "Retry-After": "later" }),
      behave.json(200, LIST)
    );
    await client().loadBalancersList(PARAMS);
    expect(mock.hits).toHaveLength(2);
  });

  test("surfaces ApiError 429 once the retry budget is exhausted", async () => {
    mock.script(behave.json(429, { message: "slow down" }), behave.json(429, {}), behave.json(429, {}));
    const error = await failure(client({ maxRetries: 2 }).loadBalancersList(PARAMS));
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
    }
    expect(mock.hits).toHaveLength(3);
  });

  test("does not retry a 429 when the retry budget is zero", async () => {
    mock.script(behave.json(429, { message: "slow down" }));
    const error = await failure(client({ maxRetries: 0 }).loadBalancersList(PARAMS));
    expect(error instanceof ApiError).toBe(true);
    expect(mock.hits).toHaveLength(1);
  });
});

describe("chaos: 502/503/504 transient outages", () => {
  for (const status of [502, 503, 504]) {
    test(`retries a ${status} and then succeeds`, async () => {
      mock.script(behave.json(status, { message: "upstream" }), behave.json(200, LIST));
      const result = await client().loadBalancersList(PARAMS);
      expect(result).toEqual(LIST);
      expect(mock.hits).toHaveLength(2);
    });
  }

  test("retries a whole 502 -> 503 -> 504 outage sequence before failing", async () => {
    mock.script(
      behave.json(502, { message: "bad gateway" }),
      behave.json(503, { message: "unavailable" }),
      behave.json(504, { message: "timeout" })
    );
    const error = await failure(client({ maxRetries: 2 }).loadBalancersList(PARAMS));
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(504);
      expect(error.body).toEqual({ message: "timeout" });
    }
    expect(mock.hits).toHaveLength(3);
  });

  test("does not retry a 500 or a 404", async () => {
    mock.script(behave.json(500, { message: "boom" }));
    await failure(client().loadBalancersList(PARAMS));
    expect(mock.hits).toHaveLength(1);
    mock.reset();
    mock.script(behave.json(404, { message: "missing" }));
    await failure(client().loadBalancersList(PARAMS));
    expect(mock.hits).toHaveLength(1);
  });

  test("replays the request body on every retried attempt", async () => {
    mock.script(
      behave.json(503, { message: "unavailable" }),
      behave.json(200, { id: "lb1" })
    );
    const body = { location: "eastus" };
    await client().loadBalancersCreateOrUpdate({ ...LB, body });
    expect(mock.hits).toHaveLength(2);
    expect(mock.hits[0]?.method).toBe("PUT");
    expect(mock.hits[1]?.body).toBe(JSON.stringify(body));
  });
});

describe("chaos: timeouts and aborts", () => {
  test("a hanging upstream is aborted by the per-attempt timeout", async () => {
    mock.script(behave.hang());
    const error = await failure(client({ timeoutMs: 25, maxRetries: 0 }).loadBalancersList(PARAMS));
    expect(error instanceof SecurityError).toBe(true);
    expect(mock.hits).toHaveLength(1);
  });

  test("a timeout is retried and can then succeed", async () => {
    mock.script(behave.hang(), behave.json(200, LIST));
    const result = await client({ timeoutMs: 25, maxRetries: 1 }).loadBalancersList(PARAMS);
    expect(result).toEqual(LIST);
    expect(mock.hits).toHaveLength(2);
  });

  test("an already aborted caller signal never reaches the network", async () => {
    mock.script(behave.json(200, LIST));
    const controller = new AbortController();
    controller.abort();
    const error = await failure(
      client({ maxRetries: 0 }).loadBalancersList(PARAMS, { signal: controller.signal })
    );
    expect(error instanceof Error).toBe(true);
    expect(mock.hits).toHaveLength(0);
  });

  test("aborting mid-flight rejects without exhausting retries", async () => {
    mock.script(behave.hang(), behave.json(200, LIST));
    const controller = new AbortController();
    const pending = client({ timeoutMs: 5_000, maxRetries: 2 }).loadBalancersList(PARAMS, {
      signal: controller.signal,
    });
    setTimeout(() => controller.abort(), 20);
    const error = await failure(pending);
    expect(error instanceof Error).toBe(true);
    expect(mock.hits).toHaveLength(1);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("rejects malformed JSON on a 200 response", async () => {
    mock.script(behave.text(200, "{not-json"));
    const error = await failure(client({ maxRetries: 0 }).loadBalancersList(PARAMS));
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(200);
      expect(error.message).toContain("Malformed JSON");
    }
  });

  test("keeps the raw text body for a malformed error response", async () => {
    mock.script(behave.text(400, "<html>bad request</html>"));
    const error = await failure(client({ maxRetries: 0 }).loadBalancersList(PARAMS));
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toBe("<html>bad request</html>");
    }
  });

  test("an empty 204 delete resolves to undefined", async () => {
    mock.script(behave.empty(204));
    const result = await client().loadBalancersDelete(LB);
    expect(result).toBeUndefined();
    expect(mock.hits[0]?.method).toBe("DELETE");
  });

  test("an empty 204 from a GET yields undefined instead of throwing", async () => {
    mock.script(behave.empty(204));
    const result = await client().probesGet({ ...LB, probeName: "probe1" });
    expect(result as unknown).toBeUndefined();
  });

  test("an empty body on an error status still reports the status", async () => {
    mock.script(behave.empty(503, { "Retry-After": "0" }));
    const error = await failure(client({ maxRetries: 0 }).loadBalancersList(PARAMS));
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toBeUndefined();
    }
  });

  test("a JSON null body is returned verbatim", async () => {
    mock.script(behave.text(200, "null"));
    const result = await client().loadBalancersGet(LB);
    expect(result as unknown).toBeNull();
  });
});
